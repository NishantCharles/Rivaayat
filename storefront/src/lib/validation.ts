/* Client-side checks that mirror the API's DTOs exactly (RegisterDto,
   ResetPasswordDto). They exist so a customer hears about a weak password as
   they type rather than after a round trip — the API still decides, and its
   message is shown if it disagrees. Keep these in step with the backend. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/* The API's rule, character for character: one each of lower, upper, digit and
   one of @$!%*?& — a "#" or "_" alone does not satisfy it. */
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
const PHONE = /^(\+91|91)?[6-9]\d{9}$/;

export const PASSWORD_HINT = 'At least 8 characters, with an uppercase letter, a lowercase letter, a number and one of @ $ ! % * ? &.';

export function emailError(v: string) {
  const s = v.trim();
  if (!s) return 'Enter your email address.';
  if (s.length > 191 || !EMAIL.test(s)) return 'That does not look like an email address.';
  return '';
}

export function passwordError(v: string) {
  if (!v) return 'Choose a password.';
  if (v.length < 8) return 'Use at least 8 characters.';
  if (v.length > 64) return 'Use 64 characters or fewer.';
  if (!STRONG.test(v)) return PASSWORD_HINT;
  return '';
}

/** An account's own name (RegisterDto, UpdateProfileDto: 2–50). */
export const ACCOUNT_NAME_MAX = 50;

/* `max` defaults to 100 for the parcel's recipient name at checkout (the API
   allows 120 there); the account name passes ACCOUNT_NAME_MAX. */
export function nameError(v: string, max = 100) {
  const s = v.trim();
  if (s.length < 2) return 'Enter your name.';
  if (s.length > max) return `Use ${max} characters or fewer.`;
  return '';
}

/** Spaces, dashes and brackets are stripped first, as the API does. */
export const normalisePhone = (v: string) => v.replace(/[\s\-()]/g, '');

export function phoneError(v: string, required = false) {
  const s = normalisePhone(v);
  if (!s) return required ? 'Enter a mobile number.' : '';
  if (!PHONE.test(s)) return 'Enter a 10-digit Indian mobile number, with or without +91.';
  return '';
}

/** Only same-site paths, so ?next= cannot bounce a customer off to another site after sign-in.
    Control characters and backslashes are refused outright: browsers strip tabs
    and newlines from URLs and read "\" as "/", so "/\t/evil.com" and "/\evil.com"
    would both collapse into the protocol-relative "//evil.com". */
export function safeNext(next: string | null, fallback = '/account') {
  if (!next || !next.startsWith('/') || next.startsWith('//') || /[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  return next;
}

/** Mirrors CreateExchangeRequestDto: 10–1000 characters. */
export function exchangeReasonError(v: string) {
  const s = v.trim();
  if (!s) return 'Tell us what is not right, so the atelier can put it right.';
  if (s.length < 10) return 'A little more detail, please — at least 10 characters.';
  if (s.length > 1000) return 'Keep it under 1,000 characters.';
  return '';
}

/* ── Indian delivery addresses ──────────────────────────────────────────────
   Mirrors the API's addresses/address-rules.ts — same list, same aliases, same
   PIN circles; keep them identical. An Indian address names one of the 36
   states / union territories and a PIN that belongs to it (the first two digits
   of a PIN are its postal circle). This catches "tstttttttt" + 111111; whether a
   well-formed PIN is in service is the courier's to say. */

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
] as const;
type IndianState = (typeof INDIAN_STATES)[number];

const stateKey = (s: string) => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z]+/g, ' ').trim();

const STATE_ALIASES: Record<string, IndianState> = {
  'orissa': 'Odisha', 'pondicherry': 'Puducherry', 'uttaranchal': 'Uttarakhand',
  'new delhi': 'Delhi', 'nct of delhi': 'Delhi', 'national capital territory of delhi': 'Delhi',
  'j and k': 'Jammu and Kashmir', 'jammu kashmir': 'Jammu and Kashmir',
  'andaman nicobar': 'Andaman and Nicobar Islands', 'andaman and nicobar': 'Andaman and Nicobar Islands',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'chattisgarh': 'Chhattisgarh', 'tamilnadu': 'Tamil Nadu', 'up': 'Uttar Pradesh', 'mp': 'Madhya Pradesh',
};

const STATE_BY_KEY = new Map<string, IndianState>([
  ...INDIAN_STATES.map((s) => [stateKey(s), s] as [string, IndianState]),
  ...(Object.entries(STATE_ALIASES) as [string, IndianState][]),
]);

/** The canonical state for what was typed or saved, or '' when it is not one. */
export const indianState = (input: string | null | undefined): IndianState | '' => STATE_BY_KEY.get(stateKey(input ?? '')) ?? '';

const PIN_CIRCLES: Record<string, IndianState[]> = {
  '11': ['Delhi'],
  '12': ['Haryana'], '13': ['Haryana', 'Punjab'],
  '14': ['Punjab'], '15': ['Punjab'], '16': ['Punjab', 'Chandigarh', 'Haryana'],
  '17': ['Himachal Pradesh'],
  '18': ['Jammu and Kashmir'], '19': ['Jammu and Kashmir', 'Ladakh'],
  '20': ['Uttar Pradesh'], '21': ['Uttar Pradesh'], '22': ['Uttar Pradesh'], '23': ['Uttar Pradesh'],
  '24': ['Uttar Pradesh', 'Uttarakhand'], '25': ['Uttar Pradesh', 'Uttarakhand'],
  '26': ['Uttar Pradesh', 'Uttarakhand'], '27': ['Uttar Pradesh'], '28': ['Uttar Pradesh'],
  '30': ['Rajasthan'], '31': ['Rajasthan'], '32': ['Rajasthan'], '33': ['Rajasthan'], '34': ['Rajasthan'],
  '36': ['Gujarat', 'Dadra and Nagar Haveli and Daman and Diu'], '37': ['Gujarat'], '38': ['Gujarat'],
  '39': ['Gujarat', 'Dadra and Nagar Haveli and Daman and Diu'],
  '40': ['Maharashtra', 'Goa'], '41': ['Maharashtra'], '42': ['Maharashtra'], '43': ['Maharashtra'], '44': ['Maharashtra'],
  '45': ['Madhya Pradesh'], '46': ['Madhya Pradesh'], '47': ['Madhya Pradesh'], '48': ['Madhya Pradesh'],
  '49': ['Chhattisgarh'],
  '50': ['Telangana', 'Andhra Pradesh'], '51': ['Andhra Pradesh', 'Telangana'],
  '52': ['Andhra Pradesh'], '53': ['Andhra Pradesh', 'Puducherry'],
  '56': ['Karnataka'], '57': ['Karnataka'], '58': ['Karnataka'], '59': ['Karnataka'],
  '60': ['Tamil Nadu', 'Puducherry'], '61': ['Tamil Nadu'], '62': ['Tamil Nadu'], '63': ['Tamil Nadu'], '64': ['Tamil Nadu'],
  '67': ['Kerala', 'Puducherry'], '68': ['Kerala', 'Lakshadweep'], '69': ['Kerala'],
  '70': ['West Bengal'], '71': ['West Bengal'], '72': ['West Bengal'],
  '73': ['West Bengal', 'Sikkim'], '74': ['West Bengal', 'Andaman and Nicobar Islands'],
  '75': ['Odisha'], '76': ['Odisha'], '77': ['Odisha'],
  '78': ['Assam', 'Arunachal Pradesh', 'Meghalaya', 'Nagaland'],
  '79': ['Arunachal Pradesh', 'Assam', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Tripura'],
  '80': ['Bihar', 'Jharkhand'], '81': ['Bihar', 'Jharkhand'], '82': ['Bihar', 'Jharkhand'],
  '83': ['Jharkhand', 'Bihar'], '84': ['Bihar'], '85': ['Bihar', 'Jharkhand'],
};

export const isIndia = (country: string) => ['india', 'bharat'].includes(stateKey(country));

/** The state field's error for an Indian address ('' when fine). */
export function indianStateError(state: string) {
  if (!state.trim()) return 'Choose the state.';
  return indianState(state) ? '' : 'Choose the state from the list.';
}

/** The PIN field's error for an Indian address, checked against the chosen state. */
export function indianPinError(pin: string, state: string) {
  const p = pin.trim();
  if (!p) return 'Enter the PIN code.';
  if (!/^[1-8]\d{5}$/.test(p)) return 'Enter a valid 6-digit Indian PIN code.';
  const circle = PIN_CIRCLES[p.slice(0, 2)];
  if (!circle) return 'That is not a deliverable Indian PIN code.';
  const s = indianState(state);
  if (s && !circle.includes(s)) return `PIN code ${p} is not in ${s}. Check the PIN code and the state.`;
  return '';
}
