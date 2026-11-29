import { numberValue } from './numbers.js';
// Coordinates are normalized to the labelled plotting window, with y increasing upwards.
const point = p => Array.isArray(p) && p.length === 2 && p.every(n => Number.isFinite(n) && n >= 0 && n <= 1);
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
function samples(paths) {
  const result = [];
  for (const path of paths) {
    result.push(path[0]);
    for (let i=1; i<path.length; i++) {
      const a=path[i-1], b=path[i], steps=Math.ceil(distance(a,b)/0.014);
      for (let j=1; j<=steps; j++) result.push([a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps]);
    }
  }
  return result;
}
function validLayer(l) {
  return l && Array.isArray(l.paths) && l.paths.length <= 48 && Array.isArray(l.holes) && l.holes.length<=16 &&
    l.holes.every(point) && l.paths.every(path=>Array.isArray(path) && path.length>0 && path.every(point)) &&
    l.paths.reduce((n,p)=>n+p.length,0)<=900;
}
function covered(a,b,tol) { return a.every(p=>b.some(q=>distance(p,q)<=tol)); }
function familySketch(spec, parameter) {
  if (!spec.family) return spec;
  const a = numberValue(parameter ?? 2);
  if (!Number.isFinite(a) || a <= 1 || !Number.isFinite(4*a)) return null;
  if (a === 2) return spec;
  const [xmin,xmax] = spec.bounds;
  const derivative = spec.family === 'derivative';
  const pad = Math.max(.5, .12*a);
  const ymin = (derivative ? 1-2*a : 1-a) - pad;
  const ymax = (derivative ? 2*a-1 : a) + pad;
  const path = Array.from({length:193}, (_,i) => {
    const u = i/192, x = xmin+(xmax-xmin)*u;
    const y = derivative ? (1-2*a)*Math.sin(2*x) : a*Math.cos(2*x)+Math.sin(x)**2;
    return [u,(y-ymin)/(ymax-ymin)];
  });
  return {...spec, bounds:[xmin,xmax,ymin,ymax], layers:[{...spec.layers[0],paths:[path]}]};
}

export function checkSketch(spec, answer, parameter) {
  spec = familySketch(spec,parameter);
  if (!spec) return false;
  if (typeof answer !== 'string' || !answer || answer.length>50000) return false;
  let layers;
  try { layers=JSON.parse(answer); } catch { return false; }
  if (!Array.isArray(layers) || layers.length!==spec.layers.length) return false;
  return spec.layers.every((model,i)=>{
    const l=layers[i];
    if (!validLayer(l) || !l.paths.length || l.paths.some(path=>!path.some(p=>distance(p,path[0])>0.001)) || l.holes.length!==model.holes.length ||
        !covered(model.holes,l.holes,0.034) || !covered(l.holes,model.holes,0.034)) return false;
    const reference=samples(model.paths), drawn=samples(l.paths);
    return covered(reference,drawn,0.044) && covered(drawn,reference,0.044);
  });
}
const colors=['#095e89','#ac4522'];
const svgNS='http://www.w3.org/2000/svg';
export function mountSketch(host,spec,field,w,parameter) {
  spec = familySketch(spec,parameter);
  if (!spec) { host.textContent = w('בחרו ערך סופי של a גדול מ־1.', 'Choose a finite value of a greater than 1.'); return; }
  let layers;
  try { layers=JSON.parse(field.value); } catch { /* A new or older draft. */ }
  if (!Array.isArray(layers) || layers.length!==spec.layers.length || !layers.every(validLayer))
    layers=spec.layers.map(()=>({paths:[],holes:[]}));
  const [xmin,xmax,ymin,ymax]=spec.bounds;
  const W=540,H=spec.xLabel==='Re'?540:300,left=48,top=15;
  const svg=document.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox','0 0 608 '+(H+52));svg.setAttribute('role','img');
  svg.setAttribute('aria-label',w('מערכת צירים לשרטוט','Sketch coordinate grid'));
  svg.style.cssText='width:100%;max-width:620px;display:block;touch-action:none;direction:ltr';
  host.append(svg);
  const hint=document.createElement('p');
  hint.textContent=w('סמנו נקודות לפי הסדר או גררו לציור. לענף נפרד לחצו על ״ענף חדש״. אפשר גם להזין קואורדינטות.','Click consecutive points or drag to draw. Start a new branch for a disconnected curve. You can also enter coordinates.');
  host.append(hint);
  const toolbar=document.createElement('div');host.append(toolbar);
  const select=document.createElement('select');
  spec.layers.forEach((layer,i)=>select.add(new Option(layer.name,i)));
  select.setAttribute('aria-label',w('גרף לציור','Curve to draw'));if(spec.layers.length>1)toolbar.append(select);
  let index=0, fresh=true, open=false;
  select.onchange=()=>{index=Number(select.value);fresh=true;};
  const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn-ghost';b.textContent=label;b.onclick=fn;toolbar.append(b);return b;};
  button(w('ענף חדש','New branch'),()=>{fresh=true;});
  const hole=button(w('נקודה פתוחה','Open point'),()=>{open=!open;hole.setAttribute('aria-pressed',String(open));});
  hole.setAttribute('aria-pressed','false');
  const undo=[];
  function remember(){undo.push(JSON.stringify(layers));if(undo.length>50)undo.shift();}
  button(w('ביטול פעולה','Undo'),()=>{if(!undo.length)return;layers=JSON.parse(undo.pop());fresh=true;changed();});
  const xy=document.createElement('div');xy.dir='ltr';host.append(xy);
  const nums=['x','y'].map(axis=>{const label=document.createElement('label');label.textContent=axis+' ';
    const input=document.createElement('input');input.type='text';input.maxLength=180;input.dir='ltr';input.style.width='6em';label.append(input);xy.append(label,' ');return input;});
  const add=document.createElement('button');add.type='button';add.className='btn-ghost';add.textContent=w('הוספת נקודה','Add point');xy.append(add);
  const node=(tag,attrs,text)=>{const n=document.createElementNS(svgNS,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text!=null)n.textContent=text;svg.append(n);return n;};
  const x=n=>left+W*n,y=n=>top+H*(1-n);
  const line=(a,b,c,d,color,width=1)=>node('line',{x1:a,y1:b,x2:c,y2:d,stroke:color,'stroke-width':width});
  const fmt=n=>String(Number(n.toFixed(3)));
  function draw() {
    svg.replaceChildren();node('rect',{x:left,y:top,width:W,height:H,fill:'#fff',stroke:'#75818c'});
    for(let i=0;i<=8;i++){
      const u=i/8;line(x(u),top,x(u),top+H,'#d3dce1');if(i%2===0)node('text',{x:x(u),y:top+H+18,'text-anchor':'middle','font-size':13},fmt(xmin+(xmax-xmin)*u));
    }
    for(let i=0;i<=6;i++){
      const v=i/6;line(left,y(v),left+W,y(v),'#d3dce1');node('text',{x:left-4,y:y(v)+4,'text-anchor':'end','font-size':12},fmt(ymin+(ymax-ymin)*v));
    }
    if(xmin<=0 && xmax>=0)line(x(-xmin/(xmax-xmin)),top,x(-xmin/(xmax-xmin)),top+H,'#54646e',1.5);
    if(ymin<=0 && ymax>=0)line(left,y(-ymin/(ymax-ymin)),left+W,y(-ymin/(ymax-ymin)),'#54646e',1.5);
    node('text',{x:left+W+5,y:top+H+17,'font-size':13},spec.xLabel || 'x');
    node('text',{x:left-4,y:top-3,'text-anchor':'end','font-size':13},spec.xLabel==='Re'?'Im':'y');
    function layer(l,color,width) {
      for(const path of l.paths){
        node('polyline',{points:path.map(p=>x(p[0])+','+y(p[1])).join(' '),fill:'none',stroke:color,'stroke-width':width,'stroke-linejoin':'round'});
        if(path.length===1)node('circle',{cx:x(path[0][0]),cy:y(path[0][1]),r:2.5,fill:color});
      }
      for(const p of l.holes)node('circle',{cx:x(p[0]),cy:y(p[1]),r:4.5,fill:'white',stroke:color,'stroke-width':2});
    }
    if(spec.reference)layer(spec.reference,'#7e8992',1.5);
    layers.forEach((l,i)=>layer(l,colors[i%colors.length],2.5));
  }
  function changed(){draw();field.value=JSON.stringify(layers);field.dispatchEvent(new Event('input',{bubbles:true}));}
  function place(p){
    if(!point(p))return false;
    const l=layers[index];
    if(open){if(l.holes.length>=16)return false;l.holes.push(p);open=false;hole.setAttribute('aria-pressed','false');return true;}
    if(l.paths.reduce((n,path)=>n+path.length,0)>=900 || (fresh && l.paths.length>=48))return false;
    if(fresh || !l.paths.length){l.paths.push([]);fresh=false;}
    const current=l.paths.at(-1);
    if(current.length && distance(current.at(-1),p)<0.006)return false;
    current.push(p);return true;
  }
  const fromEvent=e=>{const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const v=p.matrixTransform(svg.getScreenCTM().inverse());return [(v.x-left)/W,1-(v.y-top)/H].map(n=>Number(n.toFixed(4)));};
  let drawing=null, moved=false;
  svg.onpointerdown=e=>{const p=fromEvent(e);if(!point(p))return;remember();const isHole=open;if(!place(p))return;draw();drawing=isHole?null:e.pointerId;moved=true;svg.setPointerCapture(e.pointerId);if(isHole){changed();moved=false;}};
  svg.onpointermove=e=>{if(drawing===e.pointerId && place(fromEvent(e))){draw();moved=true;}};
  svg.onpointerup=svg.onpointercancel=()=>{drawing=null;if(moved)changed();moved=false;};
  const coordinateMessage=document.createElement('span');coordinateMessage.setAttribute('role','status');xy.append(coordinateMessage);
  add.onclick=()=>{
    const [x,y]=nums.map(n=>numberValue(n.value));
    const p=[(x-xmin)/(xmax-xmin),(y-ymin)/(ymax-ymin)];
    coordinateMessage.textContent=point(p)?'':w('הזינו שתי קואורדינטות בתחום הצירים. אפשר להשתמש בשברים ובשורשים.', 'Enter two coordinates within the axes. Fractions and radicals are accepted.');
    if(!point(p))return;
    remember();if(place(p))changed();
  };
  draw();
}
