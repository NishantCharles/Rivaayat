import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: 'customer' | 'staff' | 'admin';
  createdAt?: string;
}

export const AUTH_STORAGE_KEY = 'rivaayat-auth';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  /** true after the customer chose to sign out, as opposed to a session that ran out. Not persisted. */
  signedOut: boolean;
  signIn: (user: AuthUser, accessToken: string, refreshToken: string) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setUser: (user: AuthUser) => void;
  /** session ended by the server or by expiry */
  clear: () => void;
  /** the customer pressed Sign out */
  signOut: () => void;
  /** the sign-out has been carried out (the page left the account area); a later visit to /account asks to sign in */
  settleSignOut: () => void;
}

/* Session only — nothing here talks to the API, so src/api/client.ts can read
   and write it without an import cycle. Sign-in side effects (wishlist sync,
   clearing account caches) live in src/lib/session.ts.

   The refresh token is in localStorage because the API takes it in a request
   body rather than a cookie, so there is nowhere else for a SPA to keep it
   across reloads. It is single-use: every refresh rotates it. */
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      signedOut: false,
      signIn: (user, accessToken, refreshToken) => set({ user, accessToken, refreshToken, signedOut: false }),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setUser: (user) => set({ user }),
      clear: () => set({ user: null, accessToken: null, refreshToken: null, signedOut: false }),
      signOut: () => set({ user: null, accessToken: null, refreshToken: null, signedOut: true }),
      settleSignOut: () => set({ signedOut: false }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      partialize: ({ user, accessToken, refreshToken }) => ({ user, accessToken, refreshToken }),
    },
  ),
);
