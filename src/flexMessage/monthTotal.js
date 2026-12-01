const _ = require('lodash')
const { monthStats } = require('../services/stats')

module.exports = ({ monthTotalData, yearMonth }) => {
  const { income, spend } = monthStats(monthTotalData)

  const section = (label, data, color) => [
    { type: 'separator' },
    { type: 'text', text: `${label}明細  共 $${data.total}`, weight: 'bold', size: 'sm', color },
    ...(data.items.length
      ? _.map(data.items, item => ({
        type: 'box',
        layout: 'horizontal',
        contents: [
          { type: 'text', text: item.title, size: 'sm', wrap: true, flex: 4 },
          { type: 'text', text: `$${item.money}`, size: 'sm', align: 'end', flex: 3 },
          { type: 'text', text: `${item.percent}%`, size: 'sm', align: 'end', flex: 2, color: '#888888' },
        ],
      }))
      : [{ type: 'text', text: '沒有資料', size: 'sm', color: '#888888' }]),
  ]

  return {
    altText: `${_.parseInt(_.split(yearMonth, '.')[1])}月統計 - ${yearMonth}`,
    type: 'flex',
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'md',
        contents: [
          {
            type: 'box',
            layout: 'vertical',
            contents: [
              {
                type: 'text',
                text: `${_.parseInt(_.split(yearMonth, '.')[1])}月統計 - ${yearMonth}`,
                size: 'sm',
              },
            ],
          },
          {
            layout: 'vertical',
            spacing: 'sm',
            type: 'box',
            contents: [
              {
                type: 'text',
                text: `收入：$${income.total}`,
                weight: 'bold',
                size: 'md',
              },
              {
                type: 'text',
                text: `支出：$${spend.total}`,
                weight: 'bold',
                size: 'md',
              },
              {
                type: 'text',
                text: `結餘：$${income.total - spend.total}`,
                weight: 'bold',
                size: 'md',
              },
            ],
          },
          ...section('支出', spend, '#C62828'),
          ...section('收入', income, '#2E7D32'),
        ],
      },
      footer: {
        type: 'box',
        layout: 'horizontal',
        spacing: 'md',
        contents: [
          {
            type: 'button',
            style: 'secondary',
            height: 'sm',
            action: {
              type: 'message',
              label: '使用說明',
              text: '二姐記帳使用說明',
            },
          },
        ],
      },
    },
  }
}
