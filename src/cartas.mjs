import { byId as $, format } from './dom.mjs';
import { humidity, friction } from './calculos.mjs';
const graph=$('weekly-graph'), ctx=graph.getContext('2d');
function drawChart(){
 const kind=$('weekly-chart').value, x=Number($('chart-x').value), y=Number($('chart-y').value);
 ctx.clearRect(0,0,640,340);ctx.fillStyle='#091521';ctx.fillRect(0,0,640,340);ctx.font='13px system-ui';
 const lx=62,ty=28,w=550,h=248;
 ctx.strokeStyle='#334e69';for(let i=0;i<=10;i++){ctx.beginPath();ctx.moveTo(lx+w*i/10,ty);ctx.lineTo(lx+w*i/10,ty+h);ctx.stroke();ctx.beginPath();ctx.moveTo(lx,ty+h*i/10);ctx.lineTo(lx+w,ty+h*i/10);ctx.stroke()}
 const X=t=>lx+w*t,Y=t=>ty+h*(1-t);
 function curve(fn,j=0,k=1){ctx.beginPath();for(let i=0;i<=120;i++){const t=j+(k-j)*i/120,v=fn(t);if(i)ctx.lineTo(X(t),Y(v));else ctx.moveTo(X(t),Y(v))}ctx.stroke()}
 const logF=f=>(Math.log10(f)-Math.log10(.008))/(Math.log10(.1)-Math.log10(.008));
 let px,py,result,label;
 ctx.strokeStyle='#69b9f9';ctx.fillStyle='#cbddec';
 if(kind==='moody'){
  const re=t=>10**(3+5*t);
  curve(t=>logF(64/re(t)),0,(Math.log10(2300)-3)/5);
  for(const e of [0,.0001,.001,.005,.01,.02,.05])curve(t=>logF(friction(re(t),e)),(Math.log10(4010)-3)/5);
  px=(Math.log10(x)-3)/5;const f=x>=1000&&x<=1e8&&y>=0&&y<=.05?friction(x,y):NaN;
  py=logF(f);label='Reynolds, escala logarítmica · 10³ a 10⁸';result=Number.isFinite(f)?'Factor de Darcy f = '+format.format(f):'Usa Re entre 1 000 y 100 000 000 y ε/D entre 0 y 0,05. La zona de transición queda sin curva.';
  ctx.fillText('f = 0,10',4,ty+5);ctx.fillText('0,008',15,ty+h);
 }else{
  for(let r=10;r<=100;r+=10)curve(t=>humidity(40*t,r)/50);
  px=x/40;const omega=x>=0&&x<=40&&y>=0&&y<=100?humidity(x,y):NaN;
  py=omega/50;label='Temperatura de bulbo seco · 0 a 40 °C';result=Number.isFinite(omega)?'ω = '+format.format(omega)+' g/kg de aire seco a 101,325 kPa':'Usa 0–40 °C y 0–100 % de humedad relativa.';
  ctx.fillText('ω = 50',10,ty+5);ctx.fillText('0',42,ty+h);
 }
 ctx.fillText(label,lx,310);
 if(px>=0&&px<=1&&py>=0&&py<=1){ctx.fillStyle='#ffb455';ctx.beginPath();ctx.arc(X(px),Y(py),6,0,2*Math.PI);ctx.fill()}
 $('chart-value').textContent=result;
}
function selectChart(){const m=$('weekly-chart').value==='moody';$('chart-label-x').textContent=m?'Número de Reynolds':'Bulbo seco (°C)';$('chart-label-y').textContent=m?'Rugosidad relativa ε/D':'Humedad relativa (%)';$('chart-x').value=m?100000:25;$('chart-y').value=m?.001:50;drawChart()}
$('weekly-chart').onchange=selectChart;$('chart-x').oninput=drawChart;$('chart-y').oninput=drawChart;selectChart();
