import { inrExact } from '@/lib/utils';
import { Approx } from '@/components/checkout/Currency';

/* The money lines of a quote or a placed order, in the order an invoice uses.
   Every figure comes from the API — this component adds nothing up itself, so
   the screen can never show a total the order was not charged. */
export function OrderTotals({ subtotal, discount, discountLabel, discountLines, shipping, shippingKnown = true, tax, taxBreakdown, total, totalLabel = 'Total' }: {
  subtotal: number;
  discount: number;
  discountLabel?: string;
  /** Each discount by name (a code, an offer). Shown only when they add up to `discount`. */
  discountLines?: { label: string; amount: number }[];
  shipping: number;
  shippingKnown?: boolean;
  tax: number;
  taxBreakdown?: { rate: number; taxable: number; tax: number }[];
  total: number;
  totalLabel?: string;
}) {
  /* Itemised only when the named lines sum to the discount charged: combined
     discounts are capped at the subtotal, and a list that does not add up to
     the total would read as an arithmetic mistake. */
  const lines = (discountLines ?? []).filter((d) => d.amount > 0);
  const itemised = lines.length > 0 && Math.abs(lines.reduce((n, d) => n + d.amount, 0) - discount) < 0.01;
  return (
    <dl className="totals">
      <div><dt>Subtotal</dt><dd>{inrExact(subtotal)}</dd></div>
      {discount > 0 && (itemised
        ? lines.map((d) => <div key={d.label}><dt>{d.label}</dt><dd className="totals__saving">−{inrExact(d.amount)}</dd></div>)
        : <div><dt>{discountLabel || 'Discount'}</dt><dd className="totals__saving">−{inrExact(discount)}</dd></div>
      )}
      <div>
        <dt>Shipping</dt>
        <dd>{!shippingKnown ? <span className="t-meta">Calculated with your address</span> : shipping === 0 ? 'Complimentary' : inrExact(shipping)}</dd>
      </div>
      {tax > 0 && (
        taxBreakdown && taxBreakdown.length > 1
          ? taxBreakdown.map((t) => (
            <div key={t.rate}><dt>GST {t.rate}%</dt><dd>{inrExact(t.tax)}</dd></div>
          ))
          : <div><dt>GST{taxBreakdown?.[0] ? ` ${taxBreakdown[0].rate}%` : ''}</dt><dd>{inrExact(tax)}</dd></div>
      )}
      <div className="totals__total">
        <dt>{totalLabel}</dt>
        <dd>
          {inrExact(total)}
          <Approx inr={total} className="totals__approx" />
        </dd>
      </div>
    </dl>
  );
}
