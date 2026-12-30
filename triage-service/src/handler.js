import { randomUUID, timingSafeEqual } from 'node:crypto'
import { DESCRIPTION_MAX, TITLE_MAX, TriageError, createClient, triage } from './triage.js'

function respond(statusCode, body, requestId) {
  return {
    statusCode,
    headers: { 'content-type': 'application/json', 'x-request-id': requestId },
    body: JSON.stringify(body),
  }
}

function secretMatches(given, expected) {
  if (!expected || typeof given !== 'string') return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

function parseBody(event) {
  const raw = event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event.body
  try {
    return JSON.parse(raw ?? '')
  } catch {
    return null
  }
}

function validate(body) {
  if (!body || typeof body !== 'object') return 'Body must be a JSON object'
  const { title, description } = body
  if (typeof title !== 'string' || title.trim() === '') return 'title is required'
  if (typeof description !== 'string' || description.trim() === '') return 'description is required'
  if (title.length > TITLE_MAX) return `title must be ${TITLE_MAX} characters or fewer`
  if (description.length > DESCRIPTION_MAX) return `description must be ${DESCRIPTION_MAX} characters or fewer`
  return null
}

export function createHandler({ client, model, sharedSecret, log = console }) {
  return async function handle(event) {
    const headers = event.headers ?? {}
    const requestId = headers['x-request-id'] || randomUUID()
    const method = event.requestContext?.http?.method
    const path = event.rawPath

    if (path !== '/triage') return respond(404, { error: 'Not found' }, requestId)
    if (method !== 'POST') return respond(405, { error: 'Method not allowed' }, requestId)
    if (!secretMatches(headers['x-triage-secret'], sharedSecret)) {
      return respond(401, { error: 'Unauthorized' }, requestId)
    }

    const body = parseBody(event)
    const problem = validate(body)
    if (problem) return respond(400, { error: problem }, requestId)
    if (!client) return respond(503, { error: 'ANTHROPIC_API_KEY is not set' }, requestId)

    try {
      const result = await triage({
        client,
        model,
        title: body.title.trim(),
        description: body.description.trim(),
        requestId,
        log,
      })
      return respond(200, result, requestId)
    } catch (error) {
      if (!(error instanceof TriageError)) throw error
      log.warn(JSON.stringify({ event: 'triage_failed', requestId, message: error.message }))
      return respond(502, { error: 'Triage failed' }, requestId)
    }
  }
}

const apiKey = process.env.ANTHROPIC_API_KEY

export const handler = createHandler({
  client: apiKey ? createClient(apiKey) : null,
  model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
  sharedSecret: process.env.TRIAGE_SHARED_SECRET || '',
})
