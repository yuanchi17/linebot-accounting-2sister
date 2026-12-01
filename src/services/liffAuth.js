const axios = require('axios')
const { getenv } = require('../utils/helpers')

const VERIFY_URL = 'https://api.line.me/oauth2/v2.1/verify'

/**
 * 向 LINE 驗證 LIFF 的 ID token，回傳 LINE userId（token 的 sub）
 * 驗證失敗（過期、被竄改、channel 不符）會丟出錯誤
 */
exports.verifyIdToken = async idToken => {
  const clientId = getenv('LIFF_CHANNEL_ID')
  if (!clientId) throw new Error('未設定 LIFF_CHANNEL_ID')
  const res = await axios.post(VERIFY_URL, new URLSearchParams({ id_token: idToken, client_id: clientId }).toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  if (!res.data?.sub) throw new Error('無法取得使用者')
  return res.data.sub
}
