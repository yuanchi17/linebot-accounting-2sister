const test = require('node:test')
const assert = require('node:assert')
const crypto = require('node:crypto')
const { isValidWebhook } = require('../src/utils/webhookSignature')

const SECRET = 'test-channel-secret'
const sign = (body, secret = SECRET) => crypto.createHmac('sha256', secret).update(body).digest('base64')
const makeReq = (body, signature) => ({ headers: signature ? { 'x-line-signature': signature } : {}, rawBody: Buffer.from(body) })

const withSecret = (secret, fn) => {
  const old = process.env.LINE_CHANNEL_SECRET
  if (secret === undefined) delete process.env.LINE_CHANNEL_SECRET
  else process.env.LINE_CHANNEL_SECRET = secret
  try { return fn() } finally {
    if (old === undefined) delete process.env.LINE_CHANNEL_SECRET
    else process.env.LINE_CHANNEL_SECRET = old
  }
}

const BODY = JSON.stringify({ destination: 'U1', events: [] })

test('正確的簽章通過（含 LINE 後台 Verify 送出的空事件）', () => {
  withSecret(SECRET, () => {
    assert.strictEqual(isValidWebhook(makeReq(BODY, sign(BODY))), true)
  })
})

test('內容被竄改、用別的 secret 簽章、簽章亂寫都不通過', () => {
  withSecret(SECRET, () => {
    assert.strictEqual(isValidWebhook(makeReq(BODY + ' ', sign(BODY))), false)
    assert.strictEqual(isValidWebhook(makeReq(BODY, sign(BODY, 'other-secret'))), false)
    assert.strictEqual(isValidWebhook(makeReq(BODY, 'not-a-signature')), false)
    assert.strictEqual(isValidWebhook(makeReq(BODY, '')), false)
  })
})

test('沒有標頭、沒有原始內容不通過', () => {
  withSecret(SECRET, () => {
    assert.strictEqual(isValidWebhook({ headers: {}, rawBody: Buffer.from(BODY) }), false)
    assert.strictEqual(isValidWebhook({ headers: { 'x-line-signature': sign(BODY) } }), false)
    assert.strictEqual(isValidWebhook({}), false)
  })
})

test('沒有設定 LINE_CHANNEL_SECRET 時一律拒絕，不能變成不驗證', () => {
  withSecret(undefined, () => {
    assert.strictEqual(isValidWebhook(makeReq(BODY, sign(BODY, ''))), false)
  })
  withSecret('', () => {
    assert.strictEqual(isValidWebhook(makeReq(BODY, sign(BODY, ''))), false)
  })
})
