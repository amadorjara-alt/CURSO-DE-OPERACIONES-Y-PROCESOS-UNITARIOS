import { byId as $, format } from './dom.mjs?v=20261206-5';
import { friction, humidity, saturationPressure, humidityRatio, vaporPressure,
  wetBulbHumidity, moistAirState, seaLevelPressure } from './calculos.mjs?v=20261206-5';

const canvas = $('weekly-graph');
const ctx = canvas.getContext('2d');
const xInput = $('chart-x');
const yInput = $('chart-y');
const pressureInput = $('chart-pressure');
const W = 900, H = 520;
const bounds = { left:86, right:820, top:38, bottom:450 };
const omegaTop = .075;
const palette = { bg:'#091925',grid:'#203b50',axes:'#8ba9bf',text:'#d7ebfa',cyan:'#50e3d2',warm:'#ffbd75',
  humidity:'#5a9ee6',wet:'#7ed8a2',volume:'#b59eed',absolute:'#f299ca',highlight:'#f6c97e' };
let kind = 'moody', synced = [], segments = null, plot = null;
const fmt = new Intl.NumberFormat('es-PE',{maximumFractionDigits:2});
const lerp = (value, a, b, c, d) => c + (value-a)/(b-a)*(d-c);

function label(text,x,y,color=palette.text,align='left') {
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text,x,y);
}
function line(x1,y1,x2,y2,color=palette.grid,width=1,dash=[]) {
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);
  ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);
}
function clip() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);
  ctx.clip();
}
function drawCurve(a,b,fn,color,width=1.25,dash=[],labelText='') {
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);
  let continuing=false,last=null;
  for(let i=0;i<=220;i++){
    const [x,y]=fn(a+(b-a)*i/220);
    if(!Number.isFinite(x)||!Number.isFinite(y)) {continuing=false;continue;}
    if(continuing)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    continuing=true;
    if(y>bounds.top+9&&y<bounds.bottom-9&&x<bounds.right-30)last=[x,y];
  }
  ctx.stroke();ctx.setLineDash([]);
  if(labelText&&last)label(labelText,last[0]+3,last[1]-4,color);
}
function base() {
  ctx.fillStyle=palette.bg;
  ctx.fillRect(0,0,W,H);
}
function axis() {
  ctx.strokeStyle=palette.axes;
  ctx.lineWidth=1.1;
  ctx.strokeRect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);
}
function dot(x,y,title,color) {
  ctx.beginPath();ctx.fillStyle=color;ctx.strokeStyle=palette.bg;ctx.lineWidth=2.5;
  ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke();
  label(title,x+(x>bounds.right-30?-10:10),y-10,color,x>bounds.right-30?'right':'left');
}
function values(rows) {
  const list=$('chart-properties');
  list.replaceChildren(...rows.map(([term,value])=>{
    const box=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=term;dd.textContent=value;box.append(dt,dd);return box;
  }));
}

function drawMoody() {
  plot=null;
  const x = re=>lerp(Math.log10(re),3,8,bounds.left,bounds.right);
  const y = f=>lerp(Math.log10(f),Math.log10(.008),Math.log10(.12),bounds.bottom,bounds.top);
  base();
  ctx.fillStyle='#4d3d32';ctx.fillRect(x(2300),bounds.top,x(4000)-x(2300),bounds.bottom-bounds.top);
  for(let power=3;power<=8;power++){
    const decade=10**power;
    line(x(decade),bounds.top,x(decade),bounds.bottom,palette.axes);
    label('10'+['³','⁴','⁵','⁶','⁷','⁸'][power-3],x(decade),bounds.bottom+20,palette.text,'center');
    if(power<8)for(const digit of [2,3,4,5,6,7,8,9])line(x(digit*decade),bounds.top,x(digit*decade),bounds.bottom);
  }
  for(const f of [.008,.01,.015,.02,.03,.04,.06,.08,.1,.12]){
    line(bounds.left,y(f),bounds.right,y(f));
    label(fmt.format(f),bounds.left-9,y(f)+4,palette.text,'right');
  }
  label('Factor de fricción de Darcy',bounds.left,23);
  label('Número de Reynolds · escala logarítmica',W/2,496,palette.text,'center');
  label('Transición',x(3100),bounds.top+18,palette.highlight,'center');
  const re=xInput.valueAsNumber, ratio=yInput.valueAsNumber;
  const valid=Number.isFinite(re)&&re>0&&ratio>=0&&ratio<=.05;
  const factor=valid?friction(re,ratio):NaN;
  clip();
  drawCurve(3,Math.log10(2300),ex=>[x(10**ex),y(64/(10**ex))],palette.wet,2);
  for(const r of [0,.0001,.0005,.001,.002,.005,.01,.02,.03,.05]){
    drawCurve(Math.log10(4000),8,ex=>[x(10**ex),y(friction(10**ex,r))],palette.humidity);
    label(format.format(r),bounds.right-6,y(friction(1e8,r))-3,palette.humidity,'right');
  }
  if(valid&&re>=4000)drawCurve(Math.log10(4000),8,ex=>[x(10**ex),y(friction(10**ex,ratio))],palette.warm,2.4);
  if(Number.isFinite(factor)&&re>=1e3&&re<=1e8&&factor>=.008&&factor<=.12){
    line(x(re),bounds.bottom,x(re),y(factor),palette.highlight,1,[5,5]);
    line(bounds.left,y(factor),x(re),y(factor),palette.highlight,1,[5,5]);
    dot(x(re),y(factor),'Punto',palette.warm);
  }
  ctx.restore();axis();
  $('chart-value').textContent=!valid?'Ingresa Re positivo y una rugosidad relativa entre 0 y 0,05.'
    :!Number.isFinite(factor)?'Zona de transición. El modelo deja el factor sin asignar.'
    : re<1e3||re>1e8||factor<.008||factor>.12?'El punto está fuera del intervalo visible de la carta. Se muestra el cálculo.'
    :re<2300?'Régimen laminar. Lee la línea f = 64/Re.':'Régimen turbulento. La línea resaltada corresponde a la rugosidad ingresada.';
  values(valid?[['Reynolds',format.format(re)],['ε/D',format.format(ratio)],['Factor de Darcy',Number.isFinite(factor)?format.format(factor):'—']]:[]);
}

export function readAirPoint(){
  const t=xInput.valueAsNumber,rh=yInput.valueAsNumber,p=pressureInput.valueAsNumber;
  return kind==='air'&&t>=0&&t<=60&&rh>=0&&rh<=100&&p>=70&&p<=110 ? [t,rh,p] : null;
}

function drawPsychrometric() {
  $('chart-apply').disabled=!readAirPoint();
  const pressure=pressureInput.valueAsNumber;
  const x=t=>lerp(t,0,60,bounds.left,bounds.right);
  const y=w=>lerp(w,0,omegaTop,bounds.bottom,bounds.top);
  base();axis();
  plot=null;
  if(!Number.isFinite(pressure)||pressure<70||pressure>110){
    values([]);$('chart-value').textContent='Ingresa una presión absoluta de 70 a 110 kPa.';return;
  }
  const saturated=t=>humidityRatio(saturationPressure(t),pressure);
  const inside=(t,w)=>w>=0&&w<=saturated(t)+1e-8&&w<=omegaTop ? [x(t),y(w)]:[NaN,NaN];
  plot={ x,y,pressure };
  for(let t=0;t<=60;t+=5){
    line(x(t),bounds.top,x(t),bounds.bottom);
    label(String(t),x(t),bounds.bottom+20,palette.text,'center');
  }
  for(let g=0;g<=75;g+=5){
    line(bounds.left,y(g/1000),bounds.right,y(g/1000));
    label(String(g),bounds.right+9,y(g/1000)+4);
  }
  label('Razón de humedad · g/kg aire seco',bounds.right,23,palette.text,'right');
  label('Temperatura de bulbo seco · °C',W/2,497,palette.text,'center');
  label(fmt.format(pressure)+' kPa',bounds.left,23,palette.cyan);
  clip();
  for(let rh=10;rh<=100;rh+=10){
    const w=t=>humidity(t,rh,pressure)/1000, color=rh===100?palette.cyan:palette.humidity;
    drawCurve(0,60,t=>inside(t,w(t)),color,rh===100?2.7:1.2,[],rh+' %');
  }
  if($('chart-layer-h').checked)for(let h=20;h<=220;h+=20){
    drawCurve(0,60,t=>inside(t,(h-1.006*t)/(2501+1.86*t)),palette.warm,1.1,[5,4],String(h));
  }
  if($('chart-layer-wet').checked)for(let wet=0;wet<=45;wet+=5){
    drawCurve(wet,60,t=>inside(t,wetBulbHumidity(t,wet,pressure)),palette.wet,1.05,[3,3],wet+' °C');
  }
  if($('chart-layer-v').checked){
    for(let volume=.7;volume<=1.48;volume+=.05){
      drawCurve(0,60,t=>inside(t,(volume*pressure/(.287042*(t+273.15))-1)/1.607858),palette.volume,1,[2,4],fmt.format(volume));
    }
  }
  if($('chart-layer-abs').checked){
    for(const grams of [5,10,15,20,30,40,50,60]){
      drawCurve(0,60,t=>{
        const partial=(grams/1000)*.461523*(t+273.15);
        return inside(t,humidityRatio(partial,pressure));
      },palette.absolute,1.2,[7,3],grams+' g/m³');
    }
  }
  const chartPoints=synced.flatMap(p=>{
    try { return [{...moistAirState(p.t,p.omega,pressure),label:p.label}]; } catch { return []; }
  });
  const routes=segments??(chartPoints.length===2?[[0,1]]:[]);
  for(const [i,j] of routes){
    const a=chartPoints[i],b=chartPoints[j];
    if(!a||!b)continue;
    line(x(a.t),y(a.omega),x(b.t),y(b.omega),palette.cyan,2.5,[8,4]);
    const theta=Math.atan2(y(b.omega)-y(a.omega),x(b.t)-x(a.t)), mx=(x(a.t)+x(b.t))/2,my=(y(a.omega)+y(b.omega))/2;
    for(const offset of [-.55,.55])line(mx-11*Math.cos(theta+offset),my-11*Math.sin(theta+offset),mx,my,palette.cyan,2.5);
  }
  for(const p of chartPoints)dot(x(p.t),y(p.omega),p.label,palette.cyan);
  const t=xInput.valueAsNumber, rh=yInput.valueAsNumber;
  const valid=!!readAirPoint();
  if(valid){
    const omega=humidity(t,rh,pressure)/1000;
    const state=moistAirState(t,omega,pressure);
    if($('chart-layer-h').checked){
      drawCurve(0,60,temp=>inside(temp,(state.h-1.006*temp)/(2501+1.86*temp)),palette.highlight,2.3,[7,4]);
      if(omega<=omegaTop)label('h = '+fmt.format(state.h)+' kJ/kg',x(t),Math.max(bounds.top+17,y(omega)-26),palette.highlight,t>39?'right':'left');
    }
    if(omega<=omegaTop){
      line(bounds.left,y(omega),x(t),y(omega),palette.highlight,1,[4,4]);
      line(x(t),y(omega),x(t),bounds.bottom,palette.highlight,1,[4,4]);
      const nearDew=state.dew!==null&&state.dew>=0&&x(t)-x(state.dew)<64;
      if(state.dew!==null&&state.dew>=0&&!nearDew)dot(x(state.dew),y(omega),'Rocío',palette.cyan);
      dot(x(t),y(omega),rh===100?'Saturación':'Lectura',palette.warm);
    }
    $('chart-value').textContent=omega>omegaTop?'El estado está por encima de la escala de humedad visible. Las propiedades calculadas aparecen abajo.':
      chartPoints.length===3?(chartPoints[2].label==='M'?'A y B se mezclan en M. El punto dorado es tu lectura independiente.':'El aire se enfría de A a R y después pierde humedad hasta B.') :
      chartPoints.length===2?'A → B muestra el cambio del aire en el ejercicio. El punto dorado es tu lectura independiente.':
        'Proyecta el punto al eje horizontal para leer el bulbo seco y al eje derecho para leer la razón de humedad.';
    values([
      ['Bulbo seco',fmt.format(state.t)+' °C'],
      ['Bulbo húmedo',fmt.format(state.wet)+' °C'],
      ['Punto de rocío',state.dew===null?'—':fmt.format(state.dew)+' °C'],
      ['Humedad relativa',fmt.format(state.relative)+' %'],
      ['Humedad absoluta (masa de vapor por volumen)',fmt.format(state.absoluteHumidity*1000)+' g/m³ de aire húmedo'],
      ['Razón de humedad ω',fmt.format(omega*1000)+' g/kg de aire seco'],
      ['Humedad específica q',fmt.format(state.specificHumidity*1000)+' g/kg de aire húmedo'],
      ['Razón de humedad a saturación',fmt.format(state.omegaSat*1000)+' g/kg de aire seco'],
      ['Grado de saturación ω/ωsat',fmt.format(state.saturation*100)+' %'],
      ['Presión atmosférica absoluta',fmt.format(state.pressure)+' kPa'],
      ['Presión parcial de vapor',format.format(state.pv)+' kPa'],
      ['Presión de vapor a saturación',format.format(state.ps)+' kPa'],
      ['Presión parcial del aire seco',fmt.format(state.dryPressure)+' kPa'],
      ['Déficit de presión de vapor',format.format(state.vaporDeficit)+' kPa'],
      ['Entalpía',fmt.format(state.h)+' kJ/kg de aire seco'],
      ['Volumen específico',format.format(state.v)+' m³/kg de aire seco'],
      ['Densidad del aire húmedo',format.format(state.moistDensity)+' kg/m³'],
      ...chartPoints.map(p=>['Estado '+p.label,fmt.format(p.t)+' °C · ω '+fmt.format(p.omega*1000)+' g/kg · h '+fmt.format(p.h)+' kJ/kg'])
    ]);
  }else{
    $('chart-value').textContent='Usa una temperatura de 0 a 60 °C y una humedad relativa de 0 a 100 %.';
    values([]);
  }
  ctx.restore();axis();
}

function redraw(){
  if(!ctx||!kind)return;
  if(kind==='moody')drawMoody();else drawPsychrometric();
}

export function setChartCase(mode,{ point, airChart } = {}) {
  if(!mode){
    kind=null;
    plot=null;
    synced=[];
    segments=null;
    return;
  }
  kind=mode;
  const moody=mode==='moody';
  $('chart-air-controls').hidden=moody;
  $('chart-label-x').textContent=moody?'Número de Reynolds':'Bulbo seco (°C)';
  $('chart-label-y').textContent=moody?'Rugosidad relativa ε/D':'Humedad relativa (%)';
  xInput.min = moody ? '1' : '0';
  yInput.min = '0';
  yInput.max = moody ? '.05' : '100';
  if(moody)xInput.removeAttribute('max');else xInput.max='60';
  if(moody){
    synced=[];segments=null;
    const [x,y]=point ?? [100000,.001];
    xInput.value=x;
    yInput.value=y;
  }else{
    const pressure=airChart?.pressure??seaLevelPressure;
    synced=airChart?.points??[];
    segments=airChart?.segments??null;
    pressureInput.value=pressure;
    const first=synced[0];
    xInput.value=first?.t??25;
    yInput.value=first?Math.min(100, vaporPressure(first.omega,pressure)/saturationPressure(first.t)*100):50;
  }
  redraw();
}

// Al editar la presión manualmente se desvincula el recorrido del ejercicio.
[xInput,yInput,$('chart-layer-h'),$('chart-layer-wet'),$('chart-layer-v'),$('chart-layer-abs')].forEach(node=>node.addEventListener('input',redraw));
pressureInput.addEventListener('input',()=>{
  synced=[];
  segments=null;
  redraw();
});

export function clearChart(){
  synced=[];
  segments=null;
  plot=null;
  xInput.value='';
  yInput.value='';
  redraw();
  $('chart-value').textContent='Corrige los datos del ejercicio o ingresa otra lectura en la carta.';
  $('chart-apply').disabled=true;
}

canvas.addEventListener('click',event=>{
  if(!plot||kind!=='air')return;
  const rect=canvas.getBoundingClientRect(), px=(event.clientX-rect.left)*W/rect.width, py=(event.clientY-rect.top)*H/rect.height;
  if(px<bounds.left||px>bounds.right||py<bounds.top||py>bounds.bottom)return;
  const t=lerp(px,bounds.left,bounds.right,0,60), omega=lerp(py,bounds.bottom,bounds.top,0,omegaTop);
  const rh=vaporPressure(omega,plot.pressure)/saturationPressure(t)*100;
  if(rh>100.05){
    yInput.value='';
    redraw();
    $('chart-value').textContent='Ese punto queda sobre la curva de saturación. Selecciona un punto por debajo de ella.';
    return;
  }
  xInput.value=t.toFixed(2);
  yInput.value=Math.min(100,rh).toFixed(2);
  redraw();
});
