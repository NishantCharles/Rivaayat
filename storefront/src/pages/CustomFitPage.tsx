import { useEffect, useMemo, useState } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import type { Product } from '@/data/types';
import {
  pointsFor, garmentFor, hasFlat, outOfRange, parseMeasure, profileNamed, toUnit, toInches, toProfileData, fromProfileData, type Unit,
} from '@/data/measurements';
import { useLeaveWarning } from '@/lib/useLeaveWarning';
import { rememberedPick } from '@/components/product/VariantOptions';
import { MeasurementDiagram, UnitToggle } from '@/components/custom/MeasurementDiagram';
import { Button } from '@/components/primitives/Button';
import { Price } from '@/components/primitives/Price';
import { SwatchRow } from '@/components/primitives/Swatch';
import { LoadError, Notice, PageLoading } from '@/components/primitives/States';
import { IconCheck, IconLeft } from '@/components/primitives/Icon';
import { inr, leadTimeCopy } from '@/lib/utils';
import { API_ENABLED } from '@/lib/config';
import { embedUrl } from '@/lib/video';
import { useQuery, setQueryData } from '@/lib/useQuery';
import { useAuth } from '@/store/auth';
import { addToBag } from '@/lib/bag';
import { getProduct, instant } from '@/api/catalogue';
import { createProfile, listProfiles, updateProfile, type MeasurementProfile } from '@/api/account';
import { errorText } from '@/api/client';

export function CustomFitPage() {
  const { slug = '' } = useParams();
  const q = useQuery(`product:${slug}`, () => getProduct(slug), { initial: instant?.product(slug) });

  if (q.loading) return <PageLoading label="Loading the piece" />;
  if (q.error) return <div className="container"><LoadError error={q.error} onRetry={q.reload} title="This piece did not load" /></div>;
  if (!q.data) return <Navigate to="/shop/all" replace />;
  const product = q.data;

  if (product.allowsCustomStitching === false) {
    return (
      <section className="container section-xl" style={{ textAlign: 'center' }}>
        <p className="eyebrow">Standard sizes only</p>
        <h1 className="t-display" style={{ margin: '1rem 0' }}>This piece is not made to measure.</h1>
        <p className="t-lead measure" style={{ margin: '0 auto 2rem' }}>
          It is cut in standard sizes only. Most of the collection can be made to your numbers instead.
        </p>
        <div className="cluster" style={{ justifyContent: 'center', gap: '0.75rem' }}>
          <Link to={`/product/${product.slug}`} className="btn btn-secondary">Back to the piece</Link>
          <Link to="/custom" className="btn btn-primary">Custom orders</Link>
        </div>
      </section>
    );
  }

  return <FitForm key={product.id} product={product} />;
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const inWords = (n: number) => WORDS[n] ?? String(n);

/* The numbers typed for a piece, kept for this tab (sessionStorage) so a
   reload, or a detour to sign in, does not wipe a set taken with a tape.
   Never sent anywhere; closing the tab drops it. */
interface FitDraft { unit: Unit; values: Record<string, string>; color: string }
const draftKey = (productId: string) => `rivaayat-fit-draft:${productId}`;

function readDraft(productId: string): FitDraft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey(productId)) ?? 'null');
    if (!d || (d.unit !== 'in' && d.unit !== 'cm') || typeof d.values !== 'object' || !d.values) return null;
    const values = Object.fromEntries(Object.entries(d.values).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
    if (!Object.values(values).some((v) => v.trim())) return null;
    return { unit: d.unit, values, color: typeof d.color === 'string' ? d.color : '' };
  } catch {
    return null; // storage blocked or a malformed entry: start blank
  }
}

function FitForm({ product }: { product: Product }) {
  /* FR-4.1 — the product's own configured parameters when an admin has set
     any; otherwise the garment's standard set, so no piece is ever
     un-orderable for want of configuration. A "Custom Orders" piece named
     for one garment gets that garment's set (garmentFor). */
  const points = useMemo(
    () => pointsFor(garmentFor(product.category, product.title), product.measurementParameters), [product]);
  const flat = hasFlat(product.category) && points.some((p) => p.marker);
  const video = embedUrl(product.howToMeasureVideoUrl);

  const [draft] = useState(() => readDraft(product.id));
  const [unit, setUnit] = useState<Unit>(draft?.unit ?? 'in');   // inch is the default everywhere
  const [values, setValues] = useState<Record<string, string>>(draft?.values ?? {});
  /* Said until the first edit (any change replaces the values object). */
  const restored = !!draft && values === draft.values;
  const [active, setActive] = useState<string | null>(null);
  /* Its own draft first, then the colour picked on the product page. */
  const [color, setColor] = useState(() => {
    const wanted = [draft?.color, rememberedPick(product.id).color];
    return wanted.find((w) => w && product.colors.some((c) => c.name === w)) ?? product.colors[0]?.name ?? '';
  });
  const [added, setAdded] = useState(false);
  useEffect(() => {
    try {
      if (Object.values(values).some((v) => v.trim())) {
        sessionStorage.setItem(draftKey(product.id), JSON.stringify({ unit, values, color } satisfies FitDraft));
      } else {
        sessionStorage.removeItem(draftKey(product.id));
      }
    } catch { /* storage blocked: the form still works, it just is not kept */ }
  }, [product.id, unit, values, color]);
  /* "In your bag, with these measurements" is only true until a number or the
     colour changes; after that the Add button must come back so the corrected
     set can be added. */
  useEffect(() => { setAdded(false); }, [values, color, unit]);

  /* Switching units converts what is already typed rather than clearing it. */
  const switchUnit = (next: Unit) => {
    if (next === unit) return;
    setValues((prev) => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        const n = parseMeasure(v);
        out[k] = Number.isNaN(n) ? v : String(toUnit(toInches(n, unit), next));
      }
      return out;
    });
    setUnit(next);
  };

  const numberOf = (id: string) => parseMeasure(values[id]);
  const typed = points.filter((p) => values[p.id]?.trim());
  /* Text that is not a number is a format error, not a range one, and does
     not count towards "filled". */
  const notNumber = typed.filter((p) => Number.isNaN(numberOf(p.id)));
  const outside = typed.filter((p) => !notNumber.includes(p) && outOfRange(p, numberOf(p.id), unit));
  const filled = typed.filter((p) => !notNumber.includes(p));
  const invalid = typed.filter((p) => notNumber.includes(p) || outside.includes(p));
  const required = points.filter((p) => p.required);
  const missing = required.filter((p) => !values[p.id]?.trim());
  const complete = missing.length === 0 && invalid.length === 0 && filled.length > 0;

  const saved = useSavedProfiles(points, values, unit, setValues);
  /* Typed numbers not yet in the bag or a saved set: confirm before the tab
     reloads or closes. The draft survives a reload, but not a closed tab. */
  useLeaveWarning(typed.length > 0 && !added && !(saved.current && !saved.dirty));

  const [adding, setAdding] = useState(false);
  /* The bag drawer opens with the line, or with the server's reason when it
     is refused; "In your bag" is only claimed once the line is really there. */
  const addFitToBag = async () => {
    setAdding(true);
    const ok = await addToBag({
      productId: product.id,
      slug: product.slug,
      title: product.title,
      image: product.photoUrls?.[0] ?? product.images[0],
      price: product.price,
      color,
      size: 'Made to measure',
      qty: 1,
      fit: {
        /* Only reference the saved profile while the numbers still match it;
           an edited set travels with the line instead. */
        profileId: saved.current && !saved.dirty ? saved.current.id : undefined,
        profileName: saved.current && !saved.dirty ? saved.current.name : undefined,
        values: toProfileData(points, values, unit),
      },
    });
    setAdding(false);
    setAdded(ok);
  };

  const lead = product.category === 'kurta' && points.length === 6
    ? 'Six numbers is all a kurta takes.'
    : `${inWords(points.length)} measurements for this piece.`;

  return (
    <>
      <div className="container" style={{ paddingTop: '1.5rem' }}>
        <Link to={`/product/${product.slug}`} className="eyebrow link-quiet cluster" style={{ gap: '0.5rem', color: 'var(--color-ink)' }}>
          <IconLeft size={15} /> {product.title}
        </Link>
      </div>

      <header className="container section" style={{ paddingBottom: 0 }}>
        <p className="eyebrow">Custom fitment · no surcharge</p>
        <h1 className="t-h1" style={{ margin: '0.75rem 0 0.75rem' }}>Your measurements</h1>
        <p className="t-lead measure">
          {lead} {flat ? 'Touch a number on the drawing to see where the tape goes, or work down the list.'
                       : 'Each one says where the tape goes.'} A cutter reads every set before anything is cut.
        </p>
      </header>

      <section className="container section">
        <div className="fit">
          {flat ? (
            <div className="stack-md">
              <MeasurementDiagram points={points} active={active} onActivate={setActive} unit={unit} onUnit={switchUnit} />
              {video && <HowToVideo video={video} title={product.title} />}
            </div>
          ) : (
            <div className="fit-stage fit-stage--guide stack-md">
              <p className="eyebrow">How to measure</p>
              {video ? <HowToVideo video={video} title={product.title} /> : (
                <ul className="stack-sm t-sm" style={{ color: 'var(--color-ink-soft)' }}>
                  <li>Use a soft tailor's tape, not a metal one.</li>
                  <li>Measure over a thin shirt, standing relaxed — do not breathe in.</li>
                  <li>Keep the tape level and snug, with room for one finger underneath.</li>
                  <li>Ask someone to help with the shoulder and length; they are hard to take on yourself.</li>
                </ul>
              )}
              <UnitToggle unit={unit} onUnit={switchUnit} inline />
            </div>
          )}

          <div>
            {API_ENABLED && <SavedProfilesBar saved={saved} slug={product.slug} />}

            {restored && (
              <Notice className="fit-restored">
                The numbers you typed earlier are still here.{' '}
                <button type="button" className="link" onClick={() => setValues({})}>Start again</button>
              </Notice>
            )}

            <div className="fit-fields">
              {points.map((p, i) => {
                const raw = values[p.id] ?? '';
                const bad = invalid.includes(p);
                return (
                  <div key={p.id} className="fit-row" data-on={active === p.id}>
                    <span className="fit-row__n">{i + 1}</span>
                    <label htmlFor={`fit-${p.id}`}
                           onMouseEnter={() => setActive(p.id)}
                           onMouseLeave={() => setActive(null)}>
                      {p.label}{!p.required && <em className="fit-row__opt"> · optional</em>}
                      {p.how && <span>{p.how}</span>}
                    </label>
                    <span className="fit-row__in">
                      <input id={`fit-${p.id}`} type="text" inputMode="decimal"
                             value={raw} aria-invalid={bad}
                             placeholder="—"
                             onChange={(e) => setValues((v) => ({ ...v, [p.id]: e.target.value }))}
                             onFocus={() => setActive(p.id)}
                             onBlur={() => setActive(null)} />
                      <span className="fit-row__u">{unit}</span>
                    </span>
                  </div>
                );
              })}
            </div>

            {notNumber.length > 0 && (
              <p className="field-error" style={{ marginTop: '0.85rem' }}>
                Enter a number in {notNumber.map((p) => p.label).join(', ')} — digits only, such as 40 or 40.5.
              </p>
            )}
            {outside.length > 0 && (
              <p className="field-error" style={{ marginTop: '0.85rem' }}>
                {outside.map((p) => p.label).join(', ')} {outside.length === 1 ? 'looks' : 'look'} outside
                the usual range. Check the number before sending — we would rather ask now than after cutting.
              </p>
            )}

            <div className="cluster" style={{ justifyContent: 'space-between', paddingTop: '1rem' }}>
              <span className="t-meta">{filled.length} of {points.length} filled</span>
              <span className="t-meta">Measuring in {unit === 'in' ? 'inches' : 'centimetres'}</span>
            </div>

            {API_ENABLED && <SaveProfileForm saved={saved} canSave={filled.length > 0 && invalid.length === 0} />}

            <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--color-line)', paddingTop: '1.5rem' }}>
              {product.colors.length > 1 && (
                <div className="stack-sm" style={{ marginBottom: '1.25rem' }}>
                  <p className="field-label">Colour · <span style={{ color: 'var(--color-ink)' }}>{color}</span></p>
                  <SwatchRow colors={product.colors} selected={color} onSelect={setColor} large />
                </div>
              )}
              <div className="cluster" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span className="t-sm" style={{ color: 'var(--color-ink)' }}>{product.title}</span>
                <Price price={product.price} from={product.priceFrom} />
              </div>
              <p className="t-meta" style={{ marginBottom: '1.25rem' }}>
                {product.leadTimeDays !== undefined ? `${leadTimeCopy(product.leadTimeDays)} · ` : ''}made to measure at no extra cost
              </p>

              {added ? (
                <div className="cluster" style={{ gap: '0.6rem', color: 'var(--color-success)' }}>
                  <IconCheck size={18} />
                  <span className="t-sm">In your bag, with these measurements.</span>
                </div>
              ) : (
                <Button block disabled={!complete || adding} onClick={() => void addFitToBag()}>
                  {adding ? 'Adding…' : complete ? 'Add to bag in these measurements'
                    : invalid.length ? 'Check the highlighted numbers'
                    : `Fill ${missing.length === required.length ? `all ${required.length}` : `the remaining ${missing.length}`} measurement${missing.length === 1 ? '' : 's'}`}
                </Button>
              )}
              <p className="t-meta" style={{ marginTop: '0.85rem' }}>
                We check the numbers before anything is cut, and confirm {inr(product.price)} and the lead time with you.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function HowToVideo({ video, title }: { video: NonNullable<ReturnType<typeof embedUrl>>; title: string }) {
  return (
    <div className="video-embed">
      <iframe src={video.src} title={`How to measure for the ${title} (${video.provider})`}
              loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
              allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" />
    </div>
  );
}

// ── Saved measurement profiles (FR-4.4) ───────────────────────────────────

type Saved = ReturnType<typeof useSavedProfiles>;

function useSavedProfiles(
  points: ReturnType<typeof pointsFor>,
  values: Record<string, string>,
  unit: Unit,
  setValues: (v: Record<string, string>) => void,
) {
  const user = useAuth((s) => s.user);
  const list = useQuery(API_ENABLED && user ? 'me:measurements' : null, listProfiles);
  const [current, setCurrent] = useState<MeasurementProfile | null>(null);
  /* The numbers as they were when loaded or saved. Compared in centimetres, so
     flipping the unit toggle does not count as an edit. */
  const [snapshot, setSnapshot] = useState('');
  const data = toProfileData(points, values, unit);
  const dirty = !!current && JSON.stringify(data) !== snapshot;

  const load = (id: string) => {
    const p = list.data?.find((x) => x.id === id);
    /* "Enter new measurements" starts from a blank form; keeping the last
       profile's numbers would send them as if freshly taken. */
    if (!p) { setCurrent(null); setValues({}); setSnapshot(''); return; }
    const next = fromProfileData(points, p.measurementData, unit);
    setValues(next);
    setCurrent(p);
    setSnapshot(JSON.stringify(toProfileData(points, next, unit)));
  };

  /* `target` null = a new set. Updating merges: a profile can hold numbers for
     other garments too (a sherwani's hip, a kurta's neck), and saving from a
     kurta must not wipe them. */
  const save = async (name: string, target: MeasurementProfile | null) => {
    const saved = target
      ? await updateProfile(target.id, { name, measurementData: { ...target.measurementData, ...data } })
      : await createProfile(name, data);
    setQueryData<MeasurementProfile[]>('me:measurements', (prev = []) =>
      prev.some((p) => p.id === saved.id) ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]);
    setCurrent(saved);
    setSnapshot(JSON.stringify(data));
    return saved;
  };

  return { user, list, current, dirty, load, save };
}

function SavedProfilesBar({ saved, slug }: { saved: Saved; slug: string }) {
  if (!saved.user) {
    return (
      <p className="t-sm fit-saved">
        <Link className="link" to={`/account/login?next=${encodeURIComponent(`/custom/${slug}`)}`}>Sign in</Link>
        {' '}to use measurements you have saved, or to keep these for next time.
      </p>
    );
  }
  const profiles = saved.list.data ?? [];
  if (saved.list.error) return <p className="t-sm fit-saved" style={{ color: 'var(--color-danger)' }}>Your saved measurements did not load. <button className="link" onClick={saved.list.reload}>Try again</button></p>;
  if (!profiles.length) return null;
  return (
    <div className="fit-saved">
      <label className="field-label" htmlFor="fit-profile">Use saved measurements</label>
      <select id="fit-profile" className="select" value={saved.current?.id ?? ''} onChange={(e) => saved.load(e.target.value)}>
        <option value="">Enter new measurements</option>
        {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </div>
  );
}

function SaveProfileForm({ saved, canSave }: { saved: Saved; canSave: boolean }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  /* The saved set a new name collides with: offered as "update it instead",
     since two sets under one name cannot be told apart in the pickers. */
  const [clash, setClash] = useState<MeasurementProfile | null>(null);
  if (!saved.user) return null;

  const run = async (target: MeasurementProfile | null) => {
    const label = (target ? (target === clash ? target.name : name || target.name) : name).trim();
    if (!label) { setMsg({ tone: 'error', text: 'Give these measurements a name, such as “My wedding fit”.' }); return; }
    const taken = profileNamed(saved.list.data, label, target?.id);
    if (taken) {
      if (target) setMsg({ tone: 'error', text: `You already have measurements named “${taken.name}”. Choose another name.` });
      else { setClash(taken); setMsg(null); }
      return;
    }
    setBusy(true);
    setMsg(null);
    setClash(null);
    try {
      const p = await saved.save(label, target);
      setName('');
      setMsg({ tone: 'success', text: `Saved to your account as “${p.name}”.` });
    } catch (e) {
      setMsg({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fit-save stack-sm">
      {saved.current && saved.dirty && (
        <div className="cluster" style={{ justifyContent: 'space-between', gap: '0.75rem' }}>
          <span className="t-sm">You have changed “{saved.current.name}”.</span>
          <Button size="sm" variant="secondary" disabled={busy || !canSave} onClick={() => run(saved.current)}>Update it</Button>
        </div>
      )}
      <label className="field-label" htmlFor="fit-save-name">Save to your account</label>
      <div className="cluster" style={{ gap: '0.5rem', flexWrap: 'nowrap' }}>
        <input id="fit-save-name" className="input" maxLength={100} value={name} placeholder="e.g. My wedding fit"
               aria-invalid={!!clash || undefined} aria-describedby={clash ? 'fit-save-clash' : undefined}
               onChange={(e) => { setName(e.target.value); setClash(null); }} />
        <Button size="sm" variant="secondary" disabled={busy || !canSave} onClick={() => run(null)} style={{ flex: 'none' }}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </div>
      <p className="field-hint">
        Saved in centimetres whichever unit you type in. Manage them any time under <Link className="link" to="/account/measurements">your measurements</Link>.
      </p>
      {clash && (
        <Notice tone="error">
          <span id="fit-save-clash">You already have measurements named “{clash.name}”. Type another name, or replace its numbers with these.</span>
          <span className="cluster" style={{ gap: '0.75rem', marginTop: '0.6rem' }}>
            <Button size="sm" variant="secondary" disabled={busy || !canSave} onClick={() => run(clash)}>Update “{clash.name}”</Button>
            <button type="button" className="t-sm link-quiet" disabled={busy} onClick={() => setClash(null)}>Cancel</button>
          </span>
        </Notice>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}
