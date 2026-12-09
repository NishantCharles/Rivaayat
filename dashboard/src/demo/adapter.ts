/* The demo's "backend": an axios adapter that answers every dashboard call from
   the sample data in ./seed, in the browser. Nothing leaves the page. Writes
   change the in-memory data, so edits, status changes and new records behave
   for the rest of the visit and reset on reload. */
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import * as db from './seed'

type Row = Record<string, any>
type Ctx = { params: Row; body: Row; m: RegExpMatchArray; config: InternalAxiosRequestConfig }
type Handler = (ctx: Ctx) => unknown

const routes: [string, RegExp, Handler][] = []
const on = (method: string, path: string, h: Handler) =>
  routes.push([method, new RegExp('^' + path.replace(/:[a-zA-Z]+/g, '([^/]+)') + '$'), h])

class DemoError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

/* ── helpers ──────────────────────────────────────────────── */
const page = <T,>(rows: T[], params: Row) => {
  const p = Math.max(1, Number(params.page) || 1)
  const limit = Math.max(1, Number(params.limit) || 10)
  return { items: rows.slice((p - 1) * limit, p * limit), total: rows.length, page: p, limit, totalPages: Math.max(1, Math.ceil(rows.length / limit)) }
}
const find = (rows: Row[], id: string, what = 'Record') => {
  const r = rows.find((x) => x.id === id)
  if (!r) throw new DemoError(404, `${what} not found`)
  return r
}
let seq = 1000
const newId = (prefix: string) => `${prefix}-demo-${++seq}`
const now = () => new Date().toISOString()
const text = (s: unknown) => String(s ?? '').toLowerCase()
const crud = (base: string, rows: Row[], prefix: string, opts: { list?: string; paged?: boolean; one?: boolean } = {}) => {
  on('get', opts.list ?? base, ({ params }) => (opts.paged === false ? rows : page(rows, params)))
  if (opts.one) on('get', `${base}/:id`, ({ m }) => find(rows, m[1]))
  on('post', base, ({ body }) => { const r = { id: newId(prefix), createdAt: now(), ...body }; rows.unshift(r); return r })
  on('patch', `${base}/:id`, ({ m, body }) => Object.assign(find(rows, m[1]), body, { updatedAt: now() }))
  on('delete', `${base}/:id`, ({ m }) => { rows.splice(rows.indexOf(find(rows, m[1])), 1); return { deleted: true } })
}
const inRange = (iso: string, params: Row) =>
  (!params.from || iso.slice(0, 10) >= params.from) && (!params.to || iso.slice(0, 10) <= params.to)
const revenueOf = (o: Row) => (o.status === 'cancelled' ? 0 : Number(o.totalAmount))

function series(from: Date, days: number) {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(from); d.setDate(d.getDate() + i)
    const key = d.toISOString().slice(0, 10)
    const day = db.orders.filter((o) => o.createdAt.slice(0, 10) === key && o.status !== 'cancelled')
    return { date: key, orders: day.length, revenue: day.reduce((s, o) => s + revenueOf(o), 0) }
  })
}
function rangeOf(params: Row) {
  const to = params.to ? new Date(params.to) : new Date()
  const from = params.from ? new Date(params.from) : new Date(Date.now() - 29 * 864e5)
  const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / 864e5) + 1)
  const prevTo = new Date(from.getTime() - 864e5)
  const prevFrom = new Date(prevTo.getTime() - (days - 1) * 864e5)
  const iso = (d: Date) => d.toISOString().slice(0, 10)
  return { from, to, days, cur: { from: iso(from), to: iso(to) }, prev: { from: iso(prevFrom), to: iso(prevTo) } }
}
const metric = (value: number, previous: number) => ({ value, previous, change: previous ? Math.round(((value - previous) / previous) * 1000) / 10 : null })

const orderView = (o: Row) => ({ ...o, nextStatuses: db.nextStatuses(o.status) })
const collectionView = (c: Row) => {
  const { productIds, ...rest } = c
  return { ...rest, productCount: productIds.length, status: c.isActive ? 'Live' : 'Off' }
}
const collectionDetail = (c: Row) => {
  const { productIds, status: _s, ...rest } = c
  return { ...rest, products: productIds.map((id: string) => db.products.find((p) => p.id === id)).filter(Boolean)
    .map((p: Row) => ({ id: p.id, name: p.name, status: p.status, basePrice: p.basePrice, imageUrl: p.images[0]?.url ?? null, isSale: p.isSale })) }
}

/* ── auth & access ────────────────────────────────────────── */
on('post', '/auth/login', () => ({ user: db.DEMO_USER, accessToken: DEMO_TOKEN, refreshToken: DEMO_TOKEN }))
on('post', '/auth/refresh', () => ({ accessToken: DEMO_TOKEN, refreshToken: DEMO_TOKEN }))
on('post', '/auth/logout', () => ({ message: 'Signed out' }))
on('post', '/auth/forgot-password', () => ({ message: 'In the demo, no email is sent.' }))
on('post', '/auth/reset-password', () => ({ message: 'In the demo, nothing changes.' }))
on('get', '/users/me', () => db.DEMO_USER)
on('patch', '/users/me', ({ body }) => Object.assign(db.DEMO_USER, body))
on('get', '/admin/me/access', () => ({ role: 'admin', permissions: db.permissions.map((p) => p.key) }))

/* ── dashboard ────────────────────────────────────────────── */
on('get', '/admin/dashboard', () => {
  const today = new Date().toISOString().slice(0, 10)
  const week = series(new Date(Date.now() - 6 * 864e5), 7)
  const prevWeek = series(new Date(Date.now() - 13 * 864e5), 7)
  const rev = week.reduce((s, p) => s + p.revenue, 0)
  const prevRev = prevWeek.reduce((s, p) => s + p.revenue, 0)
  const count = (s: string) => db.orders.filter((o) => o.status === s).length
  const threshold = 3
  const low = db.products.flatMap((p) => p.variants.filter((v: Row) => v.stockQty <= threshold)
    .map((v: Row) => ({ productId: p.id, productName: p.name, sku: v.sku, size: v.size, colour: v.colour, stock: v.stockQty })))
  return {
    permissions: db.permissions.map((p) => p.key),
    sales: { today: week.find((p) => p.date === today) ?? { date: today, orders: 0, revenue: 0 },
      week: { orders: week.reduce((s, p) => s + p.orders, 0), revenue: rev, previousRevenue: prevRev, change: prevRev ? Math.round(((rev - prevRev) / prevRev) * 1000) / 10 : null },
      series: series(new Date(Date.now() - 13 * 864e5), 14) },
    orders: {
      toConfirm: count('placed'), awaitingPayment: db.orders.filter((o) => o.paymentStatus === 'pending' && o.status !== 'cancelled').length,
      confirmed: count('confirmed'), inProduction: count('in_production'), readyToDispatch: count('ready_to_dispatch'), onHold: count('hold'),
      recent: db.orders.slice(0, 8).map((o) => ({ id: o.id, orderNumber: o.orderNumber, status: o.status, total: Number(o.totalAmount),
        createdAt: o.createdAt, customer: o.customer.name, awaitingPayment: o.paymentStatus === 'pending' })),
    },
    attention: {
      pendingExchanges: db.exchanges.filter((e) => e.status === 'pending').length,
      pendingReviews: db.reviews.filter((r) => r.status === 'pending').length,
      pendingQuestions: db.questions.filter((q) => q.status === 'pending').length,
      failedNotifications: db.notifications.filter((n) => n.status === 'failed').length,
    },
    catalogue: { published: db.products.filter((p) => p.status === 'published').length, draft: db.products.filter((p) => p.status === 'draft').length,
      lowStock: { threshold, count: low.length, items: low.slice(0, 8) } },
  }
})

/* ── reports ──────────────────────────────────────────────── */
on('get', '/admin/reports/summary', ({ params }) => {
  const r = rangeOf(params)
  const cur = db.orders.filter((o) => inRange(o.createdAt, r.cur))
  const prev = db.orders.filter((o) => inRange(o.createdAt, r.prev))
  const sum = (xs: Row[]) => xs.reduce((s, o) => s + revenueOf(o), 0)
  const live = (xs: Row[]) => xs.filter((o) => o.status !== 'cancelled')
  const aov = (xs: Row[]) => (live(xs).length ? Math.round(sum(xs) / live(xs).length) : 0)
  const cancelled = cur.filter((o) => o.status === 'cancelled')
  const pending = cur.filter((o) => o.paymentStatus === 'pending' && o.status !== 'cancelled')
  return {
    range: { ...r.cur, days: r.days }, previousRange: r.prev,
    revenue: metric(sum(cur), sum(prev)), orders: metric(live(cur).length, live(prev).length), averageOrderValue: metric(aov(cur), aov(prev)),
    unitsSold: live(cur).reduce((s, o) => s + o.items.length, 0),
    discountGiven: cur.reduce((s, o) => s + Number(o.discountAmount), 0),
    shippingCollected: cur.reduce((s, o) => s + Number(o.shippingAmount), 0),
    newCustomers: db.customers.filter((c) => inRange(c.createdAt, r.cur)).length,
    cancelled: { orders: cancelled.length, value: cancelled.reduce((s, o) => s + Number(o.totalAmount), 0) },
    awaitingPayment: { orders: pending.length, value: pending.reduce((s, o) => s + Number(o.totalAmount), 0) },
  }
})
on('get', '/admin/reports/sales-over-time', ({ params }) => { const r = rangeOf(params); return series(r.from, r.days) })
on('get', '/admin/reports/top-products', ({ params }) => {
  const r = rangeOf(params); const t: Record<string, Row> = {}
  for (const o of db.orders) if (o.status !== 'cancelled' && inRange(o.createdAt, r.cur)) for (const it of o.items) {
    const p = db.products.find((x) => x.id === it.productId)!
    const row = (t[p.id] ??= { id: p.id, name: p.name, slug: p.slug, category: p.category?.name ?? null, units: 0, revenue: 0 })
    row.units += it.quantity; row.revenue += Number(it.unitPrice)
  }
  return Object.values(t).sort((a, b) => b.revenue - a.revenue).slice(0, Number(params.limit) || 8)
})
on('get', '/admin/reports/top-customers', ({ params }) => {
  const r = rangeOf(params); const t: Record<string, Row> = {}
  for (const o of db.orders) if (o.customerId && o.status !== 'cancelled' && inRange(o.createdAt, r.cur)) {
    const row = (t[o.customerId] ??= { id: o.customerId, name: o.customer.name, email: o.customer.email, orders: 0, spent: 0 })
    row.orders++; row.spent += Number(o.totalAmount)
  }
  return Object.values(t).sort((a, b) => b.spent - a.spent).slice(0, Number(params.limit) || 8)
})
on('get', '/admin/reports/order-status', ({ params }) => {
  const r = rangeOf(params); const t: Record<string, Row> = {}
  for (const o of db.orders) if (inRange(o.createdAt, r.cur)) {
    const row = (t[o.status] ??= { status: o.status, orders: 0, value: 0 }); row.orders++; row.value += Number(o.totalAmount)
  }
  return Object.values(t)
})
on('get', '/admin/reports/offers', () => ({
  vouchers: db.vouchers.map((v) => ({ id: v.id, name: v.code, kind: 'voucher', timesUsed: v.usedCount, discountGiven: v.usedCount * 2100, revenue: v.usedCount * 31000 })),
  directDiscounts: db.directDiscounts.map((d) => ({ id: d.id, name: d.name, kind: 'direct', timesUsed: d.usedCount, discountGiven: d.usedCount * 1800, revenue: d.usedCount * 28000 })),
}))

/* ── products ─────────────────────────────────────────────── */
on('get', '/products', ({ params }) => {
  let rows = db.products
  if (params.search) rows = rows.filter((p) => text(p.name).includes(text(params.search)))
  if (params.status) rows = rows.filter((p) => p.status === params.status)
  if (params.categoryId) rows = rows.filter((p) => p.categoryId === params.categoryId)
  return page(rows.map(({ variants, ...p }) => ({ ...p, variants: [], variantCount: variants.length })), params)
})
on('get', '/products/:id', ({ m }) => db.products.find((p) => p.id === m[1] || p.slug === m[1]) ?? (() => { throw new DemoError(404, 'Product not found') })())
on('post', '/products', ({ body }) => {
  const p: Row = { id: newId('p'), slug: text(body.name).replace(/[^a-z0-9]+/g, '-'), images: [], variants: [], measurementParameters: [],
    tags: [], avgRating: null, reviewCount: 0, currency: 'INR', status: 'draft', createdAt: now(), ...body }
  p.category = db.categories.find((c) => c.id === p.categoryId) ?? null
  db.products.unshift(p); return p
})
on('patch', '/products/:id', ({ m, body }) => {
  const p = find(db.products, m[1], 'Product'); Object.assign(p, body)
  if (body.categoryId !== undefined) p.category = db.categories.find((c) => c.id === body.categoryId) ?? null
  if (Array.isArray(body.tagIds)) p.tags = db.tags.filter((t) => body.tagIds.includes(t.id))
  return p
})
on('delete', '/products/:id', ({ m }) => { db.products.splice(db.products.indexOf(find(db.products, m[1])), 1); return {} })
on('post', '/products/:id/variants', ({ m, body }) => { const v = { id: newId('var'), isActive: true, stockQty: 0, ...body }; find(db.products, m[1]).variants.push(v); return { success: true, data: v } })
on('patch', '/products/:id/variants/:vid', ({ m, body }) => ({ success: true, data: Object.assign(find(find(db.products, m[1]).variants, m[2]), body) }))
on('delete', '/products/:id/variants/:vid', ({ m }) => { const vs = find(db.products, m[1]).variants; vs.splice(vs.indexOf(find(vs, m[2])), 1); return {} })
on('get', '/products/:id/images/all', ({ m }) => find(db.products, m[1]).images)
on('post', '/products/:id/images', ({ m, body }) => { const p = find(db.products, m[1]); const img = { id: newId('img'), source: 'uploaded', isSelected: true, sortOrder: p.images.length, colour: null, ...body }; p.images.push(img); return { success: true, data: img } })
on('patch', '/products/:id/images/:iid', ({ m, body }) => Object.assign(find(find(db.products, m[1]).images, m[2]), body))
on('delete', '/products/:id/images/:iid', ({ m }) => { const xs = find(db.products, m[1]).images; xs.splice(xs.indexOf(find(xs, m[2])), 1); return {} })
on('get', '/ai-images/provider', () => ({ provider: 'demo', isAi: false }))
on('post', '/products/:id/ai-images', () => { throw new DemoError(503, 'AI image generation runs on the live store\'s server, so it is off in this demo.') })
on('post', '/products/:id/ai-images/publish', ({ m }) => find(db.products, m[1]).images)
on('post', '/products/:id/measurement-parameters', ({ m, body }) => { const r = { id: newId('mp'), ...body }; find(db.products, m[1]).measurementParameters.push(r); return r })
on('patch', '/products/:id/measurement-parameters/:pid', ({ m, body }) => Object.assign(find(find(db.products, m[1]).measurementParameters, m[2]), body))
on('delete', '/products/:id/measurement-parameters/:pid', ({ m }) => { const xs = find(db.products, m[1]).measurementParameters; xs.splice(xs.indexOf(find(xs, m[2])), 1); return {} })
on('post', '/uploads', () => ({ url: `${import.meta.env.VITE_STOREFRONT_BASE ?? '/Rivaayat/'}img/cat-new.svg` }))

/* ── catalogue structure ──────────────────────────────────── */
on('get', '/categories/admin/all', ({ params }) => page(db.categories, params))
crud('/categories', db.categories, 'cat', { list: '/categories/list-unused' })
crud('/tags', db.tags, 'tag', { paged: false })
crud('/size-charts', db.sizeCharts, 'sz', { paged: false })
on('get', '/collections/admin/all', () => db.collections.map(collectionView))
on('get', '/collections/admin/:id', ({ m }) => collectionDetail(find(db.collections, m[1])))
on('get', '/collections', () => db.collections.filter((c) => c.isActive).map(collectionView))
on('post', '/collections', ({ body }) => { const c = { id: newId('col'), productIds: [], createdAt: now(), updatedAt: now(), isActive: true, sortOrder: db.collections.length + 1, ...body }; db.collections.push(c); return collectionView(c) })
on('patch', '/collections/:id', ({ m, body }) => collectionView(Object.assign(find(db.collections, m[1]), body, { updatedAt: now() })))
on('put', '/collections/:id/products', ({ m, body }) => { const c = find(db.collections, m[1]); c.productIds = body.productIds ?? []; return collectionDetail(c) })
on('delete', '/collections/:id', ({ m }) => { db.collections.splice(db.collections.indexOf(find(db.collections, m[1])), 1); return {} })

/* ── orders, payments, shipments ──────────────────────────── */
on('get', '/orders/admin/all', ({ params }) => {
  let rows = db.orders
  if (params.status) rows = rows.filter((o) => o.status === params.status)
  if (params.search) { const q = text(params.search); rows = rows.filter((o) => text(o.orderNumber).includes(q) || text(o.customer.name).includes(q) || text(o.customer.email).includes(q)) }
  return page(rows.map(orderView), params)
})
on('get', '/orders/admin/:id', ({ m }) => orderView(find(db.orders, m[1], 'Order')))
const moveOrder = (o: Row, status: string, reason?: string) => {
  if (!db.nextStatuses(o.status).includes(status)) throw new DemoError(400, `An order that is ${o.status.replace(/_/g, ' ')} cannot move to ${status.replace(/_/g, ' ')}.`)
  o.statusHistory.push({ at: now(), from: o.status, to: status, reason: reason ?? null, by: 'Demo admin' })
  o.status = status; o.statusReason = reason ?? null; o.updatedAt = now()
}
on('patch', '/orders/:id/status', ({ m, body }) => { const o = find(db.orders, m[1], 'Order'); moveOrder(o, body.status, body.statusReason); return orderView(o) })
on('patch', '/orders/admin/bulk-status', ({ body }) => {
  const res = { updatedCount: 0, updated: [] as Row[], unchanged: [] as Row[], failed: [] as Row[] }
  for (const id of body.orderIds ?? []) {
    const o = db.orders.find((x) => x.id === id)
    if (!o) { res.failed.push({ id, reason: 'Not found' }); continue }
    if (o.status === body.status) { res.unchanged.push({ id, orderNumber: o.orderNumber }); continue }
    try { const from = o.status; moveOrder(o, body.status, body.statusReason); res.updated.push({ id, orderNumber: o.orderNumber, from }); res.updatedCount++ }
    catch (e) { res.failed.push({ id, reason: (e as Error).message }) }
  }
  return res
})
on('patch', '/payments/orders/:id/confirm-cod', ({ m }) => { const o = find(db.orders, m[1]); o.paymentStatus = 'success'; o.payment.paidAt = now(); return { success: true, data: o } })
on('patch', '/payments/orders/:id/refund', ({ m }) => { const o = find(db.orders, m[1]); o.paymentStatus = 'refunded'; o.payment.refundedAmount = o.totalAmount; return { success: true, data: o } })

on('get', '/shipments/admin/all', ({ params }) => {
  let rows = db.shipments
  if (params.status) rows = rows.filter((s) => s.status === params.status)
  if (params.search) { const q = text(params.search); rows = rows.filter((s) => text(s.order?.orderNumber).includes(q) || text(s.trackingNumber).includes(q)) }
  return page(rows, params)
})
on('get', '/shipments/admin/courier', () => ({ provider: 'manual', canBook: false, ratesEnabled: false, originPincode: '342001', problem: 'In the demo, couriers are entered by hand.' }))
on('get', '/shipments/admin/rates', () => [])
on('get', '/shipments/admin/orders/:id/tracking', ({ m }) => ({
  shipments: db.shipments.filter((s) => s.orderId === m[1]).map((s) => ({
    id: s.id, courier: s.courier, provider: s.provider, trackingNumber: s.trackingNumber, trackingUrl: null, labelUrl: null, status: s.status,
    bookedAt: s.createdAt, dispatchedAt: s.dispatchedAt, deliveredAt: s.deliveredAt,
    checkpoints: [
      { status: 'booked', description: 'Packed in muslin and handed to the courier', location: 'Jodhpur', occurredAt: s.createdAt },
      ...(s.dispatchedAt ? [{ status: 'in_transit', description: 'In transit', location: 'Ahmedabad hub', occurredAt: s.dispatchedAt }] : []),
      ...(s.deliveredAt ? [{ status: 'delivered', description: 'Delivered', location: 'Destination', occurredAt: s.deliveredAt }] : []),
    ],
  })),
}))
on('post', '/shipments/admin/orders/:id/book', () => { throw new DemoError(400, 'In the demo, add the courier and tracking number by hand.') })
on('post', '/shipments', ({ body }) => {
  const o = find(db.orders, body.orderId, 'Order')
  const s = { id: newId('shp'), provider: 'manual', status: 'booked', labelUrl: null, dispatchedAt: null, deliveredAt: null, createdAt: now(),
    order: { id: o.id, orderNumber: o.orderNumber, status: o.status }, ...body }
  db.shipments.unshift(s); return s
})
on('patch', '/shipments/:id', ({ m, body }) => {
  const s = find(db.shipments, m[1]); const { note: _n, location: _l, ...rest } = body; Object.assign(s, rest)
  if (body.status === 'in_transit' && !s.dispatchedAt) s.dispatchedAt = now()
  if (body.status === 'delivered') s.deliveredAt = now()
  return s
})

/* ── customers & people ───────────────────────────────────── */
on('get', '/users/admin/list', ({ params }) => {
  let rows = db.customers
  if (params.search) { const q = text(params.search); rows = rows.filter((c) => text(c.name).includes(q) || text(c.email).includes(q)) }
  return page(rows.map(({ city: _c, ...c }) => c), params)
})
on('get', '/users/admin/search', ({ params }) => db.customers.filter((c) => text(c.name).includes(text(params.q)) || text(c.email).includes(text(params.q)))
  .slice(0, 8).map((c) => ({ id: c.id, name: c.name, email: c.email, role: c.role })))

on('get', '/reviews/pending', ({ params }) => page(db.reviews.filter((r) => r.status === 'pending'), params))
on('patch', '/reviews/:id/status', ({ m, body }) => Object.assign(find(db.reviews, m[1]), { status: body.status }))
on('get', '/questions/admin/all', ({ params }) => page(params.status ? db.questions.filter((q) => q.status === params.status) : db.questions, params))
on('patch', '/questions/:id/answer', ({ m, body }) => Object.assign(find(db.questions, m[1]), { answer: body.answer, answeredBy: 'Demo admin', answeredAt: now(), status: 'approved' }))
on('patch', '/questions/:id/status', ({ m, body }) => Object.assign(find(db.questions, m[1]), { status: body.status }))
on('delete', '/questions/:id', ({ m }) => { db.questions.splice(db.questions.indexOf(find(db.questions, m[1])), 1); return {} })

on('get', '/exchanges/admin/all', ({ params }) => page((params.status ? db.exchanges.filter((e) => e.status === params.status) : db.exchanges)
  .map((e) => ({ ...e, nextStatuses: db.exchangeNext(e.status) })), params))
on('patch', '/exchanges/:id/status', ({ m, body }) => {
  const e = find(db.exchanges, m[1]); Object.assign(e, { status: body.status, resolvedAt: now() })
  if (body.adminNote !== undefined) e.adminNote = body.adminNote
  return { ...e, nextStatuses: db.exchangeNext(e.status) }
})
on('get', '/notifications/admin/all', ({ params }) => page(db.notifications.filter((n) =>
  (!params.status || n.status === params.status) && (!params.channel || n.channel === params.channel)), params))
on('patch', '/notifications/:id/sent', ({ m }) => Object.assign(find(db.notifications, m[1]), { status: 'sent', sentAt: now() }))
on('patch', '/notifications/:id/failed', ({ m }) => Object.assign(find(db.notifications, m[1]), { status: 'failed' }))
on('patch', '/notifications/:id/retry', ({ m }) => Object.assign(find(db.notifications, m[1]), { status: 'queued', lastError: null }))

/* ── offers & content ─────────────────────────────────────── */
crud('/admin/vouchers', db.vouchers, 'vch', { one: true })
crud('/admin/direct-discounts', db.directDiscounts, 'dsc', { one: true })
on('get', '/banners/admin/all', ({ params }) => page(db.banners, params))
crud('/banners', db.banners, 'bnr', { list: '/banners/list-unused' })
on('get', '/homepage/admin/sections', () => [...db.homepageSections].sort((a, b) => a.sortOrder - b.sortOrder))
on('get', '/homepage/sections', () => db.homepageSections.filter((s) => s.isVisible).map(({ sectionKey, sortOrder }) => ({ sectionKey, sortOrder })))
on('patch', '/homepage/admin/sections', ({ body }) => {
  for (const s of body.sections ?? []) Object.assign(find(db.homepageSections, s.id), { sortOrder: s.sortOrder, isVisible: s.isVisible })
  return [...db.homepageSections].sort((a, b) => a.sortOrder - b.sortOrder)
})
on('get', '/policies/admin/all', () => db.policies)
crud('/policies', db.policies, 'pol', { list: '/policies/list-unused' })
on('get', '/shipping-zones', ({ params }) => page(db.shippingZones, params))
crud('/shipping-zones', db.shippingZones, 'zone', { list: '/shipping-zones/list-unused' })
on('get', '/admin/settings', () => db.settings)
on('get', '/settings/public', () => ({ exchangeEnabled: db.settings.find((s) => s.key === 'exchangeEnabled')?.value === 'true' }))
on('patch', '/admin/settings', ({ body }) => {
  for (const [key, value] of Object.entries(body.settings ?? {})) { const s = db.settings.find((x) => x.key === key); if (s) Object.assign(s, { value, updatedAt: now() }) }
  return db.settings
})

/* ── staff & audit ────────────────────────────────────────── */
on('get', '/admin/staff/accounts', ({ params }) => page(db.staff, params))
on('get', '/admin/staff/roles', () => db.roles)
on('get', '/admin/staff/permissions', () => db.permissions)
const rolePerms = (keys: string[]) => db.permissions.filter((p) => keys.includes(p.key) || keys.includes(p.id))
on('post', '/admin/staff/roles', ({ body }) => { const r = { id: newId('role'), name: body.name, permissions: rolePerms(body.permissions ?? []) }; db.roles.push(r); return r })
on('patch', '/admin/staff/roles/:id', ({ m, body }) => { const r = find(db.roles, m[1]); if (body.name) r.name = body.name; if (body.permissions) r.permissions = rolePerms(body.permissions); return r })
on('delete', '/admin/staff/roles/:id', ({ m }) => { db.roles.splice(db.roles.indexOf(find(db.roles, m[1])), 1); return {} })
on('post', '/admin/staff/permissions', ({ body }) => { const p = { id: newId('perm'), isSystem: false, groupName: 'Custom', createdAt: now(), ...body }; db.permissions.push(p); return p })
on('patch', '/admin/staff/permissions/:id', ({ m, body }) => Object.assign(find(db.permissions, m[1]), body))
on('delete', '/admin/staff/permissions/:id', ({ m }) => { db.permissions.splice(db.permissions.indexOf(find(db.permissions, m[1])), 1); return {} })
const staffRow = (userId: string, name: string, email: string, roleId: string) =>
  ({ id: newId('stf'), userId, roleId, user: { name, email }, role: find(db.roles, roleId), createdAt: now() })
on('post', '/admin/staff/accounts', ({ body }) => { const c = find(db.customers, body.userId); const s = staffRow(c.id, c.name, c.email, body.roleId); db.staff.unshift(s); return s })
on('post', '/admin/staff/members', ({ body }) => { const s = staffRow(newId('emp'), body.name, body.email, body.roleId); db.staff.unshift(s); return s })
on('delete', '/admin/staff/accounts/:id', ({ m }) => { const i = db.staff.findIndex((s) => s.userId === m[1]); if (i >= 0) db.staff.splice(i, 1); return {} })
on('get', '/admin/audit-logs', ({ params }) => page(params.entityType ? db.auditLogs.filter((l) => l.entityType === params.entityType) : db.auditLogs, params))

/* ── documents and exports ────────────────────────────────── */
const inr = (n: number | string) => `₹${Number(n).toLocaleString('en-IN')}`
const docPage = (title: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>body{font:14px/1.5 Manrope,system-ui,sans-serif;color:#1A1714;margin:40px}h1{font-weight:400;letter-spacing:.08em}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #DDD6CA;padding:8px;text-align:left}.demo{color:#9C4A21}</style>
</head><body><h1>RIVAAYAT</h1><p class="demo">Sample document from the demo; not a real ${title.toLowerCase()}.</p>${body}</body></html>`
const orderDoc = (kind: string) => ({ m }: Ctx) => {
  const o = find(db.orders, m[1], 'Order')
  const rows = o.items.map((it: Row) => `<tr><td>${it.product.name}${it.isCustom ? ' (made to measure)' : ''}</td><td>${it.variant?.size ?? '—'}</td><td>${it.quantity}</td>${kind === 'Invoice' ? `<td>${inr(it.unitPrice)}</td>` : ''}</tr>`).join('')
  return docPage(kind, `<h2>${kind} · ${o.orderNumber}</h2><p>${o.addressSnapshot.recipientName}<br>${o.addressSnapshot.line1}, ${o.addressSnapshot.city}, ${o.addressSnapshot.state} ${o.addressSnapshot.postalCode}</p>
<table><tr><th>Item</th><th>Size</th><th>Qty</th>${kind === 'Invoice' ? '<th>Price</th>' : ''}</tr>${rows}</table>${kind === 'Invoice' ? `<p><b>Total ${inr(o.totalAmount)}</b> (GST included: ${inr(o.taxAmount)})</p>` : ''}`)
}
on('get', '/orders/admin/:id/invoice', orderDoc('Invoice'))
on('get', '/orders/admin/:id/packing-slip', orderDoc('Packing slip'))
on('get', '/shipments/admin/:id/label', ({ m }) => {
  const s = find(db.shipments, m[1]); const o = find(db.orders, s.orderId)
  return docPage('Shipping label', `<h2>${s.courier} · ${s.trackingNumber}</h2><p>To: ${o.addressSnapshot.recipientName}<br>${o.addressSnapshot.city} ${o.addressSnapshot.postalCode}</p><p>Order ${o.orderNumber}</p>`)
})
const csv = (rows: Row[]) => [Object.keys(rows[0] ?? {}).join(','), ...rows.map((r) => Object.values(r).map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
on('get', '/orders/admin/export', () => csv(db.orders.map((o) => ({ order: o.orderNumber, date: o.createdAt.slice(0, 10), customer: o.customer.name, status: o.status, total: o.totalAmount }))))
on('get', '/users/admin/export', () => csv(db.customers.map((c) => ({ name: c.name, email: c.email, orders: c.orderCount, spent: c.totalSpent }))))
on('get', '/admin/reports/export', ({ params }) => csv(series(rangeOf(params).from, rangeOf(params).days)))

/* ── the adapter ──────────────────────────────────────────── */
/* An unsigned token with a far-off expiry, so the panel's "is this session
   still alive?" check passes. It is not a credential: nothing verifies it. */
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
export const DEMO_TOKEN = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'demo-admin', exp: 4102444800 })}.demo`

const latency = () => new Promise((r) => setTimeout(r, 120 + Math.random() * 180))

export const demoAdapter: AxiosAdapter = async (config) => {
  await latency()
  const method = (config.method ?? 'get').toLowerCase()
  const raw = (config.url ?? '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/api\/v1/, '').split('?')[0]
  const url = raw.startsWith('/') ? raw : `/${raw}`
  let body: Row = {}
  if (typeof config.data === 'string' && config.data) { try { body = JSON.parse(config.data) } catch { /* not JSON */ } }
  else if (config.data && !(config.data instanceof FormData)) body = config.data as Row
  const params = (config.params ?? {}) as Row

  const reply = (status: number, data: unknown): AxiosResponse => ({ data, status, statusText: status < 400 ? 'OK' : 'Error', headers: {}, config, request: {} })

  for (const [m, re, h] of routes) {
    if (m !== method) continue
    const match = url.match(re)
    if (!match) continue
    try {
      const out = h({ params, body, m: match, config })
      if (typeof out === 'string') {
        const isCsv = url.includes('export')
        const data = config.responseType === 'blob' ? new Blob([out], { type: isCsv ? 'text/csv' : 'text/html' }) : out
        const res = reply(200, data)
        res.headers = isCsv ? { 'content-disposition': `attachment; filename="rivaayat-demo-${url.split('/').filter(Boolean).slice(-1)[0]}.csv"` } : {}
        return res
      }
      const wrapped = out && typeof out === 'object' && 'success' in (out as Row) ? out : { success: true, statusCode: 200, data: out }
      return reply(200, JSON.parse(JSON.stringify(wrapped)))
    } catch (e) {
      const status = e instanceof DemoError ? e.status : 500
      const err = Object.assign(new Error((e as Error).message), {
        isAxiosError: true, config, response: reply(status, { success: false, statusCode: status, message: (e as Error).message, path: url, timestamp: now() }),
      })
      throw err
    }
  }
  console.warn(`[demo] no sample data for ${method.toUpperCase()} ${url}`)
  const res = reply(404, { success: false, statusCode: 404, message: 'This part is not in the demo.', path: url, timestamp: now() })
  throw Object.assign(new Error('Not in the demo'), { isAxiosError: true, config, response: res })
}
