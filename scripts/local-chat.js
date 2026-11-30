/**
 * 本機模擬聊天，不經過 LINE（不需要 ngrok）。Google 試算表仍是真的讀寫，建議用測試用的試算表。
 *
 *   yarn chat
 *
 * 輸入訊息後，按「空白行」送出（所以可以輸入多行記帳內容）。
 * 模擬按鈕：輸入 `postback ["query",{"mode":"month","key":"2026.11","page":1}]`
 * 離開：Ctrl+C
 */
require('dotenv').config()

const readline = require('readline')
const _ = require('lodash')
const { client } = require('../src/utils/lineat')

const USER_ID = process.env.CHAT_USER_ID || _.first(_.split(_.first(_.split(process.env.USERS || '', ',')), ':')) || 'local-user'

// 不呼叫 LINE，改成印出回覆內容
client.validateAndReplyMessage = async (replyToken, msgs) => {
  _.each(_.castArray(msgs), msg => {
    console.log('\n──── 機器人回覆 ────')
    console.log(`(${msg.type}) ${msg.altText || ''}`)
    console.log(JSON.stringify(msg.type === 'flex' ? extractTexts(msg.contents) : msg, null, 1))
    if (msg.type === 'flex') console.log('\n[完整 Flex JSON 可貼到 https://developers.line.biz/flex-simulator/ ]\n' + JSON.stringify(msg.contents))
  })
}
client.replyMessage = async ({ messages }) => client.validateAndReplyMessage('', messages)

// 把 flex 裡所有文字、按鈕依序取出，方便在終端機閱讀
const extractTexts = node => {
  const out = []
  const walk = n => {
    if (_.isArray(n)) return _.each(n, walk)
    if (!_.isObject(n)) return
    if (n.type === 'text') out.push(n.action ? `${n.text}  ⟵ 按鈕` : n.text)
    if (n.type === 'button') out.push(`[按鈕] ${n.action.label}  → ${JSON.stringify(n.action.data || n.action.text)}`)
    _.each(n, (v, k) => { if (k !== 'action') walk(v) })
  }
  walk(node)
  return out
}

const handle = async text => {
  const event = { type: 'message', replyToken: 'local', source: { userId: USER_ID }, message: { type: 'text', text } }
  const m = text.match(/^postback\s+([\s\S]+)$/)
  try {
    if (m) {
      await require('../src/routes/postback')({ event: { type: 'postback', replyToken: 'local', source: { userId: USER_ID }, postback: { data: m[1] } }, req: {} })
    } else {
      await require('../src/routes/messageMap')({ event, req: {} })
    }
  } catch (err) {
    console.error('錯誤：', err.message)
  }
}

console.log(`本機聊天（使用者：${USER_ID}）。輸入訊息後以空白行送出。`)
const rl = readline.createInterface({ input: process.stdin })
let buffer = []
rl.on('line', async line => {
  if (line.trim() !== '') return buffer.push(line)
  const text = buffer.join('\n')
  buffer = []
  if (text) await handle(text)
})
