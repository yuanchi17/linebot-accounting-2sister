const _ = require('lodash')
const { getenv } = require('../utils/helpers')

/**
 * USERS 格式：userId:名字,userId:名字
 * 未設定時不限制（方便尚未設定前照常運作），記錄者以 userId 代替
 */
const parseUsers = () => _.fromPairs(_.compact(_.map(_.split(getenv('USERS', ''), ','), pair => {
  const [id, ...name] = _.split(_.trim(pair), ':')
  if (!id) return null
  return [id, name.join(':') || id]
})))

exports.isAllowed = userId => {
  const users = parseUsers()
  if (_.isEmpty(users)) return true
  return !!users[userId]
}

exports.getName = userId => parseUsers()[userId] || userId || ''
