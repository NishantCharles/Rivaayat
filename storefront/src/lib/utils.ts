export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

/* Order money can carry paise — GST is worked out per piece — so a total is
   shown to the paisa when it has any, and as whole rupees when it does not.
   Rounding ₹1,234.50 to ₹1,235 would show a figure the invoice contradicts. */
export const inrExact = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR',
    minimumFractionDigits: Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

export const discountPct = (price: number, compareAt?: number) =>
  compareAt && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : 0;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export const leadTimeCopy = (days: number) =>
  days === 0 ? 'Ships within 48 hours' : days <= 7 ? `Ships in ${days} days` : `Made to order · ${Math.round(days / 7)} weeks`;
