import { expect, it } from 'vitest';
import { embedUrl } from './embed';

it.each([
  ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3', 'dQw4w9WgXcQ'],
  ['https://youtu.be/dQw4w9WgXcQ?si=x', 'dQw4w9WgXcQ'],
  ['https://m.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
])('%s pleyerda ochiladi', (url, id) => {
  expect(embedUrl(url)).toBe(`https://www.youtube-nocookie.com/embed/${id}`);
});

it.each([
  'https://example.com/a.mp4',
  'https://youtube.com/@kanal',
  'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
  'https://youtu.be/..%2Fa',
  'salom',
])('%s oddiy havola', (url) => expect(embedUrl(url)).toBeNull());
