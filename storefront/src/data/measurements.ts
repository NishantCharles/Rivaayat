import type { MeasurementParameter } from './types';

/** A guide line drawn on the flat while its field is active. */
export interface Guide { x1: number; y1: number; x2: number; y2: number }

export interface MeasurePoint {
  /** DOM-safe id for the field and its marker */
  id: string;
  /** the measurement's name — also the key it is saved under (see api/account.ts) */
  label: string;
  /** how to take it — shown under the label, not in a tooltip */
  how: string;
  /** sane range in inches; anything outside is a typo, not a body */
  min: number;
  max: number;
  required: boolean;
  /** marker position on the 620×860 kurta flat, when this garment has one */
  marker?: { x: number; y: number; guide?: Guide };
}

interface Known {
  how: string;
  min: number;
  max: number;
  kurta?: { x: number; y: number; guide?: Guide };
}

/* Everything the storefront knows about a measurement, by normalised name, so
   a parameter an admin configures as "Chest" or "Sleeve Length" gets its
   how-to line, its range check and — on the kurta — its marker, without the
   admin having to supply any of that. A name not listed here still works; it
   just gets a plain field and a generous range. */
const LIBRARY: Record<string, Known> = {
  chest:    { how: 'Around the fullest part, under the arms', min: 28, max: 60,
              kurta: { x: 398, y: 250, guide: { x1: 187, y1: 250, x2: 433, y2: 250 } } },
  shoulder: { how: 'Seam to seam, straight across the back', min: 13, max: 24,
              kurta: { x: 404, y: 88, guide: { x1: 130, y1: 91, x2: 490, y2: 91 } } },
  length:   { how: 'Shoulder seam straight down to the hem', min: 20, max: 60,
              kurta: { x: 300, y: 706, guide: { x1: 310, y1: 88, x2: 310, y2: 800 } } },
  sleeve:   { how: 'Shoulder seam to the edge of the cuff', min: 18, max: 30,
              kurta: { x: 143, y: 300, guide: { x1: 125, y1: 91, x2: 108, y2: 500 } } },
  neck:     { how: 'Around the base of the neck, one finger loose', min: 12, max: 22,
              kurta: { x: 352, y: 50, guide: { x1: 262, y1: 74, x2: 358, y2: 74 } } },
  waist:    { how: 'Around the natural waist, not the trouser line', min: 24, max: 56,
              kurta: { x: 390, y: 400, guide: { x1: 172, y1: 400, x2: 448, y2: 400 } } },
  hip:      { how: 'Around the fullest part of the seat, feet together', min: 28, max: 62 },
  bicep:    { how: 'Around the fullest part of the upper arm, relaxed', min: 9, max: 22 },
  wrist:    { how: 'Around the wrist bone, one finger loose', min: 5, max: 10 },
  thigh:    { how: 'Around the fullest part of the thigh', min: 16, max: 36 },
  trouser:  { how: 'Waistband straight down to where the hem should fall', min: 30, max: 46 },
  inseam:   { how: 'Crotch seam down the inside leg to the ankle', min: 24, max: 38 },
};

/* "Kurta length", "Sherwani Length", "Sleeve length", "Shoulder width" →
   the library's words. Garment-specific lengths share one range entry. */
const ALIASES: Record<string, string> = {
  kurtalength: 'length', sherwanilength: 'length', kameezlength: 'length', waistcoatlength: 'length',
  garmentlength: 'length', jacketlength: 'length', fulllength: 'length', totallength: 'length',
  sleevelength: 'sleeve', armlength: 'sleeve', shoulderwidth: 'shoulder', shoulders: 'shoulder',
  collar: 'neck', neckround: 'neck', neckcircumference: 'neck', hips: 'hip', seat: 'hip',
  upperarm: 'bicep', biceps: 'bicep', cuff: 'wrist', shalwarlength: 'trouser', trouserlength: 'trouser',
  pantlength: 'trouser', churidarlength: 'trouser', insideleg: 'inseam', bust: 'chest',
};

export const normaliseName = (name: string) => name.toLowerCase().replace(/[^a-z]/g, '');
const known = (name: string) => {
  const n = normaliseName(name);
  return LIBRARY[ALIASES[n] ?? n];
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'm';

function point(label: string, required: boolean, withMarker: boolean, i: number): MeasurePoint {
  const k = known(label);
  return {
    id: `${slug(label)}-${i}`,
    label,
    how: k?.how ?? '',
    min: k?.min ?? 1,
    max: k?.max ?? 120,
    required,
    marker: withMarker ? k?.kurta : undefined,
  };
}

/* The numbers each garment is cut from when the admin has not configured its
   own parameters. The kurta list is the six it is actually cut from — hip,
   bicep and cuff were dropped because the cutter derives them on a garment
   this loose, and asking invites a wrong number for no gain. */
const DEFAULTS: Record<string, string[]> = {
  kurta: ['Chest', 'Shoulder', 'Kurta length', 'Sleeve length', 'Neck', 'Waist'],
  sherwani: ['Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve length', 'Sherwani length', 'Neck'],
  'shalwar-kameez': ['Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve length', 'Kameez length', 'Neck', 'Shalwar length'],
  waistcoat: ['Chest', 'Waist', 'Shoulder', 'Waistcoat length'],
};
const GENERIC = ['Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve length', 'Garment length', 'Neck'];

/* A piece filed outside the four garment categories ("Custom Orders") still
   names its garment — "Bespoke Sherwani". It asks for that garment's numbers,
   so its length is saved as "Sherwani length" and a saved set fits the
   sherwani pages too, rather than a "Garment length" no other form knows.
   A name with no garment word, or with two, keeps the generic list. */
const GARMENT_WORDS: [RegExp, string][] = [
  [/\bshalwar\s+kameez\b/, 'shalwar-kameez'],
  [/\bsherwani\b/, 'sherwani'],
  [/\bkurta\b/, 'kurta'],
  [/\bwaistcoat\b/, 'waistcoat'],
];
export function garmentFor(category: string, name: string): string {
  if (DEFAULTS[category]) return category;
  const n = name.toLowerCase();
  const hits = GARMENT_WORDS.filter(([re]) => re.test(n));
  return hits.length === 1 ? hits[0][1] : category;
}

/** Only the kurta has a technical flat so far; other garments get the list without a drawing. */
export const hasFlat = (category: string) => category === 'kurta';

/** FR-4.1 — the product's configured parameters when it has any, the garment's defaults otherwise. */
export function pointsFor(category: string, params?: MeasurementParameter[]): MeasurePoint[] {
  const flat = hasFlat(category);
  if (params?.length) return params.map((p, i) => point(p.name, p.isRequired, flat, i));
  return (DEFAULTS[category] ?? GENERIC).map((label, i) => point(label, true, flat, i));
}

/** The garments a customer can start a profile for from their account. */
export const GARMENTS: { slug: string; name: string }[] = [
  { slug: 'kurta', name: 'Kurta' },
  { slug: 'sherwani', name: 'Sherwani' },
  { slug: 'shalwar-kameez', name: 'Shalwar Kameez' },
  { slug: 'waistcoat', name: 'Waistcoat' },
];

export type Unit = 'in' | 'cm';

export const IN_TO_CM = 2.54;
export const toUnit = (inches: number, unit: Unit) =>
  unit === 'in' ? inches : Math.round(inches * IN_TO_CM * 10) / 10;
export const toInches = (value: number, unit: Unit) =>
  unit === 'in' ? value : Math.round((value / IN_TO_CM) * 10) / 10;
export const toCm = (value: number, unit: Unit) =>
  unit === 'cm' ? Math.round(value * 10) / 10 : Math.round(value * IN_TO_CM * 10) / 10;
export const fromCm = (cm: number, unit: Unit) =>
  unit === 'cm' ? Math.round(cm * 10) / 10 : Math.round((cm / IN_TO_CM) * 10) / 10;

/** A typed measurement as a number — plain decimals only ("40", "40.5", ".5"),
    else `NaN`. Not `parseFloat`, which reads "40abc" as 40 and would send a
    cutter a number the customer never meant. */
export function parseMeasure(raw: string | undefined): number {
  const s = (raw ?? '').trim();
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

/** The saved set already called `name` (case and spacing ignored), other than
    `exceptId` — the backend refuses a second set under one name. */
export function profileNamed<T extends { id: string; name: string }>(list: T[] | undefined, name: string, exceptId?: string) {
  const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  return list?.find((p) => p.id !== exceptId && key(p.name) === key(name));
}

/** Range check runs in inches, whatever the customer is typing in. */
export function outOfRange(p: MeasurePoint, value: number, unit: Unit) {
  const inches = toInches(value, unit);
  return inches < p.min || inches > p.max;
}

/** Typed values → the saved shape: centimetres keyed by measurement name, blanks left out. */
export function toProfileData(points: MeasurePoint[], values: Record<string, string>, unit: Unit) {
  const out: Record<string, number> = {};
  for (const p of points) {
    const n = parseMeasure(values[p.id]);
    if (!Number.isNaN(n) && n > 0) out[p.label] = toCm(n, unit);
  }
  return out;
}

/* Field names that mean "the length of whatever garment this is" — what a
   product outside the four garment categories asks for (GENERIC). */
const GENERIC_LENGTHS = new Set(['garmentlength', 'length', 'fulllength', 'totallength']);

/** A saved profile → typed values for these fields, matching names loosely ("Sleeve Length" = "sleeve length").

    A field with no exact match still takes a value when it is unambiguous:
    - a body measurement under another name ("Shoulder width" ← "Shoulder"),
      when the profile holds exactly one entry for it;
    - a generic length ("Garment length") ← the profile's one garment length
      ("Sherwani length"). A piece filed under "Custom Orders" asks for the
      generic name, so a sherwani profile left that field blank;
    - a garment's length ("Sherwani length") ← the profile's one generic
      length — a set saved on such a piece before it asked for its garment's
      own length (garmentFor).
    Garment-specific lengths are never swapped for each other — a kurta's
    length is not a sherwani's — and two candidates means no guess at all. */
export function fromProfileData(points: MeasurePoint[], data: Record<string, number>, unit: Unit) {
  const entries = Object.entries(data).filter(([, v]) => typeof v === 'number' && Number.isFinite(v));
  const byName = new Map(entries.map(([k, v]) => [normaliseName(k), v]));
  const concept = (name: string) => { const n = normaliseName(name); return ALIASES[n] ?? n; };
  const out: Record<string, string> = {};
  for (const p of points) {
    let cm = byName.get(normaliseName(p.label));
    if (cm === undefined) {
      const c = concept(p.label);
      const lengthField = c === 'length' || c === 'trouser';
      const generic = GENERIC_LENGTHS.has(normaliseName(p.label));
      if (!lengthField || generic) {
        const candidates = entries.filter(([k]) => concept(k) === c);
        if (candidates.length === 1) cm = candidates[0][1];
      } else if (c === 'length') {
        const candidates = entries.filter(([k]) => GENERIC_LENGTHS.has(normaliseName(k)));
        if (candidates.length === 1) cm = candidates[0][1];
      }
    }
    if (typeof cm === 'number' && Number.isFinite(cm)) out[p.id] = String(fromCm(cm, unit));
  }
  return out;
}
