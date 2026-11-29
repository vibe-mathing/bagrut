// Only the Lean frame is in this worker's scope. The exam and account pages
// keep their usual browsing context.
importScripts('mathlib-integrity.js');
const release = 'a8aed095534e67061e2626b94e8e69193099091d';
async function packageFile(request, file) {
  const bucket = await caches.open('bagrut-mathlib-' + release).catch(() => null);
  const hit = await bucket?.match(request);
  if (hit) return hit;
  for (const base of [
    'https://cdn.jsdelivr.net/gh/live-codes/browser-lean@' + release,
    'https://raw.githubusercontent.com/live-codes/browser-lean/' + release
  ]) {
    try {
      const res = await fetch(base + '/public/lean-mathlib/' + file, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(90000)
      });
      if (!res.ok) continue;
      const bytes = await res.arrayBuffer(),
        hash = await crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
      if (hex !== self.mathlibIntegrity[file]) continue;
      const response = new Response(bytes, {
        headers: {
          'Content-Type': file.endsWith('.json') ? 'application/json' : 'application/octet-stream',
          'Cross-Origin-Resource-Policy': 'same-origin',
          'Cache-Control': 'public, max-age=31536000, immutable'
        }
      });
      if (bucket) await bucket.put(request, response.clone()).catch(() => {});
      return response;
    } catch {
      /* Try the other pinned mirror. */
    }
  }
  return new Response('Lean mathematics library unavailable', { status: 503 });
}
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const name = url.pathname.split('/').at(-1);
  const layer = new URL('runtime/lean-mathlib/', self.registration.scope);
  if (
    event.request.method === 'GET' &&
    url.href === layer.href + name &&
    Object.hasOwn(self.mathlibIntegrity, name)
  ) {
    event.respondWith(
      (async () => {
        if (['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname)) {
          const local = await fetch(event.request).catch(() => null);
          if (local?.ok) return local;
        }
        return packageFile(event.request, name);
      })()
    );
    return;
  }
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    (async () => {
      const result = await fetch(event.request);
      const headers = new Headers(result.headers);
      headers.set('Document-Isolation-Policy', 'isolate-and-require-corp');
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      return new Response(result.body, { status: result.status, headers });
    })()
  );
});
