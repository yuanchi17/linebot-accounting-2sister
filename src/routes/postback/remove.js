const { client } = require('../../utils/lineat')
const Users = require('../../services/users')
const Ledger = require('../../services/ledger')
const flexText = require('../../flexMessage/text')
const flexRemoveConfirm = require('../../flexMessage/removeConfirm')

/**
 * args: [id] 先詢問確認；[id, 1] 確認後才真的刪除
 */
module.exports = async ({ event, args }) => {
  const userId = event.source.userId
  if (!Users.isAllowed(userId)) return await client.validateAndReplyMessage(event.replyToken, flexText('你不在使用名單內'))

  const [id, confirmed] = args
  if (!confirmed) {
    const record = await Ledger.findById(id)
    if (!record) return await client.validateAndReplyMessage(event.replyToken, flexText('找不到這筆資料，可能已被刪除'))
    return await client.validateAndReplyMessage(event.replyToken, flexRemoveConfirm(record))
  }

  const removed = await Ledger.remove(id, Users.getName(userId))
  return await client.validateAndReplyMessage(event.replyToken, flexText(`已刪除：${removed.date} ${removed.title} $${removed.money}`))
}
