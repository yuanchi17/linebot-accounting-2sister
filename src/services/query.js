const _ = require('lodash')
const { now, parseDateInput } = require('../utils/helpers')
const Ledger = require('./ledger')
const flexLedgerList = require('../flexMessage/ledgerList')

/**
 * 解析「查詢」指令：查詢、查詢 10/29、查詢 9月、查詢 2026/9
 * 回傳 { mode: 'month'|'date', key }，看不懂回傳 null
 */
exports.parseQuery = text => {
  const arg = _.trim(_.replace(text, /^查詢/, ''))
  const current = now()
  if (!arg) return { mode: 'month', key: current.format('YYYY.MM') }

  let m = arg.match(/^(\d{1,2})月$/)
  if (m) {
    const month = _.parseInt(m[1])
    if (month < 1 || month > 12) return null
    const year = month > current.month() + 1 ? current.year() - 1 : current.year() // 還沒到的月份視為去年
    return { mode: 'month', key: `${year}.${_.padStart(month, 2, 0)}` }
  }

  m = arg.match(/^(\d{4})[/.](\d{1,2})$/)
  if (m) {
    const month = _.parseInt(m[2])
    if (month < 1 || month > 12) return null
    return { mode: 'month', key: `${m[1]}.${_.padStart(month, 2, 0)}` }
  }

  const date = parseDateInput(arg)
  return date ? { mode: 'date', key: date } : null
}

exports.buildStatsReply = async yearMonth => {
  const monthTotalData = await Ledger.queryByMonth(yearMonth)
  return require('../flexMessage/monthTotal')({ monthTotalData, yearMonth })
}

exports.buildReply = async ({ mode, key, page = 1 }) => {
  const records = mode === 'date' ? await Ledger.queryByDate(key) : await Ledger.queryByMonth(key)
  return flexLedgerList({ query: { mode, key }, records, page })
}
