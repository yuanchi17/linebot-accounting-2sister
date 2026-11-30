const _ = require('lodash')

const MAX_ITEMS = 10
const OTHER = '其他'

/**
 * 同標題金額相加，由大到小排序；超過 maxItems 時，前 maxItems-1 名之外合併成「其他」
 */
exports.summarize = (records, type, maxItems = MAX_ITEMS) => {
  const rows = _.filter(records, ['type', type])
  const total = _.sumBy(rows, 'money') || 0
  const sorted = _.orderBy(
    _.map(_.groupBy(rows, 'title'), (list, title) => ({ title, money: _.sumBy(list, 'money') })),
    ['money', 'title'],
    ['desc', 'asc']
  )
  let items = sorted
  if (sorted.length > maxItems) {
    const rest = sorted.slice(maxItems - 1)
    items = [...sorted.slice(0, maxItems - 1), { title: OTHER, money: _.sumBy(rest, 'money') }]
  }
  return { total, items: _.map(items, item => ({ ...item, percent: total ? Math.round(item.money / total * 1000) / 10 : 0 })) }
}

exports.monthStats = records => ({
  income: exports.summarize(records, '收入'),
  spend: exports.summarize(records, '支出'),
})
