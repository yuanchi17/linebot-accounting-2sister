const _ = require('lodash')
const { parseDateInput } = require('../utils/helpers')
const Ledger = require('./ledger')

const USAGE = '修改格式：修改 ID 欄位 新值\n例如：修改 179216274201 金額 150\n欄位：日期、標題、金額、備註、類型\n（ID 請從「查詢」清單的「修改」按鈕帶入）'

const formatValue = (field, value) => (field === 'money' ? `$${value}` : value || '（空）')

/**
 * 處理「修改 ID 欄位 新值」，回傳要回覆的文字
 */
exports.main = async ({ text, userName }) => {
  const m = _.trim(text).match(/^修改\s+(\d+)\s+(\S+)\s*([\s\S]*)$/)
  if (!m) return USAGE
  const [, id, fieldName, rawValue] = m
  const field = Ledger.FIELD_MAP[fieldName]
  if (!field) return `不認得欄位「${fieldName}」\n${USAGE}`

  let value
  try {
    value = Ledger.normalizeValue(field, rawValue, parseDateInput)
  } catch (err) {
    return err.message
  }

  const { before, after } = await Ledger.update(id, field, value, userName)
  return `已修改「${after.title}」\n${fieldName}：${formatValue(field, before[field])} → ${formatValue(field, after[field])}`
}
