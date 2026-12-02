// The one layout every notification email uses: a header bar in the two role
// colours, the content, an optional button, and the same footer. Email clients
// ignore <style> and CSS variables, so the colours from src/theme.css are
// written inline, and the layout is tables.

export type EmailContent = {
  subject: string
  // 王小明, 好買股份有限公司, ...; left out when the email is not to one person
  recipientName?: string
  paragraphs: string[]
  // Text quoted in full, such as the reason a report was sent back
  quote?: string
  // url is absolute: the email is read outside the site
  action?: { label: string; url: string }
}

function escapeHtml(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function renderEmail(content: EmailContent) {
  const greeting = content.recipientName
    ? `${content.recipientName} 您好：`
    : '您好：'

  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f6f6f3;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f6f6f3;">
<tr><td align="center" style="padding:32px 16px;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #1e1e1c;border-radius:8px;font-family:'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif;color:#1e1e1c;font-size:16px;line-height:1.6;">
<tr>
<td width="50%" height="6" style="background-color:#14ccde;border-top-left-radius:8px;font-size:0;line-height:0;">&nbsp;</td>
<td width="50%" height="6" style="background-color:#96d962;border-top-right-radius:8px;font-size:0;line-height:0;">&nbsp;</td>
</tr>
<tr><td colspan="2" style="padding:24px 32px 0;font-size:20px;font-weight:700;">TestMate 測試咖</td></tr>
<tr><td colspan="2" style="padding:24px 32px 32px;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.4;font-weight:700;">${escapeHtml(content.subject)}</h1>
<p style="margin:0 0 16px;">${escapeHtml(greeting)}</p>
${content.paragraphs.map((paragraph) => `<p style="margin:0 0 16px;">${escapeHtml(paragraph)}</p>`).join('\n')}
${content.quote ? `<div style="margin:0 0 16px;padding:16px;background-color:#eeeeea;border-radius:8px;white-space:pre-wrap;">${escapeHtml(content.quote)}</div>` : ''}
${
  content.action
    ? `<table align="center" cellpadding="0" cellspacing="0" border="0" style="margin:8px auto 16px;"><tr><td style="background-color:#1e1e1c;border-radius:9999px;"><a href="${escapeHtml(content.action.url)}" style="display:inline-block;padding:12px 32px;color:#ffffff;font-weight:700;text-decoration:none;">${escapeHtml(content.action.label)}</a></td></tr></table>
<p style="margin:0;font-size:14px;color:#5f5e5a;text-align:center;">按鈕沒有反應時，請點<a href="${escapeHtml(content.action.url)}" style="color:#5f5e5a;">這個連結</a>開啟。</p>`
    : ''
}
</td></tr>
<tr><td colspan="2" align="center" style="padding:16px 32px 24px;border-top:1px solid #e2e2dd;font-size:14px;color:#5f5e5a;text-align:center;">這封信由系統自動寄出，請不要直接回覆。<br>© 2026 TestMate 測試咖</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  // For clients that show only plain text, and for spam filters that want both
  const text = [
    content.subject,
    '',
    greeting,
    '',
    ...content.paragraphs.flatMap((paragraph) => [paragraph, '']),
    ...(content.quote ? [content.quote, ''] : []),
    ...(content.action
      ? [`${content.action.label}：${content.action.url}`, '']
      : []),
    '——',
    '這封信由系統自動寄出，請不要直接回覆。',
    '© 2026 TestMate 測試咖',
  ].join('\n')

  return { subject: content.subject, html, text }
}
