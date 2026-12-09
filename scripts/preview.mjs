/* Serves site/ the way GitHub Pages does, at http://localhost:4173/Rivaayat/
   (unknown paths get the storefront's 404.html, which boots its router). */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const site = fileURLToPath(new URL('../site', import.meta.url))
const BASE = process.env.BASE ?? '/Rivaayat/'
const PORT = Number(process.env.PORT ?? 4173)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.otf': 'font/otf', '.woff2': 'font/woff2', '.json': 'application/json', '.ico': 'image/x-icon' }

createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (!url.startsWith(BASE)) { res.writeHead(302, { location: BASE }); return res.end() }
  let file = path.join(site, url.slice(BASE.length))
  if (!file.startsWith(site)) { res.writeHead(400); return res.end() }
  try { if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html') } catch { /* falls through */ }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/html' })
    res.end(await readFile(path.join(site, '404.html')))
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}${BASE}`))
