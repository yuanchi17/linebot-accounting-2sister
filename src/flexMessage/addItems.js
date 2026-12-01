const _ = require('lodash')
const dayjs = require('dayjs')
const { liffUrl } = require('../utils/liff')

module.exports = accountItems => {
  const spendItems = accountItems['支出'] || []
  const incomeItems = accountItems['收入'] || []
  const accountItem = {
    date: spendItems[0]?.date || incomeItems[0]?.date,
    id: spendItems[0]?.id || incomeItems[0]?.id,
  }
  // 有設定 LIFF 就開頁面，否則用舊的 postback 流程
  const month = dayjs(accountItem.date).format('YYYY.MM')
  const statsUrl = liffUrl({ tab: 'stats', month })
  const listUrl = liffUrl({ tab: 'list', month })

  return {
    altText: `記帳 - ${accountItem.date}`,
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
                text: `記帳 - ${accountItem.date}`,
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
                text: `收入：$${_.sumBy(incomeItems, 'money') || 0}`,
                weight: 'bold',
                size: 'md',
              },
              {
                type: 'text',
                text: `支出：$${_.sumBy(spendItems, 'money') || 0}`,
                weight: 'bold',
                size: 'md',
              },
            ],
          },
          {
            type: 'separator',
          },
          {
            type: 'box',
            layout: 'vertical',
            margin: 'lg',
            spacing: 'sm',
            contents: _.map(accountItems, (items, type) => ({
              type: 'box',
              layout: 'horizontal',
              spacing: 'sm',
              alignItems: 'flex-start',
              contents: [
                {
                  type: 'text',
                  text: type,
                  color: '#aaaaaa',
                  size: 'sm',
                  flex: 0,
                },
                {
                  type: 'box',
                  layout: 'vertical',
                  margin: 'lg',
                  spacing: 'sm',
                  flex: 1,
                  contents: _.map(items, item => {
                    return {
                      type: 'text',
                      text: `${item?.title} ${item?.money}`,
                      wrap: true,
                      color: '#666666',
                      size: 'sm',
                      flex: 5,
                    }
                  }),
                },
              ],
            })),
          },
          {
            type: 'separator',
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          {
            type: 'box',
            layout: 'horizontal',
            spacing: 'sm',
            contents: [
              {
                type: 'button',
                style: 'primary',
                height: 'sm',
                action: statsUrl
                  ? { type: 'uri', label: `${dayjs(accountItem.date).month() + 1}月統計`, uri: statsUrl }
                  : {
                    type: 'postback',
                    label: `${dayjs(accountItem.date).month() + 1}月統計`,
                    data: JSON.stringify(['monthTotal', dayjs(accountItem.date).format('YYYY.MM')]),
                  },
              },
              {
                type: 'button',
                style: 'primary',
                color: '#ffdd00',
                height: 'sm',
                action: listUrl
                  ? { type: 'uri', label: '查詢', uri: listUrl }
                  : {
                    type: 'postback',
                    label: '查詢',
                    data: JSON.stringify(['query', { mode: 'month', key: dayjs(accountItem.date).format('YYYY.MM'), page: 1 }]),
                  },
              },
            ],
          },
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
