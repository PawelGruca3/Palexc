import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { app } from './app'
import { initDb } from './db'

initDb()

const host = process.env.HOST || '127.0.0.1'
const production = process.env.NODE_ENV === 'production'

if (production) {
  const root = path.resolve('dist')
  app.use('*', async (c, next) => {
    if (c.req.path.startsWith('/api')) return next()
    const requested = decodeURIComponent(c.req.path)
    const relative = requested === '/' ? 'index.html' : requested.replace(/^\/+/, '')
    const file = path.normalize(path.join(root, relative))
    if (!file.startsWith(root)) return c.text('Not found', 404)
    const target = fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(root, 'index.html')
    if (!fs.existsSync(target)) return c.text('Build the app first with npm run build.', 404)
    return c.body(new Uint8Array(fs.readFileSync(target)), 200, { 'Content-Type': contentType(target) })
  })
  const { serve } = await import('@hono/node-server')
  const port = Number(process.env.PORT || 3000)
  serve({ fetch: app.fetch, hostname: host, port }, () => {
    console.log(`PALECX CRM  http://${host}:${port}`)
  })
} else {
  const port = Number(process.env.PORT || 5173)
  const { createServer: createViteServer } = await import('vite')
  const { getRequestListener } = await import('@hono/node-server')
  const listener = getRequestListener(app.fetch)
  const httpServer = http.createServer()
  const vite = await createViteServer({
    clearScreen: false,
    server: { middlewareMode: true, hmr: { server: httpServer } },
    appType: 'spa',
  })
  httpServer.on('request', (req, res) => {
    const pathOnly = (req.url || '').split('?')[0]
    if (pathOnly === '/api' || pathOnly.startsWith('/api/')) {
      void listener(req, res)
      return
    }
    vite.middlewares(req, res, () => {
      res.statusCode = 404
      res.end('Not found')
    })
  })
  httpServer.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use.`)
      process.exit(1)
    }
    throw error
  })
  httpServer.listen(port, host, () => {
    console.log(`PALECX CRM  http://${host}:${port}`)
  })
}

function contentType(file: string): string {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8'
  if (file.endsWith('.js')) return 'text/javascript; charset=utf-8'
  if (file.endsWith('.css')) return 'text/css; charset=utf-8'
  if (file.endsWith('.svg')) return 'image/svg+xml'
  if (file.endsWith('.woff2')) return 'font/woff2'
  if (file.endsWith('.woff')) return 'font/woff'
  if (file.endsWith('.json')) return 'application/json'
  if (file.endsWith('.png')) return 'image/png'
  return 'application/octet-stream'
}
