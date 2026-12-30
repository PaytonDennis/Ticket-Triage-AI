import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { createHandler } from '../src/handler.js'
import { fakeClient, silentLog, triageEvent } from './helpers.js'

const contract = JSON.parse(readFileSync(new URL('../../contracts/triage.json', import.meta.url), 'utf8'))

function handlerWith(client) {
  return createHandler({ client, model: 'claude-haiku-5-5', sharedSecret: 'test-secret', log: silentLog })
}

describe('handler', () => {
  it('returns the contract response for the contract request', async () => {
    const client = fakeClient(contract.response)

    const result = await handlerWith(client)(triageEvent(contract.request, { 'x-request-id': 'req-42' }))

    assert.equal(result.statusCode, 200)
    assert.deepEqual(JSON.parse(result.body), contract.response)
    assert.equal(result.headers['x-request-id'], 'req-42')
    assert.match(client.calls[0].messages[0].content, /CPAP mask/)
  })

  it('rejects a missing or wrong secret', async () => {
    const handle = handlerWith(fakeClient(contract.response))

    assert.equal((await handle(triageEvent(contract.request, { 'x-triage-secret': undefined }))).statusCode, 401)
    assert.equal((await handle(triageEvent(contract.request, { 'x-triage-secret': 'wrong' }))).statusCode, 401)
  })

  it('rejects every request when no secret is configured', async () => {
    const handle = createHandler({ client: fakeClient(contract.response), model: 'm', sharedSecret: '', log: silentLog })

    assert.equal((await handle(triageEvent(contract.request, { 'x-triage-secret': '' }))).statusCode, 401)
  })

  it('validates the body', async () => {
    const handle = handlerWith(fakeClient(contract.response))

    assert.equal((await handle(triageEvent({ title: 'T' }))).statusCode, 400)
    assert.equal((await handle(triageEvent({ title: 'T', description: 'x'.repeat(2001) }))).statusCode, 400)
    assert.equal((await handle({ ...triageEvent({}), body: '{not json' })).statusCode, 400)
  })

  it('only serves POST /triage', async () => {
    const handle = handlerWith(fakeClient(contract.response))
    const event = triageEvent(contract.request)

    assert.equal((await handle({ ...event, rawPath: '/other' })).statusCode, 404)
    assert.equal((await handle({ ...event, requestContext: { http: { method: 'GET' } } })).statusCode, 405)
  })

  it('returns 503 without an API key and 502 when triage fails', async () => {
    assert.equal((await handlerWith(null)(triageEvent(contract.request))).statusCode, 503)

    const failing = handlerWith(fakeClient({}, { error: new Error('timeout') }))
    assert.equal((await failing(triageEvent(contract.request))).statusCode, 502)
  })

  it('accepts a base64-encoded body', async () => {
    const event = triageEvent(contract.request)
    const encoded = { ...event, body: Buffer.from(event.body).toString('base64'), isBase64Encoded: true }

    assert.equal((await handlerWith(fakeClient(contract.response))(encoded)).statusCode, 200)
  })
})
