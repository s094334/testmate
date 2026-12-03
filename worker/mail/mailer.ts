import { renderEmail, type EmailContent } from './template'

// The domain is onboarded to Cloudflare Email Service; wrangler.jsonc
// allows only this sender
const from = { email: 'noreply@testmate.xin-ping.com', name: 'TestMate 測試咖' }

// Throws when Email Service refuses the message; the error has a `code`
// such as E_RECIPIENT_SUPPRESSED. `wrangler dev` does not send: it logs the
// message and saves the text to a file
export async function sendEmail(env: Env, to: string, content: EmailContent) {
  const { subject, html, text } = renderEmail(content)
  await env.EMAIL.send({ from, to, subject, html, text })
}
