// A single compiler lives here for the life of the exam tab. Requests are
// serialized because the Lean worker reuses its imported environment.
let compiler;
let active;
let queue = Promise.resolve();
const token = location.hash.slice(1);
const channel =
  parent === window && /^[0-9a-f-]{36}$/.test(token) ? new BroadcastChannel('bagrut-lean-' + token) : null;
function send(msg) {
  if (channel) channel.postMessage(msg);
  else parent.postMessage(msg, location.origin);
}
async function run(source) {
  compiler ??= await leanWasm.createCompiler({
    baseUrl: new URL('runtime', location.href).href,
    syntaxCheck: 'off',
    onProgress: () => send({ type: 'bagrut-progress', id: active })
  });
  return compiler.run(source);
}
function check(data) {
  if (data?.type !== 'bagrut-check') return;
  const { id, source } = data;
  if (!Number.isSafeInteger(id) || typeof source !== 'string') return;
  queue = queue.then(async () => {
    active = id;
    try {
      let answer;
      try {
        answer = await run(source);
      } catch {
        /* Retry in a new worker below. */
      }
      // A worker that exhausted its heap can exit before Lean prints a diagnostic.
      // Recheck in a fresh worker so a runtime failure never becomes a proof verdict.
      if (!answer || (answer.exitCode !== 0 && !answer.output && !answer.errors?.length)) {
        compiler?.dispose();
        compiler = null;
        answer = await run(source);
      }
      send({ type: 'bagrut-result', id, answer });
    } catch {
      compiler?.dispose();
      compiler = null;
      send({ type: 'bagrut-result', id, error: true });
    } finally {
      // Mathlib elaboration retains a large wasm heap. Finished checks are
      // cached by the editor, and their static libraries are cached locally.
      if (source.startsWith('import Mathlib')) {
        compiler?.dispose();
        compiler = null;
      }
      active = null;
    }
  });
}
if (channel) {
  const text = document.createElement('p');
  text.dir = 'auto';
  text.textContent =
    'Lean פועל במכשיר. אפשר לחזור ללשונית השאלה ולהשאיר לשונית זו פתוחה. / Lean is ready. Return to the exam and keep this tab open.';
  document.body.append(text);
  channel.onmessage = ({ data }) => {
    if (data?.type === 'bagrut-close') window.close();
    else check(data);
  };
} else
  window.addEventListener('message', (event) => {
    if (event.origin === location.origin && event.source === parent) check(event.data);
  });
send({ type: 'bagrut-ready', isolated: crossOriginIsolated });
