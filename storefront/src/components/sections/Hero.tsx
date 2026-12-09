import { useEffect, useState } from 'react';
import { ButtonLink } from '@/components/primitives/Button';
import { heroSlides } from '@/data/hero';
import type { HeroSlide } from '@/data/hero';
import type { HeroBanner } from '@/data/types';
import { heroBanners, instant } from '@/api/catalogue';
import { useQuery } from '@/lib/useQuery';
import { srcSet, fallbackSrc, asset, SIZES } from '@/lib/image';

/* Hero slideshow — [CHA] eyebrow / light display line / uppercase CTA over
   full-bleed imagery with the [CHA] --image-overlay scrim.

   Two sources, one look. In API mode the slides are the admin's active hero
   banners (Banners page, FR-13.4); with none — or when the API cannot be
   reached — the designed slides below stand in, so the homepage never opens
   on an empty frame. Preview mode always uses the designed slides.

   Art direction is the whole job here. The supplied frames are 16:9 with the
   model right of centre and a lot of open landscape; a phone crops that to
   roughly a third of its width, so `object-position: center` would show empty
   sky and cut the model out of frame. Two mechanisms, in order of preference:

     1. `imageMobile` — a purpose-made portrait crop, served under 768px via
        <picture>. Always better, because a human chose what to keep.
     2. `focal` — a per-slide object-position that pulls the crop window onto
        the model. Costs no extra assets and is what runs until the crops
        exist. An admin banner carries its own (the Banners page's focal
        point picker).

   `onError` falls back to the generated placeholder rather than showing a
   broken image, so the hero survives a missing or mistyped file. */

type Slide =
  | { kind: 'designed'; key: string; slide: HeroSlide }
  | { kind: 'banner'; key: string; banner: HeroBanner };

export function Hero() {
  const banners = useQuery('home:hero', heroBanners, { initial: instant?.heroBanners() });
  const [i, setI] = useState(0);

  const slides: Slide[] = banners.data?.length
    ? banners.data.map((b) => ({ kind: 'banner', key: b.id, banner: b }))
    : heroSlides.map((s) => ({ kind: 'designed', key: s.base, slide: s }));
  // Still asking the API for the first time: hold the frame (same height, same
  // ground) rather than flash the designed slides and swap them out.
  const waiting = banners.loading && !banners.data;
  const count = slides.length;
  const at = count ? i % count : 0;

  useEffect(() => {
    if (waiting || count < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % count), 7000);
    return () => clearInterval(t);
  }, [waiting, count]);

  if (waiting) return <section className="hero" aria-label="Featured collections" aria-busy="true" />;

  return (
    <section className="hero" aria-roledescription="carousel" aria-label="Featured collections">
      {slides.map((s, n) => {
        const on = n === at;
        const copy = s.kind === 'banner'
          ? { eyebrow: s.banner.eyebrow, title: s.banner.title, accent: s.banner.accent, lede: s.banner.lede, cta: s.banner.cta, to: s.banner.to }
          : { eyebrow: s.slide.eyebrow, title: s.slide.title, accent: '', lede: '', cta: s.slide.cta, to: s.slide.to };
        return (
          <div key={s.key} className="hero__slide" data-on={on} aria-hidden={!on}>
            {s.kind === 'banner'
              ? <BannerMedia banner={s.banner} on={on} first={n === 0} />
              : <DesignedMedia slide={s.slide} on={on} first={n === 0} />}

            <div className="overlay-content overlay-bl hero__copy">
              <div className="container" style={{ paddingInline: 0 }}>
                <div className="stack-md">
                  {copy.eyebrow && <p className="eyebrow">{copy.eyebrow}</p>}
                  {/* Only the visible slide is the document's h1. Three slides
                      each carrying one gave the homepage three h1 elements —
                      aria-hidden keeps screen readers out of the inactive ones,
                      but a heading outline and a crawler still see all three. */}
                  {on
                    ? <h1 className="t-hero hero__title"><Title text={copy.title} accent={copy.accent} /></h1>
                    : <p className="t-hero hero__title" aria-hidden="true"><Title text={copy.title} accent={copy.accent} /></p>}
                  {copy.lede && <p className="hero__lede">{copy.lede}</p>}
                  {copy.to && <div><ButtonLink to={copy.to} variant="overlay" tabIndex={on ? 0 : -1}>{copy.cta}</ButtonLink></div>}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {count > 1 && (
        <div className="container hero__dots">
          {slides.map((s, n) => (
            <button key={s.key} onClick={() => setI(n)}
                    aria-label={`Go to slide ${n + 1} of ${count}`}
                    aria-current={n === at}
                    className="hero__dot" data-on={n === at} />
          ))}
        </div>
      )}
    </section>
  );
}

function Title({ text, accent }: { text: string; accent: string }) {
  if (!accent) return <>{text}</>;
  return <>{text}{text && ' '}<em className="hero__accent">{accent}</em></>;
}

function DesignedMedia({ slide: s, on, first }: { slide: HeroSlide; on: boolean; first: boolean }) {
  return (
    <div className="hero__media scrim">
      <picture>
        {/* purpose-made portrait crop first, then the landscape ladder,
            then a JPEG for anything without WebP. */}
        {s.baseMobile && (
          <source media="(max-width: 767px)" type="image/webp"
                  srcSet={srcSet(s.baseMobile, 'hero')} sizes={SIZES.full} />
        )}
        <source type="image/webp" srcSet={srcSet(s.base, 'hero')} sizes={SIZES.full} />
        <img src={fallbackSrc(s.base)} alt={on ? s.alt : ''}
             style={{ objectPosition: s.focal }}
             loading={first ? 'eager' : 'lazy'}
             fetchPriority={first ? 'high' : 'low'}
             onError={(e) => {
               /* Nothing in the pipeline output resolved — most likely the
                  photography has not been dropped into media/ yet. Strip
                  the <source> siblings too, or they keep winning over the
                  src we are about to set. */
               const el = e.currentTarget;
               if (el.dataset.fell) return;              // never loop
               el.dataset.fell = '1';
               el.parentElement?.querySelectorAll('source').forEach((n) => n.remove());
               el.srcset = '';
               el.src = asset(s.fallback);
               el.style.objectPosition = 'center';
             }} />
      </picture>
    </div>
  );
}

/* One file per shape, no srcset: the upload host re-encodes every image to at
   most 1920px on its longest edge, and there is no ladder to choose from. A
   portrait crop, when the admin gave one, wins on phones exactly as the
   designed slides' `baseMobile` does. The admin's ground colour sits behind
   it while it loads. */
function BannerMedia({ banner: b, on, first }: { banner: HeroBanner; on: boolean; first: boolean }) {
  return (
    <div className="hero__media scrim" style={b.ground ? { background: b.ground } : undefined}>
      <picture>
        {b.imageMobile && <source media="(max-width: 767px)" srcSet={b.imageMobile} />}
        <img src={b.image} alt={on ? [b.title, b.accent].filter(Boolean).join(' ') || b.eyebrow : ''}
             style={{ objectPosition: b.focal }}
             loading={first ? 'eager' : 'lazy'}
             fetchPriority={first ? 'high' : 'low'}
             onError={(e) => {
               const el = e.currentTarget;
               if (el.dataset.fell) return;                // never loop
               el.dataset.fell = '1';
               el.parentElement?.querySelectorAll('source').forEach((n) => n.remove());
               el.src = asset('/img/hero-01.svg');
               el.style.objectPosition = 'center';
             }} />
      </picture>
    </div>
  );
}
