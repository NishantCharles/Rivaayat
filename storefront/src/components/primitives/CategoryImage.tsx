import { useState } from 'react';
import { Img } from './Img';
import { categoryArt } from '@/data/categoryImages';
import type { CategoryInfo } from '@/api/catalogue';

/* A category's tile art. The admin's upload wins when there is one; the
   designed art — or, for a category the design never knew, the generic
   placeholder — stands in otherwise. A failed upload falls back the same way
   (once): the upload host is a separate server, and a broken-image icon in a
   tile reads as a broken shop. */
export function CategoryImage({ category, sizes }: {
  category: Pick<CategoryInfo, 'slug' | 'imageUrl'>;
  sizes: string;
}) {
  const [failed, setFailed] = useState(false);
  if (category.imageUrl && !failed) {
    return <img key={category.imageUrl} src={category.imageUrl} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
  }
  return <Img {...categoryArt(category.slug)} sizes={sizes} alt="" />;
}
