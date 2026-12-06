import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import { byId as $ } from './dom.mjs';
let week=0, scenario=0, equipmentName='', running=false, renderer, scene, camera, controls, flow, parts=[], active=1, last=0, phase=0;
const colors=[0x43d9c7,0xffb455,0x76a8ff,0x70dfaa,0xee93ba];
function inspect(i){
 active=i;$('weekly-equipment').selectedIndex=i;
 $('weekly-detail').textContent=[ 'Aquí se definen las condiciones de entrada.', 'Modelo conceptual de '+equipmentName+'. Cambia las variables y observa el resultado del balance.', 'La corriente de salida se interpreta según el modelo de esta semana.'][i];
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
$('weekly-equipment').onchange=e=>inspect(e.target.selectedIndex);
$('weekly-run').onclick=e=>{running=!running;e.target.setAttribute('aria-pressed',running);e.target.textContent=running?'Pausar flujo':'Iniciar flujo'};

export function updatePlant(lessonIndex, caseIndex, name){
 week=lessonIndex;
 scenario=caseIndex;
 equipmentName=name;
 if(scene)sceneFor(); else inspect(1);
}
