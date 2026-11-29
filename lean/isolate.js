// Only the Lean frame is in this worker's scope. The exam and account pages
// keep their usual browsing context.
importScripts('mathlib-integrity.js');
const release = self.mathlibIntegrity['real-analysis-layer.json'];
const downloads = new Map();
let warming;
function readPackage(request, file) {
  if (!downloads.has(file)) {
    downloads.set(
      file,
      packageFile(request, file).finally(() => downloads.delete(file))
    );
  }
  return downloads.get(file).then((response) => response.clone());
}
async function warmLibrary(folder) {
  // The compiler reads packs in order. Download a few ahead while it mounts
  // them so the first check does not pay a network round trip for each pack.
  const bucket = await caches.open('bagrut-geometry-' + release).catch(() => null);
  if (!bucket) return;
  const stored = new Set((await bucket.keys()).map((entry) => entry.url));
  const remaining = Object.keys(self.mathlibIntegrity)
    .filter((file) => file.endsWith('.pack') && !stored.has(new URL(file, folder).href))
    .values();
  async function next() {
    for (const file of remaining) {
      const request = new Request(new URL(file, folder));
      try {
        await readPackage(request, file);
      } catch {
        /* The compiler can retry this file. */
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, next));
}
async function packageFile(request, file) {
  const bucket = await caches.open('bagrut-geometry-' + release).catch(() => null);
  const hit = await bucket?.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (!res.ok) return res;
  const bytes = await res.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== self.mathlibIntegrity[file])
    return new Response('Failed library integrity check', { status: 503 });
  const response = new Response(bytes, {
    headers: {
      'Content-Type': file.endsWith('.json') ? 'application/json' : 'application/octet-stream',
      'Cross-Origin-Resource-Policy': 'same-origin'
    }
  });
  if (bucket) await bucket.put(request, response.clone()).catch(() => {});
  return response;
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
    const response = readPackage(event.request, name);
    event.respondWith(response);
    if (name === 'real-analysis-layer.json') {
      event.waitUntil(
        response.then((r) => {
          if (r.ok)
            return (warming ??= warmLibrary(layer).finally(() => {
              warming = null;
            }));
        })
      );
    }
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
