/**
 * 「開啟頁面」的按鈕訊息，用於查詢、統計指令
 */
module.exports = ({ title, label, url }) => ({
  type: 'flex',
  altText: title,
  contents: {
    type: 'bubble',
    body: {
      type: 'box',
      layout: 'vertical',
      contents: [{ type: 'text', text: title, weight: 'bold', size: 'md', wrap: true }],
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      contents: [{
        type: 'button',
        style: 'primary',
        color: '#ffdd00',
        height: 'sm',
        action: { type: 'uri', label, uri: url },
      }],
    },
  },
})
