import { useQuery } from './useQuery';
import { listCategories, topCategories, instant } from '@/api/catalogue';

/* The shop's categories, shared by the header, footer, tiles and collection
   page under one cache key — one request however many of them are mounted.
   `top` is what the menu and the tiles show; `all` includes sub-categories. */
export function useCategories() {
  const q = useQuery('categories', listCategories, { initial: instant?.categories() });
  return { ...q, all: q.data ?? [], top: topCategories(q.data) };
}
