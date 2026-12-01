// Given a correspondence, areas scale as squared side lengths. Pick a
// candidate rational squared scale and prove it with the cited equations.
// No lengths or areas in the drawing are used to estimate the scale.
const sorted=s=>[...s].sort().join('');
const pairKey=s=>s[0]==='S'?'S△'+sorted(s.slice(2)):sorted(s);
function model(n,p,atoms,roots){
  const args=n.args.map(a=>model(a,p,atoms,roots));
  if(args.some(a=>!a))return null;
  if(!args.length){
    if(/^\d{1,10}(?:\.\d{1,8})?$/.test(n.op))return n.op;
    if(!/^(?:[A-Z]{2}|S△[A-Z]{3})$/.test(n.op))return null;
    const letters=n.op.replace('S△','');
    if(![...letters].every(k=>p.points[k]) || new Set(letters).size!==letters.length)return null;
    const a=pairKey(n.op);
    if(!atoms.has(a))atoms.set(a,'m'+atoms.size);
    return atoms.get(a);
  }
  if(n.op==='sqrt' && /^\d{1,5}$/.test(args[0])){roots.add(args[0]);return '(Real.sqrt '+args[0]+')';}
  if(n.op==='square')return '('+args[0]+' ^ 2)';
  if(n.op==='neg')return '(-'+args[0]+')';
  if(!['*','+','-','/'].includes(n.op))return null;
  if(n.op==='/' && !/^(?:m\d+|[1-9]\d*)$/.test(args[1]))return null;
  return '('+args[0]+' '+n.op+' '+args[1]+')';
}
function ratio(geo,c,key1,key2){
  if(c.type!=='eq')return null;
  const v=geo.eqVec(c),a=v.get(key1),b=v.get(key2);
  if(v.size===2 && a*b<0)return -b/a;
  const k=key1+'*'+key2+'^-1',rev=key2+'^-1*'+key1;
  const d=v.get(k) ?? v.get(rev);
  if(v.size===2 && d && v.get('1'))return -v.get('1')/d;
  return null;
}
function fraction(x){
  for(let d=1;d<=2048;d++){
    const n=Math.round(x*d);
    if(n>0 && n<1e8 && Math.abs(n/d-x)<1e-10)return d===1?String(n):'('+n+' / '+d+' : ℝ)';
  }
}
function validTriangle(p,letters){
  const id=sorted(letters);
  if(p.pendingCollinear?.some(s=>sorted(s)===id))return false;
  const [a,b,c]=[...letters].map(k=>p.points[k]);
  return a && b && c && Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-6;
}
export function similarityCalculation(geo,p,row,refs){
  if(row.reason!=='sim_area' || !geo.metricEquation)return null;
  const sim=refs.find(r=>r.claim?.type==='sim'), facts=refs.filter(r=>r!==sim);
  if(!sim || !facts.length || facts.some(r=>r.claim?.type!=='eq'))return null;
  const {P,Q}=sim.claim,areas=[P,Q].map(t=>'S△'+sorted(t));
  if(![P,Q].every(tri=>validTriangle(p,tri)))return null;
  const goal=geo.parseClaim(row.text,p).claim,atoms=new Map(),roots=new Set();
  if(goal?.type!=='eq')return null;
  let lines;
  try{
    lines=[...facts,row].map(r=>{
      const text=/^S△[A-Z]{3}$/.test(p.names?.S)?r.text.replace(/(?<![A-Z])S(?![A-Z△□(])/g,p.names.S):r.text;
      return geo.metricEquation(geo.expandNames(text,{...p,leanScalars:true}),p.points).map(n=>model(n,p,atoms,roots));
    });
  }catch{return null;}
  if(lines.some(pair=>pair.some(v=>!v)) || !areas.every(a=>atoms.has(a)))return null;
  const [s,t]=areas.map(k=>atoms.get(k)),all=[goal,...facts.map(r=>r.claim)];
  const areaKeys=areas.map(a=>'S:'+a.slice(2));
  const equations=lines.slice(0,-1).map(pair=>pair.join(' = ')), target=lines.at(-1).join(' = ');
  const inputs=equations.map((e,i)=>'(h'+i+' : '+e+')');
  const flags=[...atoms].map(([key,name])=>{
    const positive=key.startsWith('S△')?validTriangle(p,key.slice(2)):p.points[key[0]].some((v,i)=>v!==p.points[key[1]][i]);
    return positive?'(p'+name+' : 0 < '+name+')':null;
  });
  if(flags.some(f=>!f))return null;
  const rootFacts=[...roots].map(r=>'Real.sq_sqrt (show (0:ℝ) ≤ '+r+' by decide)');
  const solve='first | assumption | (symm; assumption) | linarith | nlinarith';
  const simKey=JSON.stringify(geo.claimKey(sim.claim));
  const candidates=[];
  for(const [i,j] of [[0,1],[1,2],[0,2]]){
    const edges=[P,Q].map(tri=>sorted(tri[i]+tri[j]));
    if(!edges.every(k=>atoms.has(k)))continue;
    const edgeKeys=edges.map(k=>'s:'+k),[a,b]=edges.map(k=>atoms.get(k));
    const ar=all.map(c=>ratio(geo,c,...areaKeys)).find(v=>v>0),len=all.map(c=>ratio(geo,c,...edgeKeys)).find(v=>v>0);
    const squared=ar??(len && len*len), q=squared && fraction(squared);
    if(!q)continue;
    const k=fraction(Math.sqrt(squared)) || '(Real.sqrt ('+q+' : ℝ))';
    // Both alternate applications have the same public hypotheses. Lean
    // chooses whichever orientation is justified by the particular citations.
    const law=s+' * '+b+' ^ 2 = '+t+' * '+a+' ^ 2';
    const names=[...atoms.values()].join(' '), rootHints=rootFacts.map((f,i)=>'  have root'+i+' := '+f.replace('by decide','by norm_num'));
    const side='  have sides : '+a+' = '+k+' * '+b+' := by '+solve;
    const area='  have areas : '+s+' = '+q+' * '+t+' := by '+solve;
    const common=['  have hsq : ('+k+' : ℝ)^2 = '+q+' := by first | exact Real.sq_sqrt (by norm_num) | norm_num',
      '  have hk : (0:ℝ) < '+k+' := by first | exact Real.sqrt_pos.2 (by norm_num) | norm_num'];
    for(const [i,[left,right]] of lines.slice(0,-1).entries()){
      const divisor=/^\(m\d+ \/ (m\d+)\)$/.exec(left);
      if(divisor)common.push('  rw [div_eq_iff (ne_of_gt p'+divisor[1]+')] at h'+i);
    }
    const branches=[
      [side,'  rw [sides] at hs','  have z : ('+s+' - '+q+' * '+t+') * '+b+'^2 = 0 := by nlinarith only [hs, congrArg (fun u : ℝ => u * '+t+' * '+b+'^2) hsq]',
        '  have zero := (mul_eq_zero.mp z).resolve_right (pow_ne_zero 2 (ne_of_gt p'+b+'))','  '+solve],
      [area,'  rw [areas] at hs','  have z : '+t+' * ('+a+'^2 - '+q+' * '+b+'^2) = 0 := by nlinarith only [hs]',
        '  have sq := (mul_eq_zero.mp z).resolve_left (ne_of_gt p'+t+')',
        '  have fac : ('+a+' - '+k+' * '+b+') * ('+a+' + '+k+' * '+b+') = 0 := by nlinarith only [sq,congrArg (fun u : ℝ => u * '+b+'^2) hsq]',
        '  have zside := (mul_eq_zero.mp fac).resolve_right (ne_of_gt (add_pos p'+a+' (mul_pos hk p'+b+')))',
        '  '+solve],
    ];
    if(roots.size){
      const [l,r]=lines.at(-1);
      const squares=[...roots].flatMap((_,i)=>[a,b].map(v=>'congrArg (fun u : ℝ => u * '+v+'^2) root'+i));
      branches.push([area,'  rw [areas] at hs',
        '  have z : '+t+' * ('+a+'^2 - '+q+' * '+b+'^2) = 0 := by nlinarith only [hs]',
        '  have sq := (mul_eq_zero.mp z).resolve_left (ne_of_gt p'+t+')',
        '  have fac : ('+l+' - '+r+') * ('+l+' + '+r+') = 0 := by nlinarith only [sq, '+squares.join(', ')+']',
        '  have plus : 0 < '+l+' + '+r+' := by positivity',
        '  exact sub_eq_zero.mp ((mul_eq_zero.mp fac).resolve_right (ne_of_gt plus))']);
      const known=lines.slice(0,-1).flatMap(([x,y],i)=>[a,b].includes(x) && !/\bm\d+\b/.test(y)?['h'+i]:[]);
      if(known.length)branches.push(['  rw ['+known.join(',')+'] at hs',
        '  ring_nf at hs','  norm_num ['+[...roots].map((_,i)=>'root'+i).join(', ')+'] at hs','  '+solve]);
    }
    const fields='(F : String → Prop) ('+names+' : ℝ) (law : F '+simKey+' → '+law+') (hsim : F '+simKey+') '+[...flags,...inputs].join(' ');
    const proof=['  have hs := law hsim',...rootHints,...common,'  try push_cast at *','  first',
      ...branches.map(lines=>'  | '+lines.map(s=>s.trim()).join('\n    '))];
    candidates.push({fields,proof,score:len?2:edges.reduce((n,k)=>n+facts.filter(r=>geo.termKey(r.claim.left||{})==='s:'+k).length,0)});
  }
  candidates.sort((a,b)=>b.score-a.score);
  if(!candidates.length)return null;
  const {fields,proof}=candidates[0];
  return {core:false,source:'theorem examGoal '+fields+' : '+target+' := by\n'+proof.join('\n')+'\n#print axioms examGoal'};
}
