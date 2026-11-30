import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, max } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { createDb } from '../db'
import {
  attachments,
  reportSubmissionAttachments,
  reportSubmissions,
} from '../db/schema'
import { findParties, sideOf } from '../engagements/lib/parties'
import { requireAuth, type AuthEnv } from '../http/auth'
import { fail } from '../http/response'

export const getAttachmentRoute = createRoute({
  method: 'get',
  path: '/attachments/{id}',
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '附件 id 格式錯誤' }) }),
  },
  responses: {
    200: {
      description:
        "檔案本身；Content-Type 為原始格式，Content-Disposition: inline; filename*=UTF-8''…",
    },
    206: {
      description: '帶 Range 時的部分內容，並帶 Content-Range',
    },
    400: { description: 'VALIDATION_FAILED（id 不是 UUID）' },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是這筆合作的負責人或測試人員；負責人讀取的附件不在最近一次送出的報告裡）',
    },
    404: { description: 'NOT_FOUND（附件不存在）' },
    416: { description: 'Range 超出檔案範圍，沒有 body' },
  },
})

const latest = alias(reportSubmissions, 'latest')

export const getAttachment: RouteHandler<
  typeof getAttachmentRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')
  const db = createDb(c.env)

  const [attachment] = await db
    .select()
    .from(attachments)
    .where(eq(attachments.id, id))
  if (!attachment) {
    return fail(c, 404, 'NOT_FOUND', '找不到這個附件')
  }

  const parties = await findParties(db, attachment.engagementId)
  const side = parties && sideOf(parties, c.get('user').id)
  if (!side) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  // The owner sees what was sent, never the draft: only a file in the
  // latest submission
  if (side === 'owner') {
    const [shown] = await db
      .select({ id: reportSubmissionAttachments.attachmentId })
      .from(reportSubmissionAttachments)
      .innerJoin(
        reportSubmissions,
        eq(reportSubmissions.id, reportSubmissionAttachments.submissionId)
      )
      .where(
        and(
          eq(reportSubmissionAttachments.attachmentId, id),
          eq(
            reportSubmissions.no,
            db
              .select({ no: max(latest.no) })
              .from(latest)
              .where(eq(latest.reportId, reportSubmissions.reportId))
          )
        )
      )
    if (!shown) {
      return fail(c, 403, 'FORBIDDEN', '沒有權限')
    }
  }

  const range = rangeOf(c.req.header('Range'), attachment.size)
  if (range === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${attachment.size}` },
    })
  }

  const object = await c.env.ATTACHMENTS.get(
    attachment.r2Key,
    range ? { range } : undefined
  )
  if (!object) {
    return fail(c, 404, 'NOT_FOUND', '找不到這個附件')
  }

  const length = range?.length ?? attachment.size
  return new Response(object.body, {
    status: range ? 206 : 200,
    headers: {
      'Content-Type': attachment.mimeType,
      'Content-Length': String(length),
      ...(range && {
        'Content-Range': `bytes ${range.offset}-${range.offset + length - 1}/${attachment.size}`,
      }),
      'Accept-Ranges': 'bytes',
      // filename* takes UTF-8; encodeURIComponent leaves ' ( ) * as they are
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(
        attachment.fileName
      ).replace(
        /['()*]/g,
        (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
      )}`,
      // Never read as anything but its own type, never kept by the browser
      // or a shared cache: an unreleased product's screens stay private
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}

// One range of bytes=start-end, bytes=start- or bytes=-suffix. Anything else
// (several ranges, another unit, a malformed header) is ignored and the
// whole file is sent, as HTTP allows
function rangeOf(header: string | undefined, size: number) {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/)
  if (!match || (!match[1] && !match[2])) return null

  if (!match[1]) {
    const suffix = Number(match[2])
    if (suffix === 0) return 'unsatisfiable'
    const offset = Math.max(0, size - suffix)
    return { offset, length: size - offset }
  }

  const start = Number(match[1])
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  if (start >= size || end < start) return 'unsatisfiable'
  return { offset: start, length: end - start + 1 }
}
