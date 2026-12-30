import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { CATEGORIES, REASON_MAX, SYSTEM_PROMPT, TriageError, buildRequest, toResult, triage } from '../src/triage.js'
import { fakeClient, silentLog } from './helpers.js'

describe('buildRequest', () => {
  it('uses the configured model, low effort and a schema limited to our categories', () => {
    const request = buildRequest('claude-haiku-5-5', 'Mask rash', 'Itchy nose')

    assert.equal(request.model, 'claude-haiku-5-5')
    assert.equal(request.output_config.effort, 'low')
    assert.deepEqual(request.output_config.format.schema.properties.category.enum, CATEGORIES)
    assert.deepEqual(request.output_config.format.schema.required, ['category', 'summary', 'reason'])
    assert.match(request.messages[0].content, /<title>Mask rash<\/title>/)
  })

  it('describes every category and puts possible emergencies first', () => {
    for (const category of CATEGORIES) assert.ok(SYSTEM_PROMPT.includes(category))
    assert.ok(SYSTEM_PROMPT.includes('choose POSSIBLE_EMERGENCY, even if another category also fits'))
  })
})

describe('toResult', () => {
  it('trims and caps the text fields', () => {
    const result = toResult({ category: 'DEVICE_PROBLEM', summary: '  Meter error.  ', reason: 'x'.repeat(REASON_MAX + 10) })

    assert.equal(result.summary, 'Meter error.')
    assert.equal(result.reason.length, REASON_MAX)
  })

  it('turns a blank summary into null', () => {
    assert.equal(toResult({ category: 'DEVICE_PROBLEM', summary: '  ', reason: 'r' }).summary, null)
  })

  it('rejects an unknown category', () => {
    assert.throws(() => toResult({ category: 'SHIPPING', summary: 's', reason: 'r' }), TriageError)
  })
})

describe('triage', () => {
  const ticket = { model: 'claude-haiku-5-5', title: 'T', description: 'D', requestId: 'req-1', log: silentLog }

  it('returns the parsed result', async () => {
    const client = fakeClient({ category: 'GENERAL_TREATMENT', summary: 'Has a cold.', reason: 'Minor illness.' })

    const result = await triage({ client, ...ticket })

    assert.deepEqual(result, { category: 'GENERAL_TREATMENT', summary: 'Has a cold.', reason: 'Minor illness.' })
  })

  it('fails on an unexpected stop reason', async () => {
    const client = fakeClient({}, { stopReason: 'max_tokens' })

    await assert.rejects(triage({ client, ...ticket }), TriageError)
  })

  it('fails when the output is not JSON', async () => {
    await assert.rejects(triage({ client: fakeClient('not json'), ...ticket }), TriageError)
  })

  it('wraps API errors', async () => {
    const client = fakeClient({}, { error: new Error('overloaded') })

    await assert.rejects(triage({ client, ...ticket }), /Claude API call failed: overloaded/)
  })
})
