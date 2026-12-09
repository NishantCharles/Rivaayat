import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/* Which currency the visitor wants approximate prices shown in (M2 currency
   display). Display only — every order is charged in INR. 'INR' shows no
   conversion at all. */
interface CurrencyState {
  code: string;
  setCode: (code: string) => void;
}

export const useCurrencyChoice = create<CurrencyState>()(
  persist(
    (set) => ({
      code: 'INR',
      setCode: (code) => set({ code }),
    }),
    { name: 'rivaayat-currency' },
  ),
);
