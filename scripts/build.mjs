/* Builds the one GitHub Pages site: the storefront at /Rivaayat/ and the
   dashboard demo at /Rivaayat/dashboard/, into site/. BASE sets the root
   (default /Rivaayat/; use / for a site on its own domain). */
import { execSync } from 'node:child_process'
import { cpSync, rmSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const BASE = process.env.BASE ?? '/Rivaayat/'
const run = (cwd, env) => execSync('npm run build', { cwd: path.join(root, cwd), stdio: 'inherit', env: { ...process.env, ...env } })

// The storefront in preview mode: no VITE_API_URL, so it runs on its own catalogue.
run('storefront', { BASE_PATH: BASE, VITE_API_URL: '', VITE_DASHBOARD_URL: `${BASE}dashboard/` })
// The dashboard in demo mode: every call answered in the browser from sample data.
run('dashboard', { BASE_PATH: `${BASE}dashboard/`, VITE_DEMO: 'true', VITE_STOREFRONT_BASE: BASE, VITE_API_BASE_URL: '' })

const out = path.join(root, 'site')
rmSync(out, { recursive: true, force: true })
mkdirSync(out)
cpSync(path.join(root, 'storefront/dist'), out, { recursive: true })
cpSync(path.join(root, 'dashboard/dist'), path.join(out, 'dashboard'), { recursive: true })
console.log(`\nsite/ ready: storefront at ${BASE}, dashboard at ${BASE}dashboard/`)
