import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, count, eq, exists, sql } from 'drizzle-orm'
import { createDb, insertWhere } from '../db'
import {
  attachmentMaxSize,
  attachmentMimeTypes,
  attachments,
  engagements,
} from '../db/schema'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { findParties, sideOf } from './lib/parties'

// No more than this many files on one engagement, used on a bug or not, so
// uploads cannot fill R2 without end
const maxAttachments = 100

export const uploadAttachmentRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/attachments',
  middleware: [requireAuth, requireRole('tester')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    201: {
      description:
        '已存進 R2；body 是檔案本身，Content-Type 為格式、Content-Length 為大小、X-File-Name 為 URL encode 的原始檔名',
      content: {
        'application/json': {
          schema: z.object({
            data: z.object({
              id: z.uuid(),
              file_name: z.string(),
              mime_type: z.enum(attachmentMimeTypes),
              size: z.int(),
            }),
            error: z.null(),
          }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（id 不是 UUID、沒有 Content-Length 或 X-File-Name）；UNSUPPORTED_FILE_TYPE（Content-Type 不在允許的格式，或檔案內容不是這個格式）；FILE_TOO_LARGE（超過 95 MB）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是測試人員、不是這筆合作的測試人員，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 TESTING）；TOO_MANY_ATTACHMENTS（這筆合作已有 100 個附件）',
    },
  },
})

export const uploadAttachment: RouteHandler<
  typeof uploadAttachmentRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')

  const mimeType = attachmentMimeTypes.find(
    (type) =>
      type === c.req.header('Content-Type')?.split(';')[0].trim().toLowerCase()
  )
  if (!mimeType) {
    return fail(c, 400, 'UNSUPPORTED_FILE_TYPE', '只能上傳圖片或影片')
  }

  const size = Number(c.req.header('Content-Length'))
  if (!Number.isInteger(size) || size < 1 || !c.req.raw.body) {
    return fail(c, 400, 'VALIDATION_FAILED', '請求格式錯誤', [
      { field: 'Content-Length', message: '缺少檔案大小' },
    ])
  }
  if (size > attachmentMaxSize) {
    return fail(c, 400, 'FILE_TOO_LARGE', '檔案不能超過 95 MB')
  }

  const fileName = fileNameOf(c.req.header('X-File-Name'))
  if (!fileName) {
    return fail(c, 400, 'VALIDATION_FAILED', '請求格式錯誤', [
      { field: 'X-File-Name', message: '缺少檔名，或檔名格式錯誤' },
    ])
  }

  const db = createDb(c.env)
  const parties = await findParties(db, id)

  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }

  if (sideOf(parties, c.get('user').id) !== 'tester') {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  if (parties.engagement.status !== 'TESTING') {
    return fail(c, 409, 'INVALID_STATE', '這筆合作目前不能上傳附件')
  }

  const [{ uploaded }] = await db
    .select({ uploaded: count() })
    .from(attachments)
    .where(eq(attachments.engagementId, id))
  if (uploaded >= maxAttachments) {
    return fail(c, 409, 'TOO_MANY_ATTACHMENTS', '這筆合作的附件已經到上限')
  }

  // The first bytes say what the file really is; a renamed file or one sent
  // with another Content-Type stops here, before anything is stored
  const peeked = await peek(c.req.raw.body, 12).catch(() => null)
  if (!peeked) {
    return fail(c, 400, 'VALIDATION_FAILED', '檔案沒有上傳完成，請再試一次')
  }
  const { head, body, progress } = peeked
  if (!isOfType(mimeType, head)) {
    await body.cancel()
    return fail(c, 400, 'UNSUPPORTED_FILE_TYPE', '只能上傳圖片或影片')
  }

  // The key is made here, never from what the user sent
  const attachmentId = crypto.randomUUID()
  const r2Key = `engagements/${id}/${attachmentId}`

  // R2 first, then the row: a failed put leaves no row behind. A row that
  // cannot go in (the status changed meanwhile, the limit was reached, or
  // D1 failed) takes the file back out. If the Worker stops between the
  // two, the file stays in R2 with no row: nothing can reach it, and no row
  // ever points at a missing file. FixedLengthStream is how R2 takes a stream: it needs the
  // length, and a body that is not Content-Length long fails the put
  const stream = new FixedLengthStream(size)
  const [put, pipe] = await Promise.allSettled([
    c.env.ATTACHMENTS.put(r2Key, stream.readable, {
      httpMetadata: { contentType: mimeType },
    }),
    body.pipeTo(stream.writable),
  ])
  if (put.status === 'rejected' || pipe.status === 'rejected') {
    // Both wait to settle first, so nothing is still being written here
    await removeQuietly(c.env.ATTACHMENTS, r2Key)
    // The client's side: the body broke off, or was not Content-Length long.
    // Otherwise the body was read fine as far as it got, and R2 failed
    if (
      progress.broke ||
      (progress.ended && progress.bytes !== size) ||
      progress.bytes > size
    ) {
      return fail(c, 400, 'VALIDATION_FAILED', '檔案沒有上傳完成，請再試一次')
    }
    throw put.status === 'rejected'
      ? put.reason
      : (pipe as PromiseRejectedResult).reason
  }

  const result = await insertWhere(
    db,
    attachments,
    { id: attachmentId, engagementId: id, r2Key, fileName, mimeType, size },
    sql`${exists(
      db
        .select({ id: engagements.id })
        .from(engagements)
        .where(and(eq(engagements.id, id), eq(engagements.status, 'TESTING')))
    )} and (select count(*) from ${attachments} where ${attachments.engagementId} = ${id}) < ${maxAttachments}`
  ).catch(async (err) => {
    await removeQuietly(c.env.ATTACHMENTS, r2Key)
    throw err
  })

  if (result.meta.changes === 0) {
    await c.env.ATTACHMENTS.delete(r2Key)
    const latest = await findParties(db, id)
    return latest?.engagement.status === 'TESTING'
      ? fail(c, 409, 'TOO_MANY_ATTACHMENTS', '這筆合作的附件已經到上限')
      : fail(c, 409, 'INVALID_STATE', '這筆合作目前不能上傳附件')
  }

  return ok(
    c,
    { id: attachmentId, file_name: fileName, mime_type: mimeType, size },
    201
  )
}

// After a failed upload. A delete that fails too is only logged, so the
// error that matters is the one answered with; the file is left with no
// row, which nothing can reach
async function removeQuietly(bucket: R2Bucket, key: string) {
  await bucket.delete(key).catch((err) => console.error(err))
}

// X-File-Name is URL encoded so it can carry any language. Only shown and
// sent back in Content-Disposition, so it just has to be sane text
function fileNameOf(header: string | undefined) {
  if (!header) return null
  try {
    const name = decodeURIComponent(header).trim()
    return name &&
      name.length <= 255 &&
      ![...name].some((char) => char < ' ' || char === '\u007f')
      ? name
      : null
  } catch {
    return null
  }
}

// Reads at least `length` bytes off the start of a stream (fewer only if the
// stream is shorter), and gives a stream that still has every byte.
// `progress` tells afterwards how much of it was read, whether it ended,
// and whether reading failed (the client gone, the connection cut)
async function peek(stream: ReadableStream<Uint8Array>, length: number) {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let read = 0
  while (read < length) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    read += value.length
  }
  const head = new Uint8Array(read)
  chunks.reduce((offset, chunk) => {
    head.set(chunk, offset)
    return offset + chunk.length
  }, 0)

  const progress = { bytes: head.length, ended: false, broke: false }
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      if (head.length) controller.enqueue(head)
    },
    async pull(controller) {
      const chunk = await reader.read().catch((err) => {
        progress.broke = true
        throw err
      })
      if (chunk.done) {
        progress.ended = true
        controller.close()
      } else {
        progress.bytes += chunk.value.length
        controller.enqueue(chunk.value)
      }
    },
    cancel(reason) {
      return reader.cancel(reason)
    },
  })
  return { head, body, progress }
}

// Each format's signature at the start of the file
function isOfType(
  mimeType: (typeof attachmentMimeTypes)[number],
  head: Uint8Array
) {
  const bytesAt = (offset: number, bytes: number[]) =>
    bytes.every((byte, i) => head[offset + i] === byte)
  const textAt = (offset: number, text: string) =>
    bytesAt(
      offset,
      [...text].map((char) => char.charCodeAt(0))
    )

  switch (mimeType) {
    case 'image/png':
      return bytesAt(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case 'image/jpeg':
      return bytesAt(0, [0xff, 0xd8, 0xff])
    case 'image/webp':
      return textAt(0, 'RIFF') && textAt(8, 'WEBP')
    case 'video/webm':
      return bytesAt(0, [0x1a, 0x45, 0xdf, 0xa3])
    case 'video/mp4':
      return textAt(4, 'ftyp')
    // Newer files start like mp4; older ones with one of these atoms
    case 'video/quicktime':
      return ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].some((atom) =>
        textAt(4, atom)
      )
  }
}
