import { renderChemistry } from './src/quimica-teoria.mjs?v=20261209-5';
import { byId as $, format } from './src/dom.mjs?v=20261206-5';
import { scenarios as lessons, weeklyTheory, theoryExamples } from './src/simuladores.mjs?v=20261206-9';
import { r134aSaturation, classifyR134a } from './src/calculos.mjs?v=20261206-5';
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

function drawOverview(data) {
  const frame=$('weekly-streams-layout');
  const ns='http://www.w3.org/2000/svg';
  const svg=(tag,attrs={},text,parent)=>{
    const node=document.createElementNS(ns,tag);
    Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v));
    if(text)node.textContent=text;
    if(parent)parent.append(node);
    return node;
  };
  const wrap=(value,limit)=>{
    const lines=[];
    for(const word of (value||'').split(/\s+/)){
      const prev=lines.at(-1);
      if(prev&&prev.length+word.length+1<=limit)lines[lines.length-1]=prev+' '+word;
      else if(word)lines.push(word);
    }
    return lines;
  };
  const plotHeight=Math.max(262,110+Math.max(data.inlets.length,data.outlets.length)*91);
  const plot=svg('svg',{viewBox:'0 0 860 '+plotHeight,role:'img','aria-label':'Frontera de '+activity.name+' con todas sus corrientes'});
  svg('title',{},'Entradas y salidas de '+activity.name,plot);
  const defs=svg('defs',{},null,plot);
  const palette={material:'#55c6e0',energy:'#ffb87b',heat:'#ffb87b'};
  for(const [id,color] of Object.entries(palette)){
    const m=svg('marker',{id:'overview-'+id,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:9,markerHeight:9,orient:'auto'},null,defs);
    svg('path',{d:'M0 0L10 5L0 10Z',fill:color},null,m);
  }
  const text=(value,x,y,className='',anchor='middle')=>svg('text',{x,y,'text-anchor':anchor,class:className},value,plot);
  const arrow=(d,kind)=>{
    const kindSafe=palette[kind]?kind:'material';
    svg('path',{d,fill:'none',stroke:palette[kindSafe],'stroke-width':2.7,'marker-end':'url(#overview-'+kindSafe+')',
      'stroke-dasharray':kindSafe==='material'?'none':'6 4'},null,plot);
  };
  svg('rect',{x:286,y:37,width:288,height:plotHeight-55,rx:17,fill:'#0f2535',stroke:'#517589','stroke-width':1.4,'stroke-dasharray':'7 6'},null,plot);
  text('ENTRADAS',112,29,'diagram-caption');
  text('VOLUMEN DE CONTROL',430,61,'diagram-caption');
  text('SALIDAS',747,29,'diagram-caption');
  const top=76,bottom=plotHeight-30, span=bottom-top, center=top+span/2;
  svg('rect',{x:316,y:top+5,width:228,height:span-10,rx:12,fill:'#153647',stroke:'#61bacb','stroke-width':1.6},null,plot);
  const equipment=wrap(activity.name,24);
  equipment.forEach((row,i)=>text(row,430,center-(equipment.length-1)*11+i*23,'diagram-equipment'));
  if(data.loop)text('↻ Circuito cerrado del refrigerante',430,center+45,'diagram-caption');
  function ports(items,exit){
    items.forEach(({title,detail,tone},i)=>{
      const y=top+span*(i+1)/(items.length+1);
      const start=exit?544:218,end=exit?642:316, boxX=exit?642:13;
      arrow('M'+start+' '+y+'H'+end,tone);
      const titles=wrap(title,24),values=wrap(detail,29), lines=titles.length+values.length;
      const height=Math.max(54,lines*16+19);
      svg('rect',{x:boxX,y:y-height/2,width:205,height,rx:8,fill:tone==='energy'?'#382a23':'#112c3c',stroke:palette[tone]??palette.material,'stroke-opacity':'.8'},null,plot);
      const y0=y-((lines-1)*16)/2+4;
      titles.forEach((row,j)=>text(row,boxX+102.5,y0+j*16,'diagram-stream'));
      values.forEach((row,j)=>text(row,boxX+102.5,y0+(j+titles.length)*16,'diagram-value'));
    });
  }
  ports(data.inlets,false);
  ports(data.outlets,true);
  frame.replaceChildren(plot);
}

function renderOverview(values=[],solution=null){
  const box=$('weekly-streams-visual');
  const data=!solution||solution.balance?null:(solution?.overview??balanceOverview(values,solution));
  box.hidden=!data;
  $('weekly-route').classList.toggle('visually-replaced',!!data);
  if(!data){$('weekly-balance-equations').replaceChildren();return;}
  drawOverview(data);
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

const topology = {
  bypass: {
    nodes: [['Divisor',150,127,108],['Tratamiento',326,127,126],['Mezclador',540,127,120]],
    links: [['F','M16 153H150',57,138],['D','M204 127V49H600V127',372,37],['T','M258 153H326',278,138],
      ['M','M452 153H540',487,138],['W','M389 178V257',403,235],['P','M660 153H744',706,138]]
  },
  recycle: {
    nodes: [['Mezclador',120,135,114],['Proceso',307,135,120],['Separador',512,135,120]],
    links: [['F','M16 160H120',49,146],['T','M234 160H307',252,146],['','M427 160H512',0,0],
      ['P','M632 160H744',680,146],['R','M572 135V50H177V135',359,38]]
  },
  purge: {
    nodes: [['Mezclador',120,135,114],['Proceso',307,135,120],['Separador',512,135,120]],
    links: [['F','M16 160H120',49,146],['T','M234 160H307',251,146],['','M427 160H512',0,0],
      ['P','M632 160H744',678,146],['G','M572 135V52',585,102],['V','M572 52H743',660,38],
      ['R','M572 52H177V135',345,38]], junction: [572,52]
  },
  absorption: {
    nodes: [['Absorbedor',311,85,138,137]],
    links: [['L₁','M113 106H311',164,88],['G₂','M113 199H311',164,182],
      ['G₃','M380 85V37H666',534,23],['L₄','M380 222V264H666',534,250]],
    inner: [['↓ L',344,139],['G ↑',387,176]]
  },
  'crystal-cool': {
    nodes: [['Cristalizador',273,102,211,92,'Enfriamiento']],
    links: [['A','M16 144H273',124,128],['M','M484 144H735',597,128],['C','M378 194V266',393,246]]
  },
  'crystal-evap': {
    nodes: [['Cristalizador',273,102,211,92,'Evaporación']],
    links: [['A','M16 144H273',124,128],['M','M484 144H735',597,128],['C','M378 194V266',393,246],
      ['E','M378 102V42H642',488,28]]
  }
};

function renderBalanceSheet(info) {
  const frame = $('weekly-balance-graphic');
  const table = $('weekly-port-table');
  frame.replaceChildren();
  table.replaceChildren();
  $('weekly-balance-detail').hidden = !info;
  $('weekly-route').hidden = !!info;
  if (!info) return;
  const diagram = topology[info.topology];
  const ns = 'http://www.w3.org/2000/svg';
  const add = (tag, attributes, label, parent = frame) => {
    const child = document.createElementNS(ns, tag);
    Object.entries(attributes).forEach(([key,value]) => child.setAttribute(key,value));
    if (label) child.textContent = label;
    parent.append(child);
    return child;
  };
  add('title',{},'Diagrama de '+activity.name);
  const defs = add('defs',{});
  const marker = add('marker',{id:'balance-arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:8,markerHeight:8,orient:'auto'},null,defs);
  add('path',{d:'M0 0L10 5L0 10Z',fill:'#73c9ec'},null,marker);
  for (const [key,path,x,y] of diagram.links) {
    add('path',{d:path,stroke:'#73c9ec','stroke-width':2.5,fill:'none','marker-end':'url(#balance-arrow)'});
    if (key) add('text',{x,y,class:'port-key'},key);
  }
  for (const [title,x,y,w,height=50,subtitle=''] of diagram.nodes) {
    add('rect',{x,y,width:w,height,rx:8,fill:'#102d3d',stroke:'#53869c','stroke-width':1.5});
    add('text',{x:x+w/2,y:height===50?y+31:y+29,'text-anchor':'middle'},title);
    if (subtitle) add('text',{x:x+w/2,y:y+55,'text-anchor':'middle',class:'port-subtitle'},subtitle);
  }
  if (diagram.junction) add('circle',{cx:diagram.junction[0],cy:diagram.junction[1],r:5,fill:'#73c9ec'});
  for(const [label,x,y] of diagram.inner||[])add('text',{x,y,class:'port-subtitle'},label);
  for (const { key, label, value, unit } of info.streams) {
    const row = item('tr'), keyCell = item('th',key);
    keyCell.scope = 'row';
    row.append(keyCell,item('td',label),item('td',format.format(value)+' '+unit));
    table.append(row);
  }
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
        name, text: kind + '. ' + detail + ' Usa la salida del bloque anterior como entrada.',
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

function diagramArrow(text = '↓') {
  const arrow = item('div', text);
  arrow.className = 'diagram-arrow';
  return arrow;
}

function renderBlocks(target, system) {
  const unit = system?.unit ?? (isQuinoa() ? 'kg/h' : 'kW');
  target.append(guideCard(isQuinoa() ? 'Alimentación de quinua' : 'Demanda sin integración', quantity(system?.input, unit), 'terminal'), diagramArrow());
  if (!isQuinoa()) {
    target.append(guideCard('Red de intercambiadores', 'Comparación de servicios externos entre los dos diseños.'),
      diagramArrow(), guideCard('Demanda tras integración', quantity(system?.output, unit), 'terminal'),
      guideCard('Ahorro respecto a la base', quantity(system?.diverted, unit), 'merma'));
    return;
  }
  const boundary = item('div');
  boundary.className = 'diagram-boundary' + (guideIndex === 0 ? ' is-emphasized' : '');
  boundary.append(item('h5','Límite del sistema · línea de proceso'));
  guideStages.forEach(([name, kind, , exit], i) => {
    const s = system?.stages[i];
    const row = item('div');
    row.className = 'diagram-stage' + (guideIndex === i + 1 ? ' current-stage' : '');
    const block = guideCard(name, kind);
    block.append(item('small','Hacia la etapa siguiente · ' + quantity(s?.outlet, unit)));
    row.append(block, guideCard(exit, '→ ' + quantity(s?.exit, unit), 'merma'));
    if (i > 0) boundary.append(diagramArrow());
    boundary.append(row);
  });
  target.append(boundary,diagramArrow(),guideCard('Producto final',quantity(system?.output, unit),'terminal'));
}

function renderDecision(target) {
  const quinoa = isQuinoa();
  const trial = quinoa ? guideFlow.moisture : guideFlow.recovery;
  const ok = quinoa ? trial <= 12 : trial >= 35;
  const rule = quinoa ? '¿Humedad medida ≤ 12 %?' : '¿Ahorro previsto ≥ 35 %?';
  target.append(guideCard('Inicio', quinoa ? 'Lote que sale del secador' : 'Propuesta de red de intercambio térmico', 'terminal'),
    diagramArrow(), guideCard(quinoa ? 'Inspeccionar humedad' : 'Comparar demanda base e integrada', fGuide(trial) + ' %', 'inspection'),
    diagramArrow(), guideCard(rule, 'Rombo · punto de decisión', 'decision'));
  const branches = item('div');
  branches.className = 'diagram-branches';
  branches.append(
    guideCard('Sí · continuar', quinoa ? 'El lote va a molienda.' : 'Evaluar la viabilidad del rediseño.', 'branch ' + (ok ? 'is-emphasized' : '')),
    guideCard('No · revisar', quinoa ? 'Reajustar secado y volver a medir.' : 'Revisar la red y volver a estimar el ahorro.', 'branch ' + (!ok ? 'is-emphasized' : ''))
  );
  target.append(branches,diagramArrow(quinoa ? '↺ La rama de revisión vuelve a inspección.' : '↺ La rama de revisión vuelve a la comparación.'));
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
      ? 'En los bloques ocurren las operaciones. Las flechas indican hacia dónde fluye el producto y qué mermas cruzan el límite. Sesión 01, pp. 30–33 y 40.'
      : 'Lee la demanda base, el efecto de integrar la red y la demanda restante. La diferencia entre ambas demandas es el ahorro. Sesión 01, p. 43.';
    renderBlocks(target,guideResult?.system);
  }
  if (guideView === 'flow') {
    const quinoa = isQuinoa();
    help.textContent = 'El rombo representa una condición. Mueve el control para ver la rama que se activa. Adaptación didáctica del flujograma de la Sesión 01, p. 38.';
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

function setSessionCharts(kind) {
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
  renderCycle(null);
  refreshGuide(null);
}

$('chart-apply').addEventListener('click', () => {
  if (activity.type !== 'humidifier') return;
  const chartValues=readAirPoint();
  if(!chartValues)return;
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
  plant?.resetPlant();
  activate(current);
});
$('weekly-fields').addEventListener('submit', event => event.preventDefault());
$('weekly-compare').addEventListener('change', ()=>calculate({keepChart:true}));

function fromHash() {
  const match = location.hash.match(/^#semana-(\d+)$/);
  return match && lessons[Number(match[1])-1] ? Number(match[1])-1 : null;
}
addEventListener('hashchange', () => {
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
activate(fromHash() ?? 0);
if (fromHash() !== null) requestAnimationFrame(() => $('semanas').scrollIntoView());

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
