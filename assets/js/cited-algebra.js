// Angles and lengths are arbitrary real variables. Only equalities written in
// the selected, independently checked rows are available to the arithmetic proof.
export function citedAlgebra(geo,p,row,refs){
  const c=geo.parseClaim(row.text,p).claim;
  if(!c || c.type!=='eq')return null;
  if(['common_angle','common_side'].includes(row.reason)){
    const kind=row.reason==='common_angle'?'ang':'seg';
    if(refs.length || c.left?.kind!==kind || c.right?.kind!==kind)return null;
    const a=JSON.stringify(geo.termKey(c.left)),b=JSON.stringify(geo.termKey(c.right));
    if(a!==b)return null;
    return {core:true,source:'theorem examGoal (v : String → Nat) : v '+a+' = v '+b+' := rfl\n#print axioms examGoal'};
  }
  if(row.reason!=='algebra' || !refs.length || refs.some(r=>r.claim?.type!=='eq'))return null;
  // The geometry parser also supports rounded trigonometric evaluations.
  // Restrict this translation to exact decimal linear arithmetic.
  const text=[row.text,...refs.map(r=>r.text)].join(' ');
  if(/[√π/]|sin|cos|tan|\d{13}/i.test(text) || Object.keys(p.names||{}).some(k=>text.includes(k)))return null;
  const claims=[...refs.map(r=>r.claim),c];
  if(!claims.every(eq=>[eq.L,eq.R].every(side=>[side.k,...side.terms.map(t=>t.c)].every(n=>
    Number.isFinite(n) && /^-?\d{1,12}(?:\.\d{1,9})?$/.test(String(n))) &&
    side.terms.every(({t})=>['ang','seg','area','area4'].includes(t.kind)))))return null;
  if(!geo.inSpan(refs.map(r=>geo.eqVec(r.claim)),geo.eqVec(c)))return null;
  const terms=new Map();
  const side=s=>['('+s.k+')',...s.terms.map(({t,c})=>{
    const key=geo.termKey(t);if(!terms.has(key))terms.set(key,terms.size);
    return '('+c+') * v '+terms.get(key);
  })].join(' + ');
  const eq=c=>side(c.L)+' = '+side(c.R);
  const hs=refs.map((r,i)=>'(h'+i+' : '+eq(r.claim)+')');
  return {core:false,source:'theorem examGoal (v : Nat → ℝ) '+hs.join(' ')+' : '+eq(c)+' := by\n  linarith only ['+
    refs.map((_,i)=>'h'+i).join(', ')+']\n#print axioms examGoal'};
}
