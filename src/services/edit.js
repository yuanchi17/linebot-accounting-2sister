const _ = require('lodash')
const { parseDateInput } = require('../utils/helpers')
const Ledger = require('./ledger')

const USAGE = [
  '修改格式（可一次改多個欄位）：',
  '修改編號 20260001',
  '金額 150',
  '備註 便當',
  '',
  '也可以只改一項：修改編號 20260001 金額 150',
  '欄位：日期、標題、金額、備註、類型',
  '（請從「查詢」清單的「修改」按鈕帶入）',
].join('\n')

const formatValue = (field, value) => (field === 'money' ? `$${value ?? ''}` : value || '（空）')

/**
 * 解析「修改編號 XXXX」加上每行一個「欄位 新值」，格式不對會丟出錯誤
 * 回傳 { id, changes: [{ fieldName, field, value }] }
 */
exports.parse = text => {
  const m = _.trim(text).match(/^修改(?:編號)?\s*(\d+)([\s\S]*)$/)
  if (!m) throw new Error(USAGE)
  const lines = _.compact(_.map(_.split(m[2], '\n'), _.trim))
  if (!lines.length) throw new Error(USAGE)

  const changes = _.map(lines, line => {
    const [, fieldName, rawValue] = line.match(/^(\S+)\s*([\s\S]*)$/)
    const field = Ledger.FIELD_MAP[fieldName]
    if (!field) throw new Error(`不認得欄位「${fieldName}」\n${USAGE}`)
    return { fieldName, field, value: Ledger.normalizeValue(field, rawValue, parseDateInput) }
  })
  return { id: m[1], changes }
}

/**
 * 處理修改指令，回傳要回覆的文字
 */
exports.main = async ({ text, userName }) => {
  let parsed
  try {
    parsed = exports.parse(text)
  } catch (err) {
    return err.message
  }

  const before = await Ledger.findById(parsed.id)
  if (!before) return '找不到這筆資料，可能已被刪除'

  // 同一欄位寫了多次以最後一次為準；值沒變的不算修改
  const changed = _.filter(_.values(_.keyBy(parsed.changes, 'field')), c => before[c.field] !== c.value)
  if (!changed.length) return `「${before.title}」沒有任何變更`

  const { after } = await Ledger.update(parsed.id, _.fromPairs(_.map(changed, c => [c.field, c.value])), userName)
  const lines = _.map(changed, c => `${c.fieldName}：${formatValue(c.field, before[c.field])} → ${formatValue(c.field, after[c.field])}`)
  return `已修改「${after.title}」\n${lines.join('\n')}`
}
