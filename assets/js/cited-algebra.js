// Angles and lengths are arbitrary real variables. Only equalities written in
// the selected, independently checked rows are available to the arithmetic proof.
export function citedAlgebra(geo,p,row,refs){
  const c=geo.parseClaim(row.text,p).claim;
  if(!c || !['eq','ineq'].includes(c.type))return null;
  if(['common_angle','common_side'].includes(row.reason)){
    const kind=row.reason==='common_angle'?'ang':'seg';
    if(refs.length || c.left?.kind!==kind || c.right?.kind!==kind)return null;
    const a=JSON.stringify(geo.termKey(c.left)),b=JSON.stringify(geo.termKey(c.right));
    if(a!==b)return null;
    return {core:true,source:'theorem examGoal (v : String → Nat) : v '+a+' = v '+b+' := rfl\n#print axioms examGoal'};
  }
  if(row.reason!=='algebra' || !refs.length || refs.some(r=>!['eq','ineq'].includes(r.claim?.type)))return null;
  const ratios=new Map();
  refs=refs.map((r,i)=>{
    const m=/^(S[△□][A-Z]{3,4})\s*\/\s*(S△([A-Z]{3}))\s*=\s*(\d{1,9})$/.exec(r.text.trim());
    if(!m)return r;
    const [a,b,c]=[...m[3]].map(k=>p.points[k]);
    if(!a||!b||!c || Math.abs((a[0]-b[0])*(c[1]-b[1])-(a[1]-b[1])*(c[0]-b[0]))<=1e-6 ||
        p.pendingCollinear?.some(s=>[...s].every(k=>m[3].includes(k))))return r;
    const text=m[1]+'='+m[4]+m[2],claim=geo.parseClaim(text,p).claim;
    if(!claim?.L?.terms[0]||!claim.R.terms[0])return r;
    ratios.set(i,[geo.termKey(claim.L.terms[0].t),geo.termKey(claim.R.terms[0].t),m[4]]);
    return {...r,text,claim};
  });
  // The geometry parser also supports rounded trigonometric evaluations.
  // Restrict this translation to exact decimal linear arithmetic.
  const ratio=/^([A-Z]{2})\/([A-Z]{2})=([A-Z]{2})\/([A-Z]{2})$/.exec(row.text.replace(/\s/g,''));
  const product=ratio && refs.length===1 && /^([A-Z]{2})\*([A-Z]{2})=([A-Z]{2})\*([A-Z]{2})$/.exec(refs[0].text.replace(/[·×]/g,'*').replace(/\s/g,''));
  if(product && geo.exactFact(geo,c,p)===geo.exactFact(geo,refs[0].claim,p)){
    const names=ss=>ss.slice(1).map(seg=>'v '+JSON.stringify(geo.segKey(...seg)));
    const [a,b,d,e]=names(ratio),[x,y,z,w]=names(product);
    if([ratio[2],ratio[4]].every(s=>p.points[s[0]] && p.points[s[1]] && p.points[s[0]].some((v,i)=>v!==p.points[s[1]][i])))
      return {core:false,source:'theorem examGoal (v : String → ℝ) (nb : '+b+' ≠ 0) (ne : '+e+' ≠ 0) (h : '+
        x+' * '+y+' = '+z+' * '+w+') : '+a+' / '+b+' = '+d+' / '+e+' := by\n  apply (div_eq_div_iff nb ne).2\n  nlinarith only [h]\n#print axioms examGoal'};
  }
  let fractions=null;
  if(ratio && refs.every(r=>r.claim.type==='eq')){
    const keys=ratio.slice(1).map(s=>geo.segKey(...s)), vectors=refs.map(r=>geo.eqVec(r.claim));
    for(let d=1;d<=12 && !fractions;d++)for(let a=1;a<=12 && !fractions;a++){
      const valid=[0,2].every(i=>keys[i]!==keys[i+1] && geo.inSpan(vectors,new Map([[keys[i],d],[keys[i+1],-a]])));
      if(valid && [ratio[2],ratio[4]].every(s=>p.points[s[0]]?.some((v,i)=>v!==p.points[s[1]]?.[i])))
        fractions={keys,value:'('+a+' / '+d+' : ℝ)'};
    }
  }
  const text=[fractions?'':row.text,...refs.map(r=>r.text)].map(s=>geo.expandNames(s,{...p,leanScalars:true})).join(' ');
  if(/[√π/]|sin|cos|tan|\d{13}/i.test(text))return null;
  const claims=refs.map(r=>r.claim).concat(fractions?[]:[c]);
  if(!claims.every(eq=>[eq.L,eq.R].every(side=>[side.k,...side.terms.map(t=>t.c)].every(n=>
    Number.isFinite(n) && /^-?\d{1,12}(?:\.\d{1,9})?$/.test(String(n))) &&
    side.terms.every(({t})=>['ang','seg','area','area4'].includes(t.kind)))))return null;
  if(!fractions && c.type==='eq' && !geo.inSpan(refs.filter(r=>r.claim.type==='eq').map(r=>geo.eqVec(r.claim)),geo.eqVec(c)))return null;
  const terms=new Map();
  const side=s=>['('+s.k+')',...s.terms.map(({t,c})=>{
    const key=geo.termKey(t);if(!terms.has(key))terms.set(key,terms.size);
    return '('+c+') * v '+terms.get(key);
  })].join(' + ');
  const eq=c=>side(c.L)+(c.type==='eq'?' = ':' '+c.op+' ')+side(c.R);
  const hs=refs.map((r,i)=>{
    let statement=eq(r.claim);
    if(ratios.has(i)){
      const [a,b,k]=ratios.get(i);statement='v '+terms.get(a)+' / v '+terms.get(b)+' = '+k;
    }
    return '(h'+i+' : '+statement+')';
  });
  const positive=new Set();
  let target,finish;
  if(fractions){
    if(fractions.keys.some(k=>!terms.has(k)))return null;
    const [a,b,d,e]=fractions.keys.map(k=>terms.get(k));
    positive.add(b);positive.add(e);
    target='v '+a+' / v '+b+' = v '+d+' / v '+e;
    const k=fractions.value;
    finish='  calc\n    _ = '+k+' := (div_eq_iff (ne_of_gt p'+b+')).2 (by linarith)\n'+
      '    _ = _ := Eq.symm ((div_eq_iff (ne_of_gt p'+e+')).2 (by linarith))';
  }else target=eq(c);
  if(c.type==='ineq')for(const claim of claims)for(const s of [claim.L,claim.R])for(const {t} of s.terms){
    if(t.kind!=='ang' && t.kind!=='seg')continue;
    if(t.kind==='ang'){
      const [a,b,d]=t.p.map(k=>p.points[k]);
      if(!a||!b||!d || Math.abs((a[0]-b[0])*(d[1]-b[1])-(a[1]-b[1])*(d[0]-b[0]))<=1e-6)continue;
      if(p.pendingCollinear?.some(s=>[...s].every(k=>t.p.includes(k))))continue;
    }else if(!p.points[t.p[0]].some((v,i)=>v!==p.points[t.p[1]][i]))continue;
    positive.add(terms.get(geo.termKey(t)));
  }
  for(const [,b] of ratios.values())positive.add(terms.get(b));
  const ps=[...positive].map(i=>'(p'+i+' : 0 < v '+i+')');
  const steps=[...ratios].map(([i,[,b]])=>'  rw [div_eq_iff (ne_of_gt p'+terms.get(b)+')] at h'+i+'\n').join('');
  finish??='  linarith only ['+[...refs.map((_,i)=>'h'+i),...[...positive].map(i=>'p'+i)].join(', ')+']';
  return {core:false,source:'theorem examGoal (v : Nat → ℝ) '+[...hs,...ps].join(' ')+' : '+target+' := by\n'+steps+finish+'\n#print axioms examGoal'};
}
