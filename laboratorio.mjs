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
