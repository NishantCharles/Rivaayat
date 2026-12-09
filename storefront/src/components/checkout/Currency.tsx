import { useQuery } from '@/lib/useQuery';
import { API_ENABLED } from '@/lib/config';
import { getPublicSettings } from '@/api/orders';
import { useCurrencyChoice } from '@/store/currency';

/* Approximate prices in the visitor's own currency (M2).

   The rates are a shop setting (admin → Settings → "Display currency rates"),
   read from GET /settings/public. Every figure here is labelled approximate and
   sits beside the INR price, which is what is charged: the bank's own rate on
   the day decides what an international card is actually billed. */

/** The rates (1 INR = rate × currency), or none in preview mode or on an older API. */
export function useCurrencyRates(): Record<string, number> {
  const q = useQuery(API_ENABLED ? 'settings:public' : null, getPublicSettings, { ttl: 10 * 60_000 });
  return q.data?.currencyRates ?? {};
}

function format(amount: number, code: string) {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: code, maximumFractionDigits: amount < 100 ? 2 : 0 }).format(amount);
  } catch {
    // A code Intl does not know still reads correctly as "123 XYZ".
    return `${Math.round(amount).toLocaleString('en')} ${code}`;
  }
}

/** "≈ $325" for an INR amount as plain text, or null when INR is chosen or no rate exists —
    for places a component cannot go, such as a button label. */
export function useApproxText(inr: number | null | undefined): string | null {
  const rates = useCurrencyRates();
  const code = useCurrencyChoice((s) => s.code);
  const rate = rates[code];
  if (code === 'INR' || !rate || inr == null) return null;
  return `≈ ${format(inr * rate, code)}`;
}

/** "≈ $325" beside an INR amount, or nothing when INR is chosen or no rate exists. */
export function Approx({ inr, className }: { inr: number; className?: string }) {
  const text = useApproxText(inr);
  if (!text) return null;
  return <span className={className ?? 't-meta'}>{text}</span>;
}

/** The currency picker. Hidden entirely when the shop has no rates set. */
export function CurrencySelect({ id = 'currency' }: { id?: string }) {
  const rates = useCurrencyRates();
  const { code, setCode } = useCurrencyChoice();
  const codes = Object.keys(rates).sort();
  if (!codes.length) return null;
  return (
    <div className="cluster" style={{ gap: '0.5rem' }}>
      <label htmlFor={id} className="t-meta">Show approximate prices in</label>
      <select id={id} className="select" style={{ width: 'auto', minHeight: 0, paddingBlock: '0.3rem' }}
              value={codes.includes(code) ? code : 'INR'} onChange={(e) => setCode(e.target.value)}>
        <option value="INR">INR only</option>
        {codes.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
  );
}
