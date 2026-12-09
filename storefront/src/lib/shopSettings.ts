import { useQuery } from '@/lib/useQuery';
import { API_ENABLED } from '@/lib/config';
import { domesticShipping, getPublicSettings } from '@/api/orders';
import { inr } from '@/lib/utils';
import type { ApiPublicSettings } from '@/api/types';

/* The shop settings the storefront shows (GET /settings/public): exchange
   policy, the WhatsApp chat button, currency rates.

   Same query key and lifetime as `useCurrencyRates`, so every caller shares one
   request; `contentSync` refetches it when an admin saves a setting. Preview
   mode has no API and returns null — callers fall back to the designed copy. */
export function usePublicSettings(): ApiPublicSettings | null {
  const q = useQuery(API_ENABLED ? 'settings:public' : null, getPublicSettings, { ttl: 10 * 60_000 });
  return q.data ?? null;
}

/**
 * The exchange-only policy in one sentence, for product pages and the policy
 * page. Never mentions refunds or returns — the shop offers neither (FR-10.2).
 */
export function exchangePolicyLine(settings: ApiPublicSettings | null): string {
  if (settings && settings.exchangeEnabled === false) {
    return 'Every piece is made for you, so sales are final — write to us if anything is not right.';
  }
  const days = settings?.exchangeWindowDays ?? 0;
  return days > 0
    ? `Exchange-only: request an exchange within ${days} days of delivery. Made-to-measure pieces are altered free.`
    : 'Exchange-only: request an exchange from your order page after delivery. Made-to-measure pieces are altered free.';
}

/**
 * The shipping promise, from the shop's own India zone (admin → Shipping
 * Zones), so the product page and banners can never promise a threshold or a
 * rate the checkout then contradicts. Null in preview mode, and until the zones
 * load — callers then keep the designed copy.
 *
 * Duties are deliberately not mentioned: the checkout does not compute any.
 */
export function useShippingCopy(): { short: string; long: string; banner: string } | null {
  const q = useQuery(API_ENABLED ? 'shipping:domestic' : null, domesticShipping, { ttl: 10 * 60_000 });
  if (!API_ENABLED || q.data === undefined) return null;
  const z = q.data;
  if (z?.threshold) {
    return {
      short: `Complimentary shipping within India above ${inr(z.threshold)}`,
      long: `Complimentary shipping within India above ${inr(z.threshold)}${z.rate ? `, otherwise ${inr(z.rate)}` : ''}. International delivery is priced at checkout from your address.`,
      banner: `Complimentary shipping within India on orders above ${inr(z.threshold)}`,
    };
  }
  return {
    short: 'Shipping calculated at checkout',
    long: `${z?.rate ? `Shipping within India is ${inr(z.rate)}. ` : ''}Delivery is priced at checkout from your address, before you place the order.`,
    banner: 'Every piece ships in a hand-stitched muslin bag',
  };
}
