// Prints the reason catalog (id, stage, how many rows it cites, short name, statement) for briefs and docs.
import { REASONS } from '../../website/assets/js/data.js';
import '../../website/assets/js/geo.js';
for (const [id, r] of Object.entries(REASONS)) if (r.kind !== 'construction') console.log(`- \`${id}\` (${r.stage || 'בסיס'}, refs ${r.refs}): ${r.short.he} — ${r.statement.he.replace(/\$/g, '')}`);
