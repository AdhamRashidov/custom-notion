const VIDEO_ID = /^[\w-]{6,20}$/;

/** YouTube sahifasi `<video>` da ochilmaydi, uning o'z pleyeri kerak. Boshqa havolalar uchun null. */
export function embedUrl(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const { hostname, pathname, searchParams } = new URL(url);
  const host = hostname.replace(/^(www|m)\./, '');
  const path = pathname.split('/').filter(Boolean);
  let id: string | null | undefined = null;
  if (host === 'youtu.be') id = path[0];
  else if (host === 'youtube.com') {
    id = ['shorts', 'embed', 'live'].includes(path[0] ?? '') ? path[1] : searchParams.get('v');
  }
  return id && VIDEO_ID.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
