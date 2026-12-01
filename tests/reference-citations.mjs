import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import {sheetByReason,sheetReasonId,sheetExample,checkSheetFormula} from '../../website/assets/js/sheet-formulas.js';
import {citationAudit} from '../assets/js/citation-audit.js';
import {REASONS} from '../../website/assets/js/data.js';
const reference=JSON.parse(fs.readFileSync(new URL('../data/trigonometry-theorems.json',import.meta.url)));
const points={A:[-3,0],B:[0,3],C:[3,0],D:[0,-3],O:[0,0]};
const config=[{type:'circle',o:'O',on:['A','B','C','D']}];
const sample={
  sin_def:['sin(∢BAC)=BC/AB','∢ACB=90°'],cos_def:['cos(∢BAC)=AC/AB','∢ACB=90°'],tan_def:['tan(∢BAC)=BC/AC','∢ACB=90°'],
  law_sines:['BC*sin(∢ABC)=AC*sin(∢BAC)'], area_pg_sine:['S□ABCD=AB*AD*sin(∢BAD)','ABCD מקבילית'],
  slope:['m=tan(α)','m=Δy/Δx','Δx=r*cos(α)','Δy=r*sin(α)','r>0','Δx≠0'],
  values_0:['cos 0°=1'],values_30:['sin 30°=1/2'],values_45:['tan 45°=1'],values_60:['tan 60°=√3'],values_90:['sin 90°=1'],
  tan_identity:['tan(t)=sin(t)/cos(t)','cos(t)≠0'],sine_increases:['sin(x)<sin(y)','0°≤x','x<y','y≤90°'],
  cosine_decreases:['cos(y)<cos(x)','0°≤x<y≤90°'],tangent_increases:['tan(x)<tan(y)','0°≤x','x<y','y<90°'],
  unit_circle:['P=(cos(t),sin(t))','P=unitPoint(t)'],tan_neg:['tan(-x)=-tan(x)','cos(x)≠0'],
  tan_add_pi:['tan(x+π)=tan(x)','cos(x)≠0'],range_sin:['(∃x∈ℝ,sin(x)=t)','-1≤t≤1'],
  range_cos:['-1≤t≤1','(∃x∈ℝ,cos(x)=t)'], cos_ne_zero_iff:['cos(x)≠0','∀k∈ℤ,x≠(2k+1)π/2'],
  tan_equation:['tan(x)=tan(α)','∃k∈ℤ,x=α+kπ','cos(x)≠0','cos(α)≠0'],
  arcsin:['sin(arcsin(q))=q','q≤1','-1≤q'],arccos:['cos(arccos(t))=t','-1≤t≤1'],
  derivative_tan:['(tan x)′=1/cos²x','cos(x)≠0'],
  integral_sin:['∫ₐᵇ sin x dx = cos a − cos b'],integral_cos:['∫[u,v]cos(x)dx=sin(v)-sin(u)'],
  vector_cos:['cos(α)=(u*v)/(‖u‖*‖v‖)','α=angle(u,v)','‖v‖≠0','‖u‖≠0'],
  polar_form:['z=r(cos(θ)+i*sin(θ))','r=|z|','z≠0','θ=arg(z)'],
  de_moivre:['(cos(x)+i*sin(x))^n=cos(n*x)+i*sin(n*x)','n∈ℕ'],
  similar_polygon_perimeters:['perimeter(U)/perimeter(V)=k','U∼V','scale(U,V)=k'],
  similar_polygon_areas:['area(U)/area(V)=k²','U∼V','scale(U,V)=k'],
  perpendicular_diagonals_area:['S□ABCD=AC*BD/2','AC⊥BD'],
};
assert.equal(reference.length,69);
assert.deepEqual([...sheetByReason.keys()].sort(),reference.map(r=>sheetReasonId(r.id)).sort());
const cases=[],errors=[];
for(const card of reference){
  const reason=sheetReasonId(card.id);
  const [goal,...facts]=sample[card.id] || [sheetExample(reason,{points,config,goal:'S△ABC=1'})];
  try {
    const right=['sin_def','cos_def','tan_def'].includes(card.id);
    const example={points:right?{A:[0,4],B:[3,0],C:[0,0]}:points,config:right?[]:config,
      givens:facts.map(claim=>({claim})),goal,segments:[]};
    const p=geo.prepareProblem(structuredClone(example),'L11');p.allowed=Object.keys(REASONS);
    const given=facts.map(text=>({text,reason:'given',refs:[]}));
    const row={text:goal,reason,refs:given.map((_,i)=>i+1)};
    const rows=[...given,row],check=geo.checkProof(p,rows).results;
    assert(check.every(r=>r.ok),JSON.stringify(check.map(r=>r.msg)));
    const audit=citationAudit(geo,[p],rows,[check]),cert=audit.jobs.at(-1);
    assert(cert?.source,'missing certificate');
    assert.equal(audit.states(new Map([[cert.source,'verified']]))[0].at(-1),'verified');
    const falseRow={...row,text:goal+'+7'};
    assert(!geo.checkProof(p,[...given,falseRow]).results.at(-1).ok,'wrong conclusion accepted');
    if(facts.length){
      assert(!geo.checkProof(p,[...given,{...row,refs:row.refs.slice(1)}]).results.at(-1).ok,'missing premise');
      assert(!geo.checkProof(p,[{...given[0],text:'AB=27'},...given.slice(1),row]).results.at(-1).ok,'unproved citation');
    }
    cases.push({id:reason,source:cert.source,example});
  }catch(e){errors.push([card.id,goal,e.message]);}
}
console.log(cases.length,'of 69 formula applications',JSON.stringify(errors));
assert.deepEqual(errors,[]);
const context={points,config};
const check=(id,claim,refs=[])=>checkSheetFormula(sheetReasonId(id),claim,context,refs);
assert(check('arcsin','sin(arcsin(0.5))=0.5'));
assert(check('arcsin','sin(arcsin(q))=q',['1>q≥-1']));
assert(!check('arcsin','sin(arcsin(2))=2'));
assert(!check('values_30','sin(30)°=1/2'));
assert(!check('derivative_sin','(sin(1))′=cos(1)'));
assert(!check('integral_sin','∫[x,b]sin(x)dx=cos(x)-cos(b)'));
assert(check('similar_polygon_areas','S△ABC/S△ABD=BC²/BD²',['△ABC∼△ABD']));
assert(!check('similar_polygon_areas','S△ABC/S△ABD=BC²/AD²',['△ABC∼△ABD']));
assert(check('de_moivre','(cos x + i sin x)ⁿ = cos(nx) + i sin(nx)',['n∈ℕ']));
if(process.env.FORMULA_CASES)fs.writeFileSync(process.env.FORMULA_CASES,JSON.stringify(cases));
