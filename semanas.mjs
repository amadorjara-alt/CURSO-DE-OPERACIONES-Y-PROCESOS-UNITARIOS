
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const data=[["Introducción a los procesos","Tanque","Volumen|m³|4","Caudal|m³/h|2","Tiempo de residencia|h","V / Q","a/b"],["Combustibles y eficiencia","Caldera","Consumo|kg/h|80","PCI|MJ/kg|42","Potencia térmica del combustible|kW","ṁ · PCI / 3,6","a*b/3.6"],["Vapor y humedad","Humidificador","Temperatura seca|°C|25","Humedad relativa|%|50","Razón de humedad|g/kg aire seco","622 · pv / (101,325 − pv)","humidity(a,b)"],["Balance de masa","Mezclador","Entrada A|kg/h|120","Entrada B|kg/h|80","Salida total|kg/h","ṁA + ṁB","a+b"],["Balance con reacción","Reactor","Reactivo A|mol/s|10","Conversión de A|%|75","Consumo de A|mol/s","ṅA · X","a*b/100"],["Balance de energía","Calentador","Agua|kg/s|2","Aumento de temperatura|K|20","Calor sensible|kW","ṁ · 4,18 · ΔT","a*4.18*b"],["Balances combinados","Evaporador","Agua evaporada|kg/h|500","Calor latente|kJ/kg|2257","Carga de evaporación|kW","ṁevap · λ / 3600","a*b/3600"],["Integración de balances","Separador","Alimentación|kg/h|200","Fracción a producto|%|60","Producto|kg/h","ṁF · fracción","a*b/100"],["Transporte de fluidos","Tramo de tubería","Reynolds|—|100000","Rugosidad relativa|—|0.001","Factor de Darcy|—","64/Re o aproximación de Haaland","friction(a,b)"],["Impulsión y compresión","Bomba centrífuga","Caudal de agua|m³/h|50","Altura manométrica|m|23","Potencia en el eje (η=0,72)|kW","ρgQH / η","1000*9.81*(a/3600)*b/(1000*.72)"],["Transferencia de calor","Intercambiador","Coeficiente global|W/(m²·K)|450","Diferencia media logarítmica|K|25","Carga por unidad de área|kW/m²","U · ΔTml","a*b/1000"],["Procesos con aire","Secador","Aire seco|kg/s|2","Aumento de razón de humedad|g/kg aire seco|6","Agua retirada|kg/h","ṁas · Δω · 3,6","a*b*3.6"],["Separación y recuperación","Columna","Soluto en alimentación|kg/h|60","Recuperación|%|90","Soluto recuperado|kg/h","ṁsoluto · recuperación","a*b/100"],["Refrigeración y climatización","Evaporador frigorífico","Efecto frigorífico específico|kJ/kg|140","Trabajo específico|kJ/kg|40","COP frigorífico|—","(h₁ − h₄) / (h₂ − h₁)","a/b"]];
const calc=[(a,b)=>a/b,(a,b)=>a*b/3.6,(a,b)=>humidity(a,b),(a,b)=>a+b,(a,b)=>a*b/100,(a,b)=>a*4.18*b,(a,b)=>a*b/3600,(a,b)=>a*b/100,(a,b)=>friction(a,b),(a,b)=>1000*9.81*(a/3600)*b/(1000*.72),(a,b)=>a*b/1000,(a,b)=>a*b*3.6,(a,b)=>a*b/100,(a,b)=>a/b];
const $=id=>document.getElementById(id);
const format=new Intl.NumberFormat('es-PE',{maximumFractionDigits:5});
const humidity=(t,r)=>{const p=r/100*.61078*Math.exp(17.2694*t/(t+237.3));return 622*p/(101.325-p)};
const friction=(re,e)=>re<2300?64/re:re<4000?NaN:1/(-1.8*Math.log10((e/3.7)**1.11+6.9/re))**2;
const max=[Infinity,Infinity,100,Infinity,100,Infinity,Infinity,100,.05,Infinity,Infinity,Infinity,100,Infinity];
const titles=['Alimentación','Equipo de proceso','Salida'];
let scenario=0;
let week=0, running=false, renderer, scene, camera, controls, flow, parts=[], active=1, last=0, phase=0;
const colors=[0x43d9c7,0xffb455,0x76a8ff,0x70dfaa,0xee93ba];
function inspect(i){
 active=i;$('weekly-equipment').selectedIndex=i;
 $('weekly-detail').textContent=[ 'Aquí se definen las condiciones de entrada.', 'Modelo conceptual de '+data[week][1]+'. Cambia las variables y observa el resultado del balance.', 'La corriente de salida se interpreta según el modelo de esta semana.'][i];
 parts.forEach((p,j)=>p.material.emissive.setHex(i===j?0x284358:0));
}
function sceneFor(){
 for(const item of [...scene.children])if(!item.isLight){scene.remove(item);item.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
 scene.add(new T.GridHelper(15,15,0x334e69,0x203044));
 const mesh=(g,c,x,y,z)=>{const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,metalness:.5,roughness:.35}));m.position.set(x,y,z);scene.add(m);return m};
 const pipe=mesh(new T.CylinderGeometry(.12,.12,8,20),0x8297aa,0,.95,0);pipe.rotation.z=Math.PI/2;
 const type=week===8?new T.CylinderGeometry(.32,.32,3,32):week===9?(scenario===1?new T.CylinderGeometry(.75,.75,.45,32):scenario===2?new T.BoxGeometry(2,1.1,1):new T.TorusGeometry(.58,.24,20,36)):[1,4,6,12].includes(week)?new T.CylinderGeometry(.72,.72,2.3,32):new T.BoxGeometry(1.65,1.75,1.25);
 parts=[mesh(new T.CylinderGeometry(.5,.5,1.6,24),0x8297aa,-3.4,.85,0),mesh(type,colors[week%colors.length],0,week===8?.95:1.18,0),mesh(new T.CylinderGeometry(.5,.5,1.6,24),0x8297aa,3.4,.85,0)];
 if(week===8)parts[1].rotation.z=Math.PI/2;
 flow=mesh(new T.SphereGeometry(.13,16,12),0x8efcff,-4,1.15,0);
 inspect(active);
}
try{
 renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 $('weekly-view').append(renderer.domElement);
 scene=new T.Scene();scene.background=new T.Color(0x091521);
 camera=new T.PerspectiveCamera(45,1,.1,100);camera.position.set(7,5,8);
 controls=new OrbitControls(camera,renderer.domElement);controls.target.y=.7;controls.update();
 scene.add(new T.HemisphereLight(0xffffff,0x355071,2));
 const light=new T.DirectionalLight(0xd6efff,3);light.position.set(3,8,4);scene.add(light);
 new ResizeObserver(()=>{const w=$('weekly-view').clientWidth;if(!w)return;renderer.setSize(w,320);camera.aspect=w/320;camera.updateProjectionMatrix()}).observe($('weekly-view'));
 renderer.domElement.addEventListener('click',e=>{const r=renderer.domElement.getBoundingClientRect(), ray=new T.Raycaster();ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);const hit=ray.intersectObjects(parts)[0];if(hit)inspect(parts.indexOf(hit.object))});
 renderer.setAnimationLoop(t=>{if(running&&flow){phase=(phase+Math.min(.05,(t-last)/1000)*1.7)%8;flow.position.x=phase-4}last=t;renderer.render(scene,camera)});
}catch(e){$('weekly-view').textContent='Vista 3D no disponible en este navegador.'}
data.forEach((d,i)=>$('weekly-select').add(new Option('Semana '+(i+1)+' · '+d[0],i)));
titles.forEach((t,i)=>$('weekly-equipment').add(new Option(t,i)));
$('weekly-equipment').onchange=e=>inspect(e.target.selectedIndex);
$('weekly-run').onclick=e=>{running=!running;e.target.setAttribute('aria-pressed',running);e.target.textContent=running?'Pausar flujo':'Iniciar flujo'};
function calculate(){
 const a=$('weekly-a').valueAsNumber,b=$('weekly-b').valueAsNumber;
 const valid=Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b>=0&&b<=max[week]&&(week!==2||a<=60);
 if(week===9){
 const steps=$('weekly-steps');steps.replaceChildren();
 if(!valid||a<=0||b<=0){$('weekly-result').textContent='Ingresa dos valores positivos.';return}
 const f=format.format.bind(format);
 let list, result;
 if(scenario===0){
  const ph=1000*9.81*a/3600*b/1000,shaft=ph/.72;
  list=['Convierte Q a m³/s: '+f(a/3600)+'.','Calcula P hidráulica = ρgQH: '+f(ph)+' kW.','Divide por η = 0,72: '+f(shaft)+' kW.','Multiplica por el factor de servicio 1,15: '+f(shaft*1.15)+' kW. Para el caso base la diapositiva selecciona 5,5 kW.'];
  result=shaft;
 }else if(scenario===1){
  const pd=.5*1.2*8**2, pt=b+pd, power=a/3600*pt/1000;
  result=power/.68;
  list=['Convierte el caudal: '+f(a/3600)+' m³/s.','Calcula la presión dinámica con ρ = 1,2 kg/m³ y v = 8 m/s: '+f(pd)+' Pa.','Suma la presión estática y la dinámica: '+f(pt)+' Pa.','Calcula Q · ΔPt, divide por 0,68 y multiplica por 1,20 para dimensionar el motor: '+f(result*1.2)+' kW. Para el caso base la diapositiva selecciona 1,5 kW.'];
 }else{
  const mass=a/3600*1.2,n=1.3, gas=287,t=293;
  const power=mass*n/(n-1)*gas*t*(b**((n-1)/n)-1)/1000;
  result=power/.85;
  list=['Convierte el caudal normal con la densidad usada en la diapositiva: '+f(mass)+' kg/s.','Usa la relación de presiones absolutas y T₁ = 293 K.','Evalúa el modelo politrópico con n = 1,30 y R = 287 J/(kg·K): '+f(power)+' kW.','Divide por ηm = 0,85. La diapositiva reporta 22 kW para el caso base. Ese valor difiere del resultado al sustituir los datos indicados en el modelo.'];
 }
 for(const line of list){const li=document.createElement('li');li.textContent=line;steps.append(li)}
 $('weekly-result').textContent='Potencia en el eje · '+f(result)+' kW';return;
 }
 const value=valid?calc[week](a,b):NaN;
 const [label,unit]=data[week][4].split('|');
 $('weekly-result').textContent=Number.isFinite(value)?label+' · '+format.format(value)+' '+unit:week===8&&valid&&a>=2300&&a<4000?'Zona de transición: el modelo no asigna un factor único.':'Comprueba los valores y sus límites.';
}
function loadWeek(){
 week=Number($('weekly-select').value);
 $('weekly-work').hidden=week!==9;
 $('s10-case').hidden=week!==9;
 $('weekly-pending').textContent=week===9?'':'Pendiente de verificar el material de esta semana y extraer sus ejercicios.';
 if(week!==9)return;
 scenario=$('s10-select').selectedIndex;
 const d=scenario===0?['','Bomba centrífuga','Caudal de agua|m³/h|50','Altura manométrica|m|23','','P eje = ρgQH / η']:scenario===1?['','Ventilador','Caudal de aire|m³/h|10000','Presión estática|Pa|250','','P eje = Q(ΔPe + ρv²/2) / η']:['','Compresor de tornillo','Caudal normal|Nm³/h|100','Presión absoluta de salida / entrada|—|7','','P eje = ṁ [n/(n−1)] RT₁ [(P₂/P₁)^((n−1)/n) − 1] / ηm'];
 data[9][1]=['Bomba centrífuga','Ventilador','Compresor de tornillo'][scenario];
 $('weekly-name').textContent=data[9][1];
 [d[2],d[3]].forEach((s,i)=>{const [label,unit,value]=s.split('|');const k=i?'b':'a';$('weekly-label-'+k).textContent=label+' ('+unit+')';$('weekly-'+k).value=value});
 $('weekly-formula').textContent=d[5];
 $('weekly-note').textContent=week===9?'Fuente: S10, diapositiva '+(26+scenario)+'.':week===0||week===7?'Tema provisional pendiente de cotejo con la sesión oficial.':'Caso didáctico con parámetros editables.';
 $('weekly-route').textContent='Alimentación → '+data[9][1]+' → Salida';
 if(scene)sceneFor(); else inspect(1);calculate();
}
$('weekly-select').value='9';$('s10-select').onchange=loadWeek;$('weekly-select').onchange=loadWeek;$('weekly-reset').onclick=loadWeek;
$('weekly-a').oninput=calculate;$('weekly-b').oninput=calculate;loadWeek();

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
