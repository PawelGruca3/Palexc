import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { registerRoutes } from './routes'

export const app = new Hono()

registerRoutes(app)

app.notFound((c) => {
  if (c.req.path.startsWith('/api')) return c.json({ error: 'Not found' }, 404)
  return c.text('Not found', 404)
})

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message || 'Request failed.' }, err.status)
  }
  console.error(err)
  return c.json({ error: 'Something went wrong on the server.' }, 500)
})
