const { validateSignature } = require('@line/bot-sdk')
const { getenv } = require('./helpers')

/**
 * 驗證 webhook 請求真的來自 LINE：用 Channel secret 對「原始請求內容」算 HMAC-SHA256，
 * 和 X-Line-Signature 比對。沒有設定 secret、沒有標頭、沒有原始內容一律視為不合法。
 * @param {object} req 需要有 headers 與 rawBody（Cloud Functions 框架會提供）
 */
exports.isValidWebhook = req => {
  const secret = getenv('LINE_CHANNEL_SECRET')
  const signature = req.headers?.['x-line-signature']
  const rawBody = req.rawBody
  if (!secret || !signature || !rawBody) return false
  try {
    return validateSignature(rawBody, secret, signature)
  } catch (err) {
    return false // 簽章長度不對等格式錯誤會丟出例外
  }
}
