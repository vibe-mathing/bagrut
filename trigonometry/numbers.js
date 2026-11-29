const here = new URL(import.meta.url);
const school = here.hostname.endsWith('github.io') ? '/LEANgame/' : '../../website/';
export const { numberValue } = await import(new URL(school + 'assets/js/numeric-expression.js', here));
