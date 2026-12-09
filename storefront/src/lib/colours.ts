/* Variant colours arrive from the API as names ("Maroon", "Antique Gold") with
   no hex, but a swatch needs one. Known names map to tones picked from the
   palette's own warmth; anything else falls back to the browser's reading of
   the name if it is a CSS colour, and to bone otherwise. The name is always
   shown beside the swatch, so an approximate tone never misleads. */

const KNOWN: Record<string, string> = {
  'antique gold': '#B8913A', beige: '#D9C8A9', black: '#1A1714', blue: '#2F4A6B', bottle: '#1F4A3A',
  burgundy: '#5E1E2B', champagne: '#E7DFD2', charcoal: '#3B3A38', cream: '#F2EDE4', emerald: '#1F5E4A',
  gold: '#C08A2E', green: '#4F5B44', grey: '#8A857D', gray: '#8A857D', indigo: '#2B3A4A', ivory: '#F2EDE4',
  maroon: '#6B1E2A', mint: '#A8CBB7', mustard: '#C9A227', navy: '#1F2A44', 'navy blue': '#1F2A44',
  olive: '#5F6135', peach: '#E8B79A', pink: '#D9A0A8', purple: '#5C3B4A', red: '#9C2A21', rust: '#9C4A21',
  saffron: '#D98E2B', silver: '#B9B6B0', teal: '#2F5E5C', white: '#FAF8F4', wine: '#5C1F2E',
};

const FALLBACK = '#E7DFD2';

export function colourHex(name: string): string {
  const key = name.trim().toLowerCase();
  if (KNOWN[key]) return KNOWN[key];
  const compact = key.replace(/\s+/g, '');
  if (typeof CSS !== 'undefined' && CSS.supports?.('color', compact)) return compact;
  return FALLBACK;
}
