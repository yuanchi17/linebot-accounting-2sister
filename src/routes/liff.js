const fs = require('fs')
const path = require('path')
const { getenv, log, errToPlainObj } = require('../utils/helpers')
const LiffApi = require('../services/liffApi')

let html = ''
const page = () => {
  if (!html) html = fs.readFileSync(path.join(__dirname, '../../public/index.html'), 'utf8')
  // LIFF ID 只可能有英數字與連字號，避免被拿去注入
  return html.replace('__LIFF_ID__', getenv('LIFF_ID', '').replace(/[^\w-]/g, ''))
}

const bearer = req => (req.headers.authorization || '').replace(/^Bearer\s+/i, '')

/**
 * LIFF 網頁（GET /liff）與 API（/api/*），已處理回傳 true，不是這類請求回傳 false 交給 webhook 處理
 * 路徑只比對結尾，Cloud Functions 前面多一段函式名稱也能用
 */
module.exports = async (req, res) => {
  const api = req.path.match(/(\/api\/.*)$/)
  if (api) {
    try {
      const { status, body } = await LiffApi.handle({
        method: req.method,
        route: api[1],
        query: req.query || {},
        body: req.body,
        token: bearer(req),
      })
      res.status(status).json(body)
    } catch (err) {
      log('ERROR', errToPlainObj(err))
      res.status(500).json({ error: '系統錯誤，請稍後再試' })
    }
    return true
  }

  if (req.method === 'GET' && /\/liff\/?$/.test(req.path)) {
    res.set('Cache-Control', 'no-store').type('html').send(page())
    return true
  }
  return false
}
