// Shared helpers for the bagrut site (copied from the uni site): language, theme, escaping, inline markdown, top bar, footer.
// Language and theme use the same localStorage keys as the LEANgame site (same origin), so a
// student's choice carries over between the two sites.

const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

export const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'he');

export function setLang(l) {
  const d = document.documentElement;
  d.lang = l;
  d.dir = l === 'he' ? 'rtl' : 'ltr';
  store.set('lg.lang', l);
}

export function toggleTheme() {
  const d = document.documentElement;
  const next = d.dataset.theme === 'dark' ? 'light' : 'dark';
  d.dataset.theme = next;
  store.set('lg.theme', next);
}

/** Pick the current language from `{ he, en }` (falls back to the other one). */
export const L = (o) => (o == null ? '' : typeof o === 'string' ? o : o[lang()] || o.he || o.en || '');

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const rowMethods = {
  numeric: { he: 'בדיקה מספרית בדפדפן', en: 'Browser · numeric check' },
  rounded: { he: 'בדיקת עיגול בדפדפן', en: 'Browser · rounding check' },
  lean: { he: 'נבדק ב־Lean', en: 'Checked by Lean' },
  leanRounded: { he: 'עיגול נבדק ב־Lean', en: 'Rounding checked by Lean' },
};
export const rowMethodLabel = (method) => Object.hasOwn(rowMethods, method)
  ? `<small class="row-method">${esc(L(rowMethods[method]))}</small>` : '';

// A segment construction stores its endpoints in cons, including older rows with empty text.
export const rowClaim = (row) => row.cons?.kind === 'cons_segment' ? row.cons.args.join('') : row.text || '';
export const playableReason = (id, reason) => reason.kind !== 'construction' || id === 'cons_segment';

// Right-to-left text with math inside: the bidi algorithm reorders a run like "(a + b) + c" in a
// Hebrew paragraph. Each math run between Hebrew words is wrapped in <bdi dir="ltr">, without the
// punctuation and spaces around it.
const HEB_WORD = /[א-תװ-״][א-תװ-״־"'׳״]*-?/g;
const MATH_START = /[A-Za-z0-9Ͱ-Ͽ⁰-₟℀-⅏←-⋿①-⓿⟀-⟯⦀-⫿([{|\u0000√∑∏−±&]/u;
const MATH_END = /[A-Za-z0-9Ͱ-Ͽ⁰-₟℀-⅏←-⋿①-⓿⟀-⟯⦀-⫿)\]}|\u0000;′²³…]/u;

function wrapGap(gap) {
  let a = 0;
  let b = gap.length;
  while (a < b && !MATH_START.test(gap[a])) a++;
  while (b > a && !MATH_END.test(gap[b - 1])) b--;
  if (a >= b) return gap;
  return `${gap.slice(0, a)}<bdi dir="ltr">${gap.slice(a, b)}</bdi>${gap.slice(b)}`;
}

function bidiText(txt) {
  let out = '';
  let last = 0;
  for (const mm of txt.matchAll(HEB_WORD)) {
    out += wrapGap(txt.slice(last, mm.index)) + mm[0];
    last = mm.index + mm[0].length;
  }
  return out + wrapGap(txt.slice(last));
}

/**
 * Inline markdown: `code`, **bold**, *italic*. Escapes everything else. `codeLink(text)` may
 * return a URL for a code span (used to link reason ids). In Hebrew mode, math runs are isolated
 * left to right.
 */
export function md(s, codeLink) {
  const codes = [];
  let t = String(s ?? '').replace(/`([^`]+)`/g, (_, c) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  });
  t = esc(t)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  if (lang() === 'he') t = t.replace(/(^|>)([^<]+)/g, (_, a, txt) => a + bidiText(txt));
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => {
    const c = codes[+i];
    const href = codeLink && codeLink(c);
    return href ? `<a href="${esc(href)}"><code>${esc(c)}</code></a>` : `<code>${esc(c)}</code>`;
  });
}

const UI = {
  he: { lang: 'English', theme: 'מצב תצוגה', themeLight: 'מחברת', themeDark: 'לוח',
    footer: 'השאלות מנוסחות מחדש בידינו. השאלונים המקוריים: משרד החינוך.', hs: 'משחק ההוכחות: LEANgame' },
  en: { lang: 'עברית', theme: 'Display mode', themeLight: 'Notebook', themeDark: 'Chalkboard',
    footer: 'The questions are reworded by us. Original papers: the Ministry of Education.', hs: 'The proof game: LEANgame' },
};
export const ui = (k) => UI[lang()][k];

export const LEANGAME_URL = 'https://vibe-mathing.github.io/LEANgame/';

/**
 * Draw the top bar. `root` is the path to the site root ('./' or '../'); `nav` is a list of
 * `{ href, label: { he, en }, active }`.
 */
export function topbar(el, { root, nav = [], onChange }) {
  const dark = document.documentElement.dataset.theme === 'dark';
  el.innerHTML = `<div class="wrap">
    <a class="brand" href="${root}" aria-label="vibe-mathing bagrut">
      <span class="mark">vibe-mathing</span><span class="tag">בגרות</span></a>
    <nav class="nav" aria-label="${lang() === 'he' ? 'ניווט' : 'Navigation'}">
      ${nav.map((n) => `<a href="${esc(n.href)}"${n.active ? ' aria-current="page"' : ''}>${esc(L(n.label))}</a>`).join('')}
    </nav>
    <div class="tools">
      <button class="btn-ghost" type="button" data-act="theme" title="${esc(ui('theme'))}"
        aria-label="${esc(`${ui('theme')}: ${dark ? ui('themeLight') : ui('themeDark')}`)}">
        <span aria-hidden="true">${dark ? '☀' : '☾'}</span> ${esc(dark ? ui('themeLight') : ui('themeDark'))}</button>
      <button class="btn-ghost" type="button" data-act="lang" lang="${lang() === 'he' ? 'en' : 'he'}">${esc(ui('lang'))}</button>
    </div></div>`;
  el.querySelector('[data-act="lang"]').onclick = () => { setLang(lang() === 'he' ? 'en' : 'he'); onChange(); };
  el.querySelector('[data-act="theme"]').onclick = () => { toggleTheme(); onChange(); };
}

export function footer(el) {
  el.innerHTML = `<div class="wrap"><span>${esc(ui('footer'))}</span>
    <a href="${LEANGAME_URL}">${esc(ui('hs'))} ↗</a></div>`;
}
