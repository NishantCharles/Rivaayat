import { useLocation } from 'react-router-dom';
import { usePublicSettings } from '@/lib/shopSettings';
import { IconChat } from '@/components/primitives/Icon';

/* The floating WhatsApp chat button on every storefront page (SRS FR-12.4).

   The number and opening message are shop settings (admin → Settings →
   WhatsApp chat button). The API returns `whatsappChat: null` when the button
   is off or no usable number is set, and preview mode has no settings at all —
   both render nothing rather than a button that opens a chat with nobody.

   The number arrives as digits only, already validated server-side, so it goes
   into the wa.me path as-is; the message is URL-encoded. On a product page the
   page's own link is added, so the atelier knows which piece is being asked
   about without a back-and-forth. */
export function WhatsAppButton() {
  const settings = usePublicSettings();
  const { pathname } = useLocation();
  const chat = settings?.whatsappChat;
  if (!chat || !/^\d{8,15}$/.test(chat.number)) return null;

  const onProduct = pathname.startsWith('/product/');
  const text = [chat.message, onProduct ? window.location.href : ''].filter(Boolean).join(' ');
  const href = `https://wa.me/${chat.number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

  return (
    <a className="chat-fab" href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp (opens in a new tab)">
      <IconChat size={22} />
      <span className="chat-fab__label">WhatsApp</span>
    </a>
  );
}
