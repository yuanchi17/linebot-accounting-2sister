const _ = require('lodash')

const PAGE_SIZE = 10

// undefined、null 一律顯示空字串，避免出現「undefined」
const text = value => _.toString(value)

const recordBox = record => {
  const isIncome = record.type === '收入'
  return {
    type: 'box',
    layout: 'vertical',
    spacing: 'xs',
    contents: _.compact([
      {
        type: 'box',
        layout: 'horizontal',
        contents: [
          { type: 'text', text: `${text(record.date).slice(5).replace('.', '/')} ${text(record.title)}`, size: 'sm', wrap: true, flex: 5 },
          { type: 'text', text: `${isIncome ? '+' : '-'}$${record.money}`, size: 'sm', align: 'end', flex: 2, color: isIncome ? '#2E7D32' : '#C62828' },
        ],
      },
      record.ps ? { type: 'text', text: record.ps, size: 'xs', color: '#888888', wrap: true } : null,
      {
        type: 'box',
        layout: 'horizontal',
        spacing: 'lg',
        contents: [
          {
            type: 'text',
            text: '修改',
            size: 'xs',
            color: '#1976D2',
            flex: 0,
            action: {
              type: 'postback',
              label: '修改',
              data: JSON.stringify(['noop']),
              inputOption: 'openKeyboard',
              // 把這筆的現有內容帶入，使用者直接改要改的欄位再送出
              fillInText: `修改編號 ${text(record.id)}\n標題 ${text(record.title)}\n金額 ${text(record.money)}\n備註 ${text(record.ps)}\n日期 ${text(record.date).replace(/\./g, '/')}`,
            },
          },
          {
            type: 'text',
            text: '刪除',
            size: 'xs',
            color: '#C62828',
            flex: 0,
            action: { type: 'postback', label: '刪除', data: JSON.stringify(['remove', record.id]) },
          },
        ],
      },
      { type: 'separator', margin: 'sm' },
    ]),
  }
}

/**
 * @param {object} query { mode: 'month'|'date', key: '2026.10' | '2026.10.29' }
 * @param {object[]} records 符合條件的全部資料（已排序）
 * @param {number} page 從 1 開始
 */
module.exports = ({ query, records, page }) => {
  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE))
  page = Math.min(Math.max(1, page), totalPages)
  const pageRecords = records.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const income = _.sumBy(_.filter(records, ['type', '收入']), 'money') || 0
  const spend = _.sumBy(_.filter(records, ['type', '支出']), 'money') || 0

  const pageButton = (label, targetPage) => ({
    type: 'button',
    style: 'secondary',
    height: 'sm',
    action: { type: 'postback', label, data: JSON.stringify(['query', { ...query, page: targetPage }]) },
  })
  const row = buttons => (buttons.length ? { type: 'box', layout: 'horizontal', spacing: 'sm', contents: buttons } : null)
  // 第一排：統計（只有月份查詢有）在左、怎麼查詢在右；第二排：翻頁
  const footerButtons = _.compact([
    row(_.compact([
      query.mode === 'month' ? {
        type: 'button',
        style: 'primary',
        height: 'sm',
        action: { type: 'postback', label: `${_.parseInt(query.key.split('.')[1])}月統計`, data: JSON.stringify(['monthTotal', query.key]) },
      } : null,
      {
        type: 'button',
        style: 'secondary',
        height: 'sm',
        action: { type: 'postback', label: '怎麼查詢', data: JSON.stringify(['howToQuery']) },
      },
    ])),
    row(_.compact([
      page > 1 ? pageButton('上一頁', page - 1) : null,
      page < totalPages ? pageButton('下一頁', page + 1) : null,
    ])),
  ])

  return {
    type: 'flex',
    altText: `查詢 ${query.key}`,
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'md',
        contents: [
          { type: 'text', text: `查詢 ${query.key}（第 ${page}/${totalPages} 頁，共 ${records.length} 筆）`, size: 'sm', wrap: true },
          { type: 'text', text: `收入：$${income}  支出：$${spend}`, weight: 'bold', size: 'sm', wrap: true },
          { type: 'separator' },
          ...(pageRecords.length ? _.map(pageRecords, recordBox) : [{ type: 'text', text: '沒有資料', size: 'sm', color: '#888888' }]),
        ],
      },
      ...(footerButtons.length ? {
        footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: footerButtons },
      } : {}),
    },
  }
}
