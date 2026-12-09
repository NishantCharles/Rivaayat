import { useEffect, useState } from 'react';
import { API_ENABLED } from '@/lib/config';
import { useShippingCopy } from '@/lib/shopSettings';

const MESSAGES = [
  'Complimentary worldwide shipping on orders above ₹25,000',
  'Made-to-measure appointments now open for the winter calendar',
  'Every piece ships in a hand-stitched muslin bag',
];

export function AnnouncementBar() {
  const [i, setI] = useState(0);
  /* The shipping line is the shop's real India zone in the live store (and is
     left out while it loads, or when no zone offers free delivery); the
     designed line stays for the preview build. */
  const ship = useShippingCopy();
  const shipping = API_ENABLED ? (ship && ship.banner !== MESSAGES[2] ? ship.banner : null) : MESSAGES[0];
  const messages = [shipping, MESSAGES[1], MESSAGES[2]].filter((m): m is string => !!m);
  useEffect(() => {
    const t = setInterval(() => setI((n) => n + 1), 5200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="announcement" role="status" aria-live="polite">
      <div className="container">{messages[i % messages.length]}</div>
    </div>
  );
}
