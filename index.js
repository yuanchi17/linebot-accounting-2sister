require('dotenv').config()

const _ = require('lodash')
const { client } = require('./src/utils/lineat')
const { log } = require('./src/utils/helpers')
const functions = require('@google-cloud/functions-framework')

const handleEvent = async ctx => {
  const { event, req } = ctx
  const lineId = _.get(event, 'source.userId')
  if (!lineId) return
  try { // 封鎖好友會抓不到
    await client.getProfile(event.source.userId)
  } catch (err) {
    log(`無法從 LINE 取得使用者資料, lineId = ${lineId}`)
  }

  switch (event.type) {
    case 'message':
      if (event.message.type === 'text') return await require('./src/routes/messageMap')({ event, req })
      break
    case 'postback':
      return await require('./src/routes/postback')({ event, req })
    default:
      break
  }
}

functions.http('main', async (req, res) => {
  try {
    // LIFF 網頁與 API；其餘是 LINE webhook
    if (await require('./src/routes/liff')(req, res)) return

    // 其餘都是 LINE webhook，先確認請求真的來自 LINE，避免有人偽造事件
    if (!require('./src/utils/webhookSignature').isValidWebhook(req)) {
      log('WARNING', 'webhook 簽章驗證失敗')
      return res.status(401).send('invalid signature')
    }

    const ctx = { req }

    // 處理 events
    const events = _.get(req, 'body.events', [])
    await Promise.all(_.map(events, event => handleEvent({ ...ctx, event })))
    res.status(200).send('OK')
  } catch (err) {
    log('ERROR', err)
    res.status(err.status || 500).send(err.message)
  }
})
