import { createServer } from 'node:http'
import { handler } from './handler.js'

const port = Number(process.env.PORT || 8081)

createServer((request, response) => {
  const chunks = []
  request.on('data', (chunk) => chunks.push(chunk))
  request.on('end', async () => {
    const url = new URL(request.url, `http://localhost:${port}`)
    const event = {
      rawPath: url.pathname,
      headers: request.headers,
      body: Buffer.concat(chunks).toString('utf8'),
      isBase64Encoded: false,
      requestContext: { http: { method: request.method } },
    }
    try {
      const result = await handler(event)
      response.writeHead(result.statusCode, result.headers)
      response.end(result.body)
    } catch (error) {
      console.error(error)
      response.writeHead(500, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ error: 'Internal error' }))
    }
  })
}).listen(port, () => console.log(`Triage service listening on http://localhost:${port}/triage`))
