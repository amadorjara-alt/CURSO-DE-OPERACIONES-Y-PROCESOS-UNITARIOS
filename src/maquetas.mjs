import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { byId as $ } from './dom.mjs?v=20261206-5';

const frame = $('weekly-view');
const selector = $('weekly-equipment');
const button = $('weekly-run');
const resetCamera = $('weekly-camera');
const focusCamera = $('weekly-focus');
const metal = 0x9ba8ac, dark = 0x34434b, accent = 0x43bfb2, hot = 0xf3a35c, cold = 0x68aaff;
const steel=0xaebbc1, paint=0x687e83, safety=0xdca044, rubber=0x252e34;
const parts = [];
let renderer, scene, camera, controls, model, flow = [], route = [], auxiliary = [], running = false, phase = 0, last = 0, motion = 1;
let currentKey = '';

function object(parent, geometry, color, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, metalness: color === metal || color === steel ? .52 : .20, roughness: color === metal || color === steel ? .34 : .55 }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Agrupa visualmente las piezas creadas para una función de equipo.
function markNewParts(group, index, build) {
  const start=group.children.length;
  build();
  group.children.slice(start).forEach(child=>child.traverse(node=>{
    if(node.isMesh)node.userData.theoryPart=index;
  }));
}

function box(group, size, color, ...position) {
  return object(group, new T.BoxGeometry(...size), color, ...position);
}

function cylinder(group, radius, length, color, position, axis = 'y') {
  const mesh = object(group, new T.CylinderGeometry(radius, radius, length, 48), color, ...position);
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function line(group, points, color, radius = .085) {
  const vertices=points.map(point=>new T.Vector3(...point));
  if(vertices.length<2)return;
  const pipe=new T.CurvePath();
  let last=vertices[0];
  for(let i=1;i<vertices.length-1;i++){
    const corner=vertices[i],previous=vertices[i-1],next=vertices[i+1];
    const before=corner.distanceTo(previous),after=corner.distanceTo(next);
    if(before<.0001||after<.0001)continue;
    const bend=Math.min(.24,before*.26,after*.26);
    const entry=corner.clone().lerp(previous,bend/before);
    const exit=corner.clone().lerp(next,bend/after);
    pipe.add(new T.LineCurve3(last,entry));
    pipe.add(new T.QuadraticBezierCurve3(entry,corner,exit));
    last=exit;
  }
  pipe.add(new T.LineCurve3(last,vertices.at(-1)));
  if(pipe.getLength()<.0001)return;
  const materialColor=color===hot?0xaa6847:color===cold?0x587a95:color===accent?0x4f817b:color;
  object(group,new T.TubeGeometry(pipe,Math.max(16,vertices.length*12),radius,13,false),materialColor);
  const ends=[0,1];
  for(const fraction of ends){
    const point=pipe.getPointAt(fraction),axis=pipe.getTangentAt(fraction).normalize();
    const collar=cylinder(group,radius*1.34,.05,steel,point.toArray());
    collar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
    const stripe=cylinder(group,radius*1.08,.09,color,pipe.getPointAt(fraction===0?.04:.96).toArray());
    stripe.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
  }
  if(group!==model)return;
  for(let i=0;i<vertices.length-1;i++){
    const a=vertices[i],b=vertices[i+1];
    if(Math.abs(a.y-b.y)>.035||a.y<.5||a.distanceTo(b)<2.8)continue;
    const center=a.clone().lerp(b,.5);
    box(group,[.11,center.y-.12,.12],dark,center.x,(center.y-.12)/2,center.z);
    box(group,[.27,.055,.23],steel,center.x,.025,center.z);
    box(group,[.22,.07,.23],dark,center.x,center.y-radius-.016,center.z);
  }
}

function ring(group,r,t,x,y,z,axis='y',color=steel){
  const m=object(group,new T.TorusGeometry(r,t,10,48),color,x,y,z);
  if(axis==='y')m.rotation.x=Math.PI/2;
  if(axis==='x')m.rotation.y=Math.PI/2;
  return m;
}
function rod(group,a,b,r=.025,color=steel){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),d=end.clone().sub(start);
  if(d.length()<.00001)return;
  const m=cylinder(group,r,d.length(),color,start.clone().lerp(end,.5).toArray());
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
}
function gauge(group,x,y,z,r=.105){
  cylinder(group,r,.065,dark,[x,y,z],'z');
  cylinder(group,r*.82,.012,0xe6e8df,[x,y,z+.04],'z');
  rod(group,[x,y,z+.05],[x+r*.48,y+r*.45,z+.05],.009,0xc14a35);
  for(let i=0;i<7;i++){
    const a=Math.PI*.2+i*Math.PI*.6/6;
    rod(group,[x+Math.cos(a)*r*.61,y+Math.sin(a)*r*.61,z+.05],[x+Math.cos(a)*r*.73,y+Math.sin(a)*r*.73,z+.05],.006,dark);
  }
}
function ladder(group,x,z,top,bottom=.16){
  const w=.24;
  for(const side of [-1,1])rod(group,[x+side*w/2,bottom,z],[x+side*w/2,top,z],.024,safety);
  for(let y=bottom+.1;y<top-.04;y+=.16)rod(group,[x-w/2,y,z],[x+w/2,y,z],.016,safety);
}
function platform(group,r,y){
  cylinder(group,r+.21,.055,dark,[0,y,0]);
  ring(group,r+.24,.026,0,y+.34,0,'y',safety);
  ring(group,r+.24,.015,0,y+.17,0,'y',steel);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    rod(group,[(r+.24)*Math.cos(a),y,(r+.24)*Math.sin(a)],[(r+.24)*Math.cos(a),y+.34,(r+.24)*Math.sin(a)],.018,steel);
  }
}
function flange(group, x, y, z, radius = .17, axis = 'x') {
  cylinder(group,radius,.065,metal,[x,y,z],axis);
  ring(group,radius*.93,.009,x,y,z,axis,dark);
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4, a=radius*.78*Math.cos(angle), b=radius*.78*Math.sin(angle);
    const position=axis==='x'?[x,y+a,z+b]:axis==='z'?[x+a,y+b,z]:[x+a,y,z+b];
    cylinder(group,.022,.085,dark,position,axis);
  }
}
function skid(group, length, width, x = 0, z = 0) {
  for(const side of [-1,1]) box(group,[length,.1,.13],dark,x,.055,z+side*width/2);
  for(const end of [-1,1]) box(group,[.12,.11,width+.14],metal,x+end*length/2,.055,z);
  for(const a of [-1,1])for(const b of [-1,1]){box(group,[.20,.045,.20],steel,x+a*length*.40,.025,z+b*width*.5);cylinder(group,.032,.06,rubber,[x+a*length*.40,.063,z+b*width*.5]);}
}
function motor(group, x, y, z) {
  cylinder(group,.27,.78,dark,[x,y,z],'z');
  for(let i=0;i<9;i++)cylinder(group,.29,.025,metal,[x,y,z-.30+i*.072],'z');
  cylinder(group,.23,.1,metal,[x,y,z-.43],'z');
  box(group,[.26,.13,.25],dark,x,y+.28,z);
  box(group,[.47,.15,.62],metal,x,y-.31,z);
  ring(group,.22,.025,x,y,z-.49,'z',steel);
  for(let i=-3;i<=3;i++)rod(group,[x+i*.052,y-.15,z-.49],[x+i*.052,y+.15,z-.49],.012,steel);
  cylinder(group,.08,.12,steel,[x,y,z+.44],'z');
}
function directionMarkers(track, color) {
  if(track.length<2)return;
  track.slice(0,-1).forEach((start,i)=>{
    const a=new T.Vector3(...start),b=new T.Vector3(...track[i+1]);
    const delta=b.clone().sub(a);
    if(delta.length()<.7)return;
    const middle=a.clone().lerp(b,.67);
    middle.y+=.13;
    const arrow=object(model,new T.ConeGeometry(.045,.12,12),color,...middle.toArray());
    arrow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  });
}

// Infraestructura referencial común: pasarelas, protecciones y servicios de planta.
// No representa una distribución física real ni forma parte del balance.
function plantContext(kind) {
  const group=new T.Group(); model.add(group);
  const frameColor=0x91a2a6, floorColor=0x737f80, guard=0xc2a863;
  box(group,[9.5,.035,1.05],floorColor,0,-.055,-2.47);
  for(const x of [-4.45,-2.97,-1.49,0,1.49,2.97,4.45]){
    box(group,[.055,.72,.055],frameColor,x,.34,-2.94);
    box(group,[.14,.035,.15],dark,x,.015,-2.94);
  }
  for(const y of [.36,.68]) box(group,[9.0,.035,.035],guard,0,y,-2.94);
  for(const x of [-4.45,4.45]){
    for(const z of [-1.70,-.48,.75,1.98,2.95]) box(group,[.055,.72,.055],frameColor,x,.34,z);
    for(const y of [.36,.68]) box(group,[.035,.035,6],guard,x,y,0);
  }
  // Galería elevada de servicios, separada de las corrientes del proceso.
  for(const x of [-4.05,4.05]){
    box(group,[.11,2.9,.11],dark,x,1.45,-2.50);
    box(group,[.32,.06,.32],steel,x,.03,-2.50);
  }
  box(group,[8.2,.12,.16],dark,0,2.87,-2.50);
  for(const y of [2.45,2.63]) cylinder(group,.04,7.8,y>2.5?metal:0x7d9ca2,[0,y,-2.50],'x');
  for(const x of [-3.5,-1.75,0,1.75,3.5]) box(group,[.05,.28,.34],frameColor,x,2.57,-2.50);
  if(kind==='quinoa'){
    // Silos de contexto; el recorrido calculado sigue siendo el de los cuatro equipos.
    for(const x of [-3.65,-2.35]){
      cylinder(group,.42,1.35,0xc3ccca,[x,.82,-2.03]);
      const roof=object(group,new T.ConeGeometry(.44,.24,32),steel,x,1.61,-2.03);
      for(const y of [.34,.72,1.10,1.48]) ring(group,.425,.012,x,y,-2.03,'y',0x87999b);
      cylinder(group,.05,.21,dark,[x,1.84,-2.03]);
    }
    box(group,[1.65,1.25,.70],0xaab6b7,.15,.66,-2.02);
    for(let i=-4;i<=4;i++) box(group,[.04,1.12,.025],0x7f9398,.15+i*.15,.67,-1.66);
    box(group,[1.8,.10,.82],steel,.15,1.33,-2.02);
  }
}

function device(name, detail, x = 0, z = 0) {
  const group = new T.Group();
  group.position.set(x, 0, z);
  model.add(group);
  skid(group,1.42,.92);
  parts.push({ group, name, detail });
  return group;
}

function vessel(group, radius, length, color) {
  const bottom=.45,top=bottom+length,mid=(bottom+top)/2;
  const body=color===metal?paint:color;
  cylinder(group,radius,length,body,[0,mid,0]);
  for(const y of [bottom,top]){
    const cap=object(group,new T.SphereGeometry(radius,48,24),body,0,y,0);
    cap.scale.y=.32;
    cylinder(group,radius+.026,.065,steel,[0,y,0]);
    ring(group,radius+.024,.012,0,y+.035,0,'y',dark);
  }
  for(const f of [.18,.78]){
    cylinder(group,radius+.018,.045,safety,[0,bottom+length*f,0]);
    ring(group,radius+.018,.008,0,bottom+length*f+.026,0,'y',steel);
  }
  for(const a of [Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4]){
    const x=radius*.72*Math.cos(a),z=radius*.72*Math.sin(a);
    box(group,[.11,.45,.13],dark,x,.24,z);
    box(group,[.23,.055,.24],steel,x,.045,z);
  }
  const nozzleY=top+radius*.32;
  cylinder(group,.115,.15,steel,[0,nozzleY+.06,0]);
  flange(group,0,nozzleY+.15,0,.16,'y');
  const mz=radius*.48;
  cylinder(group,radius*.24,.12,steel,[radius*.42,top+radius*.23,mz]);
  flange(group,radius*.42,top+radius*.30,mz,radius*.28,'y');
  for(const side of [-1,1]){
    cylinder(group,.10,.19,steel,[side*(radius+.07),.91,0],'x');
    flange(group,side*(radius+.16),.91,0,.145,'x');
  }
  cylinder(group,.046,.13,steel,[-radius*.38,mid,radius*.99],'z');
  gauge(group,-radius*.38,mid,radius+ .10,.095);
  const sightX=radius*.42,sightZ=radius*.91;
  rod(group,[sightX,bottom+.22,sightZ],[sightX,top-.16,sightZ],.025,dark);
  rod(group,[sightX,bottom+.25,sightZ+.025],[sightX,top-.18,sightZ+.025],.013,0x90d4cf);
  if(radius>=.70 && length<2){
    // Access platform is offset below the head so the top connections remain visible.
    platform(group,radius,top-.15);
    ladder(group,-radius*.22,radius+.25,top+.18);
  }else if(length>2){
    platform(group,radius,top-.20);
    ladder(group,0,radius+.25,top+.13);
  }
}

function coil(group, color, radius = .45) {
  const points = Array.from({ length: 121 }, (_, i) => {
    const a = i / 120 * Math.PI * 10;
    return new T.Vector3(radius * Math.cos(a), .55 + i / 120 * 1.28, radius * Math.sin(a));
  });
  object(group, new T.TubeGeometry(new T.CatmullRomCurve3(points), 120, .055, 8), color);
}

function platePack(group, color) {
  for (let i = -4; i <= 4; i++) markNewParts(group,1,()=>box(group, [.065, 1.35, 1.04], i % 2 ? 0xa5b5b7 : 0xc0cccb, i * .135, 1.03, 0));
  for (const x of [-.65, .65]) {
    markNewParts(group,2,()=>{box(group, [.14, 1.57, 1.15], dark, x, 1.04, 0);
    box(group, [.16, .35, 1.12], metal, x, .19, 0);});
    for(const y of [.61,1.45])markNewParts(group,0,()=>flange(group,x*1.17,y,.38,.145));
  }
  for(const z of [-.60,.60])for(const y of [.43,1.61])cylinder(group,.025,1.6,metal,[0,y,z],'x');
  for(const x of [-.82,.82])for(const z of [-.60,.60])for(const y of [.43,1.61]){
    const nut=object(group,new T.CylinderGeometry(.06,.06,.055,6),steel,x,y,z);nut.rotation.z=Math.PI/2;
  }
  box(group,[1.55,.07,.09],steel,0,1.85,0);
  box(group,[.12,.32,.12],dark,.68,1.70,0);
  for(const x of [-.54,.54])for(const z of [-.44,.44]){
    box(group,[.22,.06,.23],steel,x,.035,z);
    cylinder(group,.035,.045,dark,[x,.08,z]);
  }
  for(const x of [-.54,.54])for(const y of [.62,.90,1.18,1.46]){
    markNewParts(group,1,()=>rod(group,[x,y,-.40],[x,y+.18,.40],.008,0x708b91));
  }
}


function axialRotor(group, x, radius, color, blades, twist = 0) {
  const rim = object(group, new T.TorusGeometry(radius, .055, 10, 36), metal, x, 1.05, 0);
  rim.rotation.y = Math.PI / 2;
  for (let i=0;i<blades;i++) {
    const angle=i*Math.PI*2/blades;
    const blade=box(group,[.16, radius*.69,.105],color,x,1.05+Math.cos(angle)*radius*.56,Math.sin(angle)*radius*.56);
    blade.rotation.x=angle;
    blade.rotation.y=twist;
  }
}

function gear(group,x,y,color) {
  cylinder(group,.30,.48,color,[x,y,.15],'z');
  cylinder(group,.10,.63,dark,[x,y,.15],'z');
  for(let i=0;i<11;i++){
    const angle=i*Math.PI*2/11;
    const tooth=box(group,[.14,.13,.46],color,x+.32*Math.cos(angle),y+.32*Math.sin(angle),.15);
    tooth.rotation.z=angle;
  }
}

function machineBody(group, kind) {
  switch (kind) {
    case 'tank':
      vessel(group, .62, 1.36, metal);
      cylinder(group, .11, .53, accent, [0, 2.02, 0]); break;
    case 'boiler':
      markNewParts(group,1,()=>cylinder(group, .65, 1.9, dark, [0, 1.03, 0], 'x'));
      markNewParts(group,0,()=>{
        cylinder(group, .49, .16, 0x89999a, [-1, 1.03, 0], 'x');
        cylinder(group, .26, .30, 0x66777a, [-1.22, 1.03, 0], 'x');
        cylinder(group, .14, .06, dark, [-1.40, 1.03, 0], 'x');
        ring(group,.43,.025,-1.10,1.03,0,'x',steel);
      });
      markNewParts(group,4,()=>cylinder(group, .19, 1.28, metal, [.56, 2, 0]));
      markNewParts(group,3,()=>{cylinder(group,.09,.25,steel,[0,1.79,0]);flange(group,0,1.91,0,.13,'y');});
      markNewParts(group,2,()=>{cylinder(group,.09,.25,steel,[.70,.63,.55],'z');flange(group,.70,.63,.69,.13,'z');});
      for(const x of [-.70,0,.70])ring(group,.66,.018,x,1.03,0,'x',0x8b9fa2);
      for (const x of [-.56, .56]) box(group, [.23, .46, .9], dark, x, .23, 0);
      break;
    case 'humidifier':
      markNewParts(group,1,()=>box(group, [1.8, 1.36, 1.35], 0x7d969a, 0, .95, 0));
      for(const x of [-.79,.79])for(const z of [-.58,.58])box(group,[.07,1.4,.07],steel,x,.98,z);
      box(group,[.70,.56,.025],0x435d65,0,1.07,.69);
      box(group,[.60,.46,.015],0x9cbcc0,0,1.07,.71);
      for(const x of [-1.02,1.02])flange(group,x,.91,0,.24,'x');
      markNewParts(group,3,()=>gauge(group,.66,1.55,.72,.10));
      for (const x of [-.55, -.18, .18, .55]) {
        markNewParts(group,2,()=>{cylinder(group, .04, .45, cold, [x, 1.75, .32]);
        object(group, new T.ConeGeometry(.13, .22, 12), accent, x, 1.43, .76).rotation.z = Math.PI;});
      }
      break;
    case 'mixer':
    case 'reactor':
      markNewParts(group,1,()=>vessel(group, .66, 1.55, kind === 'reactor' ? hot : metal));
      if(kind==='mixer') markNewParts(group,3,()=>cylinder(group, .22, .39, dark, [0, 2.22, 0]));
      else cylinder(group, .22, .39, dark, [0, 2.22, 0]);
      if (kind === 'reactor') coil(group, dark, .71);
      else {
        markNewParts(group,0,()=>{line(group, [[-.35, 1.96, 0], [-.35, 2.37, 0], [-1.16, 2.37, 0]], cold);
        line(group, [[.35, 1.96, 0], [.35, 2.37, 0], [1.16, 2.37, 0]], accent);});
      }
      break;
    case 'heater':
      box(group, [1.12, .24, 1.15], dark, 0, .12, 0);
      coil(group, hot);
      line(group, [[-.85, .56, 0], [0, .56, 0], [0, 1.83, 0], [.85, 1.83, 0]], metal);
      break;
    case 'evaporator':
      markNewParts(group,0,()=>vessel(group, .61, 1.58, metal));
      markNewParts(group,1,()=>cylinder(group, .27, .9, hot, [0, .98, .65], 'z'));
      markNewParts(group,3,()=>line(group, [[0, 1.98, 0], [0, 2.68, 0], [1.1, 2.68, 0]], hot));
      break;
    case 'recycle':
      vessel(group, .58, 1.32, metal);
      line(group, [[1.6, .88, 0], [1.6, .88, -1.18], [-1.6, .88, -1.18], [-1.6, .88, 0]], accent);
      break;
    case 'pipe':
      markNewParts(group,0,()=>cylinder(group, .24, 3.5, accent, [0, .91, 0], 'x'));
      for (const x of [-1.5, 1.5]) {
        markNewParts(group,1,()=>cylinder(group, .35, .12, metal, [x, .91, 0], 'x'));
        markNewParts(group,4,()=>{cylinder(group, .04, .65, metal, [x, 1.25, 0]);
        cylinder(group, .18, .1, dark, [x, 1.58, 0], 'z');});
      }
      break;
    case 'pump':
      markNewParts(group,2,()=>{
        // Carcasa tipo voluta: silueta excéntrica y descarga tangencial.
        const shape=new T.Shape();
        shape.moveTo(-.49,.56);shape.bezierCurveTo(-.69,.83,-.50,1.39,-.04,1.45);
        shape.bezierCurveTo(.24,1.49,.48,1.40,.62,1.19);
        shape.lineTo(.73,1.11);shape.lineTo(.54,.93);
        shape.bezierCurveTo(.59,.57,.29,.29,-.05,.30);shape.bezierCurveTo(-.28,.31,-.42,.39,-.49,.56);
        const volute=object(group,new T.ExtrudeGeometry(shape,{depth:.48,bevelEnabled:true,bevelSize:.035,bevelThickness:.025,bevelSegments:3,curveSegments:20}),0x718b91,0,0,-.02);
        volute.userData.theoryPart=2;
      });
      markNewParts(group,0,()=>{cylinder(group, .22, .35, metal, [0, .87, .59], 'z');flange(group,0,.87,.81,.28,'z');});
      markNewParts(group,3,()=>motor(group, 0,.87,-.55));
      markNewParts(group,4,()=>line(group, [[.43, 1.1, .2], [.73, 1.45, .2], [1.13, 1.45, .2]], metal, .14));
      box(group, [1.5, .22, 1.48], dark, 0, .11, 0);
      break;
    case 'pump-pd':
      markNewParts(group,1,()=>box(group,[1.7,1.18,.72],dark,0,1.02,-.29));
      box(group,[1.8,.22,1.05],metal,0,.11,0);
      markNewParts(group,2,()=>{gear(group,-.34,1.07,accent);gear(group,.34,1.07,cold);});
      markNewParts(group,0,()=>line(group,[[-1.14,1.08,0],[-.69,1.08,0]],metal,.16));
      markNewParts(group,4,()=>line(group,[[.69,1.08,0],[1.14,1.08,0]],metal,.16));
      break;
    case 'fan-axial':
      cylinder(group,.16,1.7,dark,[0,1.05,0],'x');
      axialRotor(group,0,.75,accent,7,.35);
      for(const x of [-.68,.68])axialRotor(group,x,.75,metal,0);
      cylinder(group,.23,.32,metal,[.68,1.05,0],'x');
      box(group,[1.75,.24,.7],dark,0,.13,0);
      break;
    case 'fan-mixed':
      cylinder(group,.18,1.7,dark,[0,1.05,0],'x');
      axialRotor(group,-.53,.72,metal,0);
      axialRotor(group,-.04,.61,accent,8,.6);
      axialRotor(group,.48,.47,cold,5,-.34);
      axialRotor(group,.72,.46,metal,0);
      box(group,[1.74,.25,.7],dark,0,.13,0);
      break;
    case 'compressor-piston':
      box(group,[1.65,.57,1.03],dark,0,.29,0);
      cylinder(group,.51,.22,metal,[0,1.9,0]);
      cylinder(group,.43,.21,accent,[0,1.23,.08]);
      cylinder(group,.10,.75,metal,[0,.87,.08]);
      for(const x of [-.45,.45])box(group,[.1,1.28,.7],dark,x,1.24,-.20);
      line(group,[[-1.02,1.89,0],[-.52,1.89,0]],cold,.095);
      line(group,[[.52,1.89,0],[.95,1.89,0],[.95,2.26,0]],hot,.095);
      break;
    case 'compressor-centrifugal':
      cylinder(group,.72,.44,metal,[0,1.03,0],'z');
      cylinder(group,.64,.13,dark,[0,1.03,.28],'z');
      cylinder(group,.20,.29,accent,[0,1.03,.42],'z');
      for(let i=0;i<10;i++){
        const a=i*Math.PI*2/10;
        const blade=box(group,[.10,.36,.11],accent,.40*Math.cos(a),1.03+.40*Math.sin(a),.40);
        blade.rotation.z=a-Math.PI/3;
      }
      line(group,[[.58,1.40,0],[1.08,1.62,0],[1.08,2.02,0]],hot,.145);
      box(group,[1.58,.24,1.02],dark,0,.12,0);
      break;
    case 'compressor-axial':
      cylinder(group,.18,2.15,metal,[0,1.05,0],'x');
      for(let i=0;i<5;i++)axialRotor(group,-.86+i*.43,.76-i*.067,i%2?metal:accent,i%2?9:7,i%2?-.3:.25);
      box(group,[2.2,.23,.95],dark,0,.12,0);
      break;
    case 'fan':
      cylinder(group, .71, .37, dark, [0, 1, 0], 'z');
      cylinder(group, .59, .1, metal, [0, 1, .22], 'z');
      cylinder(group, .48, .1, dark, [0, 1, .28], 'z');
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI * 2 / 7;
        const blade = box(group, [.09, .32, .09], accent, -.23 * Math.sin(a), 1 + .23 * Math.cos(a), .36);
        blade.rotation.z = a + .35;
      }
      cylinder(group, .13, .13, metal, [0, 1, .39], 'z');
      box(group, [.97, .38, .59], metal, .54, 1.37, -.07);
      break;
    case 'screw':
      box(group, [2.05, .91, 1], dark, 0, .59, 0);
      for (const z of [-.25, .25]) {
        cylinder(group, .13, 1.66, metal, [0, 1.17, z], 'x');
        const helix = Array.from({ length: 98 }, (_, i) => {
          const a = i / 97 * Math.PI * 12;
          return new T.Vector3(-.83 + i / 97 * 1.66, 1.17 + .18 * Math.cos(a), z + .18 * Math.sin(a));
        });
        object(group, new T.TubeGeometry(new T.CatmullRomCurve3(helix), 110, .063, 8), z > 0 ? accent : cold);
      }
      // Guarda translúcida para reconocer los rotores sin mostrar una máquina desprotegida.
      const guard=box(group,[1.9,.50,.92],0xaababb,0,1.24,0);
      guard.material.transparent=true; guard.material.opacity=.23; guard.material.depthWrite=false;
      for(const x of [-.92,.92])box(group,[.06,.55,1],steel,x,1.24,0);
      break;
    case 'exchanger': platePack(group, hot); break;
    case 'traydryer':
      box(group,[1.65,1.98,.90],dark,0,1.08,-.22);
      for(const x of [-.89,.89])box(group,[.13,1.98,1.16],metal,x,1.08,.06);
      for(let j=0;j<4;j++){
        const y=.52+j*.39;
        box(group,[1.55,.07,.99],metal,0,y,.2);
        for(let i=0;i<4;i++)box(group,[.20,.095,.40],hot,-.55+i*.36,y+.08,.19);
      }
      cylinder(group,.20,.52,cold,[-1.05,1.49,-.20],'x');
      cylinder(group,.20,.52,accent,[1.05,1.49,-.20],'x');
      break;
    case 'filterpress':
      for(let i=0;i<11;i++)markNewParts(group,0,()=>box(group,[.064,1.05,1.00],i%2?0xb1bcb9:metal,-.66+i*.133,1.06,0));
      for(const x of [-.84,.84])markNewParts(group,2,()=>box(group,[.18,1.23,1.18],dark,x,1.06,0));
      for(const z of [-.55,.55])cylinder(group,.045,1.9,metal,[0,.73,z],'x');
      markNewParts(group,4,()=>line(group,[[0,.52,0],[0,.43,.8],[0,.43,1.23]],cold,.09));
      break;
    case 'wall':
      box(group,[.48,1.9,1.31],0xa1785e,-.19,1.08,0);
      for(let i=0;i<8;i++)box(group,[.25,.21,1.31],i%2?0xcfba69:0xbda45d,.23,.27+i*.23,0);
      box(group,[.08,1.9,1.37],metal,.40,1.08,0);
      break;
    case 'dryer':
      markNewParts(group,1,()=>cylinder(group, .68, 1.92, metal, [0, 1.03, 0], 'x'));
      for (const x of [-.62, .62]) { cylinder(group, .73, .12, dark, [x, 1.03, 0], 'x'); flange(group,x,1.03,0,.19); }
      for (const x of [-.68, .68]) box(group, [.23, .48, 1.18], dark, x, .24, 0);
      break;
    case 'column':
      markNewParts(group,0,()=>vessel(group, .46, 2.57, cold));
      for (const y of [.83, 1.29, 1.75, 2.21, 2.67]) cylinder(group, .5, .075, dark, [0, y, 0]);
      markNewParts(group,3,()=>line(group, [[0, 3.03, 0], [0, 3.46, 0], [.82, 3.46, 0]], accent));
      break;
    case 'grader':
      box(group, [1.72, .32, 1.05], 0x738c90, 0, 1.02, 0);
      for (let i = 0; i < 7; i++) markNewParts(group,1,()=>box(group, [.055, .04, .83], metal, -.63 + .21*i, 1.21, 0));
      markNewParts(group,2,()=>box(group, [1.2, .55, .88], 0x9bafb1, 0, .48, 0));
      markNewParts(group,0,()=>{const feedHopper=object(group,new T.CylinderGeometry(.37,.12,.38,4),steel,-.65,1.56,0); feedHopper.rotation.y=Math.PI/4;});
      for(const x of [-.68,.68])for(const z of [-.35,.35])box(group,[.09,.45,.09],dark,x,.25,z);
      box(group,[.25,.20,.27],dark,.75,.75,-.4);
      for(const z of [-.56,.56])box(group,[1.8,.12,.08],steel,0,1.26,z);
      for(const x of [-.76,.76])for(const z of [-.40,.40]){
        for(let i=0;i<4;i++)ring(group,.07,.014,x,.47+i*.045,z,'y',dark);
      }
      markNewParts(group,3,()=>{const chute=box(group,[.32,.10,.42],steel,.87,.77,.20);chute.rotation.z=-.32;});
      markNewParts(group,4,()=>{const chute=box(group,[.28,.10,.36],dark,.87,.57,-.28);chute.rotation.z=-.32;});
      break;
    case 'rotary-filter':
      box(group,[2.05,.45,1.05],0x788f98,0,.42,0);
      cylinder(group,.58,1.60,steel,[0,1.10,0],'x');
      for(const x of [-.75,-.38,0,.38,.75]) ring(group,.59,.025,x,1.10,0,'x',dark);
      for(const x of [-.85,.85]) box(group,[.12,.80,.75],dark,x,.48,0);
      box(group,[1.6,.08,.16],0xd4d7d4,0,1.57,.42);
      cylinder(group,.15,.45,dark,[1.13,1.10,0],'x');
      break;
    case 'settler':
      cylinder(group,.88,.62,steel,[0,.86,0]);
      cylinder(group,.89,.06,dark,[0,1.19,0]);
      cylinder(group,.055,.94,steel,[0,1.50,0]);
      box(group,[1.5,.05,.05],dark,0,1.20,0);
      for(const x of [-.6,.6]) for(const z of [-.35,.35]) box(group,[.10,.53,.10],dark,x,.30,z);
      cylinder(group,.13,.38,steel,[0,.42,0]);
      break;
    case 'centrifuge':
      box(group,[1.75,.78,.94],0xa7b5b8,0,.48,0);
      cylinder(group,.44,1.25,steel,[0,1.20,0],'x');
      for(const x of [-.62,.62]) ring(group,.45,.04,x,1.20,0,'x',dark);
      box(group,[.85,.12,.30],steel,0,1.70,0);
      cylinder(group,.13,.48,dark,[1.00,1.20,0],'x');
      for(const x of [-.66,.66]) box(group,[.16,.15,.90],dark,x,.10,0);
      break;
    case 'mill':
      // Molino referencial de gabinete y cámara frontal, inspirado en la imagen.
      box(group, [1.28, 1.14, .92], 0xc8cece, 0, .66, 0);
      box(group, [1.36, .075, 1], steel, 0, 1.25, 0);
      box(group, [.60, .85, .018], 0xaeb8bb, -.32, .65, .47);
      for (const x of [-.55,.55]) for (const z of [-.35,.35]) {
        cylinder(group, .07, .08, dark, [x,.055,z]);
      }
      // Tolva piramidal con boca ancha y cuello de descarga.
      markNewParts(group,0,()=>{const hopper = object(group, new T.CylinderGeometry(.57,.17,.49,4,1,false), 0xc4c9c8, 0,2.20,0);
      hopper.rotation.y = Math.PI / 4;
      box(group, [.84,.07,.84], steel, 0,2.46,0);});
      cylinder(group, .13, .24, dark, [0,1.86,0]);
      // Carcasa de molienda circular y tapa con pernos.
      markNewParts(group,1,()=>{cylinder(group, .43, .42, steel, [0,1.65,0], 'z');
      cylinder(group, .36, .035, 0xe3e6e3, [0,1.65,.225], 'z');});
      ring(group,.38,.028,0,1.65,.245,'z',dark);
      for (let i=0;i<8;i++) {
        const angle=i*Math.PI/4;
        cylinder(group,.025,.025,dark,[Math.cos(angle)*.31,1.65+Math.sin(angle)*.31,.26],'z');
      }
      // Boca de salida inclinada y pulsadores de marcha/parada.
      markNewParts(group,4,()=>{const outlet = cylinder(group,.19,.32,dark,[.35,.88,.53],'z');outlet.rotation.x = -.18;});
      ring(group,.19,.025,.35,.88,.70,'z',steel);
      cylinder(group,.035,.025,0x37a25e,[-.46,1.02,.49],'z');
      cylinder(group,.035,.025,0xc84b40,[-.36,1.02,.49],'z');
      markNewParts(group,3,()=>{
        cylinder(group,.14,.39,0x536b70,[-.42,.44,-.31],'x');
        for(let i=0;i<4;i++)ring(group,.15,.008,-.56+i*.08,.44,-.31,'x',steel);
      });
      break;
    case 'crusher':
      // Triturador de mandíbulas referencial; no forma parte del flujo de quinua.
      box(group,[1.55,.18,1.04],dark,0,.10,0);
      for(const x of [-.62,.62])box(group,[.14,1.12,.72],steel,x,.65,0);
      markNewParts(group,0,()=>{
        const hopper=object(group,new T.CylinderGeometry(.62,.38,.48,4),0xb6c2c2,0,1.72,0);hopper.rotation.y=Math.PI/4;
        box(group,[.92,.055,.92],steel,0,1.98,0);
      });
      markNewParts(group,1,()=>{const jaw=box(group,[.22,.85,.76],0x91a5a7,-.30,1.15,0);jaw.rotation.z=-.16;
        for(let i=0;i<7;i++){const tooth=box(group,[.06,.055,.68],dark,-.20,.82+i*.11,0);tooth.rotation.z=-.16;}});
      markNewParts(group,2,()=>{const jaw=box(group,[.22,.85,.76],0x718b90,.30,1.15,0);jaw.rotation.z=.16;
        for(let i=0;i<7;i++){const tooth=box(group,[.06,.055,.68],0xb3c3c2,.20,.82+i*.11,0);tooth.rotation.z=.16;}});
      markNewParts(group,3,()=>{motor(group,.86,.55,-.20);cylinder(group,.18,.48,steel,[.55,.75,-.35],'x');});
      markNewParts(group,4,()=>{const chute=box(group,[.60,.18,.60],steel,0,.46,0);chute.rotation.z=-.12;});
      break;
    case 'valve':
      for (const sign of [-1, 1]) {
        const cone = object(group, new T.ConeGeometry(.26, .42, 20), accent, sign * .19, .91, 0);
        cone.rotation.z = sign * Math.PI / 2;
      }
      cylinder(group, .06, .57, metal, [0, 1.19, 0]);
      cylinder(group, .21, .09, hot, [0, 1.49, 0]);
      break;
    default: platePack(group, cold);
  }
}

// Additional equipment-specific fabrication detail, independent of numerical balances.
function machine(group,kind){
  machineBody(group,kind);
  if(kind==='boiler'||kind==='dryer'){
    const r=kind==='boiler'?.65:.68,body=kind==='boiler'?dark:metal;
    for(const x of [-.95,.95]){
      const head=object(group,new T.SphereGeometry(r,40,20),body,x,1.03,0);
      head.scale.x=.22;
      ring(group,r+.015,.035,x,1.03,0,'x',steel);
    }
    for(const x of [-.63,.63])ring(group,r+.02,.028,x,1.03,0,'x',safety);
    for(const x of [-.55,.55]){
      box(group,[.30,.07,1.10],steel,x,.07,0);
      for(const z of [-.43,.43])cylinder(group,.045,.07,dark,[x,.13,z]);
    }
    if(kind==='boiler'){
      cylinder(group,.17,.19,steel,[0,1.74,.23]);
      flange(group,0,1.85,.23,.22,'y');
      gauge(group,-.36,1.42,.52,.12);
      box(group,[.32,.40,.12],dark,-.57,.78,.64);
      box(group,[.22,.17,.025],0x90beb7,-.57,.84,.715);
    }
  }
  if(kind==='pump'||kind==='compressor-centrifugal'||kind==='fan'){
    const cy=kind==='pump'?.87:kind==='fan'?1:1.03;
    const z=kind==='pump'?.50:kind==='fan'?.24:.25;
    const r=kind==='pump'?.56:kind==='fan'?.69:.70;
    ring(group,r,.027,0,cy,z,'z',steel);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      cylinder(group,.023,.08,steel,[r*.90*Math.cos(a),cy+r*.90*Math.sin(a),z+.025],'z');
    }
    if(kind==='pump')flange(group,1.13,1.45,.2,.23,'x');
    if(kind==='compressor-centrifugal')flange(group,1.08,2.02,0,.22,'y');
    if(kind==='fan')flange(group,1.04,1.37,-.07,.25,'x');
  }
  if(kind==='traydryer'||kind==='humidifier'||kind==='filterpress'){
    const isFilter=kind==='filterpress',w=isFilter?.93:.86,h=kind==='humidifier'?1.6:isFilter?1.67:2.04;
    for(const x of [-w,w])for(const z of [-.59,.59]){
      box(group,[.065,h,.065],steel,x,h/2+.06,z);
      box(group,[.16,.05,.16],dark,x,.035,z);
    }
    if(!isFilter){
      for(const y of [.12,h])for(const z of [-.59,.59])box(group,[2*w+.08,.065,.065],steel,0,y,z);
      box(group,[.23,.32,.09],dark,w+.15,h*.7,.56);
      box(group,[.15,.11,.02],0x91b5bb,w+.15,h*.75,.615);
    }else{
      cylinder(group,.15,.42,steel,[1.05,1.06,0],'x');
      cylinder(group,.065,.37,dark,[1.27,1.06,0],'x');
    }
  }
  if(kind==='mixer'||kind==='reactor'){
    const y=2.22;
    for(let i=0;i<7;i++)cylinder(group,.235,.022,steel,[0,y-.14+i*.046,0]);
    box(group,[.14,.18,.15],dark,.22,y,0);
    cylinder(group,.11,.10,steel,[0,y+.24,0]);
  }
  if(kind==='pipe'){
    for(const x of [-1.5,1.5]){flange(group,x,.91,0,.34,'x');gauge(group,x,1.58,.07,.145);}
    for(const x of [-1,1]){
      box(group,[.14,.64,.14],dark,x,.32,0);
      box(group,[.34,.08,.43],steel,x,.06,0);
      ring(group,.26,.028,x,.91,0,'x',steel);
    }
  }
  if(kind==='valve'){
    for(const x of [-.40,.40])flange(group,x,.91,0,.22,'x');
    ring(group,.22,.025,0,1.52,0,'y',safety);
    for(let i=0;i<4;i++){const a=i*Math.PI/2;rod(group,[0,1.52,0],[.21*Math.cos(a),1.52,.21*Math.sin(a)],.015,safety);}
  }
}
function inspect(index) {
  const part = parts[index];
  if (!part) return;
  selector.selectedIndex = index;
  $('weekly-detail').textContent = part.detail;
  parts.forEach(({ group }, j) => group.traverse(node => {
    if (node.material) node.material.emissive?.setHex(j === index ? 0x193346 : 0);
  }));
}

function clearModel() {
  if (!model) return;
  scene.remove(model);
  model.traverse(node => {
    node.geometry?.dispose();
    node.material?.dispose();
  });
  parts.length = 0;
  flow = [];
  auxiliary = [];
}

function rebuild(activity) {
  clearModel();
  model = new T.Group();
  scene.add(model);
  plantContext(activity.type);
  if (activity.type === 'chiller') {
    const devices = [
      ['Evaporador', '4 → 1 · absorbe calor a baja presión.', 'evaporator', -2.2, 1.36],
      ['Compresor', '1 → 2 · eleva presión y entalpía.', 'screw', 2.2, 1.36],
      ['Condensador', '2 → 3 · cede calor a alta presión.', 'exchanger', 2.2, -1.36],
      ['Válvula', '3 → 4 · reduce presión con entalpía constante.', 'valve', -2.2, -1.36]
    ];
    devices.forEach(([name, detail, kind, x, z]) => machine(device(name, detail, x, z), kind));
    route = [...devices, devices[0]].map(([, , , x, z]) => [x, .91, z]);
    line(model, route.slice(0, 2), cold);
    line(model, route.slice(1, 4), hot);
    line(model, route.slice(3), cold);
  } else if (['bypass','recycle','purge'].includes(activity.type)) {
    const isBypass = activity.type === 'bypass';
    const first = device(isBypass ? 'Divisor' : 'Mezclador', isBypass ? 'Divide la alimentación entre la rama tratada y la derivación.' : 'Suma alimentación fresca y recirculación.', -2.55);
    const center = device(isBypass ? 'Tratamiento' : 'Proceso', isBypass ? 'Aquí se retira una parte del soluto de la rama tratada.' : 'Recibe la corriente total del mezclador.');
    const lastPart = device(isBypass ? 'Mezclador de producto' : 'Separador', isBypass ? 'Recombina el flujo tratado con la derivación.' : 'Entrega producto y una corriente de rechazo.', 2.55);
    [first, lastPart].forEach(group => vessel(group, .43, .96, metal));
    vessel(center, .7, 1.33, accent);
    route = [[-4,.91,0],[-2.55,.91,0],[0,.91,0],[2.55,.91,0],[4,.91,0]];
    line(model,route,cold);
    const loop = [[-2.55,.91,0],[-2.55,1.55,-1.75],[2.55,1.55,-1.75],[2.55,.91,0]];
    auxiliary.push(isBypass ? loop : loop.slice().reverse());
    line(model,loop,accent);
    if (activity.type === 'purge') {
      const branch = [[2.55,1.55,-1.75],[3.65,1.55,-1.75],[3.65,.92,-2.2]];
      line(model,branch,hot);
      auxiliary.push(branch);
      const valve = device('Válvula de purga','Descarga una fracción del rechazo antes de que el resto recircule.',3.65,-2.2);
      machine(valve,'valve');
    }
    if (isBypass) {
      const branch = [[0,.91,0],[0,.91,1.29],[0,.52,1.7]];
      line(model,branch,hot); auxiliary.push(branch);
    }
  } else if (activity.type === 'absorber') {
    const column = device('Columna de absorción','El soluto pasa del gas ascendente al solvente líquido descendente.');
    machine(column,'column');
    route = [[-3.55,.85,.25],[0,.85,.25],[0,2.9,.25],[3.55,2.9,.25]];
    const liquid = [[-3.55,2.5,-.25],[0,2.5,-.25],[0,.53,-.25],[3.55,.53,-.25]];
    line(model,route,hot);
    line(model,liquid,cold);
    auxiliary.push(liquid);
  } else if (activity.type.startsWith('crystal-')) {
    const thermal = activity.type === 'crystal-evap' ? 'Evapora solvente para promover la cristalización.' : 'Enfría la solución para reducir la solubilidad.';
    const tank = device('Cristalizador',thermal);
    vessel(tank,.76,1.5,metal);
    coil(tank,activity.type === 'crystal-evap' ? hot : cold,.83);
    route = [[-3.6,1.18,0],[0,1.18,0],[3.6,1.18,0]];
    line(model,route,cold);
    const crystal = [[0,.52,0],[0,.52,1.6],[1.35,.52,1.6]];
    auxiliary.push(crystal);
    line(model,crystal,accent);
    if (activity.type === 'crystal-evap') {
      const vapor = [[0,1.95,0],[0,2.65,0],[2,2.65,0]];
      auxiliary.push(vapor);
      line(model,vapor,hot);
      // Circuito referencial inspirado en un cristalizador evaporativo con recirculación.
      const pump = device('Bomba de recirculación', 'Hace circular la suspensión por el circuito externo. El montaje es esquemático.', -2.25,-1.7);
      machine(pump,'pump');
      pump.scale.setScalar(.52);
      const heater = device('Calentador de recirculación', 'Aporta calor al licor circulante; el vapor de servicio se condensa en el intercambiador.', .1,-1.7);
      machine(heater,'exchanger');
      heater.scale.setScalar(.48);
      const condenser = device('Condensador de vapor', 'Representación referencial: el vapor retirado puede condensarse mediante agua de enfriamiento.', 2.3,1.55);
      machine(condenser,'exchanger');
      condenser.scale.setScalar(.46);
      const loop = [[0,.45,-.45],[-1.15,.45,-1.7],[-2.25,.45,-1.7],[.1,.45,-1.7],[1.4,.45,-1.7],[.65,1.18,-.45]];
      auxiliary.push(loop); line(model,loop,cold,.055);
      const vapourToCondenser = [[2,2.65,0],[2.3,2.65,1.55],[2.3,.9,1.55]];
      auxiliary.push(vapourToCondenser); line(model,vapourToCondenser,hot,.055);
    }
  } else if (activity.type === 'compressor-multi') {
    const stage1=device('Etapa 1','Eleva inicialmente la presión del aire.',-2.5),
      exchanger=device('Interenfriador','Reduce la temperatura del aire antes de la etapa siguiente.'),
      stage2=device('Etapa 2','Eleva el aire hasta la descarga. La vista 3D ilustra dos etapas.',2.5);
    machine(stage1,'compressor-piston');
    machine(exchanger,'exchanger');
    machine(stage2,'compressor-piston');
    route=[[-4,.91,0],[-2.5,.91,0],[0,.91,0],[2.5,.91,0],[4,.91,0]];
    line(model,route.slice(0,3),hot);
    line(model,route.slice(2),cold);
  } else if (['water-boiler','traydryer','filterpress','rotary-filter','settler','centrifuge','distillation','splitter','reactor-combustion','wall'].includes(activity.type)) {
    const kinds={
      'water-boiler':['Tanque de vaporización','evaporator','El calentamiento sensible precede a la formación de vapor.'],
      traydryer:['Secador de bandejas','traydryer','El aire cruza las bandejas y transporta la humedad retirando agua del sólido.'],
      filterpress:['Filtro prensa','filterpress','Las placas soportan el medio filtrante y retienen la torta.'],
      'rotary-filter':['Filtro rotatorio al vacío','rotary-filter','El tambor gira parcialmente sumergido; el vacío retiene sólidos y extrae el filtrado.'],
      settler:['Espesador por sedimentación','settler','Las partículas sedimentan por gravedad y se extraen como lodo; el líquido clarificado sale por la parte superior.'],
      centrifuge:['Centrífuga de separación','centrifuge','La rotación acelera la separación de fases de distinta densidad; el esquema representa una separación continua.'],
      distillation:['Columna de destilación','column','El producto superior y el de fondos tienen composiciones diferentes.'],
      splitter:['Separador de corrientes','column','La alimentación se distribuye entre dos salidas.'],
      'reactor-combustion':['Reactor','reactor','Reaccionan metano y oxígeno. El nitrógeno acompaña la corriente.'],
      wall:['Pared y aislante','wall','Cada capa añade una resistencia térmica en serie.']
    };
    const [name,kind,detail]=kinds[activity.type];
    machine(device(name,detail),kind);
    route=[[-3.45,1.02,0],[0,1.02,0],[3.45,1.02,0]];
    line(model,route,activity.type==='wall'?hot:cold);
    if(['filterpress','rotary-filter','settler','centrifuge','distillation','splitter','water-boiler','traydryer'].includes(activity.type)){
      const vertical=activity.type==='filterpress'? .46 : activity.type==='distillation'?2.54:1.8;
      const branch=[[0,1.02,0],[0,vertical,.0],[0,vertical,1.25],[2.8,vertical,1.25]];
      auxiliary.push(branch);line(model,branch,accent);
    }
    if(activity.type==='reactor-combustion'){
      const air=[[-3.35,1.12,-1.3],[-.74,1.12,-1.3],[0,1.02,0]];
      auxiliary.push(air);line(model,air,accent);
    }
  } else if (activity.type === 'quinoa') {
    const stages = [
      ['Limpieza y selección', 'Operación mecánica. Retira impurezas y clasifica el grano.', 'grader'],
      ['Acondicionamiento', 'Lavado y desaponificación. Combina operaciones mecánicas y transferencia de masa.', 'mixer'],
      ['Secado', 'Operación térmica. Retira humedad del producto.', 'dryer'],
      ['Molienda', 'Operación mecánica. Reduce el tamaño del producto.', 'mill']
    ];
    route = stages.map(([name, detail, kind], i) => {
      const x = i * 2.4 - 3.6;
      machine(device(name, detail, x), kind);
      return [x, .91, 0];
    });
    line(model, route, accent);
  } else {
    const feed = device('Alimentación', 'En las variables del caso puedes modificar las condiciones de entrada.', -3.25);
    const process = device(activity.name, activity.brief);
    const outlet = device('Salida', 'Las corrientes y cargas calculadas se muestran debajo de la vista 3D.', 3.25);
    vessel(feed, .39, .92, metal);
    vessel(outlet, .39, .92, metal);
    machine(process, activity.type);
    route = [[-3.25, .91, 0], [-1.65, .91, 0], [0, .91, 0], [1.65, .91, 0], [3.25, .91, 0]];
    line(model, route.slice(0, 3), cold);
    line(model, route.slice(2), accent);
  }
  directionMarkers(route,cold);
  auxiliary.forEach((track,index)=>directionMarkers(track,index===0?accent:hot));
  if(!['chiller','quinoa','absorber','crystal-evap','crystal-cool'].includes(activity.type)){
    for(const x of [-2.05,2.05])flange(model,x,.91,0,.145);
  }
  if($('flow-legend')){
    const names=parts.map(({name})=>name);
    const specialPaths={
      bypass:'Divisor → tratamiento → mezclador. La derivación conecta el divisor con el mezclador.',
      recycle:'Mezclador → proceso → separador. El rechazo regresa al mezclador.',
      purge:'Mezclador → proceso → separador. El rechazo se divide en retorno y purga.',
      absorber:'El gas asciende; el solvente líquido desciende hacia la salida inferior.',
      'crystal-cool':'Alimentación → cristalizador → licor madre. Los cristales salen por la parte inferior.',
      'crystal-evap':'Alimentación → cristalizador → licor madre. El vapor sale por arriba y los cristales salen por abajo.',
      'water-boiler':'Agua → tanque → salida de vapor',
      traydryer:'Sólido húmedo y aire → bandejas → producto seco y aire húmedo',
      filterpress:'Suspensión → medio filtrante → torta y filtrado',
      'rotary-filter':'Suspensión → tambor filtrante → torta y filtrado',
      settler:'Suspensión → espesador → lodo y clarificado',
      centrifuge:'Suspensión → centrífuga → concentrado y clarificado',
      distillation:'Alimentación → columna → destilado y fondos',
      splitter:'Alimentación → separador → producto y residuo',
      'reactor-combustion':'Metano y aire → reactor → gases',
      wall:'Calor → pared → aislante → lado frío'
    };
    const sequence=specialPaths[activity.type]??
      (activity.type==='chiller'?[...names,names[0]].join(' → '):names.join(' → '));
    $('flow-legend').textContent='Flujo: '+sequence.replace(/\.$/,'')+'. Pulsa Iniciar flujo para ver la dirección de las corrientes.';
  }
  // Señales esquemáticas: no representan partículas a escala.
  const solids = new Set(['quinoa','traydryer','filterpress','crystal-evap','crystal-cool']);
  const gases = new Set(['compressor-multi','reactor-combustion','water-boiler']);
  flow = Array.from({length:12}, (_, i) => {
    const secondary = auxiliary.length && i % (auxiliary.length + 1) !== 0;
    const granular = solids.has(activity.type) && !secondary;
    const gaseous = gases.has(activity.type) || (activity.type === 'traydryer' && secondary) || (activity.type === 'absorber' && !secondary);
    const geometry = granular ? new T.IcosahedronGeometry(.045 + (i % 3)*.008,0) : new T.CapsuleGeometry(gaseous ? .018 : .027, gaseous ? .22 : .13,4,8);
    const color = granular ? (activity.type === 'quinoa' ? 0xdcc494 : 0xd8d5c0) : gaseous ? 0xb7d9ed : (secondary ? 0x8bd8cb : 0x83c9ee);
    const marker = object(model, geometry, color);
    marker.castShadow = false;
    marker.material.metalness = 0;
    marker.material.roughness = granular ? .85 : .3;
    marker.material.transparent = !granular;
    marker.material.opacity = gaseous ? .48 : granular ? 1 : .72;
    return marker;
  });
  selector.replaceChildren(...parts.map(({ name }, i) => new Option(name, i)));
  phase = 0;
  moveFlow();
  inspect(['chiller','quinoa'].includes(activity.type) || parts.length === 1 ? 0 : 1);
}

function moveFlow() {
  flow.forEach((particle, i) => {
    const tracks = [route, ...auxiliary];
    const track = tracks[i % tracks.length];
    const p = ((phase + i / flow.length) % 1) * (track.length - 1);
    const start = track[Math.floor(p)], end = track[Math.floor(p) + 1];
    particle.position.fromArray(start).lerp(new T.Vector3(...end), p % 1);
    particle.position.y += .13;
    const direction = new T.Vector3(...end).sub(new T.Vector3(...start));
    if (direction.lengthSq() > .000001) particle.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), direction.normalize());
  });
}

function setRunning(value) {
  running = value;
  button.setAttribute('aria-pressed', value);
  button.textContent = value ? 'Pausar flujo' : 'Iniciar flujo';
}

try {
  renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  frame.replaceChildren(renderer.domElement);
  scene = new T.Scene();
  scene.background = new T.Color(0x14222e);
  const deck=object(scene,new T.BoxGeometry(10,.1,6.7),0x52616a,0,-.13,0);
  deck.castShadow=false;
  const grid=new T.GridHelper(10,20,0x527089,0x30485b);
  grid.position.y=-.065;
  grid.scale.z=.67;
  scene.add(grid,new T.HemisphereLight(0xfff4e5,0x617691,2.3));
  const light = new T.DirectionalLight(0xffffff, 2.7);
  light.position.set(3, 8, 5);
  light.castShadow=true;
  light.shadow.mapSize.set(1024,1024);
  light.shadow.camera.left=-7;light.shadow.camera.right=7;light.shadow.camera.top=5;light.shadow.camera.bottom=-5;
  light.shadow.camera.far=25;
  const fill=new T.DirectionalLight(0xcfe7ff,1.1);fill.position.set(-6,4,-4);scene.add(fill);
  light.shadow.normalBias=.025;
  scene.add(light);
  camera = new T.PerspectiveCamera(42, 1, .1, 100);
  camera.position.set(7.4, 5.3, 8.2);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, .94, 0);
  controls.enableDamping=true;
  controls.dampingFactor=.09;
  controls.minDistance = 2;
  controls.maxDistance = 18;
  controls.update();
  controls.saveState();
  const resize = () => {
    const w = frame.clientWidth;
    if (w <= 0) return;
    const h = w < 480 ? 330 : 430;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(frame);
  resize();
  renderer.domElement.addEventListener('click', event => {
    const rect = renderer.domElement.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera({ x: 2 * (event.clientX - rect.left) / rect.width - 1, y: 1 - 2 * (event.clientY - rect.top) / rect.height }, camera);
    const hit = ray.intersectObjects(parts.map(part => part.group), true)[0];
    if (hit) inspect(parts.findIndex(({ group }) => hit.object.parent === group));
  });
  renderer.setAnimationLoop(time => {
    if (running && flow.length) {
      phase = (phase + Math.min(.04, (time - last) / 1000) * .17 * motion) % 1;
      moveFlow();
    }
    last = time;
    controls.update();
    renderer.render(scene, camera);
  });
} catch {
  frame.textContent = 'Vista 3D no disponible. El esquema y los cálculos siguen activos.';
  resetCamera.disabled = true;
  focusCamera.disabled = true;
}
resetCamera.addEventListener('click', () => controls?.reset());
focusCamera.addEventListener('click', () => {
  const part=parts[selector.selectedIndex];
  if(!part||!camera||!controls)return;
  const bounds=new T.Box3().setFromObject(part.group);
  if(bounds.isEmpty())return;
  const at=bounds.getCenter(new T.Vector3());
  const size=bounds.getSize(new T.Vector3());
  const distance=Math.max(2.6,Math.max(size.x,size.y,size.z)*2.15/Math.min(camera.aspect,1.25));
  const direction=camera.position.clone().sub(controls.target).normalize();
  camera.position.copy(at).addScaledVector(direction,distance);
  controls.target.copy(at);
  controls.update();
});
selector.addEventListener('change', () => inspect(selector.selectedIndex));
button.addEventListener('click', () => setRunning(!running));

export function updatePlant(activity) {
  if (currentKey === activity.name) return;
  currentKey = activity.name;
  setRunning(false);
  if (!scene) {
    selector.replaceChildren(new Option(activity.name));
    $('weekly-detail').textContent = activity.brief;
    button.disabled = true;
    return;
  }
  rebuild(activity);
}

export function setFlowSpeed(value) {
  // The animation is qualitative. No geometric scale or time calibration is implied.
  motion = Math.max(.35, Math.min(2.2, value));
}

// Visor independiente de un solo equipo, sin modificar el simulador de práctica.
let theoryRenderer, theoryScene, theoryCamera, theoryControls, theoryModel, theoryShellPart=null, theoryHiddenInlet=null;
const theoryFrame = $('theory-model-view');
try {
  theoryRenderer = new T.WebGLRenderer({antialias:true});
  theoryRenderer.setPixelRatio(Math.min(devicePixelRatio,2));
  theoryRenderer.outputColorSpace=T.SRGBColorSpace;
  theoryRenderer.toneMapping=T.ACESFilmicToneMapping;
  theoryRenderer.toneMappingExposure=1.22;
  theoryFrame.replaceChildren(theoryRenderer.domElement);
  theoryScene = new T.Scene();
  theoryScene.background = new T.Color(0x14222e);
  theoryScene.add(new T.HemisphereLight(0xfff4e5,0x617691,2.3));
  const light=new T.DirectionalLight(0xffffff,2.7); light.position.set(3,7,5); theoryScene.add(light);
  theoryCamera = new T.PerspectiveCamera(42,1,.1,100);
  theoryCamera.position.set(4.4,3.2,5.4);
  theoryControls = new OrbitControls(theoryCamera,theoryRenderer.domElement);
  theoryControls.target.set(0,1,0); theoryControls.enableDamping=true; theoryControls.update(); theoryControls.saveState();
  theoryRenderer.domElement.addEventListener('click',event=>{
    const rect=theoryRenderer.domElement.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera({x:2*(event.clientX-rect.left)/rect.width-1,y:1-2*(event.clientY-rect.top)/rect.height},theoryCamera);
    const hits=theoryModel?ray.intersectObjects(theoryModel.children,true):[];
    const hit=hits.find(result=>Number.isInteger(result.object.userData.theoryPart));
    if(hit) theoryFrame.dispatchEvent(new CustomEvent('theory-part-click',{detail:hit.object.userData.theoryPart}));
  });
  const resizeTheory=()=>{
    const w=theoryFrame.clientWidth; if(!w)return;
    const h=300; theoryRenderer.setSize(w,h); theoryCamera.aspect=w/h; theoryCamera.updateProjectionMatrix();
  };
  new ResizeObserver(resizeTheory).observe(theoryFrame); resizeTheory();
  theoryRenderer.setAnimationLoop(()=>{
    if(!theoryFrame.clientWidth)return;
    theoryControls.update(); theoryRenderer.render(theoryScene,theoryCamera);
  });
} catch {
  theoryFrame.textContent='El modelo 3D no está disponible en este navegador; puedes consultar su descripción y partes.';
}
export function updateTheoryEquipment(kind){
  if(!theoryScene)return;
  if(theoryModel){
    theoryScene.remove(theoryModel);
    theoryModel.traverse(node=>{node.geometry?.dispose();node.material?.dispose();});
  }
  const actual={absorber:'column','crystal-evap':'reactor',splitter:'valve',bypass:'valve'}[kind] ?? kind;
  theoryModel=new T.Group(); theoryScene.add(theoryModel);
  machine(theoryModel,actual);
  theoryShellPart=null;theoryHiddenInlet=null;
  if(kind==='pump'){
    theoryShellPart=2;theoryHiddenInlet=0;
    // Corte didáctico: el impulsor solo se revela cuando se selecciona.
    markNewParts(theoryModel,1,()=>{
      cylinder(theoryModel,.13,.10,steel,[0,.87,.46],'z');
      for(let i=0;i<7;i++){
        const a=i*Math.PI*2/7;
        const blade=box(theoryModel,[.11,.35,.08],steel,.25*Math.sin(a),.87+.25*Math.cos(a),.46);
        blade.rotation.z=-a-.32;
      }
    });
    theoryModel.children.filter(node=>node.userData.theoryPart===1).forEach(node=>{node.userData.internalPart=true;node.visible=false;});
  }
  if(kind==='mill'){
    theoryShellPart=1;
    markNewParts(theoryModel,2,()=>{
      cylinder(theoryModel,.10,.09,steel,[0,1.65,.23],'z');
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        const blade=box(theoryModel,[.09,.25,.07],steel,.17*Math.sin(a),1.65+.17*Math.cos(a),.23);
        blade.rotation.z=-a-.25;
      }
    });
    theoryModel.children.filter(node=>node.userData.theoryPart===2).forEach(node=>{node.userData.internalPart=true;node.visible=false;});
  }
  theoryModel.traverse(node=>{if(node.isMesh){node.userData.originalOpacity=node.material.opacity;node.userData.originalTransparent=node.material.transparent;}});
  theoryControls.reset();
}
export function selectTheoryPart(index){
  if(!theoryModel)return false;
  let found=false;
  const internal=theoryModel.children.some(node=>node.userData.internalPart && node.userData.theoryPart===index);
  theoryModel.traverse(node=>{
    if(!node.isMesh)return;
    const chosen=node.userData.theoryPart===index;
    if(chosen)found=true;
    if(node.userData.internalPart)node.visible=chosen;
    else if(internal && node.userData.theoryPart===theoryHiddenInlet)node.visible=false;
    else node.visible=true;
    node.material.transparent=internal && node.userData.theoryPart===theoryShellPart ? true : node.userData.originalTransparent;
    node.material.opacity=internal && node.userData.theoryPart===theoryShellPart ? .18 : node.userData.originalOpacity;
    node.material.emissive?.setHex(chosen?0x51400c:0);
  });
  return found;
}
export function resetTheoryCamera(){theoryControls?.reset();}
