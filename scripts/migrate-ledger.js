/**
 * 把「表單回應 1」整理成乾淨的「帳本」分頁
 *
 * 用法（預設只試跑，不寫入）：
 *   node scripts/migrate-ledger.js            試跑，輸出報告到 migration-report.csv
 *   node scripts/migrate-ledger.js --apply    寫入「帳本」與「異動紀錄」分頁
 *
 * 規則：某列的 coverId 等於另一列的 id，代表該列取代那一列，被取代的舊列視為作廢
 */
require('dotenv').config()

const fs = require('fs')
const _ = require('lodash')
const Sheets = require('../src/services/sheets')
const Ledger = require('../src/services/ledger')
const { getenv, isValidDate } = require('../src/utils/helpers')

const apply = process.argv.includes('--apply')
const REPORT_FILE = 'migration-report.csv'

const rawName = getenv('SHEET_RAW', '表單回應 1')
const ledgerName = getenv('SHEET_LEDGER', '帳本')
const logName = getenv('SHEET_LOG', '異動紀錄')

const csvCell = value => `"${_.replace(_.toString(value), /"/g, '""')}"`

// 同名標題（例如隱藏欄也叫 coverId）以第一個有值的為準
const toObject = (headers, row) => {
  const obj = {}
  _.each(headers, (header, index) => {
    const value = _.trim(_.get(row, index, ''))
    if (!(header in obj) || (obj[header] === '' && value !== '')) obj[header] = value
  })
  return obj
}

const ensureSheet = async (name, headers) => {
  if (await Sheets.getSheetId(name) === null) await Sheets.addSheet(name)
  const values = await Sheets.getValues(name, 'A1:Z1')
  if (!values.length) await Sheets.updateRow(name, 1, headers)
}

const main = async () => {
  const values = await Sheets.getValues(rawName)
  const [headers, ...rows] = values
  const records = _.compact(_.map(rows, (row, index) => {
    const obj = toObject(headers, row)
    if (!obj.id) return null
    return { ...obj, rawRow: index + 2 }
  }))

  // 被其他列的 coverId 指到的 id，就是作廢的舊列
  const coveredIds = new Set(_.compact(_.map(records, 'coverId')))
  const superseded = _.filter(records, r => coveredIds.has(r.id))
  const valid = _.reject(records, r => coveredIds.has(r.id))

  // 無法轉換的資料不搬，列在報告裡讓人處理
  const problems = []
  const ledgerRows = []
  _.each(valid, r => {
    const money = _.parseInt(_.replace(r.money, /[,$\s]/g, ''))
    if (!isValidDate(r.date)) return problems.push({ ...r, reason: '日期格式不正確' })
    if (!_.includes(['收入', '支出'], r.type)) return problems.push({ ...r, reason: '類型不是收入或支出' })
    if (!money) return problems.push({ ...r, reason: '金額不正確' })
    ledgerRows.push([r.id, r.date, r.type, r.title, money, r.ps, '', r['時間戳記'] || '', r['時間戳記'] || ''])
  })

  // 同一個 id 出現多次也要提醒，修改是以 id 找列的
  const duplicatedIds = _.keys(_.pickBy(_.countBy(ledgerRows, 0), n => n > 1))

  const report = [
    ['類別', '原始列號', 'id', 'date', 'type', 'title', 'money', 'ps', 'coverId', '原因'],
    ..._.map(superseded, r => ['作廢的舊列', r.rawRow, r.id, r.date, r.type, r.title, r.money, r.ps, r.coverId, '被後來的列覆蓋']),
    ..._.map(problems, r => ['未搬移', r.rawRow, r.id, r.date, r.type, r.title, r.money, r.ps, r.coverId, r.reason]),
    ..._.map(duplicatedIds, id => ['id 重複', '', id, '', '', '', '', '', '', '搬移後以 id 找列會找到第一筆']),
  ]
  fs.writeFileSync(REPORT_FILE, '﻿' + _.map(report, row => _.map(row, csvCell).join(',')).join('\n'))

  console.log(`原始資料 ${records.length} 列`)
  console.log(`  作廢的舊列 ${superseded.length} 列`)
  console.log(`  無法搬移 ${problems.length} 列`)
  console.log(`  id 重複 ${duplicatedIds.length} 個`)
  console.log(`  將搬到「${ledgerName}」 ${ledgerRows.length} 列`)
  console.log(`報告已輸出：${REPORT_FILE}`)

  if (!apply) return console.log('\n這是試跑，沒有寫入任何資料。確認報告後加上 --apply 才會寫入。')

  const existing = await Sheets.getSheetId(ledgerName) === null ? [] : await Sheets.getValues(ledgerName)
  if (existing.length > 1) throw new Error(`「${ledgerName}」已經有資料，為避免重複搬移，請先清空或改名該分頁`)

  await ensureSheet(ledgerName, Ledger.LEDGER_HEADERS)
  await ensureSheet(logName, Ledger.LOG_HEADERS)

  // 分批寫入，避免一次請求過大
  for (const chunk of _.chunk(ledgerRows, 500)) await Sheets.appendRows(ledgerName, chunk)
  console.log(`已寫入「${ledgerName}」 ${ledgerRows.length} 列`)
}

main().catch(err => {
  console.error(err?.response?.data || err)
  process.exit(1)
})
