const { getenv } = require('./helpers')

/**
 * 開啟 LIFF 頁面的網址；沒有設定 LIFF_ID 時回傳空字串，呼叫端要退回舊的 Flex 流程
 * @param {object} options { tab: 'list'|'stats', month: '2026.11' }
 */
exports.liffUrl = ({ tab, month } = {}) => {
  const id = getenv('LIFF_ID')
  if (!id) return ''
  const params = new URLSearchParams()
  if (tab) params.set('tab', tab)
  if (month) params.set('month', month)
  const query = params.toString()
  return `https://liff.line.me/${id}${query ? `?${query}` : ''}`
}
