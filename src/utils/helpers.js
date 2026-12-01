const _ = require('lodash')
const axios = require('axios')
const dayjs = require('dayjs')
dayjs.extend(require('dayjs/plugin/utc'))
dayjs.extend(require('dayjs/plugin/timezone'))
const Papa = require('papaparse')
const Qs = require('qs')

/**
 * 取得 process.env.[key] 的輔助函式，且可以有預設值
 */
exports.getenv = (key, defaultval) => {
  return _.get(process, ['env', key], defaultval)
}

exports.httpBuildQuery = (obj) => Qs.stringify(obj, { arrayFormat: 'brackets' })

const TIMEZONE = 'Asia/Taipei'

// 一律以台灣時間為準，Cloud Functions 預設是 UTC，凌晨記帳會算成前一天
exports.now = () => dayjs().tz(TIMEZONE)

exports.getNowDate = () => exports.now().format('YYYY.MM.DD')

/**
 * 將 M/D 轉成 YYYY.MM.DD：今天以前（含今天）算今年，未來的日期算去年
 */
exports.getDate = (date) => {
  const now = exports.now()
  const [month, day] = _.map(_.split(date, '/'), _.toInteger)
  const thisYear = dayjs.tz(`${now.year()}-${_.padStart(month, 2, 0)}-${_.padStart(day, 2, 0)}`, TIMEZONE)
  const year = thisYear.isAfter(now) ? now.year() - 1 : now.year()
  return dayjs.tz(`${year}-${_.padStart(month, 2, 0)}-${_.padStart(day, 2, 0)}`, TIMEZONE).format('YYYY.MM.DD')
}

/**
 * 解析使用者輸入的日期：M/D、YYYY/M/D、YYYY.M.D，不合法回傳 null
 */
exports.parseDateInput = text => {
  text = _.trim(text)
  let m = text.match(/^(\d{1,2})[/.](\d{1,2})$/)
  if (m) {
    const date = exports.getDate(`${m[1]}/${m[2]}`)
    // 2/30 這類不存在的日期會被 dayjs 進位成下個月，月日對不上就視為不合法
    return date.endsWith(`.${_.padStart(m[1], 2, 0)}.${_.padStart(m[2], 2, 0)}`) ? date : null
  }
  m = text.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/)
  if (!m) return null
  const date = `${m[1]}.${_.padStart(m[2], 2, 0)}.${_.padStart(m[3], 2, 0)}`
  return exports.isValidDate(date) ? date : null
}

exports.isValidDate = date => {
  const m = _.toString(date).match(/^(\d{4})\.(\d{2})\.(\d{2})$/)
  if (!m) return false
  const d = dayjs(`${m[1]}-${m[2]}-${m[3]}`)
  return d.isValid() && d.format('YYYY.MM.DD') === date
}

exports.errToPlainObj = (() => {
  const ERROR_KEYS = [
    'address',
    'code',
    'data',
    'dest',
    'errno',
    'info',
    'message',
    'name',
    'originalError.response.data',
    'originalError.response.headers',
    'originalError.response.status',
    'path',
    'port',
    'reason',
    'response.data',
    'response.headers',
    'response.status',
    'stack',
    'status',
    'statusCode',
    'statusMessage',
    'syscall',
  ]
  return err => _.pick(err, ERROR_KEYS)
})()

exports.log = (() => {
  const LOG_SEVERITY = ['DEFAULT', 'DEBUG', 'INFO', 'NOTICE', 'WARNING', 'ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY']
  return (...args) => {
    let severity = 'DEFAULT'
    if (args.length > 1 && _.includes(LOG_SEVERITY, _.toUpper(args[0]))) severity = _.toUpper(args.shift())
    _.each(args, arg => {
      if (_.isString(arg)) arg = { message: arg }
      if (arg instanceof Error) arg = exports.errToPlainObj(arg)
      console.log(JSON.stringify({ severity, ...arg }))
    })
  }
})()

exports.getFormDataNoCache = async url => {
  const csv = _.trim(_.get(await axios.get(url), 'data')) // _.trim：把前後多餘的空格、BOM 修掉
  return _.get(Papa.parse(csv, {
    encoding: 'utf8',
    header: true,
  }), 'data', [])
}

exports.getCsv = async (url, cachetime = 3e4) => {
  const csv = _.trim(_.get(await axios.get(url, { // _.trim：把前後多餘的空格、BOM 修掉
    params: { cachebust: _.floor(Date.now() / cachetime) },
  }), 'data'))
  return _.get(Papa.parse(csv, {
    encoding: 'utf8',
    header: true,
  }), 'data', [])
}
