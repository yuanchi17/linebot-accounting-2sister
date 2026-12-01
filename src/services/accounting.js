const _ = require('lodash')
const { client } = require('../utils/lineat')
const { getNowDate, getDate } = require('../utils/helpers')
const Ledger = require('./ledger')
const Users = require('./users')
const flexAddItems = require('../flexMessage/addItems')
const flexText = require('../flexMessage/text')

exports.parseText = ({ textArr }) => {
  const obj = { }
  let accountDate = ''
  let type = ''
  _.each(textArr, (text, index) => {
    text = text.trim()

    // 如果第一行有日期，就依此日期為主
    if (index === 0 && /^(\d{1,2})\/(\d{1,2})$/.test(text)) {
      accountDate = getDate(text)
      return
    }

    if (_.includes(['收入', '支出'], text)) {
      type = text
      obj[type] = []
      return
    }
    if (!type) return

    text = text.split(' ')
    const item = {
      date: accountDate || getNowDate(),
      money: _.parseInt(text[1]) || 0,
      ps: text.slice(2).join(' ') || '',
      title: text[0] || '',
    }
    if (!item.money) return

    obj[type].push(item)
  })
  return { obj, accountDate }
}

/**
 * 去掉當天已經記過、內容完全相同（標題、金額、備註）的項目，避免同一則訊息重複送出
 */
exports.removeSameDatas = async (itemsObj, date) => {
  const oldDatas = await Ledger.queryByDate(date)
  if (!oldDatas.length) return

  _.each(itemsObj, (items, type) => {
    _.remove(items, item => _.some(oldDatas, old => old.title === item.title && old.money === item.money && old.ps === item.ps))
  })
}

exports.main = async ({ event, req, text }) => {
  const userId = event.source.userId
  if (!Users.isAllowed(userId)) return await client.validateAndReplyMessage(event.replyToken, flexText('你不在使用名單內'))

  const textArr = _.compact(text.split('\n'))

  const { obj: itemsObj, accountDate } = exports.parseText({ textArr })
  if (!itemsObj) return

  await exports.removeSameDatas(itemsObj, accountDate || getNowDate())

  const allItems = _.flatten(_.values(itemsObj))
  if (!allItems.length) return await client.validateAndReplyMessage(event.replyToken, flexText('這些項目可能已經記錄過，或是格式輸入錯誤(被你氣鼠XD)'))

  // 編號：年份 + 流水號，例如 20260001
  const ids = await Ledger.nextIds(allItems.length)
  _.each(allItems, (item, index) => { item.id = ids[index] })

  const items = _.flatMap(itemsObj, (items, type) => _.map(items, item => ({ ..._.pick(item, ['id', 'date', 'title', 'money', 'ps']), type })))

  await Ledger.add(items, Users.getName(userId))

  return await client.validateAndReplyMessage(event.replyToken, flexAddItems(itemsObj))
}
