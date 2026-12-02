// Host the kernel in its own isolated document. Ordinary exam pages can keep
// using the account provider, links and fonts with their usual headers.
let frame,
  opening,
  channel,
  launchButton,
  counter = 0;
const pending = new Map();
const timeoutMs = 300000;
function reset() {
  frame?.remove();
  channel?.postMessage({ type: 'bagrut-close' });
  channel?.close();
  channel = null;
  launchButton?.remove();
  frame = opening = null;
  for (const job of pending.values()) job.reject(new Error('Lean unavailable'));
  pending.clear();
}
function deadline(start, ms) {
  let timer;
  return Promise.race([
    start,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Lean timed out')), ms);
    })
  ]).finally(() => clearTimeout(timer));
}
async function boot() {
  const folder = new URL('../../lean/', import.meta.url);
  const registration = await deadline(navigator.serviceWorker.register(new URL('isolate.js', folder), {
    scope: folder.pathname
  }), 20000);
  const worker = registration.installing || registration.waiting || registration.active;
  if (!worker) throw new Error('Lean frame unavailable');
  if (worker.state !== 'activated')
    await deadline(new Promise((resolve, reject) => {
      const changed = () => {
        if (worker.state === 'activated' || worker.state === 'redundant') {
          worker.removeEventListener('statechange', changed);
          if (worker.state === 'activated') resolve();
          else reject(new Error('Lean worker unavailable'));
        }
      };
      worker.addEventListener('statechange', changed);
      changed();
    }), 20000);
  frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Lean';
  frame.allow = 'cross-origin-isolated';
  const ready = new Promise((resolve, reject) => {
    function message(event) {
      if (
        event.origin !== location.origin ||
        event.source !== frame?.contentWindow ||
        event.data?.type !== 'bagrut-ready'
      )
        return;
      window.removeEventListener('message', message);
      resolve(event.data.isolated);
    }
    window.addEventListener('message', message);
  });
  frame.src = new URL('frame.html', folder);
  document.body.append(frame);
  if (await deadline(ready, 20000)) return;
  // Browsers without per-document isolation can isolate a top-level checker
  // using the same static worker. Keep the student's original editor intact.
  frame.remove();
  frame = null;
  const appVersion = Number(/\bLEANgameApp\/(\d+)/.exec(navigator.userAgent)?.[1]);
  if (appVersion >= 4) throw new Error('android-webview-needs-update');
  // The Android shell opens non-school URLs in a different browser profile.
  // A separate-tab BroadcastChannel cannot reach that browser from this WebView.
  if (/\bLEANgameApp\/\d/.test(navigator.userAgent) && document.querySelector('[data-android-proof]')) {
    throw new Error('school-proof-needs-browser');
  }
  const token = crypto.randomUUID();
  channel = new BroadcastChannel('bagrut-lean-' + token);
  launchButton = document.createElement('button');
  launchButton.type = 'button';
  launchButton.textContent =
    document.documentElement.lang === 'en' ? 'Open Lean in a separate tab' : 'פתיחת Lean בלשונית נפרדת';
  const status = document.querySelector('.exam-lean-status') || document.body;
  status.after(launchButton);
  const connected = new Promise((resolve, reject) => {
    channel.onmessage = ({ data }) => {
      if (data?.type === 'bagrut-ready') {
        launchButton.remove();
        if (data.isolated) resolve();
        else reject(new Error('Browser cannot isolate Lean'));
      } else receive(data);
    };
  });
  launchButton.onclick = () => window.open(new URL('frame.html#' + token, folder), '_blank', 'noopener');
  await deadline(connected, 180000);
}
function receive(data) {
  if (data?.type === 'bagrut-progress' && pending.has(data.id)) {
    // Queued checks share this worker. Let an active download or compilation
    // finish even on a slow first visit.
    for (const job of pending.values()) job.progress();
    return;
  }
  if (data?.type !== 'bagrut-result') return;
  const job = pending.get(data.id);
  if (!job) return;
  pending.delete(data.id);
  if (data.error) job.reject(new Error('Lean compiler unavailable'));
  else job.resolve(data.answer);
}
window.addEventListener('message', (event) => {
  if (event.origin === location.origin && event.source === frame?.contentWindow) receive(event.data);
});
export async function runLean(source) {
  if (!opening)
    opening = boot().catch((error) => {
      reset();
      throw error;
    });
  await opening;
  const id = ++counter;
  let timer;
  const work = new Promise((resolve, reject) => {
    function progress() {
      clearTimeout(timer);
      timer = setTimeout(() => reject(new Error('Lean timed out')), timeoutMs);
    }
    progress();
    pending.set(id, { resolve, reject, progress });
    const msg = { type: 'bagrut-check', id, source };
    if (channel) channel.postMessage(msg);
    else frame.contentWindow.postMessage(msg, location.origin);
  });
  try {
    return await work;
  } catch (error) {
    reset();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
