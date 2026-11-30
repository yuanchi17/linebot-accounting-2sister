const _ = require('lodash')
const axios = require('axios')
const { GoogleAuth } = require('google-auth-library')
const { getenv } = require('../utils/helpers')

const BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets'
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/spreadsheets'] })

const spreadsheetId = () => {
  const id = getenv('SPREADSHEET_ID')
  if (!id) throw new Error('未設定 SPREADSHEET_ID')
  return id
}

const request = async (method, path, { params, data } = {}) => {
  const token = await auth.getAccessToken()
  const res = await axios({
    method,
    url: `${BASE_URL}/${spreadsheetId()}${path}`,
    headers: { Authorization: `Bearer ${token}` },
    params,
    data,
  })
  return res.data
}

// A1 表示法的分頁名稱要用單引號包起來
const range = (sheetName, a1) => `'${sheetName}'!${a1}`

/**
 * 讀取整個分頁，回傳二維陣列（第一列是標題）
 */
exports.getValues = async (sheetName, a1 = 'A:Z') => {
  const data = await request('get', `/values/${encodeURIComponent(range(sheetName, a1))}`, {
    params: { valueRenderOption: 'FORMATTED_VALUE' },
  })
  return data.values || []
}

/**
 * 在分頁最後新增多列，使用 RAW 避免 2026.10.16 之類的文字被轉成日期
 */
exports.appendRows = async (sheetName, rows) => {
  if (!rows.length) return
  await request('post', `/values/${encodeURIComponent(range(sheetName, 'A:A'))}:append`, {
    params: { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' },
    data: { values: rows },
  })
}

/**
 * 覆寫指定列的資料，rowNumber 從 1 開始（含標題列）
 */
exports.updateRow = async (sheetName, rowNumber, row) => {
  await request('put', `/values/${encodeURIComponent(range(sheetName, `A${rowNumber}`))}`, {
    params: { valueInputOption: 'RAW' },
    data: { values: [row] },
  })
}

/**
 * 取得分頁的 sheetId（刪除列需要）；null 代表分頁不存在
 */
exports.getSheetId = async sheetName => {
  const data = await request('get', '', { params: { fields: 'sheets.properties(sheetId,title)' } })
  const sheet = _.find(data.sheets, s => s.properties.title === sheetName)
  return sheet ? sheet.properties.sheetId : null
}

exports.addSheet = async sheetName => {
  await request('post', ':batchUpdate', {
    data: { requests: [{ addSheet: { properties: { title: sheetName } } }] },
  })
}

/**
 * 刪除指定列，rowNumber 從 1 開始（含標題列）
 */
exports.deleteRow = async (sheetName, rowNumber) => {
  const sheetId = await exports.getSheetId(sheetName)
  if (sheetId === null) throw new Error(`找不到分頁：${sheetName}`)
  await request('post', ':batchUpdate', {
    data: {
      requests: [{
        deleteDimension: {
          range: { sheetId, dimension: 'ROWS', startIndex: rowNumber - 1, endIndex: rowNumber },
        },
      }],
    },
  })
}
