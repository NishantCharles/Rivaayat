/* Sample data for the public demo. Every person, order, email and number here is
   made up; the products are the storefront's own designed catalogue, so the shop
   and the dashboard show the same pieces. Seeded, so every visitor sees the same
   store; edits live in this tab's memory until a reload. */
import catalogue from './catalogue.json'

type Row = Record<string, any>

/* ── deterministic randomness ─────────────────────────────── */
let state = 20260924
const rand = () => {
  state = (state * 1664525 + 1013904223) % 4294967296
  return state / 4294967296
}
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
const uid = (prefix: string, n: number) => `${prefix}-${String(n).padStart(4, '0')}`

const NOW = new Date()
const daysAgo = (d: number, h = int(9, 21), m = int(0, 59)) => {
  const t = new Date(NOW)
  t.setDate(t.getDate() - d)
  t.setHours(h, m, 0, 0)
  // Nothing in the sample data happens in the future.
  if (t > NOW) t.setTime(NOW.getTime() - (d + 1) * 7 * 60_000)
  return t.toISOString()
}

/* The storefront's photographs, served from the same GitHub Pages site. */
const STORE = (import.meta.env.VITE_STOREFRONT_BASE as string | undefined) ?? '/Rivaayat/'
const PHOTOS: Record<string, string[]> = {
  sherwani: ['product/s1-600.webp', 'product/s2-600.webp'],
  'shalwar-kameez': ['product/sk1-600.webp', 'product/sk2-600.webp', 'product/sk3-600.webp', 'product/sk4-600.webp'],
  kurta: ['product/k1-600.webp', 'product/k2-600.webp'],
  waistcoat: ['product/wc1-600.webp', 'product/wc2-600.webp'],
}
const ART: Record<string, string> = {
  'mehr-sherwani': 'sherwani-mehr', 'daraab-sherwani': 'sherwani-daraab', 'aftab-sherwani': 'sherwani-aftab',
  'sartaj-shalwar-kameez': 'shalwar-sartaj', 'nazm-shalwar-kameez': 'shalwar-nazm', 'rehan-shalwar-kameez': 'shalwar-rehan',
  'zafar-kurta-set': 'kurta-zafar', 'gulzar-kurta-set': 'kurta-gulzar', 'raahat-kurta': 'kurta-raahat',
  'meher-waistcoat': 'waistcoat-meher', 'parvaaz-waistcoat': 'waistcoat-parvaaz', 'shahzada-waistcoat': 'waistcoat-shahzada',
}

/* ── categories ───────────────────────────────────────────── */
const CATS = [
  ['sherwani', 'Sherwani', 'For the wedding you are standing at the front of.'],
  ['shalwar-kameez', 'Shalwar Kameez', 'The everyday cut, made properly and made to you.'],
  ['kurta', 'Kurta', 'Occasion kurtas, with the churidar cut to match.'],
  ['waistcoat', 'Waistcoat', 'Worn over a kurta, or worn entirely on its own.'],
]
export const categories: Row[] = CATS.map(([slug, name, description], i) => ({
  id: `cat-${slug}`, name, slug, description, imageUrl: `${STORE}img/cat-${slug}.svg`,
  parentId: null, sortOrder: i + 1, isActive: true, createdAt: daysAgo(120 - i),
}))

/* ── tags ─────────────────────────────────────────────────── */
export const tags: Row[] = [
  ['Ivory', 'colour'], ['Indigo', 'colour'], ['Henna', 'colour'], ['Saffron', 'colour'],
  ['Wedding', 'occasion'], ['Sangeet', 'occasion'], ['Festive', 'occasion'], ['Everyday', 'occasion'],
  ['Raw silk', 'fabric'], ['Khadi', 'fabric'], ['Chanderi', 'fabric'], ['Wool-silk', 'fabric'],
  ['Zardozi', 'style'], ['Block print', 'style'], ['Made to measure', 'other'],
].map(([name, type], i) => ({ id: `tag-${i + 1}`, name, type }))

/* ── products ─────────────────────────────────────────────── */
const SIZES = ['36', '38', '40', '42', '44', '46']
const MEASURES = ['Chest', 'Waist', 'Shoulder', 'Sleeve length', 'Kurta length', 'Neck']
const photoTurn: Record<string, number> = {}

export const products: Row[] = (catalogue as Row[]).map((p, i) => {
  const cat = categories.find((c) => c.slug === p.category)!
  const pool = PHOTOS[p.category] ?? []
  const turn = (photoTurn[p.category] = (photoTurn[p.category] ?? -1) + 1)
  const photo = pool.length ? `${STORE}${pool[turn % pool.length]}` : null
  const art = `${STORE}img/${ART[p.slug] ?? 'cat-new'}.svg`
  const images = [photo, art].filter(Boolean).map((url, k) => ({
    id: `img-${p.id}-${k}`, url, source: 'uploaded', isSelected: true, sortOrder: k, colour: null,
  }))
  const colours: string[] = p.colours.length ? p.colours : ['Ivory']
  const variants = colours.slice(0, 2).flatMap((colour: string, ci: number) =>
    SIZES.slice(1, 5).map((size, si) => ({
      id: `var-${p.id}-${ci}-${si}`, size, colour, fabric: p.fabric,
      sku: `RV-${p.id.slice(2)}-${colour.slice(0, 3).toUpperCase()}-${size}`,
      price: String(p.price), stockQty: p.labels.includes('archive') ? 1 : int(0, 14), isActive: true,
    })))
  return {
    id: p.id, name: p.title, slug: p.slug,
    description: `${p.subtitle}. From the ${p.collection} collection.`,
    basePrice: String(p.price), currency: 'INR',
    categoryId: cat.id, category: { id: cat.id, name: cat.name, slug: cat.slug },
    allowsCustomStitching: true, howToMeasureVideoUrl: null, allowsStandardSizing: !p.labels.includes('made-to-order'),
    isSale: !!p.compareAt, gstRateOverride: null,
    status: i === 11 ? 'draft' : 'published',
    metaTitle: `${p.title} | Rivaayat`, metaDescription: p.subtitle,
    images, variants, variantCount: variants.length,
    tags: [tags[i % 4], tags[4 + (i % 4)], tags[8 + (i % 4)]],
    measurementParameters: MEASURES.map((name, k) => ({ id: `mp-${p.id}-${k}`, name, unit: 'inch', isRequired: k < 4, sortOrder: k })),
    avgRating: p.rating, reviewCount: p.reviewCount, createdAt: daysAgo(90 - i * 3),
  }
})

/* ── customers ────────────────────────────────────────────── */
const FIRST = ['Aarav', 'Kabir', 'Vihaan', 'Arjun', 'Reyansh', 'Ishaan', 'Ayaan', 'Dhruv', 'Rohan', 'Aditya', 'Karan', 'Zoya',
  'Ananya', 'Meera', 'Tara', 'Imran', 'Farhan', 'Siddharth', 'Nikhil', 'Rahul', 'Devansh', 'Arnav', 'Yash', 'Samar']
const LAST = ['Mehta', 'Rathore', 'Shekhawat', 'Kapoor', 'Malhotra', 'Bhandari', 'Singh', 'Joshi', 'Qureshi', 'Iyer', 'Nair',
  'Bose', 'Chauhan', 'Agarwal', 'Sethi', 'Khanna']
const CITIES = [['Jodhpur', 'Rajasthan', '342001'], ['Jaipur', 'Rajasthan', '302001'], ['Mumbai', 'Maharashtra', '400050'],
  ['Delhi', 'Delhi', '110021'], ['Bengaluru', 'Karnataka', '560038'], ['Hyderabad', 'Telangana', '500034'],
  ['Pune', 'Maharashtra', '411001'], ['Ahmedabad', 'Gujarat', '380009'], ['Lucknow', 'Uttar Pradesh', '226001'], ['Udaipur', 'Rajasthan', '313001']]

export const customers: Row[] = Array.from({ length: 34 }, (_, i) => {
  const first = FIRST[i % FIRST.length]
  const last = pick(LAST)
  return {
    id: uid('usr', i + 1), name: `${first} ${last}`,
    email: `${first}.${last}${i}@example.com`.toLowerCase(),
    phone: `+91 90000 ${String(10000 + i * 137).slice(-5)}`,
    role: 'customer', isActive: i !== 7, createdAt: daysAgo(int(5, 160)),
    orderCount: 0, totalSpent: 0, lastOrderAt: null as string | null,
    city: pick(CITIES),
  }
})

/* ── orders ───────────────────────────────────────────────── */
const FLOW = ['placed', 'confirmed', 'in_production', 'ready_to_dispatch', 'dispatched', 'delivered']
const NEXT: Record<string, string[]> = {
  placed: ['confirmed', 'hold', 'cancelled'], confirmed: ['in_production', 'hold', 'cancelled'],
  in_production: ['ready_to_dispatch', 'hold'], ready_to_dispatch: ['dispatched', 'hold'],
  dispatched: ['delivered'], delivered: ['exchange'], hold: ['confirmed', 'cancelled'], exchange: ['delivered'], cancelled: [],
}
export const nextStatuses = (s: string) => NEXT[s] ?? []

const gstRate = (price: number) => (price > 2500 ? 12 : 5)

export const orders: Row[] = Array.from({ length: 72 }, (_, i) => {
  const age = Math.floor((i / 72) * 58) + (i % 3)
  const customer = i % 9 === 4 ? null : customers[int(0, customers.length - 1)]
  const count = rand() < 0.75 ? 1 : 2
  const items = Array.from({ length: count }, (_, k) => {
    const p = products[int(0, 10)]
    const custom = rand() < 0.35
    const v = custom ? null : pick(p.variants as Row[])
    const unit = Number(p.basePrice)
    const tax = Math.round((unit * gstRate(unit)) / (100 + gstRate(unit)))
    return {
      id: `oi-${i}-${k}`, productId: p.id, variantId: v?.id ?? null, quantity: 1, unitPrice: String(unit), isCustom: custom,
      taxRate: String(gstRate(unit)), taxAmount: String(tax),
      measurements: custom ? MEASURES.slice(0, 5).map((parameterName, m) => ({
        id: `ms-${i}-${k}-${m}`, parameterName, value: String([40, 34, 17.5, 24.5, 42][m] + int(-2, 2)), unit: 'inch' })) : [],
      product: { name: p.name, images: p.images }, variant: v,
    }
  })
  const subtotal = items.reduce((s, it) => s + Number(it.unitPrice), 0)
  const discount = i % 6 === 0 ? Math.round(subtotal * 0.1) : 0
  const shipping = subtotal - discount >= 25000 ? 0 : 450
  const tax = items.reduce((s, it) => s + Number(it.taxAmount), 0)
  const total = subtotal - discount + shipping
  let status: string
  if (age > 20) status = rand() < 0.88 ? 'delivered' : rand() < 0.5 ? 'cancelled' : 'exchange'
  else if (age > 12) status = pick(['dispatched', 'delivered', 'delivered', 'ready_to_dispatch'])
  else if (age > 5) status = pick(['in_production', 'in_production', 'confirmed', 'ready_to_dispatch', 'hold'])
  else status = pick(['placed', 'placed', 'confirmed', 'in_production'])
  const method = pick(['online', 'online', 'online', 'cod', 'card'])
  const paid = status === 'cancelled' ? 'refunded' : method === 'cod' && FLOW.indexOf(status) < 5 ? 'pending' : 'success'
  const [city, st, pin] = customer ? customer.city : pick(CITIES)
  const createdAt = daysAgo(age)
  const reached = status === 'cancelled' || status === 'hold' || status === 'exchange' ? 2 : FLOW.indexOf(status)
  // Each step after the order, spread over the time since it was placed.
  const placedAt = new Date(createdAt).getTime()
  const stepAt = (k: number, of: number) => new Date(placedAt + ((NOW.getTime() - placedAt) * k) / (of + 1)).toISOString()
  const steps = reached + (['cancelled', 'hold', 'exchange'].includes(status) ? 1 : 0)
  const history = FLOW.slice(0, reached + 1).map((to, k) => ({
    at: k ? stepAt(k, steps) : createdAt, from: k ? FLOW[k - 1] : null, to,
    reason: k === 0 ? 'Order placed on the storefront' : null, by: k === 0 ? null : 'Demo admin' }))
  if (['cancelled', 'hold', 'exchange'].includes(status)) {
    history.push({ at: stepAt(steps, steps), from: FLOW[reached], to: status,
      reason: status === 'cancelled' ? 'Customer changed the wedding date' : status === 'hold' ? 'Waiting on a measurement check' : 'Exchange approved for a different size', by: 'Demo admin' })
  }
  return {
    id: uid('ord', i + 1), orderNumber: `RV-${26000 + 72 - i}`, status,
    subtotal: String(subtotal), taxAmount: String(tax), shippingAmount: String(shipping), discountAmount: String(discount),
    discountLines: discount ? [{ kind: 'voucher', label: 'Code SHAADI10', amount: discount }] : [],
    totalAmount: String(total), currency: 'INR', paymentMethod: method, paymentStatus: paid,
    payment: { gateway: method === 'cod' ? 'cod' : 'razorpay (demo)', transactionId: method === 'cod' ? null : `pay_DEMO${1000 + i}`,
      providerOrderId: method === 'cod' ? null : `order_DEMO${2000 + i}`, failureReason: null,
      refundedAmount: paid === 'refunded' ? String(total) : null, paidAt: paid === 'success' ? createdAt : null },
    statusReason: history[history.length - 1].reason,
    items,
    addressSnapshot: { recipientName: customer?.name ?? 'Guest customer', phone: customer?.phone ?? '+91 90000 00000',
      line1: `${int(10, 240)}, ${pick(['Ratanada', 'Sardarpura', 'Civil Lines', 'Bandra West', 'Indiranagar', 'Jubilee Hills', 'Koregaon Park'])}`,
      line2: null, city, state: st, postalCode: pin, country: 'India' },
    createdAt, updatedAt: history[history.length - 1].at,
    customer: { name: customer?.name ?? 'Guest customer', email: customer?.email ?? `guest${i}@example.com`, phone: customer?.phone ?? null, isGuest: !customer },
    customerId: customer?.id ?? null,
    statusHistory: history,
  }
})
orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

for (const o of orders) {
  const c = customers.find((x) => x.id === o.customerId)
  if (!c) continue
  c.orderCount++
  if (o.status !== 'cancelled') c.totalSpent += Number(o.totalAmount)
  if (!c.lastOrderAt || o.createdAt > c.lastOrderAt) c.lastOrderAt = o.createdAt
}

/* ── shipments ────────────────────────────────────────────── */
export const shipments: Row[] = orders
  .filter((o) => ['ready_to_dispatch', 'dispatched', 'delivered', 'exchange'].includes(o.status))
  .map((o, i) => {
    const status = o.status === 'ready_to_dispatch' ? 'booked' : o.status === 'dispatched' ? 'in_transit' : 'delivered'
    const courier = pick(['Delhivery', 'Blue Dart', 'DTDC'])
    const tn = `DEMO${String(780000 + i * 17)}`
    return {
      id: uid('shp', i + 1), orderId: o.id, provider: 'manual', courier, trackingNumber: tn,
      trackingUrl: null, labelUrl: null, status,
      dispatchedAt: status === 'booked' ? null : o.statusHistory.find((h: Row) => h.to === 'dispatched')?.at ?? o.updatedAt,
      deliveredAt: status === 'delivered' ? o.updatedAt : null, createdAt: o.updatedAt,
      order: { id: o.id, orderNumber: o.orderNumber, status: o.status },
    }
  })

/* ── reviews & questions ──────────────────────────────────── */
const REVIEW_TEXT = [
  'Fit was exact to the measurements I sent. The embroidery is finer in person.',
  'Wore it for my brother\'s wedding. Three people asked where it was from.',
  'Lovely cloth, but delivery took a week longer than promised.',
  'The card naming the karigar was a beautiful touch.',
  'Sleeves ran slightly long; the free alteration fixed it.',
  'Colour is deeper than the photos. I prefer it.',
]
export const reviews: Row[] = Array.from({ length: 16 }, (_, i) => {
  const p = products[i % 11]
  const c = customers[(i * 5) % customers.length]
  return {
    id: uid('rev', i + 1), productId: p.id, userId: c.id, rating: pick([5, 5, 4, 4, 3]),
    comment: pick(REVIEW_TEXT), photos: null, status: i < 7 ? 'pending' : i % 5 === 0 ? 'rejected' : 'approved',
    user: { name: c.name }, product: { name: p.name, images: p.images }, createdAt: daysAgo(int(1, 40)),
  }
})

const QUESTIONS = [
  'Can the churidar be made a little looser at the ankle?',
  'Is the zari real silver or tested?',
  'How long does made-to-measure take for a December wedding?',
  'Can I get the stole in a different colour?',
  'Do you ship to Dubai, and are duties included?',
  'Is this fabric warm enough for an outdoor winter wedding?',
]
export const questions: Row[] = Array.from({ length: 10 }, (_, i) => {
  const p = products[(i * 3) % 11]
  const c = customers[(i * 7) % customers.length]
  const answered = i >= 4
  return {
    id: uid('qst', i + 1), productId: p.id, userId: c.id, question: QUESTIONS[i % QUESTIONS.length],
    answer: answered ? 'Yes. Mention it in the order note and the atelier will confirm before cutting.' : null,
    answeredBy: answered ? 'Demo admin' : null, answeredAt: answered ? daysAgo(int(1, 10)) : null,
    status: answered ? 'approved' : 'pending', createdAt: daysAgo(int(2, 30)),
    user: { name: c.name, email: c.email }, product: { id: p.id, name: p.name, slug: p.slug },
  }
})

/* ── exchanges ────────────────────────────────────────────── */
export const exchanges: Row[] = orders.filter((o) => ['exchange', 'delivered'].includes(o.status)).slice(0, 7).map((o, i) => {
  const it = o.items[0]
  const status = ['pending', 'pending', 'approved', 'completed', 'rejected', 'pending', 'completed'][i]
  return {
    id: uid('exc', i + 1), orderId: o.id, orderNumber: o.orderNumber, orderItemId: it.id, productId: it.productId,
    productName: it.product.name, size: it.variant?.size ?? null, colour: it.variant?.colour ?? null, quantity: 1, isCustom: it.isCustom,
    reason: pick(['Chest fits tight; would like the next size', 'Colour differs from what I expected', 'Sleeve length is too long']),
    status, adminNote: status === 'rejected' ? 'Made-to-measure pieces are altered rather than exchanged.' : status === 'pending' ? null : 'Replacement on its way.',
    requestedAt: daysAgo(int(1, 14)), resolvedAt: status === 'pending' ? null : daysAgo(int(0, 3)),
    replacementShipmentId: null, order: { id: o.id, orderNumber: o.orderNumber }, customer: o.customer,
  }
})
export const exchangeNext = (s: string) => (s === 'pending' ? ['approved', 'rejected'] : s === 'approved' ? ['completed'] : [])

/* ── notifications ────────────────────────────────────────── */
const N_TYPES = ['order_confirmed', 'dispatched', 'delivered', 'order_status_update', 'abandoned_cart', 'exchange_update']
export const notifications: Row[] = orders.slice(0, 30).map((o, i) => {
  const channel = i % 3 === 0 ? 'whatsapp' : 'email'
  const status = i === 2 || i === 11 ? 'failed' : i < 2 ? 'queued' : 'sent'
  return {
    id: uid('ntf', i + 1), userId: o.customerId, orderId: o.id, channel, type: N_TYPES[i % N_TYPES.length], status,
    recipient: channel === 'email' ? o.customer.email : o.customer.phone ?? '+91 90000 00000',
    attempts: status === 'failed' ? 3 : status === 'queued' ? 0 : 1,
    lastError: status === 'failed' ? 'Demo: the mailbox rejected the message' : null,
    sentAt: status === 'sent' ? o.updatedAt : null, createdAt: o.updatedAt,
    user: o.customer.name ? { name: o.customer.name, email: o.customer.email } : null, orderNumber: o.orderNumber,
  }
})

/* ── offers ───────────────────────────────────────────────── */
export const vouchers: Row[] = [
  ['SHAADI10', 'percentage', 10, 20000, 5000, 200, 1, 64],
  ['WELCOME1500', 'fixed', 1500, 12000, null, 500, 1, 118],
  ['ATELIER5', 'percentage', 5, null, 2500, null, 3, 41],
  ['DIWALI26', 'percentage', 15, 40000, 10000, 100, 1, 100],
].map(([code, discountType, value, min, max, limit, per, used], i) => ({
  id: uid('vch', i + 1), code, discountType, value, minimumOrderAmount: min, maxDiscountAmount: max, usageLimit: limit,
  perUserLimit: per, usedCount: used, isActive: i !== 3, validFrom: daysAgo(90), validTo: i === 3 ? daysAgo(20) : daysAgo(-60), createdAt: daysAgo(95),
}))
export const directDiscounts: Row[] = [
  { name: 'Winter wedding: 8% off sherwanis', discountType: 'percentage', value: '8', conditions: { categoryIds: ['cat-sherwani'] }, usedCount: 23 },
  { name: '₹2,000 off orders above ₹60,000', discountType: 'fixed', value: '2000', conditions: { minimumOrderAmount: 60000 }, usedCount: 9 },
  { name: 'Everyday handloom: 18% off', discountType: 'percentage', value: '18', conditions: { productIds: ['p-005', 'p-009'] }, usedCount: 37 },
].map((d, i) => ({ id: uid('dsc', i + 1), validFrom: daysAgo(30), validTo: daysAgo(-45), usageLimit: null, isActive: true, createdAt: daysAgo(32), ...d }))

/* ── storefront content ───────────────────────────────────── */
export const banners: Row[] = [
  ['Mehtab · Autumn Winter 2026', 'Cloth that remembers', 'whose hands made it.', 'Enter the collection', '/shop/kurta'],
  ['Made to measure, no surcharge', 'Six numbers.', 'One kurta. Cut to you.', 'Start a custom order', '/custom'],
  ['The Archive', 'One of one,', 'and never remade.', 'See what remains', '/shop/waistcoat'],
].map(([title, heading, headingAccent, ctaLabel, linkUrl], i) => ({
  id: uid('bnr', i + 1), title, imageUrl: `${STORE}img/hero-0${i + 1}.svg`, mobileImageUrl: null,
  heading, headingAccent, description: null, ctaLabel, linkUrl, position: 'hero', bgColor: null, imagePosition: 'center',
  isActive: true, sortOrder: i + 1, createdAt: daysAgo(40 - i),
}))

export const collections: Row[] = [
  ['mehtab-aw26', 'Mehtab · Autumn Winter 2026', 'Indigo, saffron and ivory for the winter wedding season.', ['p-001', 'p-002', 'p-007', 'p-010']],
  ['the-archive', 'The Archive', 'One-of-one pieces built around found cloth.', ['p-003', 'p-012']],
  ['everyday-handloom', 'Everyday Handloom', 'Khadi and chanderi cut for a Tuesday rather than a wedding.', ['p-004', 'p-005', 'p-009']],
].map(([slug, name, description, ids], i) => ({
  id: uid('col', i + 1), slug, name, description, imageUrl: `${STORE}img/cat-${['sherwani', 'waistcoat', 'kurta'][i]}.svg`,
  isActive: i !== 2 || true, sortOrder: i + 1, validFrom: null, validTo: null, productIds: ids,
  status: 'Live', createdAt: daysAgo(60), updatedAt: daysAgo(4),
}))

export const homepageSections: Row[] = [
  ['hero', 'Hero', 'The full-bleed slideshow at the top'], ['marquee', 'Marquee', 'The scrolling promise strip'],
  ['new-arrivals', 'New arrivals', 'Products labelled new'], ['editorial', 'Editorial split', 'Story block with a portrait'],
  ['categories', 'Shop by garment', 'Category tiles'], ['manifesto', 'Manifesto', 'The founder\'s line'],
  ['bestsellers', 'Most requested', 'Bestseller rail'], ['countdown', 'Wedding calendar', 'Countdown to the commission cut-off'],
  ['atelier', 'Inside the atelier', 'The makers block'], ['promo-trio', 'Promo trio', 'Three service cards'],
  ['value-props', 'Value props', 'Shipping, returns, fibres'], ['testimonials', 'Testimonials', 'What people write back'],
  ['journal', 'Journal', 'Latest three posts'],
].map(([sectionKey, label, description], i) => ({ id: `hs-${i + 1}`, sectionKey, label, description, isVisible: i !== 7, sortOrder: i + 1 }))

export const policies: Row[] = [
  ['shipping', 'Shipping', 'Every piece travels in a hand-stitched muslin bag. Free shipping above ₹25,000; duties are included at checkout for international orders.'],
  ['exchanges', 'Exchanges', 'Thirty days to change your mind on ready-to-wear pieces, unworn with tags on. Made-to-measure pieces are altered free instead.'],
  ['privacy', 'Privacy', 'Sample policy for the demo. The real store\'s policy is published on its own site.'],
  ['terms', 'Terms of sale', 'Sample terms for the demo.'],
].map(([slug, title, content], i) => ({ id: uid('pol', i + 1), slug, title, content: `<p>${content}</p>`, isPublished: i < 3, sortOrder: i + 1, createdAt: daysAgo(100), updatedAt: daysAgo(10 - i) }))

export const sizeCharts: Row[] = ['36', '38', '40', '42', '44', '46'].flatMap((label, i) =>
  ['cat-kurta', 'cat-sherwani'].map((categoryId, k) => ({
    id: `sz-${k}-${i}`, categoryId, label, chest: 36 + i * 2, waist: 30 + i * 2, hip: 37 + i * 2, shoulder: 16.5 + i * 0.5,
    sleeve: 24 + i * 0.25, length: k ? 40 + i * 0.5 : 42 + i * 0.5, sortOrder: i,
    category: { id: categoryId, name: categoryId === 'cat-kurta' ? 'Kurta' : 'Sherwani' } })))

export const shippingZones: Row[] = [
  ['India', ['IN'], 450, 25000], ['Gulf', ['AE', 'SA', 'QA', 'OM', 'KW', 'BH'], 2800, 90000],
  ['UK & Europe', ['GB', 'FR', 'DE', 'NL'], 3500, 120000], ['North America', ['US', 'CA'], 3900, 120000],
].map(([name, countries, rate, free], i) => ({ id: uid('zone', i + 1), name, countries, rate, freeShippingThreshold: free, createdAt: daysAgo(110) }))

export const settings: Row[] = [
  ['exchangeEnabled', 'true', 'Exchanges', 'Let customers request an exchange from their order page', 'boolean'],
  ['lowStockThreshold', '3', 'Low-stock alert', 'Flag a variant on the dashboard at or below this many in stock', 'number'],
  ['codEnabled', 'true', 'Cash on delivery', 'Offer COD at checkout within India', 'boolean'],
  ['codMaxAmount', '50000', 'COD limit', 'Largest order total COD is offered for, in ₹', 'number'],
  ['whatsappNumber', '+91 90000 00000', 'WhatsApp concierge', 'Number the storefront\'s chat button opens (demo)', 'string'],
].map(([key, value, label, description, valueType]) => ({ key, value, label, description, valueType, updatedAt: daysAgo(6) }))

/* ── staff, roles, permissions, audit ─────────────────────── */
const PERMS = [
  ['orders.read', 'View orders', 'Orders'], ['orders.update', 'Change order status', 'Orders'], ['orders.refund', 'Refund orders', 'Orders'],
  ['products.read', 'View products', 'Catalogue'], ['products.write', 'Edit products', 'Catalogue'], ['content.write', 'Edit banners & homepage', 'Content'],
  ['reviews.moderate', 'Moderate reviews', 'Customers'], ['customers.read', 'View customers', 'Customers'],
  ['shipments.write', 'Book shipments', 'Fulfilment'], ['reports.read', 'View reports', 'Reports'], ['offers.write', 'Manage offers', 'Offers'],
  ['settings.write', 'Change settings', 'Settings'],
]
export const permissions: Row[] = PERMS.map(([key, label, groupName], i) => ({ id: `perm-${i + 1}`, key, label, groupName, isSystem: true, createdAt: daysAgo(150) }))
const byKeys = (keys: string[]) => permissions.filter((p) => keys.includes(p.key))
export const roles: Row[] = [
  { id: 'role-1', name: 'Store manager', permissions: byKeys(PERMS.map((p) => p[0])) },
  { id: 'role-2', name: 'Fulfilment', permissions: byKeys(['orders.read', 'orders.update', 'shipments.write']) },
  { id: 'role-3', name: 'Content editor', permissions: byKeys(['products.read', 'products.write', 'content.write', 'reviews.moderate']) },
]
export const staff: Row[] = [
  ['Priya Rathore', 'role-1'], ['Manish Soni', 'role-2'], ['Farah Khan', 'role-3'], ['Vikram Gehlot', 'role-2'],
].map(([name, roleId], i) => ({
  id: uid('stf', i + 1), userId: uid('emp', i + 1), roleId,
  user: { name, email: `${name.split(' ')[0].toLowerCase()}@rivaayat.example` },
  role: roles.find((r) => r.id === roleId), createdAt: daysAgo(80 - i * 9),
}))

const ACTIONS = [['order.status_changed', 'order'], ['product.updated', 'product'], ['banner.updated', 'banner'],
  ['voucher.created', 'voucher'], ['review.approved', 'review'], ['shipment.booked', 'shipment'], ['settings.updated', 'settings']]
export const auditLogs: Row[] = Array.from({ length: 40 }, (_, i) => {
  const [action, entityType] = ACTIONS[i % ACTIONS.length]
  const who = staff[i % staff.length]
  return {
    id: uid('log', i + 1), actorId: who.userId, actorName: who.user.name, actorEmail: who.user.email, action, entityType,
    entityId: entityType === 'order' ? orders[i % orders.length].id : `${entityType}-${i}`,
    metadata: entityType === 'order' ? { orderNumber: orders[i % orders.length].orderNumber } : null, createdAt: daysAgo(Math.floor(i / 2)),
  }
})

export const DEMO_USER = {
  id: 'demo-admin', name: 'Demo admin', email: 'demo@rivaayat.example', phone: null, avatarUrl: null,
  role: 'admin' as const, isActive: true, createdAt: daysAgo(200), updatedAt: daysAgo(1),
}
export { daysAgo, NOW }
