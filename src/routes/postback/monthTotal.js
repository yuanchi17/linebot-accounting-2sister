const { client } = require('../../utils/lineat')
const Users = require('../../services/users')
const Ledger = require('../../services/ledger')
const flexText = require('../../flexMessage/text')
const flexMonthTotal = require('../../flexMessage/monthTotal')

module.exports = async ({ event, args }) => {
  if (!Users.isAllowed(event.source.userId)) return await client.validateAndReplyMessage(event.replyToken, flexText('你不在使用名單內'))

  const [yearMonth] = args
  const monthTotalData = await Ledger.queryByMonth(yearMonth)
  return await client.validateAndReplyMessage(event.replyToken, flexMonthTotal({ monthTotalData, yearMonth }))
}
