// Translate the coordinates and slopes actually cited by the student. An
// inverse slope carries the nonvertical-line condition, including on reuse.
const number='-?\\d{1,8}(?:\\.\\d{1,7}|/[1-9]\\d{0,7})?';
const point=new RegExp('^([A-Z])\\(('+number+'),('+number+')\\)$');
const slope=new RegExp('^m_([A-Z])([A-Z])=('+number+')$');
const distance=new RegExp('^([A-Z])([A-Z])=('+number+')$');
const clean=s=>s.replace(/\s/g,'').replace(/[−–]/g,'-');
const n=s=>'('+s+' : ℝ)';
const key=letters=>[...letters].sort().join('');
export function citedCoordinates(geo,p,row,refs){
  if(!['coord_slope','slope_perp','coord_calc'].includes(row.reason) || refs.length!==2)return null;
  const data=refs.map(r=>clean(r.text)),target=clean(row.text);
  if(row.reason==='slope_perp'){
    const slopes=data.map(s=>slope.exec(s));
    if(slopes.some(s=>!s))return null;
    const segments=slopes.map(s=>s[1]+s[2]);
    const claim=geo.parseClaim(row.text,p).claim,canonical=geo.parseClaim(segments.join('⊥'),p).claim;
    if(!canonical || claim?.type!=='perp' || geo.claimKey(claim)!==geo.claimKey(canonical))return null;
    const actual=JSON.stringify(geo.claimKey(claim)), expected=JSON.stringify(geo.claimKey(canonical));
    const m=segments.map(s=>'m '+JSON.stringify(key(s)));
    return {core:false,source:'theorem examGoal (m : String → ℝ) (F : String → Prop) (law : '+m.join(' * ')+' = -1 → F '+expected+
      ') (h0 : '+m[0]+' = '+n(slopes[0][3])+') (h1 : '+m[1]+' = '+n(slopes[1][3])+') : F '+actual+' := by\n  apply law\n  rw [h0,h1]\n  norm_num\n#print axioms examGoal'};
  }
  const coords=data.map(s=>point.exec(s)),g=(row.reason==='coord_slope'?slope:distance).exec(target);
  if(!g || coords.some(s=>!s) || new Set(coords.map(s=>s[1])).size!==2 || key(g[1]+g[2])!==key(coords.map(s=>s[1])))return null;
  const xy=s=>'p'+s,fields=coords.map((s,i)=>'(h'+i+' : '+xy(s[1])+' = ('+n(s[2])+', '+n(s[3])+'))');
  const a=xy(g[1]),b=xy(g[2]),dx='('+b+'.1 - '+a+'.1)',dy='('+b+'.2 - '+a+'.2)';
  const conclusion=row.reason==='coord_slope'?dx+' ≠ 0 ∧ '+dy+' / '+dx+' = '+n(g[3]):
    'Real.sqrt ('+dx+'^2 + '+dy+'^2) = '+n(g[3]);
  const proof=row.reason==='coord_slope'?'  norm_num':
    '  calc\n    _ = Real.sqrt ('+n(g[3])+'^2) := by congr 1 <;> norm_num\n    _ = '+n(g[3])+' := Real.sqrt_sq (by norm_num)';
  return {core:false,source:'theorem examGoal ('+a+' '+b+' : ℝ × ℝ) '+fields.join(' ')+' : '+conclusion+
    ' := by\n  rw [h0,h1]\n'+proof+'\n#print axioms examGoal'};
}
