import { weeks as data, equipmentLabels as titles } from './src/curso.mjs';
import { calculateResult as calc, inputLimits as max } from './src/calculos.mjs';
import { byId as $, format } from './src/dom.mjs';
import { updatePlant } from './src/planta.mjs';
import './src/cartas.mjs';
let week=0;
let scenario=0;
data.forEach((d,i)=>$('weekly-select').add(new Option('Semana '+(i+1)+' · '+d[0],i)));
titles.forEach((t,i)=>$('weekly-equipment').add(new Option(t,i)));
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
 updatePlant(week, scenario, data[9][1]);calculate();
}
$('weekly-select').value='9';$('s10-select').onchange=loadWeek;$('weekly-select').onchange=loadWeek;$('weekly-reset').onclick=loadWeek;
$('weekly-a').oninput=calculate;$('weekly-b').oninput=calculate;loadWeek();
