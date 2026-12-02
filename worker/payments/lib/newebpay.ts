import { Buffer } from 'node:buffer'
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  timingSafeEqual,
} from 'node:crypto'

// NewebPay's test environment, on dev and the live site alike
// (specs/mvp-phase-5.md); the live one is core.newebpay.com
export const mpgGatewayUrl = 'https://ccore.newebpay.com/MPG/mpg_gateway'

// The fields the browser posts to the MPG gateway (manual 4.2.1). Made anew on
// every press, as TimeStamp may be at most 120 seconds off (manual p.30)
export function mpgFieldsOf(
  keys: { merchantId: string; hashKey: string; hashIv: string },
  trade: {
    merchantOrderNo: string
    amount: number
    notifyUrl: string
    returnUrl: string
    clientBackUrl: string
    now: Date
  }
) {
  // No Email: nothing about the owner is sent to NewebPay
  const tradeInfo = encryptTradeInfo(
    {
      MerchantID: keys.merchantId,
      RespondType: 'JSON',
      TimeStamp: String(Math.floor(trade.now.getTime() / 1000)),
      Version: '2.3',
      MerchantOrderNo: trade.merchantOrderNo,
      Amt: String(trade.amount),
      ItemDesc: 'TestMate 測試報酬',
      // The payment page fails after 15 minutes, so fewer payments come late
      TradeLimit: '900',
      NotifyURL: trade.notifyUrl,
      ReturnURL: trade.returnUrl,
      ClientBackURL: trade.clientBackUrl,
      // Once any method is given, the ones left out are off (manual p.33, p.39)
      CREDIT: '1',
    },
    keys.hashKey,
    keys.hashIv
  )

  return {
    MerchantID: keys.merchantId,
    TradeInfo: tradeInfo,
    TradeSha: tradeShaOf(tradeInfo, keys.hashKey, keys.hashIv),
    Version: '2.3',
  }
}

// NewebPay MPG manual 4.1.1: the request as a query string, AES-256-CBC with
// PKCS7, in lowercase hex
export function encryptTradeInfo(
  data: Record<string, string>,
  key: string,
  iv: string
) {
  const cipher = createCipheriv('aes-256-cbc', key, iv)
  return (
    cipher.update(new URLSearchParams(data).toString(), 'utf8', 'hex') +
    cipher.final('hex')
  )
}

// NewebPay MPG manual 4.1.2
export function tradeShaOf(tradeInfo: string, key: string, iv: string) {
  return createHash('sha256')
    .update(`HashKey=${key}&${tradeInfo}&HashIV=${iv}`)
    .digest('hex')
    .toUpperCase()
}

// The plaintext of a TradeInfo NewebPay sent, or null for any failure, without
// saying which. TradeSha is checked before decrypting so a forged TradeInfo never
// reaches the decipher and its padding check cannot be probed.
export function openTradeInfo(
  tradeInfo: string,
  tradeSha: string,
  key: string,
  iv: string
) {
  const expected = Buffer.from(tradeShaOf(tradeInfo, key, iv))
  const given = Buffer.from(tradeSha)

  // timingSafeEqual throws when the lengths differ
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return null
  }

  try {
    return decryptTradeInfo(tradeInfo, key, iv)
  } catch {
    return null
  }
}

function decryptTradeInfo(tradeInfo: string, key: string, iv: string) {
  // Whole 16-byte blocks of hex only: Buffer's hex decoding silently stops at
  // the first non-hex character instead of failing
  if (!/^(?:[0-9a-f]{32})+$/i.test(tradeInfo)) return null

  // Padding is removed by hand because NewebPay's own WooCommerce module pads
  // to 32-byte blocks, which Node's PKCS7 check would reject
  const decipher = createDecipheriv('aes-256-cbc', key, iv).setAutoPadding(
    false
  )
  const padded = Buffer.concat([
    decipher.update(tradeInfo, 'hex'),
    decipher.final(),
  ])

  const n = padded[padded.length - 1]
  if (n < 1 || n > 32 || n > padded.length) return null
  if (!padded.subarray(-n).every((byte) => byte === n)) return null

  return padded.subarray(0, -n).toString('utf8')
}
