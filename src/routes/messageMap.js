const _ = require('lodash')
const { client } = require('../utils/lineat')
const { log } = require('../utils/helpers')
const AccountingService = require('../services/accounting')
const QueryService = require('../services/query')
const EditService = require('../services/edit')
const Users = require('../services/users')
const flexText = require('../flexMessage/text')
const flexLiffOpen = require('../flexMessage/liffOpen')
const { liffUrl } = require('../utils/liff')

/**
 * 關鍵字處理的函式，訊息必須完全相同才處理
 */
const keywordHandlers = {}

keywordHandlers['/lineId'] = require('../services/lineId')

const reply = (event, msg) => client.validateAndReplyMessage(event.replyToken, msg)

module.exports = async ({ event, req }) => {
  const text = _.trim(event.message.text)
  if (keywordHandlers[text]) return await keywordHandlers[text]({ event, req })

  if (text === '二姐記帳使用說明') return await reply(event, require('../flexMessage/intro')())

  const userId = event.source.userId

  if (/^(查詢|統計)/.test(text) || /^修改/.test(text)) {
    if (!Users.isAllowed(userId)) return await reply(event, flexText('你不在使用名單內'))
    try {
      if (/^統計/.test(text)) {
        const query = QueryService.parseQuery(text.replace(/^統計/, '查詢'))
        if (!query || query.mode !== 'month') return await reply(event, flexText('統計格式：統計、統計 9月、統計 2026/9'))
        const url = liffUrl({ tab: 'stats', month: query.key })
        if (url) return await reply(event, flexLiffOpen({ title: `${_.parseInt(query.key.split('.')[1])}月統計`, label: '開啟統計頁面', url }))
        return await reply(event, await QueryService.buildStatsReply(query.key))
      }
      if (/^查詢/.test(text)) {
        const query = QueryService.parseQuery(text)
        if (!query) return await reply(event, flexText('查詢格式：查詢、查詢 10/29、查詢 9月、查詢 2026/9'))
        // 月份查詢改開 LIFF 頁面；單日查詢頁面沒有，仍用清單訊息
        const url = query.mode === 'month' ? liffUrl({ tab: 'list', month: query.key }) : ''
        if (url) return await reply(event, flexLiffOpen({ title: `${_.parseInt(query.key.split('.')[1])}月明細`, label: '開啟查詢頁面', url }))
        return await reply(event, await QueryService.buildReply(query))
      }
      return await reply(event, flexText(await EditService.main({ text, userName: Users.getName(userId) })))
    } catch (err) {
      log('ERROR', err)
      return await reply(event, flexText(`操作失敗：${err.message}`))
    }
  }

  if (_.includes(text, '支出') || _.includes(text, '收入')) return await AccountingService.main({ event, req, text })
}
