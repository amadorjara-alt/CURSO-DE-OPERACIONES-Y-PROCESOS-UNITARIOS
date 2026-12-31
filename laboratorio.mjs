import { renderChemistry } from './src/quimica-teoria.mjs?v=20261209-5';
import { byId as $, format } from './src/dom.mjs?v=20261206-5';
import { scenarios as lessons, weeklyTheory, theoryExamples } from './src/simuladores.mjs?v=20261206-9';
import { r134aSaturation, classifyR134a, humidity, moistAirState } from './src/calculos.mjs?v=20261206-5';
import { clearChart, readAirPoint, setChartCase } from './src/cartas.mjs?v=taller-4';
import { ampliacion } from './src/teoria-ampliada.mjs?v=20261208-2';
import { descripcionEquipo, descripcionParte, equipmentFor } from './src/equipos-teoria.mjs?v=taller-4';

const tabs = $('weekly-tabs');
const contentTabs = [...document.querySelectorAll('.lesson-nav [role="tab"]')];
function selectLessonView(view, focus = false) {
  $('semanas').dataset.lessonView = view;
  contentTabs.forEach(button => {
    const selected = button.id === 'lesson-tab-' + view;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    if (selected && focus) button.focus();
  });
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}
function selectPage(page) {
  document.body.dataset.page = page;
  document.querySelectorAll('[data-page-link]').forEach(link => {
    const active = link.dataset.pageLink === page;
    if (active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  if (page !== 'home') requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}
contentTabs.forEach(button => button.addEventListener('click', () => selectLessonView(button.id.endsWith('theory') ? 'theory' : 'practice')));
$('theory-camera').addEventListener('click', () => plant?.resetTheoryCamera());
$('theory-whole').addEventListener('click', () => selectPart(-1));
document.querySelector('.lesson-nav').addEventListener('keydown', event => {
  if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
  event.preventDefault();
  const currentView = $('semanas').dataset.lessonView;
  selectLessonView(event.key === 'Home' ? 'theory' : event.key === 'End' ? 'practice' : currentView === 'theory' ? 'practice' : 'theory', true);
});
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const hash = link.getAttribute('href');
  if (hash === '#weekly-exercises') selectLessonView('practice');
  if (hash === '#inicio') selectPage('home');
  else if (hash === '#referencias' || hash.startsWith('#ref-')) selectPage('references');
  else if (['#curso','#modulos','#semanas','#weekly-exercises'].includes(hash)) selectPage('course');
});
const panel = $('weekly-work');
const fields = $('weekly-fields');
const result = $('weekly-result');
const available = lessons.flatMap((lesson, index) => lesson ? [index] : []);
const buttons = new Map();
const caseChoices = new Map();
const saved = new Map();
let current = 9, mode = 0, activity, inputs = [], plant;
const theoryEquipmentByWeek = {
  1:['grader','mixer','dryer','mill','crusher','exchanger'], 2:['boiler'], 3:['humidifier','warm-air','mix-air','water-boiler'],
  4:['mixer','splitter','bypass','column'], 5:['reactor','reactor-combustion'],
  6:['heater','exchanger'], 7:['evaporator','pump','exchanger','recycle','purge'],
  9:['pipe','pump','valve'], 10:['pump','pump-pd','fan','fan-axial','fan-mixed','screw','compressor-piston','compressor-centrifugal','compressor-axial','compressor-multi'],
  11:['exchanger','heater','wall'], 12:['dryer','traydryer','fan','cool-air'],
  13:['column','distillation','absorber','crystal-cool','crystal-evap','evaporator','filterpress','rotary-filter','settler','centrifuge'],
  14:['chiller','evaporator','screw','exchanger','valve']
};
function updateTheoryEquipment(kind) {
  const [name, definition, use, parts] = descripcionEquipo(kind);
  $('equipment-theory-title').textContent = name;
  $('equipment-definition').textContent = definition;
  $('equipment-use').textContent = use;
  $('equipment-parts').replaceChildren(...parts.map((text,index) => {
    const li=item('li'), button=item('button',text); button.type='button';
    button.setAttribute('aria-pressed','false'); button.dataset.partIndex=index;
    button.addEventListener('click',()=>selectPart(index)); li.append(button); return li;
  }));
  $('equipment-part-detail').textContent='Elige una parte para conocer su función.';
  $('theory-whole').setAttribute('aria-pressed','true');
  plant?.updateTheoryEquipment(kind);
}
function selectPart(index){
  const parts=descripcionEquipo($('theory-equipment-select').value)[3];
  if(index!==-1 && !parts[index])return;
  if($('equipment-parts').querySelector('[data-part-index="'+index+'"][aria-pressed="true"]'))index=-1;
  $('equipment-parts').querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.partIndex)===index)));
  $('theory-whole').setAttribute('aria-pressed',String(index===-1));
  const visible=plant?.selectTheoryPart(index);
  if(index===-1){
    $('equipment-part-detail').textContent='Elige una parte para conocer su función.';
    return;
  }
  $('equipment-part-detail').textContent=parts[index]+': '+descripcionParte(parts[index])+(visible===false?' Esta pieza aún no está representada por separado en el modelo.':'');
}
$('theory-model-view').addEventListener('theory-part-click',event=>selectPart(event.detail));
$('theory-equipment-select').addEventListener('change', event => updateTheoryEquipment(event.target.value));
let baseMetrics = new Map();
const item = (tag, text) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  return element;
};




const mathNS='http://www.w3.org/1998/Math/MathML';
function mathNode(tag,text,...children){
  const node=document.createElementNS(mathNS,tag);
  if(text)node.textContent=text;
  if(children.length)node.append(...children);
  return node;
}
const subs=new Map(Object.entries({'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','ₑ':'e','ⱼ':'j','ₐ':'a','ₕ':'h','ᵢ':'i','ₛ':'s'}));
function variableLabel(label){
  const name=item('strong');
  for(const term of label.split(/( y |, )/)){
    const symbol=term.match(/^(Σ?ṁ|ṅ|ν|ΔT|Δp|ΔḢ|Q̇|Ẇ|[PTFXVxhmcpρω])([A-Za-záéíóú0-9,]+)$/u);
    if(symbol && term!=='PCI')name.append(symbol[1],item('sub',symbol[2]));
    else name.append(term);
  }
  name.append(':');
  return name;
}
function theoryMath(text){
  return text.replace(/ṁ(entrada|producto|mermas|comb|aire|gases|e|s)\b/gu,'ṁ_$1')
    .replace(/θ([es])\b/gu,'θ_$1').replace(/_(i|A),([es])\b/g,'_{$1,$2}');
}
function mathTokens(body){
  const tokens=body.match(/\{[^{}]+\}|\d+(?:[.,]\d+)?|[A-Za-zα-ωΑ-ΩÀ-ɏ\u0300-\u036fḀ-ỿ]+|[₀₁₂₃₄ₑⱼₐₕᵢₛ]+|[^\s]/gu)??[];
  const nodes=[];
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i];
    if(token==='_'&&nodes.length&&tokens[i+1]){
      const small=tokens[++i].replace(/[{}]/g,'');
      nodes.push(mathNode('msub',null,nodes.pop(),mathNode(/^\d+$/.test(small)?'mn':'mi',small)));
    }
    else if([...token].every(c=>subs.has(c))&&nodes.length)nodes.push(mathNode('msub',null,nodes.pop(),mathNode('mi',[...token].map(c=>subs.get(c)).join(''))));
    else if((token==='²'||token==='⁴')&&nodes.length)nodes.push(mathNode('msup',null,nodes.pop(),mathNode('mn',token==='²'?'2':'4')));
    else nodes.push(mathNode(/^\d/.test(token)?'mn':/^\p{L}/u.test(token)?'mi':'mo',token));
  }
  return mathNode('mrow',null,...nodes);
}
function equationPart(text){
  if(text.trim()==='h + v²/2 + gz')return mathNode('mrow',null,mathTokens('h +'),equationPart('v²/2'),mathTokens('+ gz'));
  if(text.trim()==='f(L/D)ρv²/2')return mathNode('mrow',null,mathTokens('f'),equationPart('L/D'),equationPart('ρv²/2'));
  let depth=0;
  const slots=[];
  for(let i=0;i<text.length;i++){
    if('(['.includes(text[i]))depth++;
    else if(')]'.includes(text[i]))depth--;
    else if(depth===0&&text[i]==='/')slots.push(i);
  }
  if(slots.length===1){
    const slash=slots[0];
    return mathNode('mfrac',null,mathTokens(text.slice(0,slash)),mathTokens(text.slice(slash+1)));
  }
  return mathTokens(text);
}
function showEquation(target,value){
  target.replaceChildren(...value.split(/\s{2,}|\n/).filter(Boolean).map(line=>{
    const math=mathNode('math',null);
    math.setAttribute('display','block');
    line.split('=').forEach((part,i)=>{
      if(i)math.append(mathNode('mo','='));
      math.append(equationPart(part));
    });
    return math;
  }));
}
function makePort(title,detail,tone='material'){return {title,detail,tone};}
function balanceOverview(values,solution) {
  const [a,b,c,d,e,g,h]=values;
  const fmt=(v,u)=>Number.isFinite(v)?format.format(v)+' '+u:'';
  const metric=(name)=>{const row=solution?.metrics.find(m=>m.label===name);return row?fmt(row.value,row.unit):'';};
  const port=makePort;
  const energy=(name,value)=>port(name,value,'energy');
  const symbol=(arr)=>arr.map(name=>port(name,''));
  if(activity.type==='evaporator'&&current===12)return {inlets:[port('Alimento',fmt(a,'kg/h')),energy('Carga latente',metric('Carga latente'))],outlets:[port('Vapor',metric('Vapor de agua')),port('Concentrado',metric('Concentrado'))],eq:'F = L + V   F x_F = L x_L'};
  if(activity.type==='humidifier')return {inlets:symbol(['Aire seco','Vapor de agua']),outlets:[port('Aire húmedo',metric('Razón de humedad'))],eq:'ṁaire húmedo = ṁaire seco + ṁvapor'};
  if(activity.type==='dryer')return {inlets:[port('Aire seco',fmt(a,'kg/s')),port('Producto húmedo','')],outlets:[port('Aire húmedo',fmt(c,'g/kg aire seco')),port('Producto seco',''),energy('Carga latente',metric('Carga latente aproximada'))],eq:'ṁagua = ṁaire seco(ωs − ωe)   ṁsólidos,e = ṁsólidos,s'};
  if(activity.type==='heater'&&current===2)return {inlets:[port('Aire húmedo A',fmt(a,'kg/s de aire seco')),energy('Calor al aire',metric('Potencia térmica'))],outlets:[port('Aire húmedo B',metric('Entalpía de salida'))],eq:'ṁas,A = ṁas,B   ωA = ωB'};
  if(activity.type==='mixer'&&current===2)return {inlets:[port('Aire A',fmt(a,'kg/s de aire seco')),port('Aire B',fmt(d,'kg/s de aire seco'))],outlets:[port('Aire mezclado',metric('Caudal seco de mezcla'))],eq:'ṁas,M = ṁas,A + ṁas,B   ṁas,M ωM = ṁas,A ωA + ṁas,B ωB'};
  if(activity.type==='exchanger'&&current===11)return {inlets:[port('Aire húmedo',fmt(a,'kg/s de aire seco'))],outlets:[port('Aire enfriado',''),port('Condensado',metric('Condensado')),energy('Calor extraído',metric('Carga térmica de enfriamiento'))],eq:'ṁas,A = ṁas,B   ṁcond = ṁas(ωA−ωB)'};
  switch(current){
    case 1:return {inlets:[port('Combustible',fmt(a,'kg/h')),port('Aire de combustión','ṁaire')],outlets:[port('Gases de combustión','ṁgases'),energy('Calor útil',metric('Potencia útil')),energy('Pérdidas',metric('Pérdidas'))],eq:'ṁcomb + ṁaire = ṁgases   Pcomb = Pútil + Ppérdidas'};
    case 3:return {inlets:[port('Corriente A',fmt(a,'kg/h')),port('Corriente B',fmt(c,'kg/h'))],outlets:[port('Solución mezclada',metric('Caudal mezclado'))],eq:'ṁs = ṁA + ṁB   ṁs xs = ṁA xA + ṁB xB'};
    case 4:return {inlets:[port('Reactivo A',fmt(a,'mol/s')),port('Reactivo B',fmt(b,'mol/s'))],outlets:[port('A remanente',metric('A sin reaccionar')),port('B remanente',metric('B sin reaccionar')),port('Producto C',metric('C producido'))],eq:'ṅi,s = ṅi,e + νi ξ'};
    case 5:return {inlets:[port('Agua de entrada',fmt(a,'kg/s')),energy('Calor sensible',metric('Calor sensible'))],outlets:[port('Agua caliente',fmt(a,'kg/s'))],eq:'ṁentrada = ṁsalida   Q̇ = ṁcp(Ts−Te)'};
    case 6:return {inlets:[port('Alimentación',fmt(a,'kg/h')),energy('Carga latente',metric('Carga latente'))],outlets:[port('Vapor',metric('Vapor de agua')),port('Concentrado',metric('Concentrado'))],eq:'F = L + V   F xF = L xL'};
    case 8:{
      const mass=values.length===6?e*a*Math.PI*b*b/4:NaN;
      return {inlets:[port('Sección 1',fmt(mass,'kg/s'))],outlets:[port('Sección 2',fmt(mass,'kg/s')),energy('Pérdida de presión',metric('Caída de presión'))],eq:'ρ₁A₁v₁ = ρ₂A₂v₂'};
    }
    case 9:{
      const type=activity.type, mass=type==='pump' ? fmt(1000*a/3600,'kg/s') :
        type==='pump-pd' ? fmt(a,'m³/h') : fmt(1.2*a/3600,'kg/s');
      return {inlets:[port('Fluido · succión',mass),energy('Potencia al eje',metric('Potencia en el eje')||metric('Potencia de compresión estimada')||metric('Potencia total escalonada'))],outlets:[port('Fluido · descarga',type==='pump-pd' ? 'Mismo caudal para líquido incompresible' : mass)],eq:'ṁ₁ = ṁ₂'};
    }
    case 10:return {inlets:[port('Corriente caliente',fmt(c,'°C')),port('Corriente fría',fmt(e,'°C'))],outlets:[port('Caliente · salida',fmt(d,'°C')),port('Fría · salida',fmt(g,'°C'))],eq:'ṁcaliente,e = ṁcaliente,s   ṁfría,e = ṁfría,s   Q̇ = UAΔTml'};
    case 12:return {inlets:[port('Alimentación',fmt(a,'kg/h'))],outlets:[port('Producto',metric('Producto')),port('Residuo',metric('Residuo'))],eq:'F = P + R   F xF = P xP + R xR'};
    case 13:return {inlets:[energy('Calor al evaporador',metric('Capacidad frigorífica')),energy('Trabajo al compresor',metric('Potencia del compresor'))],outlets:[energy('Calor del condensador',metric('Calor rechazado')),port('Refrigerante recirculante',fmt(g,'kg/s'))],eq:'ṁ₁ = ṁ₂ = ṁ₃ = ṁ₄   Q̇_c = Q̇_e + Ẇ_c   COP = Q̇_e/Ẇ_c',loop:true};
    default:return null;
  }
}

// Los trazos y sus bloques comparten una clave para seguir una corriente completa.
const flowKinds = {
  material: ['#5be2cd','#0e3036','Materia'],
  energy:   ['#ffc07a','#33271d','Energía','8 5'],
  return:   ['#a7b6ff','#202c48','Retorno','11 4 2 4'],
  branch:   ['#94caff','#102f48','Derivación','11 4 2 4'],
  exit:     ['#ffada9','#38242c','Salida secundaria'],
  unit:     ['#80b3cf','#133045','Operación']
};
const flowNS='http://www.w3.org/2000/svg';
function flowElement(parent, tag, attrs={}, value='') {
  const el=document.createElementNS(flowNS,tag);
  for (const [key,v] of Object.entries(attrs)) el.setAttribute(key,v);
  if(value) el.textContent=value;
  parent.append(el);
  return el;
}
function flowLines(text,width,size,bold=false) {
  const lines=[];
  const limit=width/size;
  const measure=s=>[...s].reduce((n,c)=>n+(/[ilíI.,'· :]/.test(c) ? .30 : /[MW%ω]/.test(c) ? .96 : /[A-ZÁÉÓÚ0-9]/.test(c) ? .68 : .56),0)*(bold?1.06:1);
  for(const word of String(text||'').trim().split(/\s+/)){
    if(!word)continue;
    const last=lines.at(-1);
    if(last && measure(last+' '+word)<=limit)lines[lines.length-1]+=' '+word;
    else lines.push(word);
  }
  return lines;
}
function flowBoard(host,id,name,width,height){
  const plot=flowElement(host,'svg',{xmlns:flowNS,viewBox:'0 0 '+width+' '+height,
    class:'flow-board',role:'group','aria-label':name,'font-family':'Arial, sans-serif'});
  if(id==='network')plot.id='weekly-balance-graphic';
  plot.style.maxWidth=width+'px';
  flowElement(plot,'title',{},name);
  const backdrop=flowElement(plot,'g');
  const links=flowElement(plot,'g');
  const nodes=flowElement(plot,'g');
  const used=new Set();
  const reading=item('div');
  reading.className='flow-reading';
  reading.setAttribute('role','status');
  const captions=new Map();
  const buttons=new Map();
  function label(x,y,value,size=15,color='#e4f3fb',weight=600,parent=nodes){
    return flowElement(parent,'text',{x,y,'text-anchor':'middle','font-size':size,'font-weight':weight,fill:color},value);
  }
  function edge(path,kind='material',key='',active=true){
    const [color,,,dash]=flowKinds[kind];
    used.add(kind);
    // Punta explícita, con tamaño independiente del grosor que adquiere la línea al seleccionarla.
    const [x0,y0,...turns]=path.slice(1).split(/ |(?=[HV])/);
    let x=+x0,y=+y0,angle=0;
    for(const segment of turns){
      const sx=x,sy=y;
      const to=Number(segment.slice(1));
      if(segment[0]==='H'){angle=to>x?0:180;x=to;}
      else{angle=to>y?90:-90;y=to;}
      if((kind==='return'||kind==='branch')&&Math.abs(x-sx)+Math.abs(y-sy)>216){
        // Repetir el sentido en tramos largos a ambos lados de la etiqueta central.
        for(const t of [.17,.83])flowElement(links,'path',{d:'M-5 -6 L2 0 L-5 6',
          transform:'translate('+(sx+(x-sx)*t)+' '+(sy+(y-sy)*t)+') rotate('+angle+')',
          stroke:color,'stroke-width':2.7,fill:'none',opacity:active?1:.36});
      }
    }
    const line=flowElement(links,'path',{d:path,stroke:color,fill:'none','stroke-width':2.7,
      'stroke-linejoin':'round','stroke-dasharray':dash||'none',
      opacity:active?1:.36});
    flowElement(links,'path',{d:'M0 0L-14 -7L-11 0L-14 7Z',class:'flow-tip',
      transform:'translate('+x+' '+y+') rotate('+angle+')',fill:color,opacity:active?1:.36});
    if(key) {
      line.dataset.link=key;
      const hit=flowElement(links,'path',{d:path,fill:'none',stroke:'transparent','stroke-width':20,class:'flow-hit','aria-hidden':'true'});
      hit.addEventListener('click',()=>buttons.get(key)?.dispatchEvent(new Event('click')));
    }
  }
  function highlight(key){
    for(const [k,el] of buttons) el.setAttribute('aria-pressed',String(k===key));
    for(const el of links.querySelectorAll('[data-link]'))el.setAttribute('stroke-width',el.dataset.link===key?4.6:2.7);
    for(const row of $('weekly-port-table').rows)row.classList.toggle('flow-selected',id==='network'&&row.dataset.key===key);
    reading.textContent=captions.get(key)||'';
    reading.hidden=!reading.textContent;
  }
  function block(x,y,w,h,title,value='',kind='unit',opt={}){
    const {key,tip,action}=opt;
    const [accent,fill]=flowKinds[kind];
    const g=flowElement(nodes,'g',{transform:'translate('+x+' '+y+')',class:'flow-block',opacity:opt.dim ? .62 : 1});
    const size=opt.size||16, small=opt.small||15;
    const rows=flowLines(title,w-17,size,true).map(t=>[t,size,700,kind==='unit'?'#f1f9ff':accent]);
    for(const t of flowLines(value,w-16,small))rows.push([t,small,500,'#e0eef5']);
    const total=rows.reduce((sum,[,s])=>sum+s+4,0)-4;
    const actual=Math.max(h,total+19);
    flowElement(g,'rect',{x:-w/2,y:-actual/2,width:w,height:actual,rx:opt.round?actual/2:10,
      stroke:accent,'stroke-opacity':.81,'stroke-width':1.45,fill,class:'flow-shell'});
    let cursor=-total/2;
    for(const [line,s,weight,ink] of rows){
      label(0,cursor+.84*s,line,s,ink,weight,g);
      cursor+=s+4;
    }
    if(key){
      captions.set(key,tip||[title,value].filter(Boolean).join(' · '));
      buttons.set(key,g);
      g.setAttribute('role','button');
      g.setAttribute('tabindex','0');
      g.setAttribute('aria-label',[title,value].filter(Boolean).join(', '));
      g.setAttribute('aria-pressed','false');
      g.dataset.port=key;
      const choose=()=>{
        if(action){action();return;}
        highlight(key);
      };
      g.addEventListener('click',choose);
      g.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}
      });
    }
    return actual;
  }
  function boundary(x,y,w,h,on=false){
    flowElement(backdrop,'rect',{x,y,width:w,height:h,rx:15,fill:'#102432',stroke:on?'#5be2cd':'#55758b','stroke-width':on?2.5:1.6,'stroke-dasharray':'6 5'});
  }
  function finish(selected,legend={}){
    const key=item('div');
    key.className='flow-legend';
    for(const kind of used){
      const span=item('span',legend[kind]||flowKinds[kind][2]);
      span.style.setProperty('--flow-color',flowKinds[kind][0]);
      span.dataset.tone=kind;
      key.append(span);
    }
    host.append(key,reading);
    highlight(selected);
  }
  return {plot,links,nodes,label,edge,block,boundary,finish,highlight};
}

// La vista compacta cambia la orientación, sin reducir los textos a una miniatura.
const flowViews=new Map();
function fitFlow(host,draw){
  const narrow=(host.clientWidth||window.innerWidth)<690;
  host.replaceChildren();
  host.classList.add('flow-host');
  host.classList.toggle('flow-compact',narrow);
  draw(narrow);
  if(!flowViews.has(host))flowResize.observe(host);
  flowViews.set(host,{narrow,draw});
}
const flowResize=new ResizeObserver(entries=>{
  for(const {target,contentRect} of entries){
    const view=flowViews.get(target);
    if(view&&contentRect.width>0&&view.narrow!==(contentRect.width<690))fitFlow(target,view.draw);
  }
});

function drawOverview(data) {
  const frame=$('weekly-streams-layout');
  // Las corrientes internas no atraviesan la frontera del ciclo.
  const inputs=data.inlets, outputs=data.loop?data.outlets.slice(0,1):data.outlets;
  let selected='control';
  fitFlow(frame,compact=>{
    const W=compact?400:860;
    const count=Math.max(inputs.length,outputs.length);
    const H=compact?494:Math.max(326,106*count+58);
    const mid=W/2, y0=H/2+8;
    const {edge,block,label,boundary,finish,highlight}=flowBoard(frame,'overview',activity.name,W,H);
    const coreWidth=compact?340:254,coreHeight=compact?94:Math.max(148,H-156);
    const pick=key=>()=>{selected=key;highlight(key);};
    const note=data.loop?'El refrigerante circula dentro del ciclo. Las flechas exteriores representan el calor y el trabajo intercambiados.':
      data.note||'Selecciona una flecha o un bloque para identificar qué cruza la frontera y en qué sentido.';
    boundary(mid-coreWidth/2-16,y0-coreHeight/2-22,coreWidth+32,coreHeight+44);
    block(mid,y0,coreWidth,coreHeight,activity.name,data.loop?'Circuito cerrado · '+data.outlets[1].detail:data.inside||'Volumen de control','unit',
      {key:'control',tip:note,action:pick('control'),size:compact?17:19});
    function ports(items,exit){
      const direction=exit?'Salida':'Entrada';
      const col=exit?W-122:122;
      label(compact?mid:col,compact?(exit?H-10:24):30,exit?'SALIDAS':'ENTRADAS',13,'#add0e4',700);
      items.forEach(({title,detail,tone},i)=>{
        const kind=tone==='energy'?'energy':'material',key=(exit?'s':'e')+i;
        const x=compact?(i+.5)*W/items.length:col;
        const y=compact?(exit?H-98:98):y0+((i+.5)/items.length-.5)*(H-51);
        const w=compact?Math.min(336,W/items.length-12):223;
        const msg=direction+(kind==='energy'?' de energía':' de materia')+' · '+[title,detail].filter(Boolean).join(' · ')+(data.note?' — '+data.note:'');
        const height=block(x,y,w,compact?80:74,title,detail,kind,
          {key,action:pick(key),tip:msg,size:compact?15:16,small:compact?14:15});
        if(compact){
          const from=exit?y0+coreHeight/2:y+height/2,to=exit?y-height/2:y0-coreHeight/2;
          edge('M'+x+' '+from+'V'+to,kind,key);
        }else{
          const from=exit?mid+coreWidth/2:col+w/2,to=exit?col-w/2:mid-coreWidth/2;
          const dy=(i+.5)/items.length-.5;
          const portY=y0+dy*(coreHeight-14);
          const x1=(from+to)/2;
          edge('M'+from+' '+(exit?portY:y)+'H'+x1+'V'+(exit?y:portY)+'H'+to,kind,key);
        }
      });
    }
    ports(inputs,false);
    ports(outputs,true);
    finish(selected,{energy:'Calor o trabajo'});
  });
}

function diagramPorts(data,values,solution){
  const value=name=>solution.metrics.find(m=>m.label===name);
  const read=name=>{
    const m=value(name);
    return m?format.format(m.value)+' '+m.unit:'';
  };
  const energy=(t,d)=>makePort(t,d,'energy');
  const type=activity.type;
  if(type==='wall'){
    const temps=values.slice(5,7);
    return {...data,inlets:[energy('Lado caliente',Math.max(...temps)+' °C')],
      outlets:[energy('Lado frío',Math.min(...temps)+' °C')],inside:'Calor transferido · '+data.outlets[1].detail,
      note:'El calor atraviesa la pared desde el lado más caliente al más frío. Si ambas temperaturas coinciden, el flujo neto es cero.'};
  }
  if(type==='reactor-combustion'){
    return {...data,outlets:[...data.outlets,makePort('N₂ inerte',read('N₂ inerte'))],
      note:'Las tres flechas de salida desglosan una sola mezcla gaseosa. El nitrógeno que acompaña al oxígeno sale sin reaccionar.'};
  }
  if(type==='reactor')return {...data,note:'Las salidas muestran las cantidades de A, B y C que componen la corriente del reactor.'};
  if(type==='pipe')return {...data,outlets:data.outlets.slice(0,1),inside:'Caída de presión · '+read('Caída de presión'),
    note:'La fricción reduce la presión. El caudal másico se conserva a lo largo del tramo.'};
  if(type==='dryer')return {...data,outlets:data.outlets.slice(0,2),inside:'Carga latente · '+read('Carga latente aproximada'),
    note:'El agua que pierde el sólido pasa al aire. La carga latente indica la energía asociada a esa evaporación.'};
  if(type==='mixer'&&current===3)return {...data,
    inlets:data.inlets.map((p,i)=>({...p,detail:p.detail+' · '+values[2*i+1]+' %'})),
    outlets:[makePort('Solución mezclada',read('Caudal mezclado')+' · '+read('Concentración final'))]};
  if(type==='exchanger'&&current===10)return {...data,inside:'Intercambio · '+read('Carga térmica estimada'),
    note:'Cada fluido conserva su caudal. El calor pasa del fluido caliente al frío dentro del equipo.'};
  if(type==='heater'&&solution.metrics.some(m=>['Potencia térmica','Calor sensible'].includes(m.label)&&m.value<0)){
    const heat=value('Potencia térmica')||value('Calor sensible');
    return {...data,inlets:data.inlets.slice(0,1),outlets:[{...data.outlets[0],title:'Fluido enfriado'},energy('Calor extraído',format.format(-heat.value)+' kW')]};
  }
  if(type==='pump-pd')return {...data,outlets:[makePort('Fluido · descarga',data.inlets[0].detail)]};
  if(type==='compressor-multi')return {...data,outlets:[...data.outlets,energy('Calor retirado',read('Calor en interenfriadores'))]};
  return data;
}

function renderOverview(values=[],solution=null){
  const box=$('weekly-streams-visual');
  const data=!solution||solution.balance?null:(solution?.overview??balanceOverview(values,solution));
  box.hidden=!data;
  $('weekly-route').classList.toggle('visually-replaced',!!data);
  if(!data){
    const frame=$('weekly-streams-layout');
    frame.replaceChildren();flowViews.delete(frame);
    $('weekly-balance-equations').replaceChildren();return;
  }
  drawOverview(diagramPorts(data,values,solution));
  showEquation($('weekly-balance-equations'),data.eq);
}
const howTo = {
  quinoa: ['Inspecciona la limpieza, el acondicionamiento, el secado y la molienda en ese orden.', 'Sigue el caudal después de cada operación y calcula el rendimiento global.'],
  exchanger: ['Selecciona el intercambiador e identifica las dos corrientes que intercambian calor.', 'Aplica el balance de energía indicado y compara la demanda o carga resultante.'],
  boiler: ['Sigue el combustible que entra a la caldera y localiza la salida de calor útil.', 'Calcula la potencia del combustible, la potencia útil y las pérdidas.'],
  humidifier: ['Identifica la cámara de aire húmedo. Cambia el bulbo seco y la humedad relativa y observa el punto en la carta.', 'Calcula la razón de humedad y la entalpía del aire.'],
  mixer: ['Localiza las dos alimentaciones y la salida del mezclador.', 'Cierra los balances de masa total y de soluto para obtener la concentración de salida.'],
  bypass: ['Identifica el divisor antes del tratamiento. Sigue la derivación hasta el mezclador de producto.', 'Calcula el caudal que se desvía, la cantidad de soluto retirado y la concentración final.'],
  reactor: ['Identifica dónde entran los reactivos y dónde sale la mezcla reaccionada.', 'Determina el limitante y calcula el avance y las tres corrientes molares.'],
  heater: ['Identifica la entrada de agua, el calentador y la salida caliente.', 'Calcula el calor sensible y la potencia de entrada.'],
  evaporator: ['Sigue la solución hasta el evaporador e identifica la salida de vapor y la de concentrado.', 'Conserva los sólidos y calcula el vapor y la carga térmica latente.'],
  recycle: ['Inspecciona el mezclador, el proceso y el separador. Sigue por la tubería superior el retorno al mezclador.', 'Calcula el caudal interno y verifica el balance de toda la planta.'],
  purge: ['Sigue el rechazo del separador. Identifica el punto donde se retira la purga y el resto retorna.', 'Calcula la purga y el retorno. Comprueba que la alimentación sea igual a producto más purga.'],
  pipe: ['Localiza las dos tomas de presión en el tramo de tubería. Prueba otra velocidad o rugosidad.', 'Calcula Reynolds y la pérdida de presión. Usa Moody si el régimen permite determinar el factor de Darcy.'],
  pump: ['Inspecciona la carcasa de la bomba, la succión y la descarga. Aumenta el caudal y mira el resultado de potencia.', 'Calcula la potencia hidráulica, la de eje y el mínimo para dimensionar el motor.'],
  fan: ['Identifica el rodete, la entrada y el conducto de descarga.', 'Suma la presión estática y dinámica y calcula la potencia que toma el ventilador.'],
  screw: ['Inspecciona los rotores del compresor. Cambia la relación entre presiones absolutas.', 'Calcula la potencia transferida al gas y la requerida en el eje.'],
  dryer: ['Sigue el aire a través del secador e identifica dónde recoge humedad del producto.', 'Calcula el agua retirada del sólido y estima la carga latente.'],
  column: ['Observa dónde entra la alimentación y por dónde salen producto y residuo.', 'Aplica recuperación y pureza para cerrar el balance de soluto.'],
  absorber: ['Identifica la entrada del solvente arriba y la del gas abajo. Sigue ambas corrientes en contracorriente.', 'Calcula el soluto capturado y cierra los balances del gas y del líquido.'],
  'crystal-cool': ['Inspecciona el cristalizador y las salidas de licor madre y cristales.', 'Cierra el balance total y el de soluto con la concentración de saturación.'],
  'crystal-evap': ['Sigue la salida de vapor superior y las salidas inferiores de licor y cristales.', 'Incluye el solvente evaporado en el balance total y resuelve la masa de cristales.'],
  chiller: ['Recorre evaporador, compresor, condensador y válvula. Relaciona cada equipo con un tramo en el diagrama p–h.', 'Calcula la capacidad frigorífica, el trabajo de compresión y el COP.']
};

function renderBalanceSheet(info) {
  const frame=$('weekly-network');
  const table=$('weekly-port-table');
  frame.replaceChildren();
  table.replaceChildren();
  $('weekly-balance-detail').hidden=!info;
  $('weekly-route').hidden=!!info;
  if(!info){flowViews.delete(frame);return;}
  const streams=new Map(info.streams.map(s=>[s.key,s]));
  const pretty=s=>format.format(s.value)+' '+s.unit;
  const bypass=info.topology==='bypass', purge=info.topology==='purge';
  const network=bypass||purge||info.topology==='recycle';
  const absorption=info.topology==='absorption', evaporation=info.topology==='crystal-evap';
  const hint=bypass?'D evita el tratamiento y se une a M en el mezclador. W sale de la planta.':
    purge?'El rechazo G se divide en retorno R y purga V. Solo P y V salen de la planta.':
    network?'Todo el rechazo G retorna como R. El caudal T incluye la alimentación fresca y el retorno.':
    absorption?'El gas asciende y el líquido desciende. El soluto que pierde el gas pasa al líquido.':
    evaporation?'El solvente sale como vapor E. Los cristales C se separan del licor madre M.':
    'Al enfriar la solución se forman cristales C. El soluto que queda disuelto sale con el licor madre M.';
  let currentKey='';
  let select=()=>{};
  for(const s of info.streams){
    const row=item('tr'), head=item('th'),button=item('button',s.key);
    row.dataset.key=s.key;
    head.scope='row';
    button.type='button';
    button.setAttribute('aria-label','Seguir '+s.label);
    button.addEventListener('click',()=>select(s.key));
    head.append(button);
    row.append(head,item('td',s.label),item('td',pretty(s)));
    table.append(row);
  }
  fitFlow(frame,compact=>{
    const W=compact?400:930,H=network?(compact?666:362):(compact?462:340);
    const {links,block,label,edge,boundary,finish,highlight}=flowBoard(frame,'network',activity.name,W,H);
    const tone=k=>({V:'exit',W:'exit',R:'return',G:'return',D:'branch'})[k]||'material';
    const description=k=>[k+' · '+streams.get(k).label,pretty(streams.get(k))].join(' · ')+' — '+hint;
    select=k=>{
      currentKey=k;
      highlight(k);
      for(const row of table.rows)row.querySelector('button').setAttribute('aria-pressed',String(row.dataset.key===k));
    };
    const tag=(k,x,y,w=140,name='',h=64)=>{
      const s=streams.get(k);
      block(x,y,w,h,k+(name?' · '+name:''),pretty(s),tone(k),
        {key:k,action:()=>select(k),tip:description(k),size:15,small:14});
    };
    const pipe=(key,d)=>edge(d,tone(key),key);
    const junction=(cx,cy)=>flowElement(links,'circle',{cx,cy,r:5,fill:'#e6ecff',stroke:'#0a1c28','stroke-width':1});
    const unit=(x,y,w,h,name,sub='')=>block(x,y,w,h,name,sub,'unit',{size:16});
    if(network){
      const first=bypass?'Divisor':'Mezclador',last=bypass?'Mezclador':'Separador';
      if(!compact){
        boundary(129,10,654,bypass?250:281);
        unit(210,200,118,64,first);
        unit(450,200,140,64,bypass?'Tratamiento':'Proceso');
        unit(692,200,124,64,last);
        tag('F',61,200,114,'Entrada');
        tag('P',862,200,126,'Producto');
        pipe('F','M118 200H151');
        pipe('T','M269 200H380');
        tag('T',324,124,154,'',54);
        pipe('P','M754 200H799');
        if(bypass){
          pipe('D','M210 168V50H692V168');
          tag('D',450,50,200,'Derivación');
          pipe('M','M520 200H630');
          tag('M',575,124,154,'',54);
          pipe('W','M450 232V279');
          tag('W',450,311,194,'Soluto retirado');
        }else{
          edge('M520 200H630');
          pipe('G','M692 168V50');
          tag('G',787,117,156,'Rechazo',58);
          pipe('R','M692 50H210V168');
          tag('R',414,50,194,'Retorno');
          if(purge){
            pipe('V','M692 50H797');
            tag('V',860,50,126,'Purga');
            junction(692,50);
          }
          label(455,329,purge?'G = R + V':'G = R',17,'#c4ceff');
        }
      }else{
        boundary(10,99,380,464);
        tag('F',110,42,172,'Entrada');
        unit(110,148,154,58,first);
        unit(110,330,154,58,bypass?'Tratamiento':'Proceso');
        unit(110,510,154,58,last);
        tag('P',110,620,172,'Producto');
        pipe('F','M110 74V119');
        pipe('T','M110 177V207');
        tag('T',110,239,168,bypass?'A tratar':'Total');
        pipe('T','M110 271V301');
        pipe('P','M110 539V588');
        if(bypass){
          pipe('D','M187 148H370V510H187');
          tag('D',282,211,148,'Desvío');
          pipe('M','M110 359V388');
          tag('M',110,420,160,'Tratada');
          pipe('M','M110 452V481');
          pipe('W','M187 330H219');
          tag('W',285,330,132,'Soluto');
        }else{
          edge('M110 359V481');
          pipe('G','M187 510H301');
          tag('G',213,427,148,'Rechazo');
          pipe('R','M301 510V362');
          tag('R',301,330,154,'Retorno');
          pipe('R','M301 298V148H187');
          if(purge){
            pipe('V','M301 510V588');
            junction(301,510);
            tag('V',301,620,154,'Purga');
          }
        }
      }
    }else if(absorption){
      const x=W/2,y=H/2;
      if(compact){
        tag('L₁',100,57,178,'Solvente');
        tag('G₃',300,57,178,'Gas tratado');
        tag('G₂',100,405,178,'Gas de entrada');
        tag('L₄',300,405,178,'Líquido rico');
        pipe('L₁','M100 89V150');pipe('G₃','M300 150V89');
        pipe('G₂','M100 373V312');pipe('L₄','M300 312V373');
      }else{
        tag('L₁',125,92,208,'Solvente');
        tag('G₂',125,248,208,'Gas de entrada');
        tag('G₃',805,92,208,'Gas tratado');
        tag('L₄',805,248,208,'Líquido rico');
        pipe('L₁','M229 92H320V130H340');
        pipe('G₂','M229 248H320V210H340');
        pipe('G₃','M590 130H610V92H701');
        pipe('L₄','M590 210H610V248H701');
      }
      unit(x,y,250,162,'Absorbedor','Líquido ↓     ·     Gas ↑');
    }else{
      if(compact){
        tag('A',100,57,180,'Alimento');
        pipe('A','M100 89V170');
        if(evaporation){tag('E',300,57,180,'Vapor');pipe('E','M300 170V89');}
        unit(200,231,322,122,'Cristalizador',evaporation?'Evaporación':'Enfriamiento');
        pipe('C','M100 292V373');pipe('M','M300 292V373');
        tag('C',100,405,180,'Cristales');tag('M',300,405,180,'Licor madre');
      }else{
        tag('A',125,170,202,'Alimentación');
        pipe('A','M226 170H340');
        unit(465,170,250,102,'Cristalizador',evaporation?'Evaporación':'Enfriamiento');
        pipe('M','M590 170H710');tag('M',807,170,194,'Licor madre');
        if(evaporation){pipe('E','M465 119V48H710');tag('E',807,48,194,'Vapor');}
        pipe('C','M465 221V292H710');tag('C',807,292,194,'Cristales');
      }
    }
    finish(currentKey,{exit:bypass?'Soluto retirado':'Purga',return:'Rechazo y retorno'});
    if(!currentKey){
      const initial=frame.querySelector('.flow-reading');
      initial.hidden=false;
      initial.textContent=hint;
    }else select(currentKey);
  });
}

const guideStages = [
  ['Limpieza y selección', 'Operación mecánica', 'Separa impurezas y clasifica el grano.', 'Impurezas retiradas'],
  ['Acondicionamiento', 'Transferencia de masa y operación mecánica', 'Prepara el grano mediante lavado y desaponificación.', 'Merma neta'],
  ['Secado', 'Operación térmica', 'Transfiere calor para retirar agua del producto.', 'Agua evaporada'],
  ['Molienda', 'Operación mecánica', 'Reduce el tamaño del producto.', 'Merma de molienda']
];
const asmeStages = [
  ['O1 + I1','Recepción y preselección','Operación e inspección'],
  ['O2','Lavado','Operación'], ['O3','Trozado','Operación'], ['O4','Escaldado','Operación'],
  ['O5','Despulpado','Operación'], ['O6','Refinado','Operación'], ['O7','Enfriado','Operación'],
  ['O8 + I2','Empacado','Operación e inspección'], ['O9','Congelado','Operación'],
  ['A1','Almacenamiento final','Almacenamiento']
];
const guideFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 4 });
let guideIndex = 0;
let guideResult = null;
let guideSteps = [];
let guideView = 'blocks';
let guideFlow = { moisture: 11, recovery: 35 };

const fGuide = value => guideFormat.format(value);
const quantity = (value, unit) => Number.isFinite(value) ? fGuide(value) + ' ' + unit : '—';
const isQuinoa = () => activity.type === 'quinoa';

function buildGuideSteps(system) {
  if (isQuinoa()) {
    const stages = guideStages.map(([name, kind, detail], index) => {
      const s = system?.stages[index];
      return {
        name, text: kind + '. ' + detail + ' Usa el caudal que llega a esta operación como base de la merma.',
        formula: s ? quantity(s.inlet, 'kg/h') + ' × (1 − ' + fGuide(s.fraction) + '/100) = ' + quantity(s.outlet, 'kg/h') : '',
        equipment: index
      };
    });
    return [
      {name:'Define el límite',text:'Encierra las cuatro operaciones. La quinua fresca cruza la frontera de entrada. El producto y las cuatro mermas salen de ella.'},
      ...stages,
      {name:'Comprueba el balance',text:'Suma las cuatro mermas y el producto para recuperar la alimentación. Divide producto entre alimentación para hallar el rendimiento global.',
        formula: system ? quantity(system.output, 'kg/h') + ' + ' + quantity(system.diverted, 'kg/h') + ' = ' + quantity(system.input, 'kg/h') : ''}
    ];
  }
  return [
    {name:'Define el sistema',text:'Toma como sistema la red de intercambio térmico de la refinería. Compara la demanda de servicios para dos diseños.'},
    {name:'Lee el escenario base',text:'Identifica en el diagrama la potencia externa necesaria antes de la integración térmica.',
      formula:system ? 'Pbase = ' + quantity(system.input, 'kW') : ''},
    {name:'Calcula el ahorro',text:'Multiplica la demanda de referencia por la fracción de reducción. La clase presenta un ejemplo con 35 %.',
      formula:system ? 'Pahorro = ' + quantity(system.diverted, 'kW') : ''},
    {name:'Compara las demandas',text:'Resta el ahorro al escenario base. La diferencia es el servicio externo que se evita.',
      formula:system ? quantity(system.input,'kW') + ' − ' + quantity(system.diverted,'kW') + ' = ' + quantity(system.output,'kW') : ''}
  ];
}

function guideCard(title, text, kind = 'operation') {
  const card = item('div');
  card.className = 'guide-node ' + kind;
  card.append(item('strong', title));
  if (text) card.append(item('span', text));
  return card;
}

function renderBlocks(target,system) {
  const quinoa=isQuinoa(),unit=quinoa?'kg/h':'kW';
  fitFlow(target,compact=>{
    const w=compact?400:724,mid=w/2;
    const {block,edge,boundary,label,finish,plot}=flowBoard(target,'guide',activity.name,w,quinoa?704:412);
    const choose=i=>()=>{
      const keyboard=plot.contains(document.activeElement);
      showGuideStep(i,true);
      if(keyboard)target.querySelector('[data-port="step'+i+'"]')?.focus({preventScroll:true});
    };
    const step=i=>({key:'step'+i,tip:guideSteps[i].text,action:choose(i)});
    if(!quinoa){
      const offset=w/4,base=quantity(system?.input,unit),output=quantity(system?.output,unit);
      const saved=quantity(system?.diverted,unit);
      block(mid,45,compact?242:282,68,'Demanda de referencia',base,'energy',step(1));
      edge('M'+mid+' 79V134','energy','step1');
      block(mid,175,compact?336:382,82,'Red de intercambiadores','Integración térmica','unit',step(0));
      edge('M'+mid+' 216V258H'+offset+'V302','energy','step3');
      edge('M'+mid+' 216V258H'+(w-offset)+'V302','branch','step2');
      flowElement(plot,'circle',{cx:mid,cy:258,r:4.5,fill:'#d3e9f5'});
      block(offset,348,compact?186:276,92,'Demanda restante',output,'energy',step(3));
      block(w-offset,348,compact?186:276,92,'Ahorro',saved,'branch',step(2));
      finish('step'+guideIndex,{energy:'Servicio externo',branch:'Demanda evitada'});
      return;
    }
    const x=compact?117:210,bw=compact?196:320;
    const side=compact?322:595,sw=compact?144:238;
    const main=i=>'M'+x+' '+(i===0?77:191+124*(i-1))+'V'+(i===4?625:109+124*i);
    boundary(7,89,compact?221:406,519,guideIndex===0);
    block(x,43,bw,68,'Quinua fresca',quantity(system?.input,unit),'material',step(0));
    label(side,79,'SALIDAS',13,'#ffc6c2',700);
    for(const [i,[name,,,exit]] of guideStages.entries()){
      const stage=system?.stages[i],y=150+i*124;
      const opts=step(i+1);
      opts.tip=name+' · '+guideStages[i][2]+(stage?' Se retira el '+fGuide(stage.fraction)+' % del caudal que llega a esta etapa.':'');
      edge(main(i),'material',opts.key);
      block(x,y,bw,82,name,quantity(stage?.outlet,unit),'unit',opts);
      const secondary={...opts,key:'side'+i,tip:exit+' · '+quantity(stage?.exit,unit)};
      edge('M'+(x+bw/2)+' '+y+'H'+(side-sw/2),'exit',secondary.key);
      block(side,y,sw,82,exit,quantity(stage?.exit,unit),'exit',{...secondary,size:compact?14:16,small:compact?14:15});
    }
    edge(main(4),'material','step5');
    block(x,659,bw,68,'Producto final',quantity(system?.output,unit),'material',step(5));
    label(side,650,'Total retirado',15,'#ffb3ae');
    label(side,675,quantity(system?.diverted,unit),15);
    finish('step'+guideIndex,{material:'Línea de producto',exit:'Corrientes retiradas'});
    if(guideIndex>=1&&guideIndex<=4){
      plot.querySelector('[data-port="side'+(guideIndex-1)+'"]').setAttribute('aria-pressed','true');
      plot.querySelector('[data-link="side'+(guideIndex-1)+'"]').setAttribute('stroke-width','4.6');
    }
  });
}

function renderDecision(target) {
  const quinoa=isQuinoa(),trial=quinoa?guideFlow.moisture:guideFlow.recovery;
  const ok=quinoa?trial<=12:trial>=35;
  fitFlow(target,compact=>{
    const W=compact?400:666,x=W/2,left=compact?91:148,right=compact?282:478;
    const {nodes,label,edge,block,finish}=flowBoard(target,'choice','Decisión y retorno a inspección',W,478);
    const initial=quinoa?'Salida del secador':'Diseño de la red térmica';
    const test=quinoa?'Medir la humedad':'Estimar el ahorro';
    const question=quinoa?'¿Humedad ≤ 12 %?':'¿Ahorro ≥ 35 %?';
    block(x,38,compact?262:320,52,initial,'','unit',{round:true});
    edge('M'+x+' 64V99');
    block(x,131,compact?226:294,64,test,fGuide(trial)+' %','unit');
    edge('M'+x+' 163V201');
    const span=compact?121:151;
    flowElement(nodes,'polygon',{points:[x+',201',(x+span)+',257',x+',313',(x-span)+',257'].join(' '),
      fill:'#342919',stroke:'#ffc07a','stroke-width':2});
    label(x,262,question,15,'#ffe0ac');
    const yes=quinoa?'Pasar a molienda':'Evaluar viabilidad';
    const no=quinoa?'Ajustar el secado':'Revisar la red';
    edge('M'+(x-span)+' 257H'+(left-60)+'V354H'+left+'V391','material','',ok);
    edge('M'+(x+span)+' 257H'+(right+60)+'V354H'+right+'V391','exit','',!ok);
    edge('M'+(right+(compact?82:110))+' 427H'+(W-15)+'V131H'+(x+(compact?113:147)),'return','',!ok);
    label(left,342,'Sí',16,ok?'#72f4d7':'#9db3bd');
    label(right,342,'No',16,ok?'#9db3bd':'#ffaaa9');
    block(left,427,compact?164:220,72,yes,'','material',{dim:!ok});
    block(right,427,compact?164:220,72,no,'','exit',{dim:ok});
    finish('',{material:'Avance',exit:'Revisión',return:'Nueva medición'});
    const output=target.querySelector('.flow-reading');
    output.hidden=false;
    output.textContent=fGuide(trial)+' % · '+(ok?'Sí. '+yes+'.':'No. '+no+' y '+test.toLowerCase()+' otra vez.');
  });
}

function renderAsme(target) {
  const list = item('ol');
  list.className = 'asme-list';
  asmeStages.forEach(([code, title, kind]) => {
    const row = item('li');
    const badge = item('span', code === 'A1' ? '▽' : code.includes('+') ? '▣' : '○');
    badge.className = 'asme-symbol';
    badge.setAttribute('aria-hidden','true');
    const description = item('div');
    description.append(item('strong', title), item('span', code + ' · ' + kind));
    row.append(badge, description);
    list.append(row);
  });
  target.append(list, guideCard('Resumen de la lámina', '9 operaciones · 2 inspecciones · 1 almacenamiento', 'terminal'));
}

function renderGuideDiagram() {
  const target = $('intro-diagram');
  target.replaceChildren();
  $('intro-condition').hidden = guideView !== 'flow';
  const help = $('intro-diagram-help');
  if (guideView === 'blocks') {
    help.textContent = isQuinoa()
      ? 'Selecciona un bloque para seguir la quinua. Cada etapa muestra el caudal que continúa y la flecha lateral indica cuánto se retira.'
      : 'Selecciona un bloque para comparar la demanda de servicio externo antes y después de integrar la red. El ahorro es la parte de la demanda inicial que se evita.';
    renderBlocks(target,guideResult?.system);
  }
  if (guideView === 'flow') {
    const quinoa = isQuinoa();
    help.textContent = 'Mueve el control y sigue la rama activa. El rombo indica la condición para avanzar o volver a medir.';
    $('intro-condition-label').textContent = quinoa ? 'Humedad medida (umbral de práctica: 12 %)' : 'Ahorro previsto (meta de comparación: 35 %)';
    const range = $('intro-range');
    range.min = quinoa ? 6 : 0;
    range.max = quinoa ? 22 : 70;
    range.step = 1;
    range.value = quinoa ? guideFlow.moisture : guideFlow.recovery;
    $('intro-condition-value').textContent = range.value + ' %';
    renderDecision(target);
  }
  if (guideView === 'asme') {
    flowViews.delete(target);target.classList.remove('flow-host','flow-compact');
    help.textContent = 'Ejemplo de pulpa de maracuyá de la Sesión 01, pp. 35–37. Lee la secuencia vertical: círculo para operación, cuadrado con círculo para operación e inspección y triángulo para almacenamiento.';
    renderAsme(target);
  }
}

function showGuideStep(index, jumpToEquipment = false) {
  guideIndex = Math.max(0, Math.min(index, guideSteps.length - 1));
  const step = guideSteps[guideIndex];
  $('intro-progress').textContent = 'Paso ' + (guideIndex + 1) + ' de ' + guideSteps.length;
  $('intro-step-title').textContent = step.name;
  $('intro-step-help').textContent = step.text;
  showEquation($('intro-step-math'),step.formula || '');
  $('intro-step-math').hidden = !step.formula;
  $('intro-prev').disabled = guideIndex === 0;
  $('intro-next').disabled = guideIndex === guideSteps.length - 1;
  $('intro-steps').querySelectorAll('button').forEach((button, i) => {
    if (i === guideIndex) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  });
  if (jumpToEquipment && Number.isInteger(step.equipment)) {
    const selector = $('weekly-equipment');
    if (selector.options.length > step.equipment) {
      selector.selectedIndex = step.equipment;
      selector.dispatchEvent(new Event('change'));
    }
  }
  renderGuideDiagram();
}

function refreshGuide(solution) {
  if (current !== 0) return;
  guideResult = solution;
  guideSteps = buildGuideSteps(solution?.system);
  if ($('intro-steps').childElementCount !== guideSteps.length || $('intro-steps').dataset.case !== activity.type) {
    $('intro-steps').dataset.case = activity.type;
    $('intro-steps').replaceChildren(...guideSteps.map(({name}, i) => {
      const row = item('li'), button = item('button', (i+1)+'. '+name);
      button.type = 'button';
      button.addEventListener('click', () => showGuideStep(i, true));
      row.append(button);
      return row;
    }));
  }
  showGuideStep(guideIndex);
}

$('intro-prev').addEventListener('click', () => showGuideStep(guideIndex-1, true));
$('intro-next').addEventListener('click', () => showGuideStep(guideIndex+1, true));
$('intro-view').addEventListener('change', e => {
  guideView = e.target.value;
  renderGuideDiagram();
});
$('intro-range').addEventListener('input', e => {
  guideFlow[isQuinoa() ? 'moisture' : 'recovery'] = Number(e.target.value);
  renderGuideDiagram();
});

// Solo se consultan sustancias con identidad y fórmula conocidas en el temario.
const molSubstances={
  H2O:['Agua','7732-18-5','Al pasar de líquido a vapor cambia la entalpía del agua. Su masa molar permanece constante.'],
  CH4:['Metano','74-82-8','En la combustión completa, cada mol de metano consumido forma un mol de CO₂ y dos de agua.'],
  CO2:['Dióxido de carbono','124-38-9','El CO₂ incorpora oxígeno procedente del aire. Su masa puede superar la del combustible que aportó el carbono.'],
  O2:['Oxígeno','7782-44-7','El oxígeno del aire es diatómico. Un mol de O₂ contiene dos moles de átomos de oxígeno.'],
  N2:['Nitrógeno','7727-37-9','En el modelo de combustión del curso, el N₂ entra con el aire y sale con los gases sin reaccionar.'],
  C2H6O:['Etanol','64-17-5','En una mezcla de agua y etanol, cantidades iguales en moles corresponden a masas distintas. Esta diferencia importa al pasar de fracciones molares a másicas.'],
  NaCl:['Cloruro de sodio','7647-14-5','Al evaporar agua de una salmuera, el cloruro de sodio queda en la solución o en los cristales. La conversión usa la masa de la sal seca.'],
  H2:['Hidrógeno','1333-74-0','La relación entre hidrógeno y oxígeno para formar agua se expresa en moles. La proporción en masa depende de las dos masas molares.'],
  H2SO4:['Ácido sulfúrico','7664-93-9','La masa molar corresponde al H₂SO₄ puro. En una solución, primero identifica la masa del ácido mediante su fracción másica.'],
  'Al2(SO4)3':['Sulfato de aluminio anhidro','10043-01-3','La fórmula corresponde a la sal anhidra. Una sal hidratada incorpora agua de cristalización y tiene otra masa molar.'],
  CaCO3:['Carbonato de calcio','471-34-1','La descomposición de un mol de CaCO₃ produce un mol de CaO y uno de CO₂. Compara las tres masas molares para comprobar la conservación de masa.'],
  CaO:['Óxido de calcio','1305-78-8','En la calcinación, el CaO queda como sólido mientras el CO₂ abandona el equipo como gas. Ambas salidas cuentan en el balance.'],
  NaOH:['Hidróxido de sodio','1310-73-2','Para contabilizar una corriente de soda cáustica, separa la masa de NaOH de la masa de agua antes de convertirla a moles.'],
  C2H2F4:['R134a','811-97-2','El refrigerante circula por el ciclo y cambia de fase. La misma masa molar permite expresar el caudal de refrigerante en cantidad de sustancia por unidad de tiempo.']
};
const gasKeys=['CH4','O2','N2','CO2','H2O'];
const molTopics={
  1:['H2O','H2','O2','CaCO3','CaO','CO2','C2H6O','NaOH','H2SO4'],
  2:gasKeys,3:['H2O','N2','O2'],4:['NaCl','H2O','C2H6O','NaOH','Al2(SO4)3'],
  5:[...gasKeys,'H2','CaCO3','CaO','NaOH','H2SO4','Al2(SO4)3'],
  6:['H2O','CaCO3','CaO','CO2','CH4','O2'],7:['NaCl','H2O','C2H6O'],
  12:['H2O','N2','O2'],13:['C2H6O','H2O','NaCl','CO2','Al2(SO4)3'],14:['C2H2F4','H2O']
};
const molDisplay=k=>k.replace(/\d/g,n=>'₀₁₂₃₄₅₆₇₈₉'[Number(n)]);
const molNumber=new Intl.NumberFormat('es-PE',{maximumSignificantDigits:7});
const molFormat=x=>Math.abs(x)>1e8||(x!==0&&Math.abs(x)<1e-5)?x.toExponential(5):molNumber.format(x);
const molCache=new Map();
let molLast=0;
function molFetch(key){
  if(molCache.has(key))return molCache.get(key);
  const [,cas]=molSubstances[key];
  const task=(async()=>{
    const start=Math.max(Date.now(),molLast+550);
    molLast=start;
    if(start>Date.now())await new Promise(resolve=>setTimeout(resolve,start-Date.now()));
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8500);
    try{
      const res=await fetch('https://chempirical.com/api/molecules/'+cas,
        {signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!res.ok)throw Error('Servicio no disponible.');
      const data=await res.json(),mass=data.properties?.molar_mass_g_per_mol;
      if(data.cas!==cas||data.formula!==key||!Number.isFinite(mass)||mass<=0||mass>1000)
        throw Error('La respuesta no coincide con la sustancia.');
      return mass;
    }finally{clearTimeout(timeout);}
  })().catch(error=>{molCache.delete(key);throw error;});
  molCache.set(key,task);
  return task;
}
function molLink(key){
  const [name,cas]=molSubstances[key],link=item('a',name);
  link.href='https://chempirical.com/api/molecules/'+cas;
  link.target='_blank';link.rel='noopener noreferrer';
  return link;
}
let molVersion=0,molMass=null;
function molReset(){
  molVersion++;
  molMass=null;
  $('mol-result').hidden=true;
  $('mol-get').disabled=false;
  $('mol-get').textContent='Consultar masa molar';
  labMessage('mol-status');
  const key=$('mol-species').value;
  $('mol-context').textContent=key?molSubstances[key][2]:'';
  $('mol-link').href=key?molLink(key).href:'https://chempirical.com/api/';
}
function molUpdate(week){
  const keys=molTopics[week]||[];
  $('mol-lab').hidden=!keys.length;
  if($('mol-lab').dataset.week===String(week))return;
  $('mol-lab').dataset.week=String(week);
  $('mol-species').replaceChildren(...keys.map(k=>new Option(molSubstances[k][0]+' · '+molDisplay(k),k)));
  molReset();
}
function molConvert(){
  if(!molMass)return;
  const x=$('mol-input').valueAsNumber,u=$('mol-unit').value,m=molMass;
  const [amount,symbol,rule]=({
    mol:[x*m,'g','Multiplica los moles por la masa molar en g/mol.'],
    g:[x/m,'mol','Divide los gramos entre la masa molar en g/mol.'],
    kmol:[x*m,'kg','La masa molar tiene el mismo valor numérico en kg/kmol y en g/mol.'],
    kg:[x/m,'kmol','Divide los kilogramos entre la masa molar en kg/kmol.'],
    'mol/s':[x*m*3.6,'kg/h','Multiplica por la masa molar para obtener g/s. Cada g/s equivale a 3,6 kg/h.'],
    'kg/h':[x/(3.6*m),'mol/s','Convierte el caudal de kg/h a g/s dividiéndolo entre 3,6. Luego divide entre la masa molar en g/mol.']
  })[u];
  $('mol-output').value=x>=0&&Number.isFinite(amount)?molFormat(amount)+' '+symbol:'Usa un valor finito mayor o igual a cero.';
  $('mol-how').textContent=rule;
}
$('mol-input').addEventListener('input',molConvert);
$('mol-unit').addEventListener('change',molConvert);
$('mol-species').addEventListener('change',molReset);
$('mol-get').addEventListener('click',async()=>{
  if(molMass){molReset();$('mol-species').focus();return;}
  const key=$('mol-species').value,version=++molVersion;
  $('mol-get').disabled=true;labMessage('mol-status','Consultando '+molSubstances[key][0].toLowerCase()+'…');
  try{
    const mass=await molFetch(key);
    if(version!==molVersion)return;
    molMass=mass;
    $('mol-data').replaceChildren(item('strong',molDisplay(key)),item('span','CAS '+molSubstances[key][1]),item('strong',molFormat(mass)+' g/mol'));
    $('mol-result').hidden=false;
    molConvert();
    labMessage('mol-status');
    $('mol-get').textContent='Consultar otra sustancia';
  }catch{
    if(version!==molVersion)return;
    labMessage('mol-status','No se pudo validar la masa molar de esta sustancia. Reintenta la consulta. El resto del tema sigue disponible.',true);
  }finally{
    if(version===molVersion)$('mol-get').disabled=false;
  }
});
let gasMasses=null,gasLoading=false,gasValues,gasMetrics;
function gasRender(){
  const show=activity.type==='reactor-combustion';
  $('methane-lab').hidden=!show;
  $('methane-data').hidden=true;
  if(!show)return;
  $('methane-get').hidden=!!gasMasses;
  $('methane-get').disabled=gasLoading||!gasMetrics;
  if(!gasMetrics){labMessage('methane-status','Corrige los datos del ejercicio para ver el balance.',true);return;}
  if(gasLoading){labMessage('methane-status','Consultando las cinco masas molares…');return;}
  labMessage('methane-status');
  if(!gasMasses)return;
  const [fuel,oxygen]=gasValues;
  const nitrogen=gasMetrics.get('N₂ inerte');
  const before=[fuel,oxygen,nitrogen,0,0];
  const after=['CH₄ remanente','O₂ remanente','N₂ inerte','CO₂ producido','H₂O producida'].map(label=>gasMetrics.get(label));
  if(!after.every(Number.isFinite)){labMessage('methane-status','No se pudo leer el balance molar.',true);return;}
  let sumIn=0,sumOut=0;
  $('methane-rows').replaceChildren(...gasKeys.map((key,i)=>{
    const m=gasMasses[i],input=before[i]*m,output=after[i]*m;
    sumIn+=input;sumOut+=output;
    const tr=item('tr'),th=item('th'),link=molLink(key);
    link.textContent=molDisplay(key);link.title=molSubstances[key][0];th.scope='row';th.append(link);
    tr.append(th,...[m,input,output].map(v=>item('td',molFormat(v))));
    return tr;
  }));
  const total=item('tr'),head=item('th','Total');
  head.scope='row';head.colSpan=2;
  total.append(head,item('td',molFormat(sumIn)),item('td',molFormat(sumOut)));
  $('methane-totals').replaceChildren(total);
  const difference=Math.abs(sumIn-sumOut);
  $('methane-check').textContent=(difference<=1e-10*sumIn?'La masa total se conserva. ':'Diferencia del balance con las masas tabuladas de '+molFormat(difference)+' g/s. ')+
    'Cada flujo en mol/s se multiplica por su masa molar en g/mol. '+(after[3]>0?
    'El oxígeno consumido aporta parte de la masa del CO₂ y del vapor de agua.':'Sin conversión, los reactivos salen con el mismo caudal con el que entran.');
  $('methane-data').hidden=false;
}
function gasUpdate(values,solution){
  gasValues=values;
  gasMetrics=solution&&activity.type==='reactor-combustion'?new Map(solution.metrics.map(m=>[m.label,m.value])):null;
  gasRender();
}
$('methane-get').addEventListener('click',async()=>{
  if(gasLoading||!gasMetrics)return;
  gasLoading=true;gasRender();
  try{
    gasMasses=await Promise.all(gasKeys.map(molFetch));
    gasLoading=false;gasRender();
  }catch{
    gasLoading=false;gasRender();
    if(activity.type==='reactor-combustion')labMessage('methane-status','No se pudieron validar las cinco masas molares. Puedes reintentar o continuar con el balance molar.',true);
  }
});

// El navegador solo consulta las dos ciudades elegidas cuando se pulsa Comparar.
const airPlaces=[
  ['Lima',-12.0464,-77.0428],['Arequipa',-16.3989,-71.535],
  ['Cajamarca',-7.1638,-78.5003],['Callao',-12.0566,-77.1181],
  ['Chiclayo',-6.7714,-79.8409],['Ica',-14.0678,-75.7286],
  ['Iquitos',-3.7491,-73.2538],['Piura',-5.1945,-80.6328],
  ['Pucallpa',-8.3791,-74.5539],['Tacna',-18.0146,-70.2536],
  ['Trujillo',-8.1116,-79.0287]
];
const airSelects=[$('air-city-a'),$('air-city-b')];
const airRadios=[...$('air-data').querySelectorAll('input[name="air-pick"]')];
const airFormat=new Intl.NumberFormat('es-PE',{maximumFractionDigits:2});
const airTime=new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Lima'});
const airCases=new Map();
let airRequest=null,airReadings=[],airChartSource=null;
function labMessage(id,msg='',error=false){
  const text=$(id);
  text.textContent=msg;
  text.dataset.error=String(error);
}
function airClear(){
  airRequest?.abort();
  airRequest=null;
  $('air-fetch').disabled=false;
  $('air-fetch').textContent='Comparar';
  $('air-query').setAttribute('aria-busy','false');
  $('air-data').hidden=true;
  airReadings=[];
  labMessage('air-status');
  labMessage('air-feedback');
}
airSelects.forEach((select,i)=>{
  select.replaceChildren(...airPlaces.map(([city],n)=>new Option(city,n)));
  select.selectedIndex=i;
  select.addEventListener('change',airClear);
});
function airReading(row,place,i){
  const u=row?.current_units,c=row?.current;
  if(!c||u?.temperature_2m!=='°C'||u.relative_humidity_2m!=='%'||u.surface_pressure!=='hPa'||
     u.time!=='iso8601'||row.utc_offset_seconds!==-18000||(row.location_id??0)!==i||
     ![c.temperature_2m,c.relative_humidity_2m,c.surface_pressure].every(Number.isFinite)||
     !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.time)){
    throw Error('Open-Meteo devolvió una lectura incompleta. Vuelve a consultar en unos minutos.');
  }
  const t=c.temperature_2m,rh=c.relative_humidity_2m,p=Number((c.surface_pressure/10).toFixed(4));
  const stamp=Date.parse(c.time+'-05:00');
  if(!Number.isFinite(stamp)||stamp>Date.now()+30*60000||Date.now()-stamp>2*3600000)
    throw Error('La fecha del modelo está fuera del intervalo actual. Revisa el reloj del equipo o vuelve a consultar más tarde.');
  if(t<0||t>60||rh<0||rh>100||p<70||p>110)
    throw Error(place[0]+' está fuera del intervalo de la carta (0 a 60 °C, 0 a 100 % y 70 a 110 kPa). Elige otra ciudad.');
  const w=humidity(t,rh,p), state=moistAirState(t,w/1000,p);
  return {city:place[0],stamp,t,rh,p,w,h:state.h,dew:state.dew};
}
function airCompare(){
  const [a,b]=airReadings;
  $('air-date').textContent=airTime.format(a.stamp)+' · Hora del Perú';
  for(const [i,key] of ['a','b'].entries()){
    $('air-name-'+key).textContent=$('air-col-'+key).textContent=airReadings[i].city;
  }
  const properties=[
    ['Bulbo seco','°C','t'],['Humedad relativa','%','rh'],['Presión local','kPa','p'],
    ['Razón de humedad (ω)','g de vapor/kg de aire seco','w'],
    ['Entalpía (h)','kJ/kg de aire seco','h'],['Punto de rocío','°C','dew']
  ];
  $('air-rows').replaceChildren(...properties.map(([name,unit,key])=>{
    const tr=item('tr'),head=item('th',name);
    head.scope='row';
    if(key==='w')tr.className='air-water';
    head.append(item('small',unit));
    tr.append(head,...airReadings.map(r=>item('td',r[key]===null?'—':airFormat.format(r[key]))));
    return tr;
  }));
  const [wet,dry]=a.w>b.w?[a,b]:[b,a];
  const difference=wet.w-dry.w;
  $('air-summary').textContent=difference<.01
    ?'Los dos estados difieren en menos de 0,01 g de vapor por kg de aire seco.'
    :'Por cada kg de aire seco, el aire de '+wet.city+' contiene '+airFormat.format(difference)+
      ' g más de vapor que el de '+dry.city+'. '+(wet.rh<dry.rh
        ?'Aquí la ciudad con menor humedad relativa contiene más vapor. También influyen la temperatura y la presión.'
        :'Compara la razón de humedad para conocer la masa de vapor que ingresa al equipo.');
  airRadios[0].checked=true;
  $('air-data').hidden=false;
  airOptions();
}
$('air-query').addEventListener('submit',async e=>{
  e.preventDefault();
  airClear();
  const places=airSelects.map(select=>airPlaces[select.selectedIndex]);
  if(places[0]===places[1]){
    labMessage('air-status','Selecciona dos ciudades distintas para comparar sus condiciones.',true);
    return;
  }
  const url=new URL('https://api.open-meteo.com/v1/forecast');
  url.search=new URLSearchParams({latitude:places.map(place=>place[1]).join(','),
    longitude:places.map(place=>place[2]).join(','),
    current:'temperature_2m,relative_humidity_2m,surface_pressure',timezone:'America/Lima',forecast_days:1});
  const controller=new AbortController();
  airRequest=controller;
  const timeout=setTimeout(()=>controller.abort(),10000);
  $('air-query').setAttribute('aria-busy','true');
  $('air-fetch').disabled=true;
  $('air-fetch').textContent='Consultando…';
  labMessage('air-status','Consultando el aire exterior de '+places.map(p=>p[0]).join(' y ')+'…');
  try{
    const res=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    if(!res.ok)throw Error(res.status===429?'Se alcanzó el límite de consultas. Prueba de nuevo en unos minutos.':'El servicio meteorológico no está disponible en este momento.');
    const rows=await res.json();
    if(airRequest!==controller)return;
    if(!Array.isArray(rows)||rows.length!==2||rows[0]?.current?.time!==rows[1]?.current?.time)
      throw Error('Las lecturas no corresponden al mismo momento. Vuelve a consultar.');
    airReadings=rows.map((r,i)=>airReading(r,places[i],i));
    airCompare();
    labMessage('air-status');
  }catch(err){
    if(airRequest!==controller)return;
    const msg=controller.signal.aborted?'La consulta tardó demasiado.':err.name==='Error'?err.message:'No se pudo conectar con Open-Meteo.';
    labMessage('air-status',msg+' Puedes seguir con los datos manuales.',true);
  }finally{
    clearTimeout(timeout);
    if(airRequest===controller){
      airRequest=null;
      $('air-query').setAttribute('aria-busy','false');
      $('air-fetch').disabled=false;
      $('air-fetch').textContent='Comparar';
    }
  }
});
const airSelection=()=>airReadings[airRadios[1].checked?1:0];
function airOptions(){
  labMessage('air-feedback');
  if(activity.chart!=='air'||!airReadings.length)return;
  const r=airSelection();
  const notes={
    humidifier:'Se usarán el bulbo seco, la humedad relativa y la presión local.',
    heater:'Cambiarán el estado de entrada y la presión. Se conservan el caudal y la temperatura de salida.',
    mixer:'El aire exterior será la corriente A. La presión de la ciudad se aplicará a ambas corrientes. Se conservan los caudales y el bulbo seco y la humedad relativa de B.',
    dryer:'Se supone un precalentamiento sin añadir agua. Se aplican la presión local y la razón de humedad exterior. Las temperaturas del secador se conservan.',
    exchanger:'Se usarán el aire exterior y su presión a la entrada del serpentín. El caudal y la temperatura final se mantienen.'
  };
  $('air-method').textContent=notes[activity.type];
  $('air-plot').setAttribute('aria-label','Ver '+r.city+' en la carta');
  $('air-use').setAttribute('aria-label','Aplicar el aire de '+r.city+' al ejercicio');
}
airRadios.forEach(r=>r.addEventListener('change',airOptions));
function labFocus(id){
  const el=$(id);
  el.tabIndex=-1;
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'start'});
}
function airNotice(id,r,text){
  const el=$(id),back=item('button','Volver a la comparación');
  back.type='button';
  back.className='air-back';
  back.addEventListener('click',()=>labFocus('aire-local'));
  const credit=item('a','Open-Meteo');
  credit.href='https://open-meteo.com/';
  credit.target='_blank';
  credit.rel='noopener noreferrer';
  el.replaceChildren(item('span',text+' · '+r.city+' · '+airTime.format(r.stamp)),credit,back);
  el.hidden=false;
}
function activeReading(){
  const r=airSelection();
  if(!r||activity.chart!=='air')return null;
  if(Date.now()-r.stamp>2*3600000){
    labMessage('air-feedback','Actualiza las lecturas antes de aplicarlas. Pulsa Comparar.',true);
    return null;
  }
  return r;
}
$('air-plot').addEventListener('click',()=>{
  const r=activeReading();
  if(!r)return;
  // Una sola presión por carta. La consulta no altera los datos del ejercicio.
  $('chart-x').value=r.t;
  $('chart-y').value=r.rh;
  $('chart-pressure').value=r.p;
  $('chart-pressure').dispatchEvent(new Event('input'));
  airChartSource=r;
  airNotice('air-chart-note',r,'Lectura independiente del ejercicio');
  labFocus('air-chart-note');
});
for(const id of ['chart-x','chart-y','chart-pressure','weekly-graph']){
  $(id).addEventListener(id==='weekly-graph'?'click':'input',()=>{airChartSource=null;$('air-chart-note').hidden=true;});
}
function airApply(r){
  const {t,rh,p,w}=r;
  // Validar el conjunto completo antes de cambiar una sola celda del alumno.
  const changes={
    humidifier:[[0,t],[1,rh],[2,p]],
    heater:[[1,t],[2,rh],[4,p]],
    mixer:[[1,t],[2,rh],[6,p]],
    dryer:[[1,Number(w.toFixed(6))],[6,p]],
    exchanger:[[1,t],[2,rh],[4,p]]
  }[activity.type];
  const values=inputs.map(input=>input.valueAsNumber);
  for(const [i,v] of changes)values[i]=v;
  const invalid=activity.inputs.findIndex(({min,max},i)=>!Number.isFinite(values[i])||values[i]<min||values[i]>max);
  if(invalid>=0)throw Error('El valor de «'+activity.inputs[invalid].label+'» está fuera de rango.');
  if(activity.type==='dryer'){
    if(values[4]<t)throw Error('Para precalentar el aire, fija una temperatura de entrada de al menos '+airFormat.format(t)+' °C.');
    if(values[2]<values[1])throw Error('El aire de '+r.city+' ya contiene '+airFormat.format(w)+' g/kg. Eleva la humedad de salida por encima de ese valor o elige otra ciudad.');
  }
  const check=activity.solve(values);
  if(check.metrics.some(m=>!Number.isFinite(m.value)))throw Error('Revisa las variables del ejercicio.');
  for(const [i,v] of changes)inputs[i].value=v;
  airCases.set(activity,{r,changes});
  calculate();
  if(!$('air-origin').hidden)labFocus('air-origin');
}
$('air-use').addEventListener('click',()=>{
  const r=activeReading();
  if(!r)return;
  labMessage('air-feedback');
  try{airApply(r);}
  catch(err){labMessage('air-feedback',err.message+' Se conservaron los datos del ejercicio.',true);}
});
function airProvenance(keepChart){
  if(!keepChart){airChartSource=null;$('air-chart-note').hidden=true;}
  const imported=airCases.get(activity);
  if(imported?.changes.some(([i,v])=>inputs[i].valueAsNumber!==v))airCases.delete(activity);
  if(!airCases.has(activity))$('air-origin').hidden=true;
  else airNotice('air-origin',imported.r,activity.type==='dryer'?'Humedad y presión de entrada':'Aire de entrada');
}

function setSessionCharts(kind) {
  $('aire-local').hidden=kind!=='air';
  if(kind!=='air'&&airRequest)airClear();
  airOptions();
  $('cartas-ingenieria').hidden = !kind;
  $('chart-enthalpy-note').hidden = kind !== 'air';
  $('chart-humidity-note').hidden = kind !== 'air';
  $('psychrometric-guide').hidden = kind !== 'air';
  $('chart-apply').hidden = activity.type !== 'humidifier';
  if (!kind) return;
  const moody = kind === 'moody';
  $('weekly-chart-title').textContent = moody ? 'Semana 9 · diagrama de Moody' : 'Carta psicrométrica interactiva';
  $('weekly-chart-help').textContent = moody
    ? 'Ubica Reynolds en el eje horizontal y busca la curva de rugosidad relativa. Lee el factor de Darcy en el eje vertical.'
    : 'El eje horizontal muestra el bulbo seco y el derecho la razón de humedad. Sigue horizontalmente hasta la curva de saturación para leer el punto de rocío. Puedes activar las líneas de entalpía, bulbo húmedo y volumen específico.';
}

function renderRoute(streams = []) {
  const names = ['Entrada / foco frío', activity.name, 'Salida / foco caliente'];
  const labels = streams.length ? streams : names;
  $('weekly-route').replaceChildren(...labels.map((text, i) => {
    const cell = item('li');
    cell.append(item('small', activity.routeNames?.[i] ?? ['Entrada', 'Proceso', 'Salida'][i]), item('span', text));
    return cell;
  }));
}

const cycleFrame=$('cycle-plot');
const stateNames=['1 · Salida del evaporador','2 · Salida del compresor','3 · Salida del condensador','4 · Salida de la válvula'];
const scales={minH:120,maxH:560,minP:.5,maxP:50,left:75,right:809,top:44,bottom:390};
let cyclePoints=[], probeCoordinates;
function renderCycle(points) {
  const panel=$('weekly-cycle');
  panel.hidden=!points;
  cyclePoints=points??[];
  cycleFrame.replaceChildren();
  $('cycle-state-rows').replaceChildren();
  probeCoordinates=null;
  if(!points)return;
  drawCycle();
}

function drawCycle() {
  const ns='http://www.w3.org/2000/svg', graph=cycleFrame;
  graph.replaceChildren();
  const make=(tag,attrs,text,parent=graph)=>{
    const node=document.createElementNS(ns,tag);
    Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,value));
    if(text)node.textContent=text;
    parent.append(node);return node;
  };
  const {minH,maxH,minP,maxP,left,right,top,bottom}=scales;
  const x=h=>left+(h-minH)/(maxH-minH)*(right-left);
  const y=p=>bottom-Math.log(p/minP)/Math.log(maxP/minP)*(bottom-top);
  const fmt=value=>format.format(Math.round(value*100)/100);
  const inGrid=(h,p)=>h>=minH&&h<=maxH&&p>=minP&&p<=maxP;
  const line=(x1,y1,x2,y2,stroke,width=1,parent=graph)=>make('line',{x1,y1,x2,y2,stroke,'stroke-width':width},null,parent);
  const text=(word,x,y,anchor='start',tone='')=>make('text',{x,y,'text-anchor':anchor,class:tone},word);
  make('title',{},'R134a: campana de saturación, calidad y ciclo en presión–entalpía');
  for(const p of [.5,1,2,3,5,10,20,30,40,50]){
    line(left,y(p),right,y(p),'#334a5c');
    text(fmt(p),left-12,y(p)+4,'end');
  }
  for(const h of [120,160,200,240,280,320,360,400,440,480,520,560]){
    line(x(h),top,x(h),bottom,'#273d50');
    text(String(h),x(h),bottom+20,'middle');
  }
  text('Presión absoluta · bar (escala logarítmica)',left,25);
  text('Entalpía específica h · kJ/kg',right,bottom+49,'end');
  make('rect',{x:left,y:top,width:right-left,height:bottom-top,fill:'none',stroke:'#839bb2'});
  const defs=make('defs',{});
  const cp=make('clipPath',{id:'ph-limits'},null,defs);
  make('rect',{x:left,y:top,width:right-left,height:bottom-top},null,cp);
  const clipped=make('g',{'clip-path':'url(#ph-limits)'});
  const liquid=r134aSaturation.map(([p,,hf])=>[x(hf),y(p)]);
  const vapor=r134aSaturation.map(([p,,,hg])=>[x(hg),y(p)]);
  const path=arr=>'M'+arr.map(pair=>pair.join(',')).join('L');
  make('path',{d:path(liquid.concat(vapor.slice().reverse()))+'Z',fill:'#123442',opacity:'.76'},null,clipped);
  for(const q of [.2,.4,.6,.8]){
    const quality=r134aSaturation.map(([p,,hf,hg])=>[x(hf+q*(hg-hf)),y(p)]);
    make('path',{d:path(quality),fill:'none',stroke:'#71bdbb','stroke-width':1.2,'stroke-dasharray':'5 4'},null,clipped);
    text(fmt(q),quality[0][0],bottom-11,'middle','ph-quality');
  }
  for(const edge of [liquid,vapor])make('path',{d:path(edge),fill:'none',stroke:'#58ddcb','stroke-width':2.3},null,clipped);
  text('Líquido',x(177),y(13),'middle','ph-quality');
  text('Mezcla L–V',x(310),y(5),'middle','ph-quality');
  text('Vapor',x(483),y(13),'middle','ph-quality');
  for(const [i,[h,p]] of cyclePoints.entries()){
    const [hn,pn]=cyclePoints[(i+1)%cyclePoints.length];
    const sx=x(h),sy=y(p),ex=x(hn),ey=y(pn);
    const color=['#ffbe79','#ff9481','#c3b1ff','#a5ee94'][i];
    line(sx,sy,ex,ey,color,3.2,clipped);
    const theta=Math.atan2(ey-sy,ex-sx), mx=(sx+ex)/2,my=(sy+ey)/2;
    for(const side of [-.52,.52])line(mx-9*Math.cos(theta+side),my-9*Math.sin(theta+side),mx,my,color,2.5,clipped);
    if(inGrid(h,p)){
      make('circle',{cx:sx,cy:sy,r:6,fill:'#f8ffff',stroke:'#102638','stroke-width':2},null,clipped);
      text(String(i+1),sx+10,sy-10);
    }
  }
  const pressure=$('mollier-p').valueAsNumber, enthalpy=$('mollier-h').valueAsNumber;
  const read=classifyR134a(pressure,enthalpy);
  if(inGrid(enthalpy,pressure)){
    const px=x(enthalpy),py=y(pressure);
    line(left,py,px,py,'#ffcf74',1.4,clipped);line(px,bottom,px,py,'#ffcf74',1.4,clipped);
    make('circle',{cx:px,cy:py,r:7,fill:'#ffcf74',stroke:'#091521','stroke-width':2},null,clipped);
  }
  $('mollier-readout').textContent=read.region+
    (read.quality===undefined?'':' · Calidad x = '+fmt(read.quality))+
    (read.t===undefined?'':' · T de saturación a esa presión ≈ '+fmt(read.t)+' °C · h líquido/vapor saturado: '+fmt(read.hf)+' / '+fmt(read.hg)+' kJ/kg');
  $('cycle-state-rows').replaceChildren(...cyclePoints.map(([h,p],i)=>{
    const row=item('tr'),name=item('th',stateNames[i]),state=classifyR134a(p,h);
    name.scope='row';
    row.append(name,item('td',fmt(p)),item('td',fmt(h)),item('td',state.region+(state.quality===undefined?'':' · x ≈ '+fmt(state.quality))));
    return row;
  }));
  $('cycle-extents').textContent=cyclePoints.every(([h,p])=>inGrid(h,p))?'':'Hay estados del ejercicio fuera de la escala visible. Sus valores figuran en la tabla.';
  probeCoordinates=(clientX,clientY)=>{
    const point=graph.createSVGPoint();point.x=clientX;point.y=clientY;
    const m=graph.getScreenCTM();if(!m)return;
    const hit=point.matrixTransform(m.inverse());
    if(hit.x<left||hit.x>right||hit.y<top||hit.y>bottom)return;
    $('mollier-h').value=(minH+(hit.x-left)/(right-left)*(maxH-minH)).toFixed(2);
    $('mollier-p').value=(minP*Math.exp((bottom-hit.y)/(bottom-top)*Math.log(maxP/minP))).toFixed(3);
    drawCycle();
  };
}
cycleFrame.addEventListener('click',e=>probeCoordinates?.(e.clientX,e.clientY));
[$('mollier-p'),$('mollier-h')].forEach(control=>control.addEventListener('input',()=>{if(cyclePoints.length)drawCycle();}));

const boundsFormat=new Intl.NumberFormat('es-PE',{maximumFractionDigits:9});
function calculate({keepChart=false}={}) {
  airProvenance(keepChart);
  inputs.forEach(input=>input.removeAttribute('aria-invalid'));
  const values = inputs.map(input => input.valueAsNumber);
  for (const [i, value] of values.entries()) {
    const { label, min, max } = activity.inputs[i];
    if (!Number.isFinite(value) || value < min || value > max) {
      inputs[i].setAttribute('aria-invalid','true');
      const range=Number.isFinite(max)?'entre '+boundsFormat.format(min)+' y '+boundsFormat.format(max):'mayor o igual a '+boundsFormat.format(min);
      return error('Revisa «'+label+'». Usa un valor '+range+'.');
    }
  }
  let solution;
  try {
    solution = activity.solve(values);
    if (solution.metrics.some(metric => !Number.isFinite(metric.value))) throw Error('Los datos exceden el rango numérico del cálculo.');
  } catch (failure) {
    return error(failure.message);
  }
  result.classList.remove('input-error');
  result.replaceChildren(...solution.metrics.map(({label,value,unit}) => {
    const metric = item('div');
    metric.className = 'result';
    const readout = item('div');
    const suffix = unit === '—' ? '' : ' ' + unit;
    readout.append(item('b', format.format(value)+suffix));
    if ($('weekly-compare').checked && baseMetrics.has(label)) {
      const base = baseMetrics.get(label);
      const delta = value - base;
      const difference = (delta > 0 ? '+' : '') + format.format(delta);
      const caption = item('small', 'Inicial: '+format.format(base)+suffix+' · Cambio: '+difference+suffix);
      caption.className = 'baseline-value';
      readout.append(caption);
    }
    metric.append(item('span', label), readout);
    return metric;
  }));
  $('weekly-steps').replaceChildren(...solution.steps.map(step => item('li', step)));
  renderRoute(solution.streams);
  renderBalanceSheet(solution.balance);
  renderOverview(values,solution);
  renderDiagramValues(values,solution);
  gasUpdate(values,solution);
  refreshGuide(solution);
  renderCycle(solution.cycle);
  if(!keepChart)setChartCase(activity.chart, { point:solution.chartPoint, airChart:solution.airChart });
  // Las temperaturas, presiones y superficies no determinan la velocidad visual.
  const driver=activity.inputs.findIndex(input=>['kg/s','kg/h','mol/s','m³/h','Nm³/h','m/s'].includes(input.unit));
  plant?.setFlowSpeed(driver<0?1:values[driver]/activity.inputs[driver].value);
  saved.set(current+':'+mode, values);
}

function renderDiagramValues(values=[], solution=null) {
  for (const id of ['intro-diagram-values','weekly-diagram-values']) {
    const target = $(id); target.replaceChildren();
    if (!solution) continue;
    const title = item('h4','Valores del diagrama');
    const help = item('p','Los valores cambian al modificar los datos del ejercicio.'); help.className='muted';
    const grid = item('div'); grid.className='diagram-value-grid';
    const section = (heading, rows) => {
      const block=item('section'), h=item('h5',heading), list=item('dl');
      rows.forEach(([label,value])=>{const row=item('div');row.append(item('dt',label),item('dd',value));list.append(row);});
      block.append(h,list);return block;
    };
    const inputsShown = activity.inputs.map((spec,i)=>[spec.label,format.format(values[i])+(spec.unit && spec.unit !== '—' ? ' '+spec.unit : '')]);
    const outputsShown = solution.metrics.map(({label,value,unit})=>[label,format.format(value)+(unit && unit !== '—' ? ' '+unit : '')]);
    grid.append(section('Datos de entrada',inputsShown),section('Resultados calculados',outputsShown));
    target.append(title,help,grid);
  }
}

function error(message) {
  result.classList.add('input-error');
  result.textContent = message;
  $('weekly-steps').replaceChildren();
  $('weekly-route').replaceChildren();
  if(activity.chart)clearChart();
  plant?.setFlowSpeed(null);
  renderBalanceSheet(null);
  renderOverview();
  renderDiagramValues();
  gasUpdate();
  renderCycle(null);
  refreshGuide(null);
}

$('chart-apply').addEventListener('click', () => {
  if (activity.type !== 'humidifier') return;
  const chartValues=readAirPoint();
  if(!chartValues)return;
  if(airChartSource){airApply(airChartSource);return;}
  inputs.forEach((input,i) => { input.value=chartValues[i]; });
  calculate();
});

function activate(index, { focus = false, writeUrl = false } = {}) {
  if (!lessons[index]) return;
  current = index;
  const lesson = lessons[index];
  const cases = lesson.cases;
  mode = cases ? (caseChoices.get(index) ?? 0) : 0;
  if (cases) {
    const nodes = [], groups = new Map();
    cases.forEach(({name, family}, i) => {
      if (!family) {
        nodes.push(new Option(name, i));
        return;
      }
      if (!groups.has(family)) {
        const group = item('optgroup');
        group.label = family;
        groups.set(family, group);
        nodes.push(group);
      }
      groups.get(family).append(new Option(name, i));
    });
    $('s10-select').replaceChildren(...nodes);
    $('s10-select').value = mode;
  }
  activity = cases ? cases[mode] : lesson;
  const equipmentTypes = theoryEquipmentByWeek[index+1] ?? [activity.type];
  const theorySelect = $('theory-equipment-select');
  const previous = theorySelect.dataset.week === String(index) && theorySelect.dataset.case===String(mode) ? theorySelect.value : '';
  theorySelect.replaceChildren(...equipmentTypes.map(kind=>new Option(descripcionEquipo(kind)[0],kind)));
  const related=equipmentFor(activity);
  theorySelect.value = [previous,related].find(kind=>equipmentTypes.includes(kind))??equipmentTypes[0];
  theorySelect.dataset.case=String(mode);
  theorySelect.dataset.week = String(index);
  updateTheoryEquipment(theorySelect.value);
  baseMetrics = new Map(activity.solve(activity.inputs.map(spec => spec.value)).metrics.map(metric => [metric.label,metric.value]));
  $('intro-guide').hidden = index !== 0;
  $('weekly-balance-panel').hidden = index === 0;
  if (index === 0) guideIndex = 0;
  setSessionCharts(activity.chart);
  for (const [i, button] of buttons) {
    button.setAttribute('aria-selected', String(i === index));
    button.tabIndex = i === index ? 0 : -1;
  }
  panel.setAttribute('aria-labelledby','tab-semana-'+(index+1));
  $('s10-case').hidden = !cases;
  $('weekly-title').textContent = lesson.topic;
  const [theoryTitle,concept,equations,units,method] = weeklyTheory[index];
  $('lesson-week').textContent = 'Semana ' + (index+1);
  $('lesson-theory-title').textContent = theoryTitle;
  $('lesson-concept').textContent = concept;
  showEquation($('lesson-equations'),equations);
  molUpdate(index+1);
  renderChemistry($('chemistry-theory'), index + 1);
  renderVisualLesson(index+1);
  const detail = ampliacion[index + 1];
  $('lesson-key-concepts').replaceChildren(...(detail?.ideas ?? []).map(text => item('li',text)));
  $('lesson-formula-definitions').replaceChildren(...(detail?.formulas ?? []).map(([formula, explanation]) => {
    const card = item('article'); card.className = 'formula-card';
    const math = item('div'); math.className = 'equation-panel'; showEquation(math,theoryMath(formula));
    const label = item('p','Variables y condiciones'); label.className = 'formula-label';
    const terms = item('ul'); terms.className = 'formula-terms';
    explanation.split(';').map(term => term.trim()).filter(Boolean).forEach(term => {
      const li=item('li'), colon=term.indexOf(':');
      if(colon>0 && colon<22)li.append(variableLabel(term.slice(0,colon)),term.slice(colon+1));
      else li.textContent=term;
      terms.append(li);
    });
    card.append(math,label,terms); return card;
  }));
  $('lesson-units').textContent = units;
  $('lesson-method').replaceChildren(...method.map(step => item('li',step)));
  const [example,exampleMath,question,explanation,reading]=theoryExamples[index];
  $('theory-example').textContent=example;
  showEquation($('theory-example-math'),exampleMath);
  $('theory-question').textContent=question;
  $('theory-answer').textContent=explanation;
  $('theory-reading').href='#'+reading;
  if($('theory-quiz').dataset.week!==String(index)){
    $('theory-quiz').open=false;
    $('theory-quiz').dataset.week=String(index);
  }
  $('lesson-case-count').textContent = cases
    ? cases.length + ' ejercicios interactivos · usa el selector para cambiar de caso.'
    : '1 ejercicio interactivo · ajusta los datos y sigue el cálculo.';
  $('weekly-name').textContent = activity.name;
  $('weekly-brief').textContent = activity.brief;
  const [walkthrough, goal] = activity.instructions ?? howTo[activity.type] ?? ['Inspecciona el equipo principal y sus corrientes.','Calcula los resultados del balance con los datos indicados.'];
  $('weekly-problem').textContent = activity.brief + ' ' + goal + ' Usa como punto de partida los valores de la tabla.';
  $('weekly-controls').textContent = 'Pulsa Iniciar flujo, gira la vista 3D y selecciona una unidad para inspeccionarla. ' + walkthrough;
  $('weekly-experiment').textContent = 'Cambia una entrada a la vez, sigue el diagrama y compara con el caso inicial usando Restablecer.';
  showEquation($('weekly-formula'),activity.formula);
  $('weekly-note').textContent = activity.source || (activity.provisional
    ? 'Práctica provisional. La sesión oficial de Semana 1 está pendiente de cotejo.'
    : 'Caso de práctica del tema S'+String(index+1).padStart(2,'0')+'. Datos didácticos.');
  $('weekly-check').textContent = activity.check;
  const initial = saved.get(index+':'+mode);
  inputs = activity.inputs.map((spec, i) => {
    const input = item('input');
    input.id = 'weekly-data-'+i;
    input.type = 'number';
    input.step = spec.step;
    input.min = spec.min;
    if (Number.isFinite(spec.max)) input.max = spec.max;
    input.value = initial?.[i] ?? spec.value;
    input.addEventListener('input', calculate);
    return input;
  });
  $('weekly-input-rows').replaceChildren(...inputs.map((input, i) => {
    const spec = activity.inputs[i], row = item('tr'), title = item('th'), label = item('label', spec.label), unit = item('td',spec.unit), value = item('td');
    title.scope = 'row';
    label.htmlFor = input.id;
    title.append(label);
    value.append(input);
    row.append(title, unit, value);
    return row;
  }));
  plant?.updatePlant(activity);
  calculate();
  if (focus) buttons.get(index).focus();
  if (writeUrl) history.replaceState(null, '', '#semana-'+(index+1));
}

available.forEach(index => {
  const b = item('button','Semana '+(index+1));
  b.id = 'tab-semana-'+(index+1);
  b.type = 'button';
  b.setAttribute('role','tab');
  b.setAttribute('aria-controls','weekly-work');
  b.addEventListener('click', () => activate(index, {writeUrl:true}));
  buttons.set(index, b);
  tabs.append(b);
});

tabs.addEventListener('keydown', event => {
  const pos = available.indexOf(current), count = available.length;
  const jumps = { ArrowRight: (pos+1)%count, ArrowLeft: (pos+count-1)%count, Home:0, End: count-1 };
  if (!Object.hasOwn(jumps, event.key)) return;
  event.preventDefault();
  activate(available[jumps[event.key]], { focus:true, writeUrl:true });
});

$('s10-select').addEventListener('change', () => {
  caseChoices.set(current, Number($('s10-select').value));
  activate(current);
});
$('weekly-reset').addEventListener('click', () => {
  saved.delete(current+':'+mode);
  airCases.delete(activity);
  plant?.resetPlant();
  activate(current);
});
$('weekly-fields').addEventListener('submit', event => event.preventDefault());
$('weekly-compare').addEventListener('change', ()=>calculate({keepChart:true}));

function fromHash() {
  if(location.hash==='#aire-local')return 2;
  if(location.hash==='#mol-lab')return 4;
  const match = location.hash.match(/^#semana-(\d+)$/);
  return match && lessons[Number(match[1])-1] ? Number(match[1])-1 : null;
}
function openMolarLab(){
  selectPage('course');
  selectLessonView('theory');
  activate(4);
  requestAnimationFrame(()=>labFocus('mol-lab'));
}
function openAirLab(){
  selectPage('course');
  selectLessonView('practice');
  caseChoices.set(2,0);
  activate(2);
  requestAnimationFrame(()=>labFocus('aire-local'));
}
addEventListener('hashchange', () => {
  if(location.hash==='#aire-local'){openAirLab();return;}
  if(location.hash==='#mol-lab'){openMolarLab();return;}
  const index = fromHash();
  if (index !== null) { selectPage('course'); activate(index); }
  else if (location.hash === '#inicio' || !location.hash) selectPage('home');
  else if (location.hash === '#referencias' || location.hash.startsWith('#ref-')) selectPage('references');
  else if (['#curso','#modulos','#semanas','#weekly-exercises'].includes(location.hash)) {
    selectPage('course');
    if(location.hash==='#weekly-exercises')selectLessonView('practice');
  }
});
$('count').textContent = available.length;
selectLessonView(location.hash==='#weekly-exercises'?'practice':'theory');
selectPage(fromHash() !== null || ['#curso','#modulos','#semanas','#weekly-exercises'].includes(location.hash) ? 'course' : location.hash === '#referencias' || location.hash.startsWith('#ref-') ? 'references' : 'home');
if(location.hash==='#aire-local')openAirLab();
else if(location.hash==='#mol-lab')openMolarLab();
else{
  activate(fromHash() ?? 0);
  if (fromHash() !== null) requestAnimationFrame(() => $('semanas').scrollIntoView());
}

import('./src/maquetas.mjs?v=taller-4').then(module => {
  plant = module;
  plant.updatePlant(activity);
  plant.updateTheoryEquipment($('theory-equipment-select').value);
  const selectedPart = $('equipment-parts').querySelector('button[aria-pressed="true"]');
  if(selectedPart) plant.selectTheoryPart(Number(selectedPart.dataset.partIndex));
  calculate();
}).catch(() => {
  $('weekly-view').textContent = 'La vista 3D requiere WebGL y acceso a Three.js. Puedes practicar con el esquema y los cálculos.';
  $('weekly-run').disabled = true;
  $('weekly-camera').disabled = true;
  $('weekly-focus').disabled = true;
  $('weekly-equipment').disabled = true;
  $('theory-camera').disabled = true;
  $('theory-whole').disabled = true;
  $('theory-model-view').textContent='El visor 3D necesita WebGL y acceso a Three.js.';
});

// Lecturas guiadas de Teoría. Coordenadas en el plano del dibujo, sin sustituir
// los cálculos, ejemplos ni las cartas cuantitativas de Práctica.
function renderVisualLesson(week) {
  const mount=$('lesson-visual');
  const aqua='#54e6cf',blue='#89bdff',gold='#ffc06b',pink='#f9a6bd',ink='#e9f4fd',gray='#afc6d9';
  const path=(d,c=aqua,w=3,dash='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+dash+'"/>';
  const shade=(d,c,alpha=.12)=>'<path d="'+d+'" fill="'+c+'" opacity="'+alpha+'"/>';
  const label=(x,y,txt,c=ink,anchor='middle',size=16)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+c+'" font-size="'+size+'" font-weight="600">'+txt+'</text>';
  const dot=(x,y,c=aqua,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="#0a1c2b" stroke-width="1.5"/>';
  const arrow=(x1,y1,x2,y2,c=aqua,width=3)=>{
    const a=Math.atan2(y2-y1,x2-x1);
    return path('M'+x1+' '+y1+' L'+x2+' '+y2,c,width)+
      '<path d="M-11 -6L1 0L-11 6Z" fill="'+c+'" transform="translate('+x2+' '+y2+') rotate('+a*180/Math.PI+')"/>';
  };
  const guide=d=>path(d,'#849fb5',1.5,'5 5');
  const series=(arr,fn)=>arr.map((point,i)=>(i?'L':'M')+fn(point).join(' ')).join(' ');
  const axes=(x,y)=>{
    let grid='';
    for(let j=1;j<=4;j++)grid+=path('M54 '+(260-j*44)+'H508M'+(54+j*90)+' 40V260','#1f384b',1);
    return grid+arrow(54,260,514,260,gray,1.6)+arrow(54,260,54,32,gray,1.6)+label(47,21,y,gray,'start',15)+label(505,297,x,gray,'end',15);
  };
  // Cada parada contiene el punto de lectura y la interpretación de la zona.
  let title,intro,art,steps,example,note='Esquema conceptual sin escala',link;
  switch(week){
    case 1:
      title='Del arranque al régimen estacionario';
      intro='En un tanque con entrada y salida continuas, una sonda registra la temperatura siempre en el mismo punto. La forma de la curva indica si el estado del tanque cambia con el tiempo.';
      art=axes('Tiempo','Temperatura del tanque')+
        shade('M54 260V222C125 222 129 94 249 94H340V260Z',aqua)+
        guide('M249 50V260 M340 50V260')+
        path('M54 222C125 222 129 94 249 94H340',aqua,4)+path('M340 94C391 94 375 163 457 163H504',gold,4)+
        label(138,73,'Arranque',aqua)+label(294,75,'Estable')+label(424,207,'Nuevo ajuste',gold)+
        arrow(340,41,340,81,pink,2)+label(356,50,'Perturbación',pink,'start',15);
      steps=[
        ['Arranque',136,158,'Aunque ya circula producto, la temperatura cambia. En esta etapa transitoria, parte de la energía que ingresa se acumula en el sistema.'],
        ['Régimen estable',294,94,'El tramo horizontal indica temperatura constante en el punto medido. Para clasificar toda la operación como estacionaria, también hay que revisar los caudales, el nivel y la composición.'],
        ['Perturbación',399,148,'Una alimentación más fría puede alterar la temperatura del tanque. El sistema atraviesa otro transitorio hasta que alcanza un nuevo equilibrio entre entradas y salidas de energía.']
      ];
      example='Un proceso continuo puede estar en arranque. La continuidad describe cómo entra y sale la materia, mientras que la estacionariedad describe cómo cambian las variables con el tiempo.';
      break;
    case 2:
      title='¿Adónde va la energía del combustible?';
      intro='En una caldera en régimen estacionario se puede seguir la energía desde la entrada del combustible hasta sus destinos. Las flechas muestran qué corrientes se incluyen en el balance.';
      art=arrow(27,151,190,151,gold,8)+label(101,130,'Combustible',gold)+
        '<rect x="196" y="87" width="144" height="126" rx="24" fill="#17354b" stroke="#7096aa" stroke-width="2"/>'+
        path('M222 124H290Q313 124 313 142T290 160H246Q222 160 222 177H311',aqua,6)+
        label(268,199,'Caldera')+arrow(343,135,503,135,aqua,8)+label(425,110,'Calor útil',aqua)+
        arrow(268,86,268,26,pink,4)+label(292,49,'Gases de salida',pink,'start')+
        arrow(268,216,268,272,blue,4)+label(290,257,'Al ambiente',blue,'start')+
        label(113,235,'Agua',blue)+arrow(114,214,193,177,blue,3)+label(424,167,'Agua → vapor',gray,'middle',15);
      steps=[
        ['Entrada',103,151,'El poder calorífico indica la energía liberada por unidad de combustible bajo una referencia definida. Elegir el poder superior o inferior cambia cómo se contabiliza el agua de los gases.'],
        ['Calor útil',421,135,'El agua de alimentación aumenta su entalpía al calentarse y vaporizarse. El caudal y los estados de entrada y salida determinan la energía útil transferida.'],
        ['Pérdidas',268,60,'Los gases calientes transportan energía hacia la chimenea. La superficie exterior también intercambia calor con el ambiente por convección y radiación.']
      ];
      example='El grosor de las flechas distingue las rutas principales. Para cuantificar las pérdidas por chimenea se necesitan, entre otros datos, la temperatura y la composición de los gases.';
      break;
    case 3:
      title='Diagrama de fases del agua pura';
      intro='La presión y la temperatura determinan qué fase es estable. Cada curva separa dos regiones y representa estados en los que ambas fases pueden coexistir en equilibrio.';
      art=axes('Temperatura','Presión absoluta')+
        shade('M54 40H143L181 196Q106 224 54 243Z',blue)+
        shade('M143 40H432V76Q324 178 181 196Z',aqua)+
        shade('M54 243Q106 224 181 196Q324 178 432 76V260H54Z',gold,.09)+
        path('M54 243Q106 224 181 196',blue,3.5)+path('M143 40L181 196',blue,3.5)+path('M181 196Q324 178 432 76',aqua,3.5)+
        guide('M432 40V260 M54 76H508')+
        label(100,133,'Hielo',blue)+label(263,111,'Líquido',aqua)+label(373,226,'Vapor',gold)+
        label(437,54,'Supercrítico',gray,'start',12)+
        dot(181,196)+dot(432,76)+label(194,223,'Triple',ink,'start',15)+label(411,63,'Crítico',ink,'end',15)+
        guide('M54 143H499')+label(497,133,'1 atm',gray,'end',14);
      steps=[
        ['Punto triple',181,196,'A unos 0,01 °C y 0,612 kPa pueden coexistir hielo, agua líquida y vapor. Por debajo de esa presión, al calentar el hielo se pasa directamente a vapor por sublimación.'],
        ['Fusión',168,143,'Al calentar a una atmósfera, la primera frontera se cruza cerca de 0 °C. En el agua, la línea de fusión se inclina hacia la izquierda porque el hielo ordinario es menos denso que el líquido.'],
        ['Ebullición',342,143,'Al llegar a unos 100 °C a una atmósfera, la presión de saturación iguala la presión exterior. Si disminuye la presión, el agua hierve a menor temperatura.'],
        ['Punto crítico',432,76,'Cerca de 374 °C y 22,06 MPa termina la frontera líquido–vapor. Por encima de la temperatura y la presión críticas el agua se encuentra como fluido supercrítico.']
      ];
      example='Para hallar el rocío en aire húmedo interesa la presión parcial del vapor de agua. Usar la presión total del aire como si todo fuese vapor llevaría a una lectura equivocada.';
      link=['Datos de cambio de fase del agua · NIST','https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=4'];
      break;
    case 4:
      title='Una frontera para cada balance';
      intro='La frontera delimita el sistema que vas a estudiar. Una corriente cuenta como entrada o salida solo cuando cruza esa frontera. Esto resulta especialmente útil en una línea con derivación.';
      art='<rect x="85" y="43" width="359" height="221" rx="15" fill="#123342" stroke="#76a6bf" stroke-width="2" stroke-dasharray="7 6"/>'+
        label(264,27,'Frontera global',gray)+arrow(17,156,120,156,blue,4)+label(44,137,'Entrada',blue)+
        path('M128 156V84H403V156',gold,4)+arrow(223,84,294,84,gold,4)+label(265,69,'Derivación',gold)+
        arrow(128,156,195,156,aqua,4)+'<rect x="198" y="128" width="135" height="57" rx="8" fill="#1a4a53" stroke="#54e6cf"/>'+
        label(266,162,'Tratamiento')+arrow(335,156,399,156,aqua,4)+arrow(407,156,514,156,blue,4)+
        dot(128,156,aqua,8)+dot(403,156,aqua,8)+label(139,194,'Divisor',gray)+label(398,194,'Mezcla',gray)+
        label(476,137,'Salida',blue)+arrow(266,186,266,289,pink,3)+label(281,236,'Retirado',pink,'start');
      steps=[
        ['División',128,156,'En un divisor ideal las dos ramas conservan la composición de la alimentación bien mezclada. Cambia cuánto material circula por cada rama.'],
        ['Tratamiento',266,183,'Una separación selectiva sí modifica la composición. El balance de componente permite seguir el soluto en la corriente tratada y en el material retirado.'],
        ['Reunión',403,156,'El producto reúne la derivación y la corriente tratada. La concentración final depende de la masa que aporta cada rama, de modo que un promedio simple puede ser incorrecto.']
      ];
      example='Al rodear toda la línea, las ramas internas desaparecen del balance global. Si el inventario permanece constante, la alimentación debe coincidir con la suma del producto y la corriente retirada.';
      break;
    case 5:
      title='Cómo reconocer el reactivo limitante';
      intro='El gráfico sigue una reacción en la que se consume un mol de A por cada mol de B y se forma un mol de C. En este lote se parte de más B que A y no hay producto al inicio.';
      art=axes('Avance de reacción','Cantidad de sustancia')+
        path('M54 124L413 260',pink,4)+path('M54 52L413 188',blue,4)+path('M54 260L413 124',aqua,4)+
        guide('M413 43V259')+label(68,112,'A',pink)+label(68,46,'B',blue)+label(71,238,'C',aqua)+
        label(426,126,'C',aqua,'start')+label(426,193,'B',blue,'start')+label(427,251,'A = 0',pink,'start')+
        label(402,59,'Límite',gray,'end')+dot(413,188,blue)+dot(413,124,aqua)+dot(413,260,pink);
      steps=[
        ['Consumo',167,167,'A y B disminuyen en la misma cantidad molar por unidad de avance. Con otra estequiometría, las pendientes serían proporcionales a los coeficientes de cada especie.'],
        ['Formación',268,179,'C aumenta conforme se consumen los reactivos. En este caso dos moles de reactivos originan uno de producto. Se conserva la masa total, aunque cambie el total de moles.'],
        ['Límite',413,260,'A se agotaría primero y aún quedaría B. Ese extremo indica la conversión máxima por estequiometría. El equilibrio o un tiempo de reacción corto pueden limitar la conversión real.']
      ];
      example='En una alimentación industrial compara los moles disponibles de cada reactivo con su coeficiente estequiométrico. La corriente de menor masa no siempre contiene el reactivo limitante.';
      break;
    case 6:
      title='Calentamiento y cambio de fase';
      intro='Imagina agua pura en un recipiente con pistón a presión constante. Sigue el calentamiento desde el líquido frío hasta el vapor sobrecalentado, sin pérdidas de masa ni trabajo distinto al de expansión.';
      art=axes('Calor aportado','Temperatura')+
        shade('M183 40H395V259H183Z',aqua,.08)+guide('M54 141H184 M183 141V260 M395 141V260')+
        path('M54 238L183 141',blue,4)+path('M183 141H395',aqua,5)+path('M395 141L502 52',gold,4)+
        label(109,115,'Líquido',blue)+label(289,115,'Líquido + vapor',aqua)+label(424,47,'Vapor',gold)+
        label(290,177,'Ebullición',gray)+label(183,279,'A')+label(395,279,'B')+
        dot(183,141)+dot(395,141);
      steps=[
        ['Calor sensible',117,191,'Antes de A aumenta la temperatura del agua líquida. La pendiente depende de la masa calentada y de su capacidad calorífica.'],
        ['Calor latente',288,141,'Entre A y B aumenta la proporción de vapor. La entalpía sigue aumentando aunque la temperatura permanezca constante a la presión de saturación.'],
        ['Sobrecalentamiento',451,94,'Después de B ya se evaporó el último líquido. El calentamiento adicional aumenta la temperatura del vapor por encima de la de saturación.']
      ];
      example='En un intercambiador calentado por vapor se recorre la meseta en sentido inverso. El vapor condensa y entrega calor al producto mientras se mantiene aproximadamente a la misma temperatura.';
      break;
    case 7:
      title='Las dos corrientes de vapor de un evaporador';
      intro='El vapor de servicio aporta calor por un lado de una superficie metálica. Al otro lado, el solvente de la alimentación se evapora y el líquido que queda se concentra.';
      art='<rect x="182" y="55" width="166" height="204" rx="41" fill="#143143" stroke="#9fbfd1" stroke-width="3"/>'+
        shade('M186 128Q226 121 265 128T344 128V219Q344 255 306 255H226Q186 255 186 219Z',aqua,.26)+
        path('M186 128Q226 121 265 128T344 128',aqua,2)+
        arrow(18,142,180,142,blue,4)+label(96,126,'Alimentación',blue)+
        path('M32 198H296Q318 198 318 215T296 232H32',gold,6)+arrow(93,198,161,198,gold,4)+
        arrow(129,232,32,232,gold,4)+label(92,183,'Vapor de servicio',gold,'middle',14)+label(95,254,'Condensado',gold,'middle',14)+
        path('M265 55V28H362',aqua,4)+arrow(361,28,494,28,aqua,4)+label(421,53,'Solvente',aqua)+
        arrow(349,218,503,218,aqua,4)+label(433,200,'Concentrado',aqua)+
        [228,267,306].map(x=>arrow(x,178,x,148,gold,2.4)).join('')+label(266,97,'Vapor generado')+label(262,289,'Transferencia indirecta',gray);
      steps=[
        ['Servicio',144,198,'El vapor de calefacción cede energía al condensar dentro del serpentín. El condensado puede retornar al sistema de servicios si se mantiene separado del producto.'],
        ['Evaporación',265,60,'El vapor superior procede del solvente de la alimentación. Si el soluto es no volátil y no hay arrastre, queda en la fase líquida.'],
        ['Concentrado',409,218,'Al disminuir la cantidad de solvente, aumenta la fracción de soluto. El aumento de viscosidad puede dificultar la circulación y reducir la transferencia de calor.']
      ];
      example='Al cerrar el balance del producto, incluye la alimentación, el concentrado y el vapor generado. El vapor de servicio se contabiliza en el circuito térmico, pues no se mezcla con la solución.';
      break;
    case 9:
      title='Línea de energía en una tubería';
      intro='Sigue un líquido que circula de izquierda a derecha por una tubería horizontal de diámetro constante. La altura de la curva representa energía mecánica por unidad de peso.';
      art=axes('Distancia recorrida','Carga total')+
        path('M54 85L165 114',aqua,4)+path('M165 114V54',gold,4)+path('M165 54L341 100',aqua,4)+
        path('M341 100V136',pink,4)+path('M341 136L502 178',aqua,4)+guide('M165 118V207 M341 140V206')+
        path('M63 219H501',gray,8)+dot(165,219,gold,14)+arrow(157,219,174,219,'#081420',2)+
        shade('M324 206L358 232V206L324 232Z',pink,1)+arrow(433,219,482,219,'#0e2131',2.5)+
        label(146,49,'Bomba',gold,'end')+label(389,93,'Válvula',pink)+label(273,57,'Fricción',aqua)+
        label(165,248,'Impulsión',gray,'middle',14)+label(341,248,'Restricción',gray,'middle',14);
      steps=[
        ['Fricción',249,76,'En cada tramo recto la fricción disipa energía mecánica. La pérdida distribuida depende de la longitud, el diámetro, la velocidad y el factor de fricción.'],
        ['Bomba',165,84,'La bomba añade energía al líquido. El salto vertical representa la carga entregada al fluido entre las secciones de aspiración y descarga.'],
        ['Válvula',341,119,'El paso por la restricción genera una pérdida localizada. La presión puede recuperarse parcialmente después de la válvula, pero la carga total perdida no se recupera.']
      ];
      example='Si no cambian el diámetro ni la elevación y el flujo es estacionario, la velocidad media se mantiene. Una caída de presión entre tomas refleja entonces la pérdida de carga en el tramo sin bomba.';
      break;
    case 10:
      title='Punto de operación de una bomba centrífuga';
      intro='La bomba ofrece una carga que varía con el caudal. La instalación exige una carga para superar el desnivel, la diferencia de presiones y las pérdidas. Ambas curvas se cruzan en el punto de operación.';
      art=axes('Caudal','Carga')+path('M54 55Q278 55 502 222',aqua,4)+
        path('M54 229Q278 229 502 42',gold,4)+guide('M54 137H369V260')+
        label(157,45,'Bomba',aqua)+label(479,32,'Sistema',gold,'end')+label(125,211,'Carga estática',gold,'middle',14)+
        label(371,91,'Operación',ink,'middle')+dot(368,137)+label(370,280,'Caudal de trabajo',gray,'middle',14);
      steps=[
        ['Bomba',188,70,'A velocidad de giro fija, la curva representada entrega menos carga conforme aumenta el caudal. Su forma depende del rodete y del diseño hidráulico.'],
        ['Instalación',241,196,'La curva parte de la carga estática. Al aumentar el caudal se elevan las pérdidas en las tuberías y los accesorios. Cerrar parcialmente una válvula eleva la resistencia del circuito.'],
        ['Intersección',368,137,'Aquí la carga que entrega la bomba coincide con la exigida por el sistema. Un cambio de resistencia desplaza el punto incluso si el motor sigue girando a la misma velocidad.']
      ];
      example='El cruce de las curvas indica dónde opera la bomba. Para saber si trabaja cerca de su mejor rendimiento también hay que consultar la curva de eficiencia del fabricante.';
      break;
    case 11:
      title='Perfil térmico en contracorriente';
      intro='Recorre el intercambiador desde la entrada del fluido caliente. El fluido frío entra por el extremo opuesto. Las temperaturas situadas en una misma vertical corresponden a la misma posición física.';
      art=axes('Posición en el equipo','Temperatura')+
        shade('M73 58L490 147V239L73 166Z',aqua,.08)+
        path('M73 58L490 147',gold,4)+path('M73 166L490 239',blue,4)+
        arrow(202,85.5,305,107.5,gold,3)+arrow(357,216,254,198,blue,3)+
        guide('M73 58V166 M490 147V239')+arrow(274,113,274,192,aqua,3)+
        label(98,47,'Entra caliente',gold,'start')+label(491,125,'Sale caliente',gold,'end')+
        label(83,201,'Sale frío',blue,'start')+label(472,211,'Entra frío',blue,'end')+
        label(297,154,'Calor',aqua,'start');
      steps=[
        ['Extremo izquierdo',73,111,'Aquí se comparan la entrada caliente y la salida fría. Son corrientes distintas en el mismo extremo, aunque el fluido frío haya recorrido el equipo en sentido inverso.'],
        ['Pared',274,151,'La diferencia local de temperatura impulsa el calor. El fluido caliente lo cede por convección, la pared lo transmite por conducción y el fluido frío lo recibe por convección.'],
        ['Extremo derecho',490,192,'En este extremo se comparan la salida caliente y la entrada fría. Las dos diferencias terminales intervienen en la diferencia media logarítmica de temperatura.']
      ];
      example='Al interpretar las flechas, sigue cada fluido en su propio sentido. El frío se calienta al ir hacia la izquierda, aunque su línea se vea descendente al leerla de izquierda a derecha.';
      break;
    case 12:
      title='Cómo cambia la humedad de un sólido';
      intro='La curva representa la humedad en base seca de un material expuesto a aire de condiciones constantes. Cuanto más pronunciada sea la bajada, más rápidamente pierde agua el sólido.';
      art=axes('Tiempo de secado','Agua por masa de sólido seco')+
        shade('M54 260V50L229 174C309 230 378 231 502 234V260Z',aqua,.08)+
        path('M54 50L229 174',blue,4)+path('M229 174C309 230 378 231 502 234',aqua,4)+
        guide('M229 174V260 M54 238H502')+dot(229,174,gold)+label(160,62,'Velocidad',blue)+label(160,82,'constante',blue)+
        label(366,119,'Velocidad decreciente',aqua)+label(241,160,'Humedad crítica',gold,'start',15)+
        label(492,254,'Equilibrio',gray,'end',14);
      steps=[
        ['Superficie húmeda',129,103,'Si hay suficiente agua disponible en la superficie, la velocidad puede permanecer casi constante. En este periodo tienen especial peso la temperatura, la humedad y la velocidad del aire.'],
        ['Punto crítico',229,174,'La reposición de agua desde el interior ya no alcanza para mantener mojada toda la superficie. Algunos materiales pasan directamente a velocidad decreciente.'],
        ['Secado final',374,227,'El transporte interno de humedad limita cada vez más la salida de agua. Cerca del equilibrio, prolongar el tiempo de secado retira poca agua adicional.']
      ];
      example='La base seca mantiene fijo el denominador mientras el producto pierde agua. Para interpretar la humedad final comprueba si la especificación del producto emplea base seca o húmeda.';
      break;
    case 13:{
      title='Equilibrio líquido–vapor en una mezcla binaria';
      intro='Este diagrama presión–composición corresponde a una mezcla ideal a temperatura fija. Hacia la derecha aumenta la fracción molar del componente más volátil. La banda entre las dos curvas contiene líquido y vapor en equilibrio.';
      const dew=Array.from({length:61},(_,i)=>i/60);
      const curve=series(dew,u=>[65+432*u,222-164*u/(3-2*u)]);
      art=axes('Fracción molar del más volátil','Presión a temperatura fija')+
        shade(curve+'L65 222Z',aqua,.13)+path('M65 222L497 58',blue,3.5)+path(curve,gold,3.5)+
        label(186,82,'Líquido',blue)+label(425,218,'Vapor',gold)+label(330,145,'L + V',aqua)+
        path('M173 181H281',ink,2.5)+guide('M173 181V260 M227 181V260 M281 181V260')+
        dot(173,181,blue)+dot(227,181)+dot(281,181,gold)+
        label(173,280,'x',blue)+label(227,280,'z',aqua)+label(281,280,'y',gold)+
        label(65,280,'0',gray)+label(497,280,'1',gray)+
        label(310,95,'Burbuja',blue)+label(463,171,'Rocío',gold);
      steps=[
        ['Líquido · x',173,181,'La curva superior marca el inicio de la vaporización al reducir la presión de un líquido. El extremo izquierdo de la línea horizontal da la composición del líquido en equilibrio.'],
        ['Mezcla · z',227,181,'El punto central indica la composición global elegida. Dentro de la banda, traza una horizontal hasta ambas curvas para obtener las composiciones de cada fase a esa presión.'],
        ['Vapor · y',281,181,'La curva inferior marca la aparición de la primera gota al comprimir un vapor. A la presión señalada, la fracción del componente más volátil es mayor en el vapor que en el líquido.']
      ];
      example='En destilación se aprovecha esta diferencia de composiciones. Condensar el vapor separado permite recuperar un líquido enriquecido en el componente más volátil.';
      link=['Equilibrio de fases · LearnChemE','https://learncheme.com/quiz-yourself/interactive-self-study-modules/raoults-law-and-vle/raoults-law-and-vle-screencast/'];
      break;
    }
    case 14:{
      title='El ciclo frigorífico en la carta presión–entalpía';
      intro='La envolvente de saturación del R134a delimita la región donde coexisten líquido y vapor. El recorrido une los cuatro estados iniciales de la práctica. Hacia la derecha aumenta la entalpía y hacia arriba aumenta la presión.';
      const x=h=>55+(h-120)*.99,y=p=>259-216*Math.log(p/.5)/Math.log(100);
      const liquid=series(r134aSaturation,([p,,hf])=>[x(hf),y(p)]);
      const vapor=series(r134aSaturation,([p,,,hg])=>[x(hg),y(p)]);
      const loop=lessons[13], values=loop.inputs.map(v=>v.value);
      const pts=loop.solve(values).cycle.map(([h,p])=>[x(h),y(p)]);
      art=axes('Entalpía específica (kJ/kg)','Presión absoluta (bar, escala logarítmica)')+
        shade(liquid+' '+series([...r134aSaturation].reverse(),([p,,,hg])=>[x(hg),y(p)]).replace('M','L')+'Z',aqua,.09)+
        path(liquid,blue,2.6)+path(vapor,aqua,2.6)+
        [1,2,10,30].map(p=>label(43,y(p)+5,p,gray,'end',14)).join('')+
        [200,300,400,500].map(h=>label(x(h),278,h,gray,'middle',14)).join('')+
        label(124,85,'Líquido',blue)+label(284,158,'L + V',ink)+label(443,160,'Vapor',aqua)+
        pts.map(([a,b],i)=>{
          const [c,d]=pts[(i+1)%4],color=[gold,pink,blue,aqua][i];
          return path('M'+a+' '+b+'L'+c+' '+d,color,3.6)+arrow(a+(c-a)*.41,b+(d-b)*.41,a+(c-a)*.63,b+(d-b)*.63,color);
        }).join('')+pts.map(([a,b],i)=>dot(a,b,ink,5)+label(a+[19,17,-14,-15][i],b+[17,-10,-9,18][i],i+1)).join('');
      steps=[
        ['1 → 2',...pts[0],'En la aspiración del compresor el refrigerante está en fase vapor. El trabajo de compresión aumenta la presión y la entalpía hasta el estado 2.'],
        ['2 → 3',...pts[1],'En el condensador se retira calor a presión aproximadamente constante. Al recorrer el trazo hacia la izquierda, el refrigerante pasa de vapor a líquido.'],
        ['3 → 4',...pts[2],'En la válvula de expansión la presión baja con entalpía casi constante. Se vaporiza una parte del líquido y aparece una mezcla fría en el estado 4.'],
        ['4 → 1',...pts[3],'El evaporador recibe calor del espacio refrigerado. La mezcla avanza hacia la derecha, se evapora el líquido y el vapor vuelve al compresor.']
      ];
      note='R134a · saturación tabulada hasta 100 °C';
      example='La longitud horizontal de cada tramo a presión constante permite comparar el calor por kilogramo. El condensador debe evacuar tanto el calor extraído como la energía que aportó el compresor.';
      break;
    }
    default: mount.hidden=true;mount.replaceChildren();return;
  }
  const make=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt)el.textContent=txt;return el;};
  const heading=make('h4','visual-heading',title);
  heading.id='visual-heading';
  const chart=make('div','visual-plot');
  chart.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 536 312" role="img" aria-labelledby="visual-heading" aria-describedby="visual-explanation" font-family="Segoe UI,Arial,sans-serif">'+art+
    '<g class="visual-pin" pointer-events="none"><circle r="13" fill="#ffca7a" fill-opacity=".2" stroke="#ffca7a" stroke-width="1.6"/><circle r="5.5" fill="#ffca7a" stroke="#122031" stroke-width="2"/></g></svg>';
  const pin=chart.querySelector('.visual-pin');
  const graphic=make('figure','visual-figure');
  const caption=make('figcaption',null,note);
  const zoom=make('button','visual-zoom','Ampliar');
  zoom.type='button';
  zoom.setAttribute('aria-expanded','false');
  zoom.addEventListener('click',()=>{
    const large=graphic.classList.toggle('is-large');
    zoom.textContent=large?'Ajustar':'Ampliar';
    zoom.setAttribute('aria-expanded',String(large));
    if(!large)chart.scrollLeft=0;
  });
  caption.append(zoom);
  graphic.append(chart,caption);
  const controls=make('div','visual-choices');
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Puntos de lectura');
  const reading=make('p','visual-reading');
  reading.id='visual-explanation';
  reading.setAttribute('aria-live','polite');
  reading.setAttribute('aria-atomic','true');
  const choose=i=>{
    const [name,x,y,reason]=steps[i];
    pin.setAttribute('transform','translate('+x+' '+y+')');
    if(graphic.classList.contains('is-large'))chart.scrollLeft=x/536*chart.scrollWidth-chart.clientWidth/2;
    reading.replaceChildren(make('strong',null,name+'. '),reason);
    Array.from(controls.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  };
  steps.forEach(([name],i)=>{
    const b=make('button',null,name);
    b.type='button';
    b.setAttribute('aria-controls',reading.id);
    b.addEventListener('click',()=>choose(i));
    controls.append(b);
  });
  const description=make('div','visual-description');
  description.append(make('p','visual-intro',intro),make('span','visual-prompt','Selecciona un punto de lectura'),controls,reading,make('p','visual-example',example));
  if(link){
    const page=make('a','visual-source',link[0]+' ↗');
    page.href=link[1];page.target='_blank';page.rel='noopener noreferrer';
    description.append(page);
  }
  const body=make('div','visual-body');
  body.append(graphic,description);
  mount.replaceChildren(heading,body);mount.hidden=false;
  choose(0);
}
