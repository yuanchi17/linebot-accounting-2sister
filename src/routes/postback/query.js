const { client } = require('../../utils/lineat')
const Users = require('../../services/users')
const QueryService = require('../../services/query')
const flexText = require('../../flexMessage/text')

module.exports = async ({ event, args }) => {
  if (!Users.isAllowed(event.source.userId)) return await client.validateAndReplyMessage(event.replyToken, flexText('你不在使用名單內'))
  const [query] = args
  return await client.validateAndReplyMessage(event.replyToken, await QueryService.buildReply(query))
}
