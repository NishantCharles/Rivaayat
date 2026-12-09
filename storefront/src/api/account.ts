import { api, ApiError } from './client';
import { productFromApi } from './mappers';
import type { ApiWishlistItem } from './types';
import type { Product } from '@/data/types';
import { useAuth, type AuthUser } from '@/store/auth';
import { useCart } from '@/store/cart';

/* Everything behind a sign-in. Each call is scoped server-side to the token's
   user (the API never takes a user id from the client), so nothing here can
   reach another customer's rows. */

interface Session {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

// ── Auth ──────────────────────────────────────────────────────────────────

export async function login(email: string, password: string) {
  /* The guest cart's token rides along so the API merges that bag into the
     account (FR-1.2); an unknown or spent token is ignored, never an error.
     `portal: 'store'` makes the API refuse an admin or staff account exactly
     like a wrong password — this is the shop, not the admin panel. */
  const cartToken = useCart.getState().cartToken ?? undefined;
  const s = await api<Session>('/auth/login', { method: 'POST', auth: false, body: { email: email.trim(), password, cartToken, portal: 'store' } });
  /* Second lock on the same door: should a non-customer session come back
     anyway, end only the session just issued and answer as for a wrong
     password. Never stored, so it signs nobody in here. */
  if (s.user.role !== 'customer') {
    await api('/auth/logout', { method: 'POST', auth: false, body: { refreshToken: s.refreshToken } }).catch(() => undefined);
    throw new ApiError(401, ['Invalid email or password']);
  }
  useAuth.getState().signIn(s.user, s.accessToken, s.refreshToken);
  return s.user;
}

export async function register(input: { name: string; email: string; password: string; phone?: string }) {
  const s = await api<Session>('/auth/register', {
    method: 'POST',
    auth: false,
    body: {
      name: input.name.trim(), email: input.email.trim(), password: input.password, phone: input.phone?.trim() || undefined,
      cartToken: useCart.getState().cartToken ?? undefined,
    },
  });
  useAuth.getState().signIn(s.user, s.accessToken, s.refreshToken);
  return s.user;
}

/** Revokes the refresh token server-side, then forgets the session locally either way. */
export async function logout() {
  const { refreshToken } = useAuth.getState();
  try {
    if (refreshToken) await api('/auth/logout', { method: 'POST', auth: false, body: { refreshToken } });
  } catch {
    /* Signing out must always work locally, even offline. The token then
       simply expires on its own. */
  } finally {
    useAuth.getState().signOut();
  }
}

/** Always answers the same way whether or not the email is registered — the API prevents enumeration. */
export const requestPasswordReset = (email: string) =>
  api<{ message: string }>('/auth/forgot-password', { method: 'POST', auth: false, body: { email: email.trim() } });

export const resetPassword = (email: string, otp: string, newPassword: string) =>
  api<{ message: string }>('/auth/reset-password', { method: 'POST', auth: false, body: { email: email.trim(), otp: otp.trim(), newPassword } });

/* Signed in. The API revokes every refresh token (other devices are signed
   out) and hands back a fresh pair, which is stored at once — keeping the old
   pair would sign THIS tab out on its next refresh. A wrong current password
   is a 400, so it never triggers the refresh-and-sign-out path. */
export async function changePassword(currentPassword: string, newPassword: string) {
  const res = await api<{ message: string; accessToken: string; refreshToken: string }>('/auth/change-password', {
    method: 'POST', body: { currentPassword, newPassword },
  });
  useAuth.getState().setTokens(res.accessToken, res.refreshToken);
  return res.message;
}

// ── Profile ───────────────────────────────────────────────────────────────

export async function getMe() {
  const user = await api<AuthUser>('/users/me');
  useAuth.getState().setUser(user);
  return user;
}

/** `phone: null` clears it. An empty string would collide with every other cleared phone on the unique index. */
export async function updateMe(patch: { name?: string; phone?: string | null }) {
  const user = await api<AuthUser>('/users/me', { method: 'PATCH', body: patch });
  useAuth.getState().setUser(user);
  return user;
}

// ── Addresses ─────────────────────────────────────────────────────────────

export interface Address {
  id: string;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

/** `line2: null` clears it on an update; leaving it out would read as "unchanged". */
export type AddressInput = Omit<Address, 'id' | 'line2'> & { line2?: string | null };

export const listAddresses = () => api<Address[]>('/addresses');
export const createAddress = (a: AddressInput) => api<Address>('/addresses', { method: 'POST', body: a });
export const updateAddress = (id: string, a: Partial<AddressInput>) => api<Address>(`/addresses/${id}`, { method: 'PATCH', body: a });
export const deleteAddress = (id: string) => api(`/addresses/${id}`, { method: 'DELETE' });
export const setDefaultAddress = (id: string) => api<Address>(`/addresses/${id}/default`, { method: 'PATCH' });

// ── Measurement profiles (FR-4.4) ─────────────────────────────────────────

/* ⚠️ `measurementData` is centimetres keyed by the measurement's display name.
   Checkout copies each pair verbatim into order_item_measurements with unit
   'cm', and the packing slip prints the key — so a profile saved in inches, or
   under a code like "chest_in", would reach the cutter wrong. */
export interface MeasurementProfile {
  id: string;
  name: string;
  measurementData: Record<string, number>;
  createdAt: string;
}

export const listProfiles = () => api<MeasurementProfile[]>('/measurement-profiles');
export const createProfile = (name: string, measurementData: Record<string, number>) =>
  api<MeasurementProfile>('/measurement-profiles', { method: 'POST', body: { name: name.trim(), measurementData } });
export const updateProfile = (id: string, patch: { name?: string; measurementData?: Record<string, number> }) =>
  api<MeasurementProfile>(`/measurement-profiles/${id}`, { method: 'PATCH', body: patch });
export const deleteProfile = (id: string) => api(`/measurement-profiles/${id}`, { method: 'DELETE' });

// ── Wishlist ──────────────────────────────────────────────────────────────

export interface SavedItem {
  productId: string;
  /** null when the product is no longer on sale — kept on the account, not shown */
  product: Product | null;
}

export async function listWishlist(): Promise<SavedItem[]> {
  const rows = await api<ApiWishlistItem[]>('/wishlist');
  return rows.map((r) => ({
    productId: r.productId,
    product: r.product && r.product.status === 'published' ? productFromApi(r.product) : null,
  }));
}

export const addToWishlist = (productId: string) => api(`/wishlist/${productId}`, { method: 'POST' });

export async function removeFromWishlist(productId: string) {
  try {
    await api(`/wishlist/${productId}`, { method: 'DELETE' });
  } catch (e) {
    /* Already gone is the outcome we wanted. */
    if ((e as { status?: number }).status !== 404) throw e;
  }
}
