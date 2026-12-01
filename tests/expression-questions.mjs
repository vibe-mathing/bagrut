import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { equivalentExpression } from '../../website/assets/js/parameter-formula.js';
import { acceptsConclusion } from '../../website/assets/js/proof-conclusion.js';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS } from '../../website/assets/js/data.js';
import { checkStep } from '../trigonometry/answers.js';

const load = name => JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const questions=new URL('../data/q/',import.meta.url);
let proofParts=0, roundedParts=0, steps=0;
for (const name of readdirSync(questions)) {
  const q=load('../data/q/'+name);
  for (const part of q.parts || []) {
    if(!part.record) continue;
    const p=JSON.parse(part.record.data), spec=p.conclusion?.expressionAnswer;
    if(!spec?.formula) continue;
    proofParts++;
    assert(acceptsConclusion(p.conclusion,[spec.formula]),q.id+' '+part.label);
    for (const wrong of ['','7','unlisted','('+spec.formula+')+1']) assert(!acceptsConclusion(p.conclusion,[wrong]),wrong);
    if (p.conclusion.options) {
      p.conclusion.options.forEach((s,i)=>assert.equal(acceptsConclusion(p.conclusion,[s]),i===p.conclusion.correct,q.id+' '+s));
    }
    if (!spec.rounding) continue;
    roundedParts++;
    const rows=JSON.parse(part.record.solution);
    geo.prepareProblem(p,part.stage);p.allowed=Object.keys(REASONS);
    const run=(last,refs=rows.at(-1).refs)=>{
      const input=[...rows.slice(0,-1),{...rows.at(-1),text:last,refs}];
      const res=geo.checkProof(p,input);
      return {goal:res.solvedAt>=0,witness:geo.expressionWitness(p,res.results,input)};
    };
    assert.deepEqual(run(rows.at(-1).text),{goal:true,witness:rows.length},q.id);
    assert.deepEqual(run(spec.quantity+' = '+spec.formula),{goal:true,witness:rows.length},q.id);
    assert.equal(run(p.goal).witness,null,'A scalar ratio cannot finish the expression');
    assert.equal(run(rows.at(-1).text,[]).witness,null,'Missing evidence');
  }
}
for(const name of readdirSync(new URL('../trigonometry/activities/',import.meta.url))) {
  for(const q of Object.values(load('../trigonometry/activities/'+name))) {
    for(const part of q.parts || []) for(const s of part.steps) {
      if (!s.expression) continue;
      steps++;
      assert(checkStep(s,s.expression.formula));
      assert(!checkStep(s,''));
      assert(!checkStep(s,'('+s.expression.formula+')+1'));
    }
  }
}
const check=(formula,parameters,answer,extra={})=>equivalentExpression({formula,parameters,...extra},answer);
assert(check('2S+S/k',['S','k'],'S*(2k+1)/k'));
assert(check('2a/√3',['a'],'2√3*a/3'));
assert(check('√(72/sin(x))',['x'],'6√(2/sin(x))'));
assert(check('a√6',['a'],'a√2√3'));
assert(!check('√(a²)',['a'],'a'));
assert(check('√(a²)',['a'],'a',{positive:['a']}));
assert(!check('a',['a'],'a*sqrt(1.000000000000000001)^2'));
assert(!check('a',['a'],'a*cos(0.000000000000000001°)',{unit:'deg'}));
assert(check('sin(2α)',['α'],'2*sin(alpha)*cos(alpha)',{unit:'deg'}));
assert(check('sin(α+β)',['α','β'],'sin(alpha)*cos(beta)+sin(beta)*cos(alpha)',{unit:'deg'}));
assert(check('sin(α)',['α'],'sin(180°-alpha)',{unit:'deg'}));
assert(check('1',['α'],'sin²(α)+cos²(α)',{unit:'deg'}));
assert(check('r*cis(θ)',['r','θ'],'r*cis(theta+360°)',{unit:'deg',complex:true}));
assert(check('x+y=2',['x','y'],'4-2y=2x',{equation:true}));
assert(!check('x+y=2',['x','y'],'x*(x+y-2)=0',{equation:true}));
for(const wrong of ['3','a+(a-1)/(a-1)-1','a+1/0','a+sqrt(-1)','a+(a-1)*(a-2)*(a-3)','a+0.000000000000000001','a+(a-a)^-1']) {
  assert(!check('a',['a'],wrong),wrong);
}
assert(check('-u/2+(t-1/2)v+(1-t)w',['t','u','v','w'],'(2w-u-v)/2+t*(v-w)',{vectors:['u','v','w']}));
assert(!check('u',['u','v'],'u+v*v-v*v',{vectors:['u','v']}));
assert(!check('u',['u','v'],'u+1-1',{vectors:['u','v']}));
const round={quantity:'AD',formula:'a*sqrt(3.25-3*cos(28))',parameters:['a'],positive:['a'],unit:'deg',rounding:{min:2}};
for(const s of ['AD = a*sqrt(3.25-3*cos(28°))','0.775a','a*0.77534','0.78a','a*sqrt(13/4-3*cos(28°))']) assert(equivalentExpression(round,s),s);
for(const s of ['0.775','0.8a','0.7750a','0.78a²','0.775b','AC=0.775a','a*0.775+0.0001']) assert(!equivalentExpression(round,s),s);
assert(proofParts>=32 && roundedParts>=9 && steps>=100);
console.log({proofParts,roundedParts,guidedExpressionFields:steps});
