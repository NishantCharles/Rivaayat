/* FR-4.3 — the how-to-measure video.

   ⚠️ `products.how_to_measure_video_url` is validated by the API as a plain
   string, not a URL (so an admin can clear it with ''). It must never go
   straight into an <iframe src>: a javascript: URL or an arbitrary page would
   then run inside the product page. Instead the video id is extracted from a
   known YouTube or Vimeo address and the embed URL is rebuilt from that id
   alone, so nothing of the stored string reaches the iframe but a checked id. */

export interface VideoEmbed {
  src: string;
  provider: 'YouTube' | 'Vimeo';
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d{6,12}$/;

export function embedUrl(raw: string | null | undefined): VideoEmbed | null {
  if (!raw?.trim()) return null;
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.replace(/^(www\.|m\.)/, '');
  const parts = url.pathname.split('/').filter(Boolean);

  let yt: string | null = null;
  if (host === 'youtu.be') yt = parts[0] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') yt = url.searchParams.get('v');
    else if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') yt = parts[1] ?? null;
  }
  if (yt && YT_ID.test(yt)) return { src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0`, provider: 'YouTube' };

  let vimeo: string | null = null;
  if (host === 'vimeo.com') vimeo = parts.find((p) => VIMEO_ID.test(p)) ?? null;
  else if (host === 'player.vimeo.com' && parts[0] === 'video') vimeo = parts[1] ?? null;
  if (vimeo && VIMEO_ID.test(vimeo)) return { src: `https://player.vimeo.com/video/${vimeo}?dnt=1`, provider: 'Vimeo' };

  return null;
}
