const _ = require('lodash')
const Sheets = require('./sheets')
const { getenv, now, log, errToPlainObj, isValidDate } = require('../utils/helpers')

const LEDGER_HEADERS = ['id', 'date', 'type', 'title', 'money', 'ps', '記錄者', '建立時間', '最後修改時間']
const LOG_HEADERS = ['時間', '操作', '操作者', 'id', '修改前', '修改後']

// 使用者看到的欄位名稱對應到帳本欄位
const FIELD_MAP = { 日期: 'date', 標題: 'title', 金額: 'money', 備註: 'ps', 類型: 'type' }

exports.LEDGER_HEADERS = LEDGER_HEADERS
exports.LOG_HEADERS = LOG_HEADERS
exports.FIELD_MAP = FIELD_MAP

const ledgerName = () => getenv('SHEET_LEDGER', '帳本')
const logName = () => getenv('SHEET_LOG', '異動紀錄')
const timestamp = () => now().format('YYYY/MM/DD HH:mm:ss')

const toRow = record => _.map(LEDGER_HEADERS, key => _.get(record, key, ''))

// 以標題名稱對欄位，之後在中間插欄也不會錯位
const toRecords = values => {
  const [headers = [], ...rows] = values
  return _.compact(_.map(rows, (row, index) => {
    const record = _.zipObject(headers, row)
    if (!record.id) return null
    return {
      ...record,
      id: _.toString(record.id),
      money: _.parseInt(_.replace(record.money, /[,$\s]/g, '')) || 0,
      rowNumber: index + 2, // 第 1 列是標題
    }
  }))
}

exports.getAll = async () => toRecords(await Sheets.getValues(ledgerName()))

// id 是數字字串，位數相同才能直接比大小
const compareId = (a, b) => (a.length - b.length) || (a < b ? -1 : a > b ? 1 : 0)

const sortNewestFirst = records => [...records].sort((a, b) => {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  return compareId(b.id, a.id)
})

exports.queryByDate = async date => sortNewestFirst(_.filter(await exports.getAll(), ['date', date]))

// yearMonth: 2026.10
exports.queryByMonth = async yearMonth => sortNewestFirst(_.filter(await exports.getAll(), r => _.startsWith(r.date, `${yearMonth}.`)))

exports.findById = async id => _.find(await exports.getAll(), ['id', _.toString(id)])

/**
 * 新增多筆，items: [{ id, date, type, title, money, ps }]
 */
exports.add = async (items, userName) => {
  const time = timestamp()
  await Sheets.appendRows(ledgerName(), _.map(items, item => toRow({
    ...item,
    記錄者: userName,
    建立時間: time,
    最後修改時間: time,
  })))
}

const writeLog = async (action, userName, id, before, after) => {
  try {
    await Sheets.appendRows(logName(), [[
      timestamp(),
      action,
      userName,
      id,
      before ? JSON.stringify(_.pick(before, LEDGER_HEADERS)) : '',
      after ? JSON.stringify(_.pick(after, LEDGER_HEADERS)) : '',
    ]])
  } catch (err) {
    // 紀錄失敗不應該擋住使用者的操作
    log('ERROR', '寫入異動紀錄失敗', errToPlainObj(err))
  }
}

/**
 * 修改單一欄位，field 是帳本欄位（date/title/money/ps/type），回傳 { before, after }
 */
exports.update = async (id, field, value, userName) => {
  const before = await exports.findById(id)
  if (!before) throw new Error('找不到這筆資料，可能已被刪除')
  const after = { ...before, [field]: value, 最後修改時間: timestamp() }
  await Sheets.updateRow(ledgerName(), before.rowNumber, toRow(after))
  await writeLog('修改', userName, id, before, after)
  return { before, after }
}

/**
 * 刪除一筆，回傳被刪除的資料
 */
exports.remove = async (id, userName) => {
  const before = await exports.findById(id)
  if (!before) throw new Error('找不到這筆資料，可能已被刪除')
  await Sheets.deleteRow(ledgerName(), before.rowNumber)
  await writeLog('刪除', userName, id, before, null)
  return before
}

/**
 * 檢查並轉換使用者輸入的新值，不合法會丟出錯誤
 */
exports.normalizeValue = (field, value, parseDateInput) => {
  value = _.trim(value)
  switch (field) {
    case 'date': {
      const date = parseDateInput(value)
      if (!date || !isValidDate(date)) throw new Error('日期格式不正確，請輸入 10/29 或 2026/10/29')
      return date
    }
    case 'money': {
      if (!/^\d+$/.test(value) || !_.parseInt(value)) throw new Error('金額請輸入大於 0 的整數')
      return _.parseInt(value)
    }
    case 'type':
      if (!_.includes(['收入', '支出'], value)) throw new Error('類型只能是「收入」或「支出」')
      return value
    case 'title':
      if (!value) throw new Error('標題不能是空的')
      return value
    default: // ps 可以清空
      return value
  }
}
