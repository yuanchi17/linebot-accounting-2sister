module.exports = record => ({
  type: 'flex',
  altText: '確認刪除',
  contents: {
    type: 'bubble',
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      contents: [
        { type: 'text', text: '確定要刪除這筆嗎？', weight: 'bold', size: 'md' },
        { type: 'text', text: `${record.date} ${record.type}`, size: 'sm', color: '#666666' },
        { type: 'text', text: `${record.title} $${record.money}`, size: 'sm', wrap: true },
        ...(record.ps ? [{ type: 'text', text: record.ps, size: 'xs', color: '#888888', wrap: true }] : []),
      ],
    },
    footer: {
      type: 'box',
      layout: 'horizontal',
      spacing: 'md',
      contents: [
        {
          type: 'button',
          style: 'primary',
          color: '#C62828',
          height: 'sm',
          action: { type: 'postback', label: '確定刪除', data: JSON.stringify(['remove', record.id, 1]) },
        },
        {
          type: 'button',
          style: 'secondary',
          height: 'sm',
          action: { type: 'postback', label: '取消', data: JSON.stringify(['noop']) },
        },
      ],
    },
  },
})
