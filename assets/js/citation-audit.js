import {planRow} from './plane-proof.js';
import {citedAlgebra} from './cited-algebra.js';
import {similarityCalculation} from './similarity-calculation.js';
import {citedCoordinates} from './cited-coordinates.js';
import {constructionProof} from './construction-proof.js';

// A certificate for a school-rule application is an implication. Its inputs
// are usable only if the actual earlier rows were established in this part.
export function citationAudit(geo, problems, rows, checks) {
  const jobs = [], parts = [];
  for (const [part,p] of problems.entries()) {
    const context = geo.withConstructions ? geo.withConstructions(p,rows) : p;
    const local = checks[part], entries = [];
    const claimText = i => context.schoolGeometry && rows[i].cons ? context.consInfo?.get(i)?.claim || '' : rows[i].text;
    const key = text => geo.exactFact(geo,geo.parseClaim(text,context).claim,context);
    const given = new Set((context.givens || []).map(g => key(g.claim)).filter(Boolean));
    const listed = rows.map(row => geo.isCurriculumReason(row.reason));
    const required = new Set();
    function requireRow(i) {
      if (required.has(i)) return;
      required.add(i);
      for (const n of rows[i].refs || []) if (Number.isInteger(n) && n>0 && n<=i) requireRow(n-1);
    }
    listed.forEach((yes,i) => { if (yes) requireRow(i); });
    rows.forEach((row,i) => {
      const refs = row.refs || [], deps = refs.map(n => n-1);
      const entry = {listed:listed[i], deps, required:required.has(i)};
      entries.push(entry);
      if (!local[i]?.ok || deps.some(n => !Number.isInteger(n) || n<0 || n>=i)) {
        entry.invalid = true;
        return;
      }
      if (!entry.required) return;
      if (local[i].carriedFrom !== undefined) {
        entry.origin = local[i].carriedFrom;
        return;
      }
      const schoolConstruction = context.schoolGeometry && row.cons;
      if (!schoolConstruction && row.reason === 'given') {
        entry.given = !deps.length && given.has(key(row.text));
        return;
      }
      if(!schoolConstruction && !entry.listed && !deps.length && context.givens?.some(g=>g.also?.includes(row.reason) && key(row.text) && key(g.claim)===key(row.text))){
        entry.given=true;
        return;
      }
      const referenced = refs.map(n => ({n,text:claimText(n-1),claim:geo.parseClaim(claimText(n-1),context).claim}));
      let job = schoolConstruction ? constructionProof(geo,context,row,i,local[i]) :
        geo.curriculumApplication(geo,context,row,referenced) || citedAlgebra(geo,context,row,referenced) ||
        similarityCalculation(geo,context,row,referenced) || citedCoordinates(geo,context,row,referenced);
      // The coordinate proof elaborator can cover additional notations and
      // algebraic rearrangements. It recursively proves its cited rows.
      if (!job && !schoolConstruction) {
        // These are local hypotheses of this implication. states() also
        // requires the independent proof of every original row number.
        const hypotheses = referenced.map(r => ({text:r.text,reason:'given',refs:[]}));
        const scope = {...context,givens:hypotheses.map(h=>({claim:h.text})),
          givensParsed:referenced.map(r=>r.claim)};
        const scopedRows = [...hypotheses,{...row,refs:hypotheses.map((_,j)=>j+1)}];
        job = planRow(geo,scope,scopedRows,hypotheses.length);
      }
      if (job?.source) {
        entry.source = job.source;
        jobs.push({...job,part,witness:i,rows:[i],intermediate:true});
      }
    });
    parts.push(entries);
  }
  function states(cache) {
    const result = [];
    for (const entries of parts) {
      const part = [];
      result.push(part);
      for (const [i,e] of entries.entries()) {
        let state;
        if (e.invalid) state = 'invalid';
        else if (e.origin != null) state = result[e.origin]?.[i] || 'unsupported';
        else {
          const bad = e.deps.map(n => part[n]).find(s => s !== 'verified' && s !== 'local');
          if (bad) state = bad;
          else if (!e.required) state = 'local';
          else if (e.given) state = 'verified';
          else if (e.source) state = cache.get(e.source) || 'pending';
          else state = 'unsupported';
        }
        part.push(state);
      }
    }
    return result;
  }
  return {parts,jobs,states};
}
