# Rivaayat

A storefront and admin dashboard for a made-to-measure menswear house: sherwanis, shalwar kameez, kurta sets and waistcoats, cut to each customer's measurements.

**See it:** [the storefront](https://nishantcharles.github.io/Rivaayat/) · [the dashboard](https://nishantcharles.github.io/Rivaayat/dashboard/) (also one click from the storefront: the "Admin panel" tab on the right edge)

This is a public demo. Both apps run on sample data in your browser: the storefront on its own catalogue, the dashboard on made-up customers, orders and reports built from that catalogue. There is no backend, no account and no real customer data here, and nothing you do in the dashboard reaches a real store. Changes reset when you reload.

## What's in it

| Folder | What it is |
|---|---|
| [`storefront/`](storefront) | The shop: home page, collections, product pages with made-to-measure ordering, bag, wishlist. Its design system is documented in [`storefront/DESIGN-SYSTEM.md`](storefront/DESIGN-SYSTEM.md). |
| [`dashboard/`](dashboard) | The admin panel: orders and their status flow, products and variants, measurements, collections, shipments, exchanges, reviews and questions, offers, homepage layout, reports, staff roles and permissions. |

In the demo the dashboard's API client answers every call from [`dashboard/src/demo`](dashboard/src/demo): `seed.ts` holds the sample data, `adapter.ts` plays the server's part in the browser. The production app talks to its own server instead, which is not part of this repository.

## Run it

```bash
npm run install:all   # install both apps
npm run build         # build both into site/ (storefront at /Rivaayat/, dashboard at /Rivaayat/dashboard/)
npm run preview       # serve site/ at http://localhost:4173/Rivaayat/, the way GitHub Pages does
npm run deploy        # build, then publish site/ to the gh-pages branch
```

Each app also runs on its own (`npm run dev` in its folder). The dashboard needs `VITE_DEMO=true` to run without a server.

## Credits

- **Nishant David Charles**: product design and design direction for the storefront and the dashboard; the storefront's design system and front end.
- **Habib Saiyyad** and **Harshit Mathur**: the dashboard's build, the storefront's account, order and checkout features, and the server behind both apps, which stays private.

Built with the team at Microlent Systems.

React 19 · TypeScript · Vite · Tailwind CSS v4 · React Router · Zustand · TanStack Query
