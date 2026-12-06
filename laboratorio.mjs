import { byId as $, format } from './src/dom.mjs';
import { scenarios as lessons } from './src/simuladores.mjs';
import { setChartCase } from './src/cartas.mjs';

const tabs = $('weekly-tabs');
const panel = $('weekly-work');
const fields = $('weekly-fields');
const result = $('weekly-result');
const available = lessons.flatMap((lesson, index) => lesson ? [index] : []);
const buttons = new Map();
const caseChoices = new Map();
const saved = new Map();
let current = 9, mode = 0, activity, inputs = [], plant;
let baseMetrics = new Map();
const item = (tag, text) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  return element;
};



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
  $('intro-step-math').textContent = step.formula || '';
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
  $('chart-apply').hidden = current !== 2;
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

function renderCycle(points) {
  const target = $('weekly-cycle');
  target.hidden = !points;
  if (!points) {
    $('cycle-plot').replaceChildren();
    return;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const draw = (tag, attrs, label) => {
    const element = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    if (label) element.textContent = label;
    return element;
  };
  const pMax = points[1][1], pMin = points[0][1];
  const hMin = points[2][0], hMax = points[1][0], dh = (hMax - hMin) * .15;
  const x = h => 72 + 515 * (h - hMin + dh) / (hMax - hMin + 2 * dh);
  const dlog = Math.log(pMax) - Math.log(pMin);
  const y = p => 218 - (Math.log(p) - Math.log(pMin)) / dlog * 165;
  const children = [draw('title', {}, 'Ciclo de refrigeración: presión absoluta y entalpía'),
    draw('path', {d:'M72 27V244H587', stroke:'#839bb2', fill:'none'}),
    draw('text', {x:78,y:19}, 'Presión absoluta · bar (log)'),
    draw('text', {x:409,y:282}, 'Entalpía · kJ/kg')];
  for (const pressure of [pMin, pMax]) {
    children.push(draw('path', {d:'M72 '+y(pressure)+'H587',stroke:'#365069', 'stroke-dasharray': '5 5'}),
      draw('text', {x:12,y:y(pressure)+4}, format.format(pressure)));
  }
  for (const h of [hMin, points[0][0], hMax]) {
    children.push(draw('path', {d:'M'+x(h)+' 30V244',stroke:'#365069','stroke-dasharray':'5 5'}),
      draw('text', {x:x(h),y:263,'text-anchor':'middle'}, format.format(h)));
  }
  const colors = ['#ffc379', '#ff9a7e', '#9baeff', '#58e3d3'];
  points.forEach(([h, p], i) => {
    const [hn, pn] = points[(i + 1) % points.length];
    const sx=x(h), sy=y(p), ex=x(hn), ey=y(pn);
    const theta=Math.atan2(ey-sy, ex-sx), mx=(sx+ex)/2, my=(sy+ey)/2;
    children.push(draw('line', {x1:sx,y1:sy,x2:ex,y2:ey,stroke:colors[i],'stroke-width':4}),
      draw('path', {d:'M'+(mx-9*Math.cos(theta-.55))+' '+(my-9*Math.sin(theta-.55))+'L'+mx+' '+my+'L'+(mx-9*Math.cos(theta+.55))+' '+(my-9*Math.sin(theta+.55)), fill:'none',stroke:colors[i],'stroke-width':3}));
  });
  points.forEach(([h,p], i) => {
    const node = draw('circle',{cx:x(h),cy:y(p),r:6,fill:'#efffff'});
    node.append(draw('title',{},'Estado '+(i+1)+': '+format.format(h)+' kJ/kg, '+format.format(p)+' bar'));
    children.push(node,draw('text',{x:x(h)+9,y:y(p)-10},String(i+1)));
  });
  $('cycle-plot').replaceChildren(...children);
}

function calculate() {
  const values = inputs.map(input => input.valueAsNumber);
  for (const [i, value] of values.entries()) {
    const { label, min, max } = activity.inputs[i];
    if (!Number.isFinite(value) || value < min || value > max) {
      return error('Revisa «'+label+'». Usa un valor entre '+format.format(min)+(Number.isFinite(max)?' y '+format.format(max):' o mayor')+'.');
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
  refreshGuide(solution);
  renderCycle(solution.cycle);
  setChartCase(activity.chart, { point:solution.chartPoint, airChart:solution.airChart });
  plant?.setFlowSpeed(values[0] / activity.inputs[0].value);
  saved.set(current+':'+mode, values);
}

function error(message) {
  result.classList.add('input-error');
  result.textContent = message;
  $('weekly-steps').replaceChildren();
  renderRoute();
  renderBalanceSheet(null);
  renderCycle(null);
  refreshGuide(null);
}

$('chart-apply').addEventListener('click', () => {
  if (current !== 2) return;
  const chartValues = [$('chart-x'),$('chart-y'),$('chart-pressure')].map(control => control.value);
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
  $('weekly-name').textContent = activity.name;
  $('weekly-brief').textContent = activity.brief;
  const [walkthrough, goal] = activity.instructions ?? howTo[activity.type] ?? ['Inspecciona el equipo principal y sus corrientes.','Calcula los resultados del balance con los datos indicados.'];
  $('weekly-problem').textContent = activity.brief + ' ' + goal + ' Usa como punto de partida los valores de la tabla.';
  $('weekly-controls').textContent = 'Pulsa Iniciar flujo, gira la maqueta y selecciona una unidad para inspeccionarla. ' + walkthrough;
  $('weekly-experiment').textContent = 'Cambia una entrada a la vez, sigue el diagrama y compara con el caso inicial usando Restablecer.';
  $('weekly-formula').textContent = activity.formula;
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
  activate(current);
});
$('weekly-fields').addEventListener('submit', event => event.preventDefault());
$('weekly-compare').addEventListener('change', calculate);

function fromHash() {
  const match = location.hash.match(/^#semana-(\d+)$/);
  return match && lessons[Number(match[1])-1] ? Number(match[1])-1 : null;
}
addEventListener('hashchange', () => {
  const index = fromHash();
  if (index !== null) activate(index);
});
$('count').textContent = available.length;
activate(fromHash() ?? 0);
if (fromHash() !== null) requestAnimationFrame(() => $('semanas').scrollIntoView());

import('./src/maquetas.mjs').then(module => {
  plant = module;
  plant.updatePlant(activity);
  calculate();
}).catch(() => {
  $('weekly-view').textContent = 'La vista 3D requiere WebGL y acceso a Three.js. Puedes practicar con el esquema y los cálculos.';
  $('weekly-run').disabled = true;
  $('weekly-camera').disabled = true;
  $('weekly-equipment').disabled = true;
});
