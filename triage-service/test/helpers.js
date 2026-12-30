export const silentLog = { info() {}, warn() {} }

export function fakeClient(output, overrides = {}) {
  const calls = []
  return {
    calls,
    messages: {
      async create(request) {
        calls.push(request)
        if (overrides.error) throw overrides.error
        return {
          stop_reason: overrides.stopReason ?? 'end_turn',
          content: [{ type: 'text', text: typeof output === 'string' ? output : JSON.stringify(output) }],
          usage: { input_tokens: 900, output_tokens: 60 },
        }
      },
    },
  }
}

export function triageEvent(body, headers = {}) {
  return {
    rawPath: '/triage',
    headers: { 'x-triage-secret': 'test-secret', ...headers },
    body: JSON.stringify(body),
    isBase64Encoded: false,
    requestContext: { http: { method: 'POST' } },
  }
}
