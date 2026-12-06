import { byId as $, format } from './src/dom.mjs';
import { lessons } from './src/simuladores.mjs';
import './src/cartas.mjs';

const tabs = $('weekly-tabs');
const panel = $('weekly-work');
const fields = $('weekly-fields');
const result = $('weekly-result');
const chartSelect = $('weekly-chart');
const available = lessons.flatMap((lesson, index) => lesson ? [index] : []);
const buttons = new Map();
const caseChoices = new Map();
const saved = new Map();
let current = 9, mode = 0, activity, inputs = [], plant;
const item = (tag, text) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  return element;
};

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

function selectChart(kind, values) {
  if (!kind) return;
  if (chartSelect.value !== kind) {
    chartSelect.value = kind;
    chartSelect.dispatchEvent(new Event('change'));
  }
  if (!values) return;
  $('chart-x').value = values[0];
  $('chart-y').value = values[1];
  $('chart-x').dispatchEvent(new Event('input'));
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
    metric.append(item('span', label), item('b', format.format(value)+(unit==='—'?'':' '+unit)));
    return metric;
  }));
  $('weekly-steps').replaceChildren(...solution.steps.map(step => item('li', step)));
  renderRoute(solution.streams);
  renderCycle(solution.cycle);
  selectChart(activity.chart, solution.chartPoint ?? (current === 2 ? values : undefined));
  plant?.setFlowSpeed(values[0] / activity.inputs[0].value);
  saved.set(current+':'+mode, values);
}

function error(message) {
  result.classList.add('input-error');
  result.textContent = message;
  $('weekly-steps').replaceChildren();
  renderRoute();
  renderCycle(null);
}

function activate(index, { focus = false, writeUrl = false } = {}) {
  if (!lessons[index]) return;
  current = index;
  const lesson = lessons[index];
  const cases = lesson.cases;
  mode = cases ? (caseChoices.get(index) ?? 0) : 0;
  if (cases) {
    $('s10-select').replaceChildren(...cases.map(({name}, i) => new Option(name, i)));
    $('s10-select').value = mode;
  }
  activity = cases ? cases[mode] : lesson;
  for (const [i, button] of buttons) {
    button.setAttribute('aria-selected', String(i === index));
    button.tabIndex = i === index ? 0 : -1;
  }
  panel.setAttribute('aria-labelledby','tab-semana-'+(index+1));
  $('s10-case').hidden = !cases;
  $('weekly-title').textContent = lesson.topic;
  $('weekly-name').textContent = activity.name;
  $('weekly-brief').textContent = activity.brief;
  $('weekly-formula').textContent = activity.formula;
  $('weekly-note').textContent = activity.source || (activity.provisional
    ? 'Práctica provisional. La sesión oficial de Semana 1 está pendiente de cotejo.'
    : 'Caso de práctica del tema S'+String(index+1).padStart(2,'0')+'. Datos didácticos.');
  $('weekly-check').textContent = activity.check;
  const initial = saved.get(index+':'+mode);
  inputs = activity.inputs.map((spec, i) => {
    const label = item('label');
    label.append(item('span', spec.label+' ('+spec.unit+')'));
    const input = item('input');
    input.type = 'number';
    input.step = spec.step;
    input.min = spec.min;
    if (Number.isFinite(spec.max)) input.max = spec.max;
    input.value = initial?.[i] ?? spec.value;
    input.addEventListener('input', calculate);
    label.append(input);
    return input;
  });
  fields.replaceChildren(...inputs.map(input => input.parentElement));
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
  $('weekly-equipment').disabled = true;
});
