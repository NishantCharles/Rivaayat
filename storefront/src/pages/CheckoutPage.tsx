import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart, cartCount } from '@/store/cart';
import { useAuth } from '@/store/auth';
import { API_ENABLED } from '@/lib/config';
import { useQuery, invalidateQueries, setQueryData } from '@/lib/useQuery';
import { bagCheckedOut, refreshBag } from '@/lib/bag';
import { emailError, indianPinError, indianStateError, nameError, normalisePhone, phoneError } from '@/lib/validation';
import { LAST_ORDER_KEY } from '@/lib/orders';
import { inr } from '@/lib/utils';
import { asset } from '@/lib/image';
import { listAddresses, type Address } from '@/api/account';
import { getPublicSettings, placeOrder, quote as fetchQuote, type PaymentChoice, type QuoteInput } from '@/api/orders';
import { errorText } from '@/api/client';
import type { PriceQuote } from '@/data/types';
import { Field } from '@/components/account/Field';
import { StateField } from '@/components/account/StateField';
import { Button, ButtonLink } from '@/components/primitives/Button';
import { Notice, PageLoading, Spinner } from '@/components/primitives/States';
import { OrderTotals } from '@/components/order/OrderTotals';
import { CurrencySelect, useApproxText } from '@/components/checkout/Currency';
import { AddressForm } from '@/pages/account/AddressesPage';
import { payOnline } from '@/lib/payment';

/* Checkout (M2): delivery, payment and the price, in one page.

   Every figure in the summary comes from POST /orders/quote — the same
   calculation POST /orders/checkout charges — so the total shown is the total
   placed. Payment is cash on delivery, or online through Razorpay when the
   shop has switched it on: the order is placed first (stock held, payment
   pending), then Razorpay's window opens against the amount the API fixed. */
export function CheckoutPage() {
  if (!API_ENABLED) return <PreviewCheckout />;
  return <Checkout />;
}

function PreviewCheckout() {
  return (
    <section className="container section-xl" style={{ textAlign: 'center' }}>
      <p className="eyebrow">Preview</p>
      <h1 className="t-display" style={{ margin: '1rem 0' }}>Checkout opens with the live store.</h1>
      <p className="t-lead measure" style={{ margin: '0 auto 2rem' }}>
        This is a preview of the storefront. Your bag works here; placing an order needs the live site.
      </p>
      <Link to="/shop/all" className="btn btn-primary">Browse the collection</Link>
    </section>
  );
}

const PIN = /^\d{6}$/;
const ADDRESSES_KEY = 'me:addresses';

interface GuestForm {
  email: string;
  phone: string;
  recipientName: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
}
const EMPTY_GUEST: GuestForm = { email: '', phone: '', recipientName: '', line1: '', line2: '', city: '', state: '', postalCode: '' };

function Checkout() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const lines = useCart((s) => s.lines);
  const cartToken = useCart((s) => s.cartToken);

  /* The bag is re-read on arrival: checkout must start from what the server
     holds, not from what this tab last saw. */
  const [ready, setReady] = useState(false);
  useEffect(() => { void refreshBag().finally(() => setReady(true)); }, []);

  // ── Delivery: a member picks a saved address; a guest types one ──
  const addresses = useQuery(user ? ADDRESSES_KEY : null, listAddresses);
  const [addressId, setAddressId] = useState('');
  const [addingAddress, setAddingAddress] = useState(false);
  useEffect(() => {
    const list = addresses.data;
    if (!list || addressId) return;
    const pick = list.find((a) => a.isDefault) ?? list[0];
    if (pick) setAddressId(pick.id);
  }, [addresses.data, addressId]);
  const chosen = addresses.data?.find((a) => a.id === addressId) ?? null;

  const [recipientName, setRecipientName] = useState(user?.name ?? '');
  const [recipientPhone, setRecipientPhone] = useState(user?.phone ?? '');
  const [guest, setGuest] = useState<GuestForm>(EMPTY_GUEST);
  const setG = (k: keyof GuestForm) => (e: React.ChangeEvent<HTMLInputElement>) => setGuest((g) => ({ ...g, [k]: e.target.value }));

  // ── Voucher ──
  const [voucherInput, setVoucherInput] = useState('');
  const [voucher, setVoucher] = useState('');
  const [voucherError, setVoucherError] = useState('');
  const [applying, setApplying] = useState(false);

  // ── Quote: re-priced whenever the bag, the destination or the voucher changes ──
  const live = lines.filter((l) => !l.pending);
  const bagSignature = live.map((l) => `${l.key}:${l.qty}:${l.price}`).join('|');
  const guestPin = PIN.test(guest.postalCode.trim()) ? guest.postalCode.trim() : '';
  const quoteInput: QuoteInput = useMemo(() => (user
    ? { addressId: addressId || undefined, voucherCode: voucher || undefined }
    // A guest's checkout is India-only (the API takes a 6-digit PIN), so the
    // zone is known from the start; the PIN adds a live courier rate when on.
    : { country: 'India', postalCode: guestPin || undefined, voucherCode: voucher || undefined }),
  [user, addressId, guestPin, voucher]);

  const [quote, setQuote] = useState<PriceQuote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoting, setQuoting] = useState(false);
  const quoteSeq = useRef(0);
  useEffect(() => {
    if (!ready || !live.length) return;
    const seq = ++quoteSeq.current;
    setQuoting(true);
    const t = setTimeout(() => {
      fetchQuote(user ? null : cartToken, quoteInput)
        .then((q) => { if (seq === quoteSeq.current) { setQuote(q); setQuoteError(''); } })
        .catch((e) => { if (seq === quoteSeq.current) { setQuote(null); setQuoteError(errorText(e)); } })
        .finally(() => { if (seq === quoteSeq.current) setQuoting(false); });
    }, 250);
    return () => clearTimeout(t);
    /* bagSignature stands in for `live`: a new array every render, but only a
       change of line, quantity or price should re-price. */
  }, [ready, bagSignature, quoteInput, cartToken, user]);

  const applyVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = voucherInput.trim();
    if (!code) return;
    setApplying(true);
    setVoucherError('');
    try {
      // Tried first, so a bad code is reported beside the field and never
      // breaks the summary.
      await fetchQuote(user ? null : cartToken, { ...quoteInput, voucherCode: code });
      setVoucher(code);
    } catch (err) {
      setVoucherError(errorText(err));
    } finally {
      setApplying(false);
    }
  };

  // ── Payment ──
  const settings = useQuery('settings:public', getPublicSettings, { ttl: 10 * 60_000 });
  const onlineOffered = !!settings.data?.onlinePaymentEnabled;
  const [payment, setPayment] = useState<PaymentChoice>('cod');
  // Switched off while this page was open: fall back rather than offer it.
  useEffect(() => { if (!onlineOffered) setPayment('cod'); }, [onlineOffered]);
  /* Cash on delivery as the admin set it: off, or only up to an order total.
     The API refuses both at checkout; this keeps the choice honest before it. */
  const cod = settings.data?.cod;
  const codOffered = cod?.enabled !== false;
  const codLimit = cod && cod.maxOrderAmount > 0 ? cod.maxOrderAmount : 0;
  const codOverLimit = codLimit > 0 && !!quote && quote.total > codLimit;
  const codAvailable = codOffered && !codOverLimit;
  useEffect(() => { if (!codAvailable && onlineOffered) setPayment('online'); }, [codAvailable, onlineOffered]);
  const noWayToPay = !codAvailable && !onlineOffered;

  // ── Place the order ──
  const [submitted, setSubmitted] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  /* Set once an online order exists and Razorpay's window is up. The bag is
     already empty on the server by then, so the form gives way to a holding
     panel rather than flipping to "your bag is empty" behind the window. */
  const [paying, setPaying] = useState<string | null>(null);

  const india = (chosen?.country ?? 'India').trim().toLowerCase() === 'india';
  const memberPhoneError = (v: string) => {
    if (india) return phoneError(v, true);
    const s = normalisePhone(v);
    return !s ? 'Enter a phone number for the courier.' : !/^\+?\d{6,15}$/.test(s) ? 'Enter a valid phone number.' : '';
  };
  const errors: Record<string, string> = user
    ? {
      /* An open "new address" form (or no saved address yet) must block the
         order: `addressId` still pointed at the previous choice, so a half-typed
         new address shipped the parcel to the OLD one. */
      address: addingAddress || !addresses.data?.length
        ? 'Save the new address first, or choose one of your saved addresses.'
        : addressId ? '' : 'Choose where to deliver.',
      recipientName: nameError(recipientName),
      recipientPhone: memberPhoneError(recipientPhone),
    }
    : {
      email: emailError(guest.email),
      phone: phoneError(guest.phone, true),
      recipientName: nameError(guest.recipientName),
      line1: guest.line1.trim() ? '' : 'Enter the house or flat number and street.',
      city: guest.city.trim() ? '' : 'Enter the city.',
      // Guest orders are India-only: a state from the list and a PIN inside it.
      state: indianStateError(guest.state),
      postalCode: indianPinError(guest.postalCode, guest.state),
    };
  const show = (k: string) => (submitted ? errors[k] ?? '' : '');

  /* The visitor's chosen display currency, beside the INR total on the
     button: the summary showed "≈ $52" while "Place order" showed only ₹,
     which read as the choice being ignored. The order is still charged in INR
     — the conversion is the admin's display rate, never a price. */
  const totalApprox = useApproxText(quote ? Math.round(quote.total) : null);
  const totalLabel = quote ? `${inr(Math.round(quote.total))}${totalApprox ? ` (${totalApprox})` : ''}` : '';

  const unavailable = live.filter((l) => l.unavailable);
  const canPlace = ready && live.length > 0 && !unavailable.length && !!quote && !quoting && !placing && !lines.some((l) => l.pending)
    && !noWayToPay;

  const submit = async () => {
    setSubmitted(true);
    setPlaceError('');
    if (Object.values(errors).some(Boolean)) {
      document.querySelector<HTMLElement>('[aria-invalid="true"], .checkout-address-error')?.focus();
      return;
    }
    if (!canPlace) return;
    setPlacing(true);
    const method: PaymentChoice = onlineOffered ? payment : 'cod';
    try {
      const order = user
        ? await placeOrder(null, {
          kind: 'member', addressId, voucherCode: voucher || undefined,
          recipientName: recipientName.trim(), recipientPhone: normalisePhone(recipientPhone),
        }, method)
        : await placeOrder(cartToken, {
          kind: 'guest', voucherCode: voucher || undefined,
          guestEmail: guest.email.trim(), guestPhone: normalisePhone(guest.phone),
          shippingAddress: {
            recipientName: guest.recipientName.trim(), line1: guest.line1.trim(), line2: guest.line2.trim() || undefined,
            city: guest.city.trim(), state: guest.state.trim(), postalCode: guest.postalCode.trim(), country: 'India',
          },
        }, method);
      const email = user ? user.email : guest.email.trim();
      /* Kept for the confirmation page in this tab only. A guest has no other
         way to see the order until the email arrives. */
      const remember = (extra: object = {}) => {
        try {
          sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ order, email, guest: !user, ...extra }));
        } catch { /* private mode — the page then shows a shorter confirmation */ }
      };
      remember();
      bagCheckedOut();
      invalidateQueries('me:orders');

      /* The order exists whatever happens next. A closed window or a declined
         card leaves it held and payable from the confirmation page. */
      if (method === 'online') {
        setPaying(order.number);
        const result = await payOnline(order.id, user ? undefined : email);
        const paid = result.kind === 'paid';
        remember({
          payment: result,
          order: paid
            ? { ...order, paymentStatus: 'success', status: order.status === 'placed' ? 'confirmed' : order.status, canPay: false, canCancel: false }
            : order,
        });
        invalidateQueries('me:orders');
      }
      navigate('/checkout/confirmed', { replace: true });
    } catch (e) {
      setPlaceError(errorText(e));
      setPlacing(false);
      // A sold-out or archived line is now flagged in the summary.
      void refreshBag();
    }
  };

  if (paying) {
    return (
      <section className="container section-xl" style={{ textAlign: 'center' }}>
        <p className="eyebrow">Payment</p>
        <h1 className="t-display" style={{ margin: '1rem 0' }}>Complete your payment.</h1>
        <p className="t-lead measure" style={{ margin: '0 auto 2rem' }}>
          Order <strong>{paying}</strong> is placed and held for you. Finish paying in the Razorpay window — card, UPI
          and bank details are entered there, never on this site.
        </p>
        <Spinner label="Waiting for the payment" />
      </section>
    );
  }

  if (!ready && !live.length) return <PageLoading label="Loading your bag" />;

  if (!live.length) {
    return (
      <section className="container section-xl" style={{ textAlign: 'center' }}>
        <p className="eyebrow">Checkout</p>
        <h1 className="t-display" style={{ margin: '1rem 0' }}>Your bag is empty.</h1>
        <p className="t-lead measure" style={{ margin: '0 auto 2rem' }}>Choose a piece first, then come back here to place the order.</p>
        <ButtonLink to="/shop/all">Browse the collection</ButtonLink>
      </section>
    );
  }

  return (
    <section className="container section-lg">
      <header className="stack-xs" style={{ marginBottom: 'clamp(1.5rem, 4vw, 2.5rem)' }}>
        <p className="eyebrow">Checkout</p>
        <h1 className="t-display">Place your order</h1>
      </header>

      <div className="checkout">
        <div className="checkout__main stack-xl">
          {/* 1 — contact */}
          <section className="checkout-step stack-md" aria-labelledby="co-contact">
            <h2 id="co-contact" className="t-h4"><span className="checkout-step__n">1</span> Contact</h2>
            {user ? (
              <p className="t-sm">
                Signed in as <strong>{user.email}</strong>. Your confirmation goes there.
              </p>
            ) : (
              <>
                <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>
                  Have an account? <Link className="link" to="/account/login?next=/checkout">Sign in</Link> to use your saved
                  addresses and measurements — your bag comes with you.
                </p>
                <div className="form-row">
                  <Field id="co-email" label="Email" type="email" autoComplete="email" maxLength={191}
                         value={guest.email} onChange={setG('email')} error={show('email')}
                         hint="For your order confirmation and to look the order up later." />
                  <Field id="co-phone" label="Mobile number" type="tel" autoComplete="tel" maxLength={20}
                         value={guest.phone} onChange={setG('phone')} error={show('phone')}
                         hint="The courier calls this number." />
                </div>
              </>
            )}
          </section>

          {/* 2 — delivery */}
          <section className="checkout-step stack-md" aria-labelledby="co-delivery">
            <h2 id="co-delivery" className="t-h4"><span className="checkout-step__n">2</span> Delivery</h2>
            {user ? (
              <MemberDelivery
                addresses={addresses.data}
                loading={addresses.loading}
                loadError={addresses.error}
                onRetry={addresses.reload}
                addressId={addressId}
                onChoose={setAddressId}
                adding={addingAddress}
                setAdding={setAddingAddress}
                onSaved={(saved) => {
                  setQueryData<Address[]>(ADDRESSES_KEY, (prev) => {
                    const rest = (prev ?? []).filter((a) => a.id !== saved.id).map((a) => (saved.isDefault ? { ...a, isDefault: false } : a));
                    return [...rest, saved];
                  });
                  setAddressId(saved.id);
                  setAddingAddress(false);
                }}
                error={show('address')}
              />
            ) : (
              <div className="stack-md">
                <Field id="co-name" label="Full name" autoComplete="name" maxLength={120}
                       value={guest.recipientName} onChange={setG('recipientName')} error={show('recipientName')} />
                <Field id="co-line1" label="Address line 1" autoComplete="address-line1" maxLength={255}
                       value={guest.line1} onChange={setG('line1')} error={show('line1')} placeholder="House / flat number, street" />
                <Field id="co-line2" label="Address line 2" optional autoComplete="address-line2" maxLength={255}
                       value={guest.line2} onChange={setG('line2')} placeholder="Area, landmark" />
                <div className="form-row">
                  <Field id="co-city" label="City" autoComplete="address-level2" maxLength={100}
                         value={guest.city} onChange={setG('city')} error={show('city')} />
                  <StateField id="co-state" value={guest.state} error={show('state')}
                              onChange={(state) => setGuest((g) => ({ ...g, state }))} />
                  <Field id="co-pin" label="PIN code" autoComplete="postal-code" inputMode="numeric" maxLength={6}
                         value={guest.postalCode} onChange={setG('postalCode')} error={show('postalCode')} />
                </div>
                <p className="t-meta">
                  Guest orders deliver within India. Shipping abroad? <Link className="link" to="/account/register?next=/checkout">Create an account</Link> and save an international address.
                </p>
              </div>
            )}

            {user && chosen && !addingAddress && (
              <div className="form-row">
                <Field id="co-recipient" label="Name on the parcel" autoComplete="name" maxLength={120}
                       value={recipientName} onChange={(e) => setRecipientName(e.target.value)} error={show('recipientName')} />
                <Field id="co-rphone" label="Delivery phone" type="tel" autoComplete="tel" maxLength={20}
                       value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} error={show('recipientPhone')}
                       hint="The courier calls this number." />
              </div>
            )}
          </section>

          {/* 3 — payment */}
          <section className="checkout-step stack-md" aria-labelledby="co-payment">
            <h2 id="co-payment" className="t-h4"><span className="checkout-step__n">3</span> Payment</h2>
            <div className="choice-list" role="radiogroup" aria-labelledby="co-payment">
              {codAvailable ? (
                <label className="choice" data-selected={payment === 'cod' || undefined}>
                  <input type="radio" className="radio" name="payment" value="cod"
                         checked={payment === 'cod'} onChange={() => setPayment('cod')} />
                  <span className="stack-xs">
                    <span className="t-sm" style={{ color: 'var(--color-ink)' }}>Cash on delivery</span>
                    <span className="t-meta">Pay the courier in cash or UPI when the parcel arrives.</span>
                  </span>
                </label>
              ) : codOffered && (
                <div className="choice" aria-disabled="true">
                  <input type="radio" className="radio" name="payment" value="cod" disabled />
                  <span className="stack-xs">
                    <span className="t-sm">Cash on delivery</span>
                    <span className="t-meta">Available on orders up to {inr(codLimit)}.</span>
                  </span>
                </div>
              )}
              {onlineOffered ? (
                <label className="choice" data-selected={payment === 'online' || undefined}>
                  <input type="radio" className="radio" name="payment" value="online"
                         checked={payment === 'online'} onChange={() => setPayment('online')} />
                  <span className="stack-xs">
                    <span className="t-sm" style={{ color: 'var(--color-ink)' }}>Pay online</span>
                    <span className="t-meta">Cards, UPI, net banking and wallets, in Razorpay's secure window.</span>
                  </span>
                </label>
              ) : (
                <div className="choice" aria-disabled="true">
                  <input type="radio" className="radio" name="payment" value="online" disabled />
                  <span className="stack-xs">
                    <span className="t-sm">Pay online</span>
                    <span className="t-meta">Cards, UPI and net banking — coming soon.</span>
                  </span>
                </div>
              )}
            </div>
            {noWayToPay && (
              <Notice tone="error">
                {codOffered
                  ? `Cash on delivery is available on orders up to ${inr(codLimit)}, and online payment is not available yet. Please reduce the order or contact us.`
                  : 'No payment method is available right now. Please contact us to place this order.'}
              </Notice>
            )}
          </section>
        </div>

        {/* summary */}
        <aside className="checkout__aside" aria-label="Order summary">
          <div className="card card-bordered card-pad stack-md">
            <div className="cluster" style={{ justifyContent: 'space-between' }}>
              <h2 className="t-h4">Your bag</h2>
              <span className="t-meta">{cartCount(live)} piece{cartCount(live) === 1 ? '' : 's'}</span>
            </div>
            <ul className="checkout-lines">
              {live.map((l) => (
                <li key={l.key}>
                  <div className="media media-product">
                    <img src={asset(l.image)} alt="" onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) { img.dataset.fallback = '1'; img.src = asset('/img/cat-new.svg'); }
                    }} />
                  </div>
                  <div className="stack-xs" style={{ minWidth: 0 }}>
                    <p className="t-sm" style={{ color: 'var(--color-ink)' }}>{l.title}</p>
                    <p className="t-meta">{[l.color, l.size, `Qty ${l.qty}`].filter(Boolean).join(' · ')}</p>
                    {l.unavailable && <p className="field-error" style={{ marginTop: 0 }}>{l.unavailable}</p>}
                  </div>
                  <span className="t-sm">{inr(l.price * l.qty)}</span>
                </li>
              ))}
            </ul>
            {unavailable.length > 0 && (
              <Notice tone="error">
                Some pieces cannot be ordered as they are.{' '}
                <button type="button" className="link" onClick={() => useCart.getState().setOpen(true)}>Open your bag</button> to change them.
              </Notice>
            )}

            <form className="voucher" onSubmit={applyVoucher} noValidate>
              {voucher ? (
                <p className="t-sm cluster" style={{ justifyContent: 'space-between' }}>
                  <span>Code <strong>{voucher}</strong> applied</span>
                  <button type="button" className="t-meta link" onClick={() => { setVoucher(''); setVoucherInput(''); }}>Remove</button>
                </p>
              ) : (
                <>
                  <label className="field-label" htmlFor="co-voucher">Gift or discount code</label>
                  <div className="voucher__row">
                    <input id="co-voucher" className="input" maxLength={50} value={voucherInput} autoComplete="off"
                           aria-invalid={!!voucherError || undefined} aria-describedby={voucherError ? 'co-voucher-error' : undefined}
                           onChange={(e) => { setVoucherInput(e.target.value); setVoucherError(''); }} />
                    <Button type="submit" variant="secondary" disabled={applying || !voucherInput.trim()}>{applying ? 'Checking…' : 'Apply'}</Button>
                  </div>
                  {voucherError && <p id="co-voucher-error" className="field-error">{voucherError}</p>}
                </>
              )}
            </form>

            <div aria-live="polite" aria-busy={quoting || undefined}>
              {quote ? (
                <OrderTotals
                  subtotal={quote.subtotal}
                  discount={quote.discount}
                  discountLabel={[quote.voucherDiscount > 0 && voucher ? `Code ${quote.voucherCode ?? voucher}` : '', quote.directDiscount > 0 ? quote.directDiscountName ?? 'Offer' : '']
                    .filter(Boolean).join(' + ') || undefined}
                  discountLines={[
                    { label: `Code ${quote.voucherCode ?? voucher}`, amount: voucher ? quote.voucherDiscount : 0 },
                    { label: quote.directDiscountName ?? 'Offer', amount: quote.directDiscount },
                  ]}
                  shipping={quote.shipping}
                  shippingKnown={quote.shippingKnown}
                  tax={quote.tax}
                  taxBreakdown={quote.taxBreakdown}
                  total={quote.total}
                />
              ) : quoteError ? (
                <Notice tone="error">{quoteError}</Notice>
              ) : (
                <div className="cluster" style={{ justifyContent: 'center', paddingBlock: '1rem' }}><Spinner label="Working out your total" /></div>
              )}
            </div>

            <CurrencySelect id="co-currency" />
            <p className="t-meta">
              {quote && totalApprox
                ? <>You will be charged <strong>{inr(Math.round(quote.total))}</strong> in Indian rupees (INR). {totalApprox} is an approximate conversion for reference; your bank's rate on the day decides the final amount in your currency.</>
                : 'All prices are in Indian rupees (INR); the order is charged in INR.'}
            </p>

            {placeError && <Notice tone="error">{placeError}</Notice>}
            <Button block size="lg" onClick={() => void submit()} disabled={!canPlace}>
              {placing ? 'Placing your order…'
                : payment === 'online' && onlineOffered
                  ? quote ? `Place order and pay · ${totalLabel}` : 'Place order and pay'
                  : quote ? `Place order · ${totalLabel}` : 'Place order'}
            </Button>
            <p className="t-meta">
              By placing the order you agree to our <Link className="link" to="/terms">terms of sale</Link>. Made-to-measure
              pieces are checked by a cutter before anything is cut.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

function MemberDelivery({ addresses, loading, loadError, onRetry, addressId, onChoose, adding, setAdding, onSaved, error }: {
  addresses: Address[] | undefined;
  loading: boolean;
  loadError: unknown;
  onRetry: () => void;
  addressId: string;
  onChoose: (id: string) => void;
  adding: boolean;
  setAdding: (v: boolean) => void;
  onSaved: (a: Address) => void;
  error: string;
}) {
  if (loading) return <Spinner label="Loading your addresses" />;
  if (loadError) {
    return (
      <Notice tone="error">
        {errorText(loadError)} <button type="button" className="link" onClick={onRetry}>Try again</button>
      </Notice>
    );
  }
  const list = addresses ?? [];

  if (adding || list.length === 0) {
    return (
      <div className="stack-md">
        <AddressForm address={null} isFirst={list.length === 0} title="Deliver to a new address"
                     onCancel={() => setAdding(false)} onSaved={(_msg, saved) => onSaved(saved)} />
        {/* Shown under the form too: "Place order" with an unsaved address used
            to do nothing at all, with no message and nowhere for focus to go. */}
        {error && <p className="field-error checkout-address-error" tabIndex={-1}>{error}</p>}
      </div>
    );
  }

  return (
    <div className="stack-md">
      <div className="choice-list" role="radiogroup" aria-label="Delivery address">
        {list.map((a) => (
          <label key={a.id} className="choice" data-selected={a.id === addressId || undefined}>
            <input type="radio" className="radio" name="address" value={a.id}
                   checked={a.id === addressId} onChange={() => onChoose(a.id)} />
            <span className="stack-xs">
              <span className="t-sm" style={{ color: 'var(--color-ink)', textTransform: 'capitalize' }}>
                {a.label}{a.isDefault && <span className="t-meta"> · default</span>}
              </span>
              <span className="t-meta" style={{ lineHeight: 1.5 }}>
                {[a.line1, a.line2, `${a.city}, ${a.state} ${a.postalCode}`, a.country].filter(Boolean).join(', ')}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error && <p className="field-error checkout-address-error" tabIndex={-1}>{error}</p>}
      <div><Button type="button" size="sm" variant="secondary" onClick={() => setAdding(true)}>Deliver somewhere else</Button></div>
    </div>
  );
}
