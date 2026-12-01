const { client } = require('../../utils/lineat')
const flexText = require('../../flexMessage/text')

const TEXT = [
  '【怎麼查詢】',
  '直接輸入：',
  '查詢　→ 看本月全部記帳',
  '查詢 10/29　→ 看某一天',
  '查詢 9月　→ 看某個月',
  '查詢 2026/9　→ 看某年某月',
  '',
  '【看統計】',
  '統計　→ 本月收入、支出、各項目比例',
  '統計 9月　→ 看某個月',
  '',
  '【修改或刪除】',
  '在查詢的清單上，按每一筆下面的「修改」或「刪除」。',
  '按「修改」後，輸入框會出現這一筆的內容，改掉要改的地方再送出就好。',
].join('\n')

module.exports = async ({ event }) => await client.validateAndReplyMessage(event.replyToken, flexText(TEXT))
