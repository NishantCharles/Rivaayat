import { IconNeedle, IconRuler, IconTruck, IconReturn, IconLeaf, IconGlobe } from '@/components/primitives/Icon';
import { Reveal } from '@/components/primitives/Reveal';
import type { ComponentType } from 'react';
import { API_ENABLED } from '@/lib/config';
import { useShippingCopy } from '@/lib/shopSettings';

/* [CHA] "Our values" three-column text band, extended to a six-cell service grid. */
const ITEMS: { Icon: ComponentType<{ size?: number }>; title: string; body: string }[] = [
  { Icon: IconNeedle, title: 'Made by seventy-one families', body: 'We name the karigar on every order card. They are paid per piece, not per hour.' },
  { Icon: IconRuler,  title: 'Made to measure, standard', body: 'Six measurements for a kurta, no surcharge. Chest sizing is available if you prefer it.' },
  { Icon: IconTruck,  title: 'Shipped in muslin, worldwide', body: 'Every piece travels in a hand-stitched bag. Free above ₹25,000.' },
  /* Exchange-only (SRS FR-10.2): never promise money back. */
  { Icon: IconReturn, title: 'Exchanged if it is not right', body: 'Ask from your order page once it arrives. Made-to-measure pieces are altered free.' },
  { Icon: IconLeaf,   title: 'Natural fibres only', body: 'Silk, cotton, wool, linen. No polyester, including in the linings.' },
  { Icon: IconGlobe,  title: 'Duties handled at checkout', body: 'What you see is the landed price. Nothing to pay on arrival.' },
];

export function ValueProps() {
  /* The live store promises what its India zone actually charges, and does not
     claim duties are handled — checkout computes none. The preview build keeps
     the designed copy. */
  const ship = useShippingCopy();
  const items = API_ENABLED
    ? ITEMS.map((it) =>
      it.Icon === IconTruck
        ? { ...it, title: 'Shipped in muslin', body: `Every piece travels in a hand-stitched bag.${ship?.short ? ` ${ship.short}.` : ''}` }
        : it.Icon === IconGlobe
          ? { ...it, title: 'Priced before you pay', body: 'Delivery is worked out at checkout from your address, before the order is placed.' }
          : it)
    : ITEMS;
  return (
    <section className="section-lg scheme-alabaster">
      <div className="container">
        <div style={{ display: 'grid', gap: '2.5rem clamp(1.5rem, 4vw, 3.5rem)', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 17rem), 1fr))' }}>
          {items.map(({ Icon, title, body }, i) => (
            <Reveal key={title} delay={(i % 3) * 80}>
              <div className="stack-sm">
                <span style={{ color: 'var(--color-accent)' }}><Icon size={22} /></span>
                <h3 className="t-h4">{title}</h3>
                <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
