import * as T from 'three';
import { equipmentFor } from './equipos-teoria.mjs?v=taller-4';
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
let renderer, scene, camera, controls, model, flow = [], conduits = [], running = false, phase = 0, last = 0, motion = 1;
let currentKey = '', drives=[], elapsed=0, valid=true;

function object(parent, geometry, color, x = 0, y = 0, z = 0) {
  const polished = [metal, steel, alloy].includes(color);
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({
    color, metalness: polished ? .74 : color===rubber ? .02 : .26,
    roughness: polished ? .285 : color===rubber ? .84 : .46
  }));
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
  const vertices=points.map(p=>new T.Vector3(...p)).filter((p,i,all)=>!i||p.distanceToSquared(all[i-1])>1e-8);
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
    const stripe=cylinder(group,radius*1.08,.09,color,pipe.getPointAt(fraction===0 ? 0.04:.96).toArray());
    stripe.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
  }
  if(group!==model)return;
  conduits.push({curve:pipe,radius,color});
  // Pórticos de conexión en los límites de la maqueta.
  for(const [n,other] of [[0,1],[vertices.length-1,vertices.length-2]]){
    const end=vertices[n],neighbor=vertices[other];
    if(radius>.22)continue; // Los conductos de aire descansan sobre sus propias bocas.
    if(Math.abs(end.x)<2.85 || Math.abs(end.y-neighbor.y)>.02 || Math.abs(end.x-neighbor.x)<.35)continue;
    const x=end.x+Math.sign(neighbor.x-end.x)*.204;
    support(group,x,end.z,Math.max(.065,end.y-radius),.075);
    ring(group,radius+.019,.014,x,end.y,end.z,'x');
    flange(group,end.x,end.y,end.z,radius*1.677,'x');
    mouth(group,end.x+Math.sign(end.x)*.053,end.y,end.z,radius,end.x>0?'x':'-x');
  }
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
function ladder(group,x,z,top,bottom=.034){
  const w=.24;
  for(const side of [-1,1])box(group,[.092,.067,.148],deep,x+side*w/2,.034,z);
  for(const side of [-1,1])rod(group,[x+side*w/2,bottom,z],[x+side*w/2,top,z],.024,safety);
  for(let y=bottom+.1;y<top-.04;y+=.16)rod(group,[x-w/2,y,z],[x+w/2,y,z],.016,safety);
}
function platform(group,r,y){
  cylinder(group,r+.255,.055,dark,[0,y,0]);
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
function plantContext(kind) {
  const group=new T.Group(); model.add(group);
  const frameColor=0x91a2a6, floorColor=0x737f80, guard=0xc2a863;
  box(group,[9.5,.035,1.05],floorColor,0,.014,-2.47);
  for(const x of [-4.45,-2.97,-1.49,0,1.49,2.97,4.45]){
    box(group,[.055,.72,.055],frameColor,x,.34,-2.94);
    box(group,[.14,.035,.15],dark,x,.015,-2.94);
  }
  for(const y of [.36,.68]) box(group,[9.0,.035,.035],guard,0,y,-2.94);
  for(const x of [-4.45,4.45]){
    for(const z of [-1.70,-.48,.75,1.98,2.95])box(group,[.125,.044,.125],graphite,x,.025,z);
    box(group,[.081,.106,5.914],dark,x,.054,0);
    for(const z of [-2.514,2.52]){
      box(group,[.179,.105,.68],brass,x,.061,z);
      for(const dz of [-.168,.063,.264])box(group,[.185,.012,.081],graphite,x,.115,z+dz);
    }
  }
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
  // Luminarias suspendidas y canaleta unidas al pórtico de servicios.
  box(group,[8.215,.068,.099],frameColor,0,2.962,-2.50);
  for(const x of [-2.34,0,2.34]){
    for(const dx of [-.39,.39])rod(group,[x+dx,2.863,-2.50],[x+dx,2.644,-2.50],.017,steel);
    box(group,[1.293,.099,.245],metal,x,2.623,-2.50);
    const lens=box(group,[1.213,.04,.208],alloy,x,2.559,-2.50);
    lens.material.emissive.setHex(0xaac7dc);
    for(const side of [-1,1])box(group,[.063,.122,.261],graphite,x+side*.621,2.617,-2.50);
  }
  for(const z of [-2.786,-2.124])box(group,[8.73,.005,.026],safety,0,.035,z);
  for(const x of [-4.05,4.05]){
    for(const y of [.13,.24,2.082])box(group,[.138,.07,.145],steel,x,y,-2.50);
  }
  for(const side of [-1,1])rod(group,[side*4.05,2.06,-2.5],[side*3.22,2.86,-2.5],.048,frameColor);
  if(kind==='quinoa'){
    // Silos de contexto; el recorrido calculado sigue siendo el de los cuatro equipos.
    for(const x of [-3.65,-2.35]){
      cylinder(group,.452,.15,dark,[x,.075,-2.03]);
      cylinder(group,.42,1.35,0xc3ccca,[x,.82,-2.03]);
      object(group,new T.ConeGeometry(.44,.24,32),steel,x,1.61,-2.03);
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
  if(name==='Alimentación' || name==='Salida')skid(group,.788,.601);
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
  cylinder(group,.046,.238,steel,[-radius*.38,mid,radius*.98],'z');
  gauge(group,-radius*.38,mid,radius+ .10,.095);
  const sightX=radius*.42,sightZ=radius*.94;
  for(const y of [bottom+.214,top-.153])rod(group,[sightX,y,sightZ-.118],[sightX,y,sightZ+.045],.033,steel);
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

function platePack(group, color) {
  markNewParts(group,3,()=>{
    for(let i=-4;i<4;i++)box(group,[.055,1.268,1.045],graphite,(i+.5)*.135,1.028,0);
  });
  markNewParts(group,4,()=>{rod(group,[.519,1.585,.371],[.519,1.896,.371],.035);gauge(group,.519,1.943,.381,.124);});
  for (let i = -4; i <= 4; i++) markNewParts(group,1,()=>box(group, [.065, 1.35, 1.04], i % 2 ? 0xa5b5b7 : 0xc0cccb, i * .135, 1.03, 0));
  for (const x of [-.65, .65]) {
    markNewParts(group,2,()=>{box(group, [.14, 1.57, 1.15], deep, x, 1.04, 0);
    box(group, [.16, .35, 1.12], metal, x, .19, 0);});
    for(const y of [.61,1.45])markNewParts(group,0,()=>port(group,x*1.34,y,.32,.109,x<0?'-x':'x'));
  }
  for(const z of [-.60,.60])for(const y of [.43,1.61]){cylinder(group,.025,1.6,metal,[0,y,z],'x');for(const x of [-.65,.65])box(group,[.147,.13,.14],deep,x,y,z);}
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


// Cada articulación gira en sus coordenadas locales, sin mover el bastidor.
function joint(group,center,axis,rate,build){
  const first=group.children.length;
  build();
  const moving=group.children.slice(first), axle=assembly(group,...center);
  for(const part of moving){
    part.position.sub(axle.position);
    axle.add(part);
  }
  axle.userData.animate=t=>{axle.rotation[axis]=t*rate;};
  return axle;
}
function mechanisms(root){
  const steps=[];
  root.traverse(n=>{if(n.userData.animate)steps.push(n.userData.animate);});
  return steps;
}

function axialRotor(group, x, radius, color, blades, twist = 0) {
  const rim = object(group, new T.TorusGeometry(radius, .055, 10, 36), metal, x, 1.05, 0);
  rim.rotation.y = Math.PI / 2;
  const hub=assembly(group,x,1.05,0);
  for(let i=0;i<blades;i++){
    const root=assembly(hub);
    root.rotation.x=i*2*Math.PI/blades;
    const profile=new T.Shape();
    profile.moveTo(-.054,.18*radius);
    profile.quadraticCurveTo(-.108,.65*radius,-.04,.956*radius);
    profile.lineTo(.085,.956*radius);
    profile.quadraticCurveTo(.027,.62*radius,.053,.18*radius);
    profile.closePath();
    const blade=object(root,new T.ExtrudeGeometry(profile,{depth:.028,bevelSegments:2,bevelThickness:.005,bevelSize:.004,curveSegments:9}),color,0,0,-.014);
    blade.rotation.y=twist;
  }
  if(twist>0)hub.userData.animate=t=>{hub.rotation.x=t*3.7;};
}

function gear(group,y,sign,color) {
  const hub=assembly(group,0,y,0);
  hub.userData.animate=t=>{hub.rotation.z=-sign*1.55*t;};
  const shape=new T.Shape();
  for(let i=0;i<14;i++){
    for(const [offset,r] of [[0,.285],[.27,.285],[.37,.38],[.64,.38],[.74,.285]]){
      const a=(i+offset)*Math.PI/7+(sign<0?Math.PI/14:0);
      const x=Math.cos(a)*r,dy=Math.sin(a)*r;
      if(!i&&!offset)shape.moveTo(x,dy);else shape.lineTo(x,dy);
    }
  }
  shape.closePath();
  object(hub,new T.ExtrudeGeometry(shape,{depth:.425,bevelSize:.005,bevelThickness:.007,bevelSegments:2}),color,0,0,-.049);
  cylinder(hub,.105,.575,dark,[0,0,.113],'z');
  cylinder(hub,.078,.053,alloy,[0,0,.403],'z');
  box(hub,[.041,.051,.037],graphite,0,.042,.427);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    cylinder(hub,.032,.014,deep,[.202*Math.cos(a),.202*Math.sin(a),.386],'z');
  }
}

// Acabados comunes del taller. La iluminación de estudio se genera localmente.
const enamel=0x167178, deep=0x17435a, alloy=0xc6d3d7, brass=0xe9a544, graphite=0x23343f;
function studio(renderer, scene, plant=false) {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');
  const sky=ctx.createLinearGradient(0,0,0,256);
  for(const [stop,color] of [[0,'#ffffff'],[.22,'#95adc4'],[.43,'#38465a'],[.50,'#161f2c'],[.56,'#64798b'],[.72,'#344354'],[1,'#0e1720']])sky.addColorStop(stop,color);
  ctx.fillStyle=sky;ctx.fillRect(0,0,512,256);
  for(const [x,width,height] of [[24,48,112],[89,8,145],[164,100,83],[302,34,122],[382,9,109],[414,68,78]]){
    ctx.fillStyle='#f6fcff';ctx.fillRect(x,26,width,height);
  }
  const env=new T.CanvasTexture(canvas);
  env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
  scene.environment=env;
  scene.environmentIntensity=1.15;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.06;
  renderer.outputColorSpace=T.SRGBColorSpace;
  const key=new T.DirectionalLight(0xfff2df,2.25),rim=new T.DirectionalLight(0xb0e2ff,2.6);
  key.position.set(-3,7,4);rim.position.set(4,4,-5);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  const span=plant?6.7:3.65;
  Object.assign(key.shadow.camera,{left:-span,right:span,bottom:-span,top:span,far:25});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.012;
  key.shadow.bias=-.0002;
  scene.add(new T.HemisphereLight(0xe3f3ff,0x7895aa,1.15),key,rim);
}

function assembly(group,x=0,y=0,z=0){
  const sub=new T.Group();sub.position.set(x,y,z);group.add(sub);return sub;
}
function shell(group,build){
  const start=group.children.length;build();
  for(const child of group.children.slice(start))child.traverse(n=>{if(n.isMesh)n.userData.cover=true;});
}
function bolts(group,x,y,z,r,count=8,size=.021){
  for(let i=0;i<count;i++){
    const a=2*Math.PI*i/count;
    const m=object(group,new T.CylinderGeometry(size,size,.034,6),graphite,x+r*Math.cos(a),y+r*Math.sin(a),z);
    m.rotation.x=Math.PI/2;
  }
}
function mouth(group,x,y,z,r,axis='z'){
  const rim=assembly(group,x,y,z);
  if(axis==='x')rim.rotation.y=Math.PI/2;
  if(axis==='-x')rim.rotation.y=-Math.PI/2;
  if(axis==='y')rim.rotation.x=-Math.PI/2;
  cylinder(rim,r,.044,steel,[0,0,0],'z');
  cylinder(rim,r*.80,.012,0x0a1720,[0,0,.023],'z');
  ring(rim,r*.83,r*.05,0,0,.028,'z',alloy);
}
function funnel(group,x,y,z,w,d,h,neck,color=steel){
  // Cuatro chapas inclinadas y borde abierto, con garganta visible.
  const a=assembly(group,x,y,z), v=[];
  const top=[[-w/2,h,d/2],[w/2,h,d/2],[w/2,h,-d/2],[-w/2,h,-d/2]];
  const base=top.map(([u,,r])=>[Math.sign(u)*neck/2,0,Math.sign(r)*neck/2]);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    v.push(...base[i],...base[j],...top[j],...base[i],...top[j],...top[i]);
    rod(a,top[i],top[j],.022,alloy);
    rod(a,base[i],top[i],.01,steel);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.computeVertexNormals();
  object(a,geo,color).material.side=T.DoubleSide;
  box(a,[neck+.04,.12,neck+.04],graphite,0,-.05,0);
  box(a,[neck+.085,.028,neck+.085],steel,0,-.09,0);
}
function chute(group,x,y,z,length,width,angle,finish=steel){
  const a=assembly(group,x,y,z);a.rotation.z=angle;
  box(a,[length,.034,width],finish,length/2,0,0);
  for(const side of [-1,1])box(a,[length,.13,.025],finish,length/2,.06,side*width/2);
}
function drive(group,x,y,z,scale=1){
  // Motor con aletas longitudinales, caja de bornes y tapa ventilada.
  const m=assembly(group,x,y,z);m.scale.setScalar(scale);
  cylinder(m,.24,.65,deep,[0,0,0],'z');
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9;
    box(m,[.024,.052,.51],enamel,.25*Math.sin(a),.25*Math.cos(a),0).rotation.z=-a;
  }
  for(const end of [-1,1])cylinder(m,.262,.07,steel,[0,0,end*.315],'z');
  cylinder(m,.245,.14,deep,[0,0,-.41],'z');
  for(let i=-3;i<=3;i++)box(m,[.025,.29,.018],rubber,i*.05,0,-.48);
  box(m,[.26,.14,.22],deep,0,.28,0);
  box(m,[.29,.025,.24],steel,0,.35,0);
  cylinder(m,.08,.21,steel,[0,0,.45],'z');
  return m;
}
function panel(group,x,y,z,scale=1){
  const c=assembly(group,x,y,z);c.scale.setScalar(scale);
  box(c,[.32,.38,.13],graphite,0,0,0);
  box(c,[.275,.33,.025],steel,0,0,.07);
  box(c,[.21,.113,.022],rubber,0,.067,.09);
  box(c,[.17,.066,.012],0x46b9bd,0,.067,.106);
  for(const side of [-1,1]){
    cylinder(c,.045,.022,graphite,[side*.068,-.072,.10],'z');
    cylinder(c,.031,.026,side===1?0xd94731:0x26aa78,[side*.068,-.072,.12],'z');
  }
}
function support(group,x,z,height,w=.115){
  box(group,[w,height,w],graphite,x,height/2,z);
  box(group,[w+.09,.045,w+.09],steel,x,.024,z);
  cylinder(group,.037,.06,rubber,[x,.03,z]);
}
function helix(group,x,y,z,r,height,turns,wire,color){
  const points=Array.from({length:turns*18+1},(_,i)=>{
    const a=i*Math.PI/9;
    return new T.Vector3(x+r*Math.cos(a),y+height*i/(turns*18),z+r*Math.sin(a));
  });
  object(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),turns*18,wire,8),color);
}

// Uniones mecanizadas, mando de válvula y cajas de reducción.
function port(g,x,y,z,r,axis='x'){
  const s=axis==='-x'?-1:1;
  const a=assembly(g,x,y,z);
  if(axis==='x'||axis==='-x')a.rotation.y=s*Math.PI/2;
  if(axis==='y')a.rotation.x=-Math.PI/2;
  cylinder(a,r,.18,steel,[0,0,-.072],'z');
  flange(a,0,0,0,r*1.48,'z');
  mouth(a,0,0,.043,r*1.026);
}
function wheel(g,x,y,z,r=.177){
  ring(g,r,.021,x,y,z,'y',0xbd4128);
  cylinder(g,.05,.046,steel,[x,y,z]);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    rod(g,[x,y,z],[x+r*Math.cos(a),y,z+r*Math.sin(a)],.014,0xbd4128);
  }
}
function flangeRing(g,x,y,z,r){
  ring(g,r+.038,.044,x,y,z,'x',steel);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    cylinder(g,.018,.102,graphite,[x,y+(r+.036)*Math.sin(a),z+(r+.036)*Math.cos(a)],'x');
  }
}
function handValve(g,x,y,z,scale=1){
  const a=assembly(g,x,y,z);a.scale.setScalar(scale);
  cylinder(a,.121,.324,enamel,[0,0,0],'x');
  cylinder(a,.125,.242,deep,[0,.073,0]);
  for(const side of [-1,1])flange(a,side*.16,0,0,.169);
  cylinder(a,.153,.046,steel,[0,.197,0]);
  cylinder(a,.036,.203,steel,[0,.294,0]);
  wheel(a,0,.397,0);
}
function driveBase(g,x,y,z,scale=1,axis='z'){
  const a=assembly(g,x,0,z);
  if(axis==='x')a.rotation.y=Math.PI/2;
  if(axis==='-x')a.rotation.y=-Math.PI/2;
  drive(a,0,y,0,scale);
  const h=y-.245*scale;
  for(const side of [-1,1]){
    const x=side*.153*scale;
    box(a,[.092*scale,h,.557*scale],deep,x,h/2,0);
    box(a,[.165*scale,.052,.691*scale],steel,x,.03,0);
  }
}
function shroud(g,x,y,z,r,length,color=steel){
  const a=assembly(g,x,y,z);
  const skin=object(a,new T.CylinderGeometry(r,r,length,56,1,true,.79,4.59),color);
  skin.rotation.z=Math.PI/2;skin.material.side=T.DoubleSide;
  for(const side of [-1,1]){
    ring(a,r,.028,side*length/2,0,0,'x',deep);
    box(a,[.095,y-r*.75,.38],deep,side*length*.42,-y/2-r*.375,0);
    box(a,[.211,.069,.644],steel,side*length*.42,.035-y,0);
  }
}
function serviceTag(g,x,y,z,width=.239){
  const tag=assembly(g,x,y,z);tag.scale.setScalar(width/.239);
  box(tag,[.24,.129,.011],graphite,0,0,0);
  box(tag,[.038,.092,.009],brass,-.079,0,.009);
  for(let i=0;i<4;i++)box(tag,[i===0 ? 0.096:.128,.009,.008],alloy,.026,.036-i*.024,.009);
}

// Cámara de aire en corte, con embocaduras alineadas con los conductos de planta.
function airCabinet(g,kind){
  const mixing=kind==='mix-air', cool=kind==='cool-air';
  const part=(index,build)=>markNewParts(g,index,build);
  const inletHeights=mixing?[.665,1.485]:[1.075];
  part(mixing?3:1,()=>{
    skid(g,2.21,1.18);
    for(const x of [-.96,.96])for(const z of [-.558,.558])support(g,x,z,1.94,.073);
    for(const y of [.247,1.9]){
      box(g,[2.09,.121,1.207],deep,0,y,0);
      for(const z of [-.609,.609])box(g,[2.1,.037,.031],alloy,0,y,z);
    }
    for(const x of [-.969,.969]){
      box(g,[.11,1.623,1.154],metal,x,1.071,0);
      for(let j=0;j<8;j++)cylinder(g,.022,.026,alloy,[x,.375+j*.2,.605],'z');
    }
    box(g,[1.85,1.59,.056],graphite,0,1.075,-.581);
    const glass=box(g,[1.864,1.606,.018],0x69c4da,0,1.074,.591);
    glass.material.transparent=true;glass.material.opacity=.104;glass.material.depthWrite=false;glass.castShadow=false;
    if(mixing){
      box(g,[.59,.04,1.09],alloy,-.635,1.075,0);
      panel(g,.774,1.622,.621,.86);
    }else{
      for(let i=-9;i<=9;i++){
        const fin=box(g,[.888,1.312,.019],metal,0,1.071,i*.051);
        fin.material.metalness=.55;
      }
      for(const x of [-.281,.281]){
        for(let i=0;i<6;i++){
          const y=.508+i*.218;
          cylinder(g,.047,1.02,0xbc7949,[x,y,0],'z');
          if(i%2===0){
            const bend=object(g,new T.TorusGeometry(.109,.046,10,20,Math.PI),0xbc7949,x,y+.109,.509);
            bend.rotation.y=Math.PI/2;bend.rotation.z=Math.PI/2;
          }
        }
      }
    }
  });
  for(const [index,y] of inletHeights.entries())part(index,()=>{
    cylinder(g,.281,.37,alloy,[-1.174,y,0],'x');
    flangeRing(g,-1.349,y,0,.302);
    mouth(g,-1.36,y,0,.278,'-x');
  });
  part(4,()=>{
    cylinder(g,.321,.37,alloy,[1.174,1.075,0],'x');
    flangeRing(g,1.349,1.075,0,.341);
    mouth(g,1.36,1.075,0,.314,'x');
  });
  part(2,()=>{
    if(mixing){
      inletHeights.forEach((y,i)=>{
        for(let j=-2;j<=2;j++){
          const pivot=assembly(g,-.63,y+j*.128,0);
          rod(pivot,[0,0,-.55],[0,0,.542],.021,steel);
          box(pivot,[.158,.023,1.03],i?brass:enamel,0,0,0).rotation.z=i?-.44:.36;
          cylinder(pivot,.041,.043,deep,[0,0,.53],'z');
        }
        box(g,[.036,.561,.024],alloy,-.63,y,.556);
      });
    }else for(const sign of [-1,1]){
      const x=.281*sign;
      cylinder(g,.072,1.645,cool?deep:0xa85c36,[x,1.204,-.514]);
      flange(g,x,2.014,-.514,.111,'y');
      for(let i=0;i<6;i++)cylinder(g,.054,.137,steel,[x,.508+i*.218,-.477],'z');
    }
  });
  if(!mixing)part(3,()=>{
    if(cool){
      box(g,[1.47,.092,1.112],enamel,0,.354,0);
      line(g,[[.515,.354,.431],[.515,.354,.819],[.515,.148,.819],[.893,.148,.819],[.893,.263,.819],[1.244,.263,.819]],steel,.043);
      port(g,1.241,.263,.819,.054);
    }else{
      gauge(g,.718,1.436,.673,.143);
      cylinder(g,.034,.872,steel,[.718,1.436,.184],'z');
    }
  });
}

// Bocas abiertas de ventilación, con rejilla, transición y apoyos.
function airEnd(g,side,height,r,stacked=false){
  const x=side*3.415;
  const transition=object(g,new T.CylinderGeometry(.419,r,.531,40,1,true),steel,x,height,0);
  transition.rotation.z=-side*Math.PI/2;
  transition.material.side=T.DoubleSide;
  ring(g,.418,.035,x+side*.266,height,0,'x',deep);
  for(let i=-4;i<=4;i++){
    const y=.086*i;
    box(g,[.048,.024,2*Math.sqrt(.417**2-y**2)],graphite,x+side*.253,height+y,0).rotation.z=-side*.38;
  }
  if(!stacked){
    support(g,x,0,height-.312,.086);
    box(g,[.407,.06,.656],steel,x,.033,0);
  }
}

function machine(group, kind) {
  const part=(index,build)=>markNewParts(group,index,build);
  switch (kind) {
    case 'warm-air':
    case 'mix-air':
    case 'cool-air': airCabinet(group,kind);break;
    case 'tank':
      vessel(group, .62, 1.36, metal);
      cylinder(group, .11, .53, accent, [0, 2.02, 0]); break;
    case 'boiler':
      part(1,()=>{
        skid(group,1.84,1.078);
        cylinder(group,.652,1.916,alloy,[0,1.03,0],'x');
        for(const side of [-1,1]){
          cylinder(group,.684,.142,deep,[side*.897,1.03,0],'x');
          for(let i=0;i<16;i++){
            const a=i*Math.PI/8;
            cylinder(group,.024,.057,alloy,[side*.984,1.03+.62*Math.cos(a),.62*Math.sin(a)],'x');
          }
          box(group,[.212,.42,1.12],deep,side*.618,.261,0);
          ring(group,.659,.022,side*.613,1.03,0,'x',steel);
        }
        serviceTag(group,.24,1.057,.657,.299);
      });
      part(0,()=>{
        cylinder(group,.437,.171,steel,[-1.048,1.03,0],'x');
        cylinder(group,.269,.401,0xb34422,[-1.27,1.03,0],'x');
        mouth(group,-1.478,1.03,0,.246,'-x');
        drive(group,-1.299,1.029,.451,.651).rotation.y=Math.PI;
        line(group,[[-1.218,.836,0],[-1.218,.531,0],[-1.591,.531,0]],brass,.054);
      });
      part(4,()=>{
        cylinder(group,.164,1.072,metal,[.58,2.068,0]);
        for(const y of [1.746,2.464])flange(group,.58,y,0,.204,'y');
        mouth(group,.58,2.612,0,.181,'y');
        gauge(group,-.418,1.339,.602,.129);panel(group,-.588,.895,.676);
        for(const y of [.695,1.394])rod(group,[-.153,y,.481],[-.153,y,.728],.028);
        rod(group,[-.153,.695,.728],[-.153,1.394,.728],.027,enamel);
      });
      part(3,()=>{cylinder(group,.107,.372,steel,[-.134,1.823,0]);port(group,-.134,2.016,0,.113,'y');});
      part(2,()=>{cylinder(group,.085,.378,steel,[.664,.809,.715],'z');port(group,.664,.809,.914,.102,'z');});
      break;
    case 'reactor-combustion':
      part(3,()=>{
        skid(group,1.865,.972);
        cylinder(group,.528,1.835,steel,[0,1.02,0],'x');
        for(const x of [-.799,.799]){
          cylinder(group,.573,.117,deep,[x,1.02,0],'x');
          box(group,[.158,.506,.771],deep,x,.307,0);
        }
        for(let i=-1;i<=1;i++){
          cylinder(group,.126,.18,deep,[i*.418,1.074,.563],'z');
          cylinder(group,.091,.016,0x97341a,[i*.418,1.074,.662],'z');
          bolts(group,i*.418,1.074,.653,.105,6,.011);
        }
        gauge(group,.493,1.59,.103,.095);
        rod(group,[.493,1.469,.083],[.493,1.596,.083],.034);
      });
      part(0,()=>{line(group,[[-1.757,1.02,0],[-1.095,1.02,0]],brass,.078);port(group,-1.735,1.02,0,.091,'-x');});
      part(1,()=>{line(group,[[-1.131,1.129,0],[-1.131,1.755,0],[-1.7,1.755,0]],deep,.125);port(group,-1.707,1.755,0,.123,'-x');});
      part(2,()=>{cylinder(group,.322,.424,0xa44825,[-1.068,1.02,0],'x');flange(group,-.922,1.02,0,.433);});
      part(4,()=>{
        const hood=object(group,new T.CylinderGeometry(.212,.519,.392,42),deep,1.101,1.02,0);
        hood.rotation.z=-Math.PI/2;
        port(group,1.436,1.02,0,.21);
      });
      break;
    case 'humidifier':
      part(1,()=>{
        skid(group,1.76,1.06);
        for(const x of [-.84,.84])for(const z of [-.53,.53])support(group,x,z,1.63,.078);
        for(const y of [.195,1.585])box(group,[1.81,.18,1.16],deep,0,y,0);
        for(const x of [-.798,.798])box(group,[.22,1.3,1.13],steel,x,.91,0);
        box(group,[1.45,1.28,.06],graphite,0,.92,-.55);
        for(let i=-5;i<=5;i++)box(group,[.026,1.19,.1],dark,i*.12,.91,-.48);
        for(const y of [.315,1.49])box(group,[1.41,.085,.065],alloy,0,y,.539);
        const glass=box(group,[1.36,1.12,.016],0x78c5d9,0,.902,.535);
        glass.material.transparent=true;glass.material.opacity=.17;glass.material.depthWrite=false;glass.castShadow=false;
        box(group,[1.39,.065,.95],enamel,0,.32,0);
      });
      for(const side of [-1,1])part(side<0?0:4,()=>{
        cylinder(group,.315,.36,steel,[side*1.032,.91,0],'x');
        flange(group,side*1.22,.91,0,.384);
        mouth(group,side*1.262,.91,0,.31,side>0?'x':'-x');
      });
      part(2,()=>{
        line(group,[[-.43,1.4,0],[.58,1.4,0],[.58,1.84,0],[-.37,1.84,0]],cold,.041);
        for(const x of [-.43,0,.43]){
          cylinder(group,.038,.136,steel,[x,1.34,0]);
          object(group,new T.CylinderGeometry(.046,.085,.103,18),brass,x,1.23,0);
          for(let i=-3;i<=3;i++)rod(group,[x+i*.01,1.18,0],[x+i*.059,.38,0],.004,0x91def8);
        }
      });
      part(3,()=>{panel(group,.788,1.297,.617,.96);gauge(group,-.79,1.32,.6,.105);});
      break;
    case 'mixer':
    case 'reactor': {
      const reaction=kind==='reactor';
      part(1,()=>{
        shell(group,()=>vessel(group,.66,1.55,steel));
        skid(group,1.14,.84);
        for(const x of [-.6,.6])box(group,[.11,.085,.93],deep,x,.132,0);
      });
      part(0,()=>{
        for(const side of [-1,1]){
          line(group,[[side*.4,2.04,0],[side*.4,2.4,0],[side*1.015,2.4,0]],side>0?enamel:deep,.064);
          flange(group,side*.965,2.4,0,.125);
          mouth(group,side*1.03,2.4,0,.084,side>0?'x':'-x');
        }
      });
      part(reaction?2:3,()=>{
        cylinder(group,.166,.24,graphite,[0,2.377,0]);
        drive(group,0,2.695,0,.715).rotation.x=Math.PI/2;
      });
      part(2,()=>{
        joint(group,[0,0,0],'y',2.1,()=>{
          cylinder(group,.046,1.88,steel,[0,1.392,0]);
          for(const y of [.661,1.414]){
            cylinder(group,.102,.151,deep,[0,y,0]);
            for(let i=0;i<4;i++){
              const arm=assembly(group,0,y,0);
              arm.rotation.y=i*Math.PI/2+y;
              box(arm,[.454,.155,.034],alloy,.273,0,0).rotation.x=.65;
            }
          }
        });
      });
      if(reaction)part(3,()=>{
        helix(group,0,.656,0,.718,1.126,6,.042,0xba7047);
        for(const y of [.656,1.782]){
          line(group,[[.718,y,0],[.718,y,.332],[1.01,y,.332]],steel,.047);
          flange(group,1.01,y,.332,.099);
        }
      });
      part(4,()=>{
        line(group,[[0,.31,0],[0,.174,0],[0,.174,.938]],enamel,.069);
        flange(group,0,.174,.909,.124,'z');mouth(group,0,.174,.964,.079);
      });
      break;
    }
    case 'heater':
      part(3,()=>{
        cylinder(group,.641,.24,graphite,[0,.121,0]);
        for(const y of [.295,1.987]){cylinder(group,.607,.138,steel,[0,y,0]);ring(group,.601,.025,0,y,0,'y',deep);}
        const wall=object(group,new T.CylinderGeometry(.587,.587,1.6,64,1,true,.98,4.88),alloy,0,1.142,0);
        wall.material.side=T.DoubleSide;
        for(const a of [.98,5.86])rod(group,[.587*Math.sin(a),.33,.587*Math.cos(a)],[.587*Math.sin(a),1.964,.587*Math.cos(a)],.024,deep);
      });
      part(1,()=>helix(group,0,.483,0,.439,1.295,7,.057,0xb96a36));
      part(0,()=>{line(group,[[-.944,.483,0],[-.62,.483,0],[-.62,.483,-.693],[.439,.483,-.693],[.439,.483,0]],steel,.062);port(group,-.94,.483,0,.079,'-x');});
      part(2,()=>{cylinder(group,.21,1.64,0xb44b22,[0,1.139,0]);for(let i=0;i<11;i++)ring(group,.22,.021,0,.47+i*.13,0,'y',brass);});
      part(4,()=>{line(group,[[.439,1.778,0],[.955,1.778,0]],steel,.066);flange(group,.944,1.778,0,.125);rod(group,[0,2.012,0],[0,2.212,0],.037);gauge(group,0,2.211,.041,.138);});
      break;
    case 'evaporator':
    case 'crystal-evap': {
      const crystal=kind==='crystal-evap';
      part(0,()=>{vessel(group,.61,1.58,steel);skid(group,1,.86);});
      part(crystal?1:2,()=>{line(group,[[-1.128,.91,0],[-.59,.91,0]],enamel);flange(group,-1.096,.91,0);});
      part(crystal?2:1,()=>{
        cylinder(group,.255,1.306,steel,[1.114,1.096,0]);
        for(const y of [.48,1.72]){flange(group,1.114,y,0,.3,'y');line(group,[[.534,y,0],[1.114,y,0]],hot,.066);}
        for(const y of [.717,1.473]){line(group,[[1.114,y,.2],[1.114,y,.514]],hot,.063);flange(group,1.114,y,.506,.126,'z');}
        for(const z of [-.13,.13])support(group,1.114,z,.482,.074);
      });
      part(3,()=>{line(group,[[0,2.133,0],[0,2.693,0],[1.104,2.693,0]],steel,.118);flange(group,1.074,2.693,0,.19);mouth(group,1.128,2.693,0,.13,'x');});
      part(4,()=>{line(group,[[0,.34,0],[0,.195,0],[0,.195,1.04]],enamel);flange(group,0,.195,.99,.143,'z');mouth(group,0,.195,1.05,.093);});
      break;
    }
    case 'water-boiler':
      part(0,()=>{vessel(group,.602,1.534,steel);skid(group,1.012,.885);});
      part(1,()=>{line(group,[[-1.179,.91,0],[-.612,.91,0]],deep);port(group,-1.179,.91,0,.093,'-x');});
      part(2,()=>{cylinder(group,.228,.452,0xb66b3a,[0,.723,.635],'z');flange(group,0,.723,.848,.234,'z');panel(group,0,.723,.936,.782);});
      part(3,()=>{line(group,[[0,2.027,0],[0,2.616,0],[1.092,2.616,0]],alloy,.105);port(group,1.091,2.616,0,.105);});
      part(4,()=>{gauge(group,.227,1.681,.621,.155);rod(group,[.295,1.361,.426],[.295,1.361,.683],.026);panel(group,.295,1.361,.686,.711);});
      break;
    case 'crystal-cool':
      part(0,()=>{
        shell(group,()=>vessel(group,.648,1.525,steel));
        skid(group,1.096,.923);
      });
      part(1,()=>{
        drive(group,0,2.585,0,.766).rotation.x=Math.PI/2;
        joint(group,[0,0,0],'y',1.65,()=>{
          cylinder(group,.047,1.898,steel,[0,1.446,0]);
          for(const y of [.621,1.16])for(const a of [0,Math.PI/2])box(group,[.896,.108,.055],enamel,0,y,0).rotation.y=a;
        });
      });
      part(2,()=>{
        helix(group,0,.561,0,.704,1.269,7,.05,deep);
        for(const y of [.561,1.83]){line(group,[[.704,y,0],[.704,y,.461],[1.04,y,.461]],deep,.05);port(group,1.036,y,.461,.068);}
      });
      part(3,()=>{line(group,[[-1.102,1.531,0],[-.51,1.531,0]],steel,.082);port(group,-1.097,1.531,0,.102,'-x');});
      part(4,()=>{line(group,[[0,.319,0],[0,.165,0],[0,.165,1.051]],enamel);port(group,0,.165,1.051,.098,'z');});
      break;
    case 'distillation': {
      part(0,()=>{line(group,[[-1.193,1.65,0],[-.325,1.65,0]],deep);port(group,-1.18,1.65,0,.095,'-x');});
      part(1,()=>{
        const column=assembly(group);
        cylinder(column,.43,2.724,metal,[0,1.815,0]);
        for(const y of [.445,3.167]){const head=object(column,new T.SphereGeometry(.431,36,20),steel,0,y,0);head.scale.y=.39;}
        for(let i=0;i<8;i++)ring(column,.439,.022,0,.512+i*.367,0,'y',deep);
        for(const x of [-.285,.285])for(const z of [-.247,.247])support(group,x,z,.504);
        platform(group,.43,2.884);ladder(group,0,.673,3.134,.019);
      });
      for(const upper of [true,false])part(upper?2:3,()=>{
        const y=upper?2.703:.576;
        cylinder(group,.211,.881,alloy,[1.231,y,0],'x');
        for(const x of [.818,1.64])flange(group,x,y,0,.245);
        line(group,[[0,upper?3.197:.346,0],[0,upper?3.582:.196,0],[1.239,upper?3.582:.196,0],[1.239,y,0]],steel,.071);
        line(group,[[.914,y,0],[.426,y,0]],enamel,.061);
        support(group,1.487,-.118,y-.118,.083);
        for(const x of [1.022,1.451])port(group,x,y,.319,.061,'z');
      });
      part(4,()=>{for(const y of [.576,2.703]){line(group,[[1.63,y,0],[2.113,y,0]],deep,.077);port(group,2.126,y,0,.084);}});
      break;
    }
    case 'purge':
    case 'recycle':
      part(0,()=>{vessel(assembly(group,-1.58),.308,.828,steel);line(group,[[-2.391,.91,0],[-1.58,.91,0]],deep);});
      part(1,()=>{vessel(group,.461,1.478,steel);line(group,[[-1.58,.91,0],[1.58,.91,0]],enamel);});
      part(2,()=>{vessel(assembly(group,1.58),.33,1.036,steel);line(group,[[1.58,.91,0],[2.391,.91,0]],deep);});
      part(3,()=>{line(group,[[1.58,1.411,0],[1.58,2.351,0],[-1.58,2.351,0],[-1.58,1.324,0]],enamel,.074);handValve(group,.649,2.351,0,.711);});
      part(4,()=>{
        if(kind==='purge'){line(group,[[1.58,1.968,0],[2.46,1.968,0]],hot,.069);handValve(group,2.034,1.968,0,.681);}
        else for(const x of [-.887,.887])flange(group,x,.91,0,.17);
      });
      break;
    case 'compressor-multi':
      for(const side of [-1,1])part(side<0?0:2,()=>{
        const pump=assembly(group,side*1.61,0,0);pump.scale.setScalar(.746);
        machine(pump,'compressor-piston');
      });
      part(1,()=>{
        const cooler=assembly(group);cooler.scale.setScalar(.714);platePack(cooler);
        line(group,[[-.92,1.646,0],[-.92,1.895,0],[-.754,1.895,0],[-.754,1.037,.227],[-.604,1.037,.227]],hot,.073);
        line(group,[[.604,.439,.227],[.746,.439,.227],[.746,1.301,0],[.852,1.301,0]],enamel,.065);
      });
      part(3,()=>{line(group,[[-2.985,1.305,0],[-2.373,1.305,0]],enamel);port(group,-2.985,1.305,0,.084,'-x');});
      part(4,()=>{line(group,[[2.301,1.644,0],[2.301,1.86,0],[2.836,1.86,0]],hot);port(group,2.836,1.86,0,.085);});
      break;
    case 'chiller':
      for(const [i,unit,x,z] of [[0,'exchanger',-1.31,.658],[1,'screw',1.051,.736],[2,'exchanger',1.051,-.751],[3,'valve',-1.31,-.751]]){
        part(i,()=>{const stage=assembly(group,x,0,z);stage.scale.setScalar(.648);machine(stage,unit);});
      }
      part(4,()=>{
        skid(group,4.422,2.306);
        for(const x of [-1.31,1.051])box(group,[.155,.105,2.32],dark,x,.054,0);
        line(group,[[-.744,.94,.865],[-.215,.94,.865],[-.215,1.191,.591],[.283,1.191,.591]],cold,.052);
        line(group,[[1.821,.758,.885],[1.977,.758,.885],[1.977,.94,-.544],[1.6,.94,-.544]],hot,.052);
        line(group,[[.514,.395,-.544],[-.455,.395,-.544],[-.455,.591,-.751],[-.9,.591,-.751]],steel,.052);
        line(group,[[-1.729,.59,-.751],[-2.065,.59,-.751],[-2.065,.395,.865],[-1.858,.395,.865]],cold,.052);
      });
      break;
    case 'splitter':
    case 'bypass': {
      const loop=kind==='bypass';
      part(0,()=>{line(group,[[-1.7,.95,0],[-.63,.95,0]],enamel,.111);port(group,-1.69,.95,0,.117,'-x');});
      part(loop?0:1,()=>{cylinder(group,.143,.338,deep,[-.64,.95,0],'x');cylinder(group,.128,.33,deep,[-.64,1.054,0]);});
      part(loop?1:2,()=>{
        line(group,[[-.64,.95,0],[1.66,.95,0]],enamel,.106);
        if(loop){
          cylinder(group,.263,.736,alloy,[.18,.95,0],'x');
          for(const x of [-.17,.53])flange(group,x,.95,0,.29);
          gauge(group,.18,.991,.283,.112);
        }else port(group,1.66,.95,0,.11);
      });
      part(loop?2:3,()=>{
        line(group,[[-.64,1.129,0],[-.64,1.76,0],...(loop?[[1.177,1.76,0],[1.177,.946,0]]:[[1.66,1.76,0]])],steel,.092);
        if(!loop)port(group,1.66,1.76,0,.106);
      });
      if(loop)part(3,()=>{cylinder(group,.154,.337,deep,[1.177,.95,0],'x');cylinder(group,.143,.254,deep,[1.177,1.011,0]);port(group,1.66,.95,0,.11);});
      part(4,()=>{
        handValve(group,.176,1.76,0);
        handValve(group,loop?-.347:.39,.95,0,loop ? 0.88:1);
        for(const x of [-1.21,1.43]){support(group,x,0,.84);ring(group,.123,.022,x,.95,0,'x');box(group,[.264,.062,.52],steel,x,.035,0);}
      });
      break;
    }
    case 'pipe':
      part(0,()=>cylinder(group,.195,3.49,steel,[0,.91,0],'x'));
      for(const side of [-1,1]){
        part(1,()=>{flange(group,side*1.14,.91,0,.282);port(group,side*1.736,.91,0,.193,side>0?'x':'-x');});
        part(3,()=>{
          cylinder(group,.212,.246,deep,[side*.772,.91,0],'x');
          for(const x of [.668,.876])ring(group,.217,.018,x*side,.91,0,'x',alloy);
          support(group,.772*side,0,.716,.116);
          box(group,[.218,.064,.654],dark,.772*side,.04,0);
        });
        part(4,()=>{cylinder(group,.038,.47,steel,[side*1.409,1.293,0]);gauge(group,side*1.409,1.542,.026,.159);});
      }
      part(2,()=>handValve(group,0,.91,0,1.85));
      break;
    case 'pump':
      part(2,()=>{
        const shape=new T.Shape();
        shape.moveTo(-.49,.56);shape.bezierCurveTo(-.69,.83,-.50,1.39,-.04,1.45);
        shape.bezierCurveTo(.24,1.49,.48,1.40,.62,1.19);
        shape.lineTo(.73,1.11);shape.lineTo(.54,.93);
        shape.bezierCurveTo(.59,.57,.29,.29,-.05,.30);shape.bezierCurveTo(-.28,.31,-.42,.39,-.49,.56);
        object(group,new T.ExtrudeGeometry(shape,{depth:.48,bevelEnabled:true,bevelSize:.035,bevelThickness:.025,bevelSegments:3,curveSegments:20}),deep,0,0,-.02);
        cylinder(group,.538,.065,enamel,[0,.87,.482],'z');
        bolts(group,0,.87,.529,.481,12,.033);
        ring(group,.393,.022,0,.87,.511,'z',deep);
        for(const x of [-.327,.327])box(group,[.134,.369,.324],deep,x,.368,.222);
      });
      part(0,()=>{cylinder(group,.214,.38,deep,[0,.87,.641],'z');port(group,0,.87,.825,.211,'z');});
      part(3,()=>{
        driveBase(group,0,.87,-1.01,1.21);
        cylinder(group,.127,.532,steel,[0,.87,-.276],'z');
        cylinder(group,.184,.374,brass,[0,.87,-.305],'z');
        for(let i=0;i<5;i++)ring(group,.185,.013,0,.87,-.16-i*.069,'z',graphite);
      });
      part(4,()=>{line(group,[[.406,1.108,.2],[.72,1.447,.2],[1.149,1.447,.2]],deep,.149);port(group,1.146,1.447,.2,.154);});
      box(group,[1.186,.17,2.307],graphite,0,.108,-.472);
      for(const x of [-.491,.491])for(const z of [-1.463,.535])cylinder(group,.044,.216,steel,[x,.108,z]);
      serviceTag(group,0,.114,.684,.216);
      break;
    case 'pump-pd':
      part(1,()=>{
        skid(group,1.531,1.78,0,-.381);
        for(const x of [-.385,.385])support(group,x,0,.405,.186);
        for(const y of [.66,1.34]){
          cylinder(group,.473,.508,deep,[0,y,-.315],'z');
          ring(group,.422,.038,0,y,.405,'z',alloy);
          for(const x of [-.463,.463])box(group,[.112,.76,.563],enamel,x,y,.153);
        }
        box(group,[.97,1.021,.515],deep,0,1,-.318);
        for(const sign of [-1,1]){
          const y=1+sign*.34;
          const lid=cylinder(group,.423,.019,alloy,[0,y,.442],'z');
          lid.material.transparent=true;lid.material.opacity=.115;lid.material.depthWrite=false;lid.castShadow=false;
          for(let j=-3;j<=3;j++){
            const a=j*Math.PI/6;
            cylinder(group,.028,.056,graphite,[.421*Math.sin(a),y+sign*.421*Math.cos(a),.449],'z');
          }
        }
      });
      part(2,()=>{gear(group,1.34,1,brass);gear(group,.66,-1,steel);});
      part(3,()=>driveBase(group,0,.66,-.958,1.017));
      for(const side of [-1,1])part(side<0?0:4,()=>{
        line(group,[[side*1.187,1,0],[side*.453,1,0]],metal,.156);
        port(group,side*1.187,1,0,.153,side<0?'-x':'x');
        flange(group,side*.628,1,0,.19);
      });
      break;
    case 'fan-axial':
    case 'fan-mixed':
    case 'compressor-axial': {
      const mixed=kind==='fan-mixed',compress=kind==='compressor-axial';
      const radius=mixed ? 0.672:.771;
      skid(group,1.85,.92);
      part(2,()=>shroud(group,0,1.05,0,radius+.043,2.016));
      part(0,()=>flangeRing(group,-1.02,1.05,0,radius));
      part(4,()=>flangeRing(group,1.02,1.05,0,radius));
      part(3,()=>{
        cylinder(group,.13,2.036,steel,[0,1.05,0],'x');
        drive(group,.616,1.05,0,.81).rotation.y=-Math.PI/2;
        for(const z of [-1,1])rod(group,[.73,1.05,0],[.73,.631,z*radius*.837],.041,deep);
      });
      part(1,()=>{
        if(mixed){
          const cone=object(group,new T.CylinderGeometry(.41,.124,1.08,40),steel,-.254,1.05,0);
          cone.rotation.z=-Math.PI/2;
          axialRotor(group,-.36,.645,enamel,8,.52);
          axialRotor(group,.066,.606,alloy,9,-.39);
        }else if(compress){
          for(let i=0;i<6;i++){
            cylinder(group,.192+i*.032,.198,deep,[-.768+i*.218,1.05,0],'x');
            axialRotor(group,-.768+i*.218,.757,i%2?metal:enamel,12,i%2?-.31:.34);
          }
        }else{
          cylinder(group,.225,.357,deep,[-.443,1.05,0],'x');
          axialRotor(group,-.443,.735,enamel,7,.62);
          for(let i=1;i<5;i++)ring(group,.152*i,.009,-1.06,1.05,0,'x',steel);
          for(let i=0;i<5;i++)box(group,[.019,1.515,.015],dark,-1.06,1.05,0).rotation.x=i*Math.PI/5;
        }
      });
      break;
    }
    case 'compressor-piston':
      part(2,()=>{
        skid(group,1.51,1.063);
        box(group,[1.18,.678,.854],deep,0,.487,0);
        cylinder(group,.312,.113,steel,[0,.475,.466],'z');
        bolts(group,0,.475,.543,.252,10);
        cylinder(group,.403,.892,deep,[0,1.225,0]);
        for(let i=0;i<9;i++)cylinder(group,.444,.037,steel,[0,.872+i*.092,0]);
        cylinder(group,.47,.207,enamel,[0,1.734,0]);
        for(let i=0;i<6;i++)cylinder(group,.034,.221,steel,[.363*Math.cos(i*Math.PI/3),1.749,.363*Math.sin(i*Math.PI/3)]);
      });
      part(1,()=>{
        const piston=assembly(group);
        cylinder(piston,.348,.219,brass,[0,1.228,0]);
        for(const y of [1.266,1.308])ring(piston,.348,.009,0,y,0,'y',graphite);
        const wheel=assembly(group,0,.475,0);
        cylinder(wheel,.244,.137,deep,[0,0,0],'z');
        cylinder(wheel,.066,.199,steel,[.202,0,.083],'z');
        const connecting=assembly(group);
        const length=.753;
        cylinder(connecting,.053,length,alloy,[0,length/2,0]);
        for(const y of [0,length])cylinder(connecting,.076,.12,steel,[0,y,0],'z');
        wheel.userData.animate=t=>{
          const phi=t*3.5, dx=.202*Math.cos(phi),dy=.202*Math.sin(phi);
          wheel.rotation.z=phi;
          connecting.position.set(dx,.475+dy,.16);
          connecting.rotation.z=Math.asin(dx/length);
          piston.position.y=dy+Math.sqrt(length*length-dx*dx)-length;
        };
        wheel.userData.animate(0);
      });
      part(3,()=>driveBase(group,0,.482,-.842,.932));
      part(0,()=>{line(group,[[-1.03,1.749,0],[-.335,1.749,0]],deep,.11);port(group,-1.03,1.749,0,.102,'-x');});
      part(4,()=>{line(group,[[.399,1.749,0],[.923,1.749,0],[.923,2.201,0]],hot,.097);port(group,.923,2.201,0,.102,'y');gauge(group,.41,1.733,.299);});
      break;
    case 'compressor-centrifugal':
    case 'fan': {
      const compress=kind==='compressor-centrifugal';
      part(2,()=>{
        skid(group,1.31,1.412,0,-.287);
        for(const x of [-.37,.37])support(group,x,0,.523,.162);
        const face=new T.Shape();
        face.moveTo(.092,1.785);
        face.bezierCurveTo(-.95,1.786,-.979,.354,-.049,.319);
        face.bezierCurveTo(.531,.295,.793,.797,.593,1.25);
        face.lineTo(1.023,1.25);face.lineTo(1.023,1.785);face.closePath();
        object(group,new T.ExtrudeGeometry(face,{depth:.532,bevelEnabled:true,bevelSize:.029,bevelThickness:.028,bevelSegments:3,curveSegments:28}),deep,0,0,-.3);
        cylinder(group,.576,.084,steel,[0,1.03,.28],'z');
        bolts(group,0,1.03,.331,.532,12);
        cylinder(group,.469,.036,graphite,[0,1.03,.324],'z');
      });
      part(0,()=>{
        ring(group,.445,.042,0,1.03,.429,'z',alloy);
        const inlet=object(group,new T.CylinderGeometry(.449,.497,.125,48,1,true),steel,0,1.03,.377);
        inlet.rotation.x=Math.PI/2;inlet.material.side=T.DoubleSide;
      });
      part(1,()=>{
        joint(group,[0,1.03,0],'z',-3.45,()=>{
          for(let i=0;i<12;i++){
            const arm=assembly(group,0,1.03,.374);arm.rotation.z=i*Math.PI/6;
            box(arm,[.059,.299,.067],compress?brass:enamel,0,.263,0).rotation.z=.338;
          }
          cylinder(group,.139,.109,steel,[0,1.03,.384],'z');bolts(group,0,1.03,.441,.092,6,.013);
        });
      });
      part(3,()=>driveBase(group,0,1.03,-.786,1.179));
      part(4,()=>{
        if(compress){
          line(group,[[.886,1.513,0],[1.242,1.513,0],[1.242,2.141,0]],steel,.178);
          port(group,1.242,2.143,0,.172,'y');
        }else{
          box(group,[.065,.638,.676],steel,1.055,1.518,-.029);
          box(group,[.026,.486,.507],graphite,1.09,1.518,-.029);
          for(let i=0;i<5;i++)box(group,[.037,.029,.519],metal,1.118,1.339+i*.09,-.029);
        }
      });
      break;
    }
    case 'screw':
      part(2,()=>{
        box(group,[1.972,.769,1.034],deep,0,.526,0);
        skid(group,2.169,.911);
        for(const x of [-.884,.884]){
          box(group,[.106,.678,1.017],steel,x,1.17,0);
          for(const z of [-.232,.232])ring(group,.238,.021,x+.06,1.17,z,'x',dark);
        }
        const guard=box(group,[1.705,.586,1.02],alloy,0,1.18,0);
        guard.material.transparent=true;guard.material.opacity=.15;guard.material.depthWrite=false;guard.castShadow=false;
        for(let i=0;i<8;i++)box(group,[.423,.022,.019],graphite,-.492,.393+i*.047,.525);
        panel(group,.565,.521,.55,1.12);serviceTag(group,0,.547,.527);
      });
      part(1,()=>{
        for(const sign of [-1,1]){
          const rotor=assembly(group,-.833,1.17,.236*sign);
          rotor.rotation.z=-Math.PI/2;
          rotor.rotation.order='ZYX';
          rotor.userData.animate=t=>{rotor.rotation.y=sign*2.2*t;};
          cylinder(rotor,.145,1.685,steel,[0,.841,0]);
          for(let i=0;i<4;i++){
            const thread=assembly(rotor);thread.rotation.y=i*Math.PI/2+sign*.36;
            const path=Array.from({length:40},(_,j)=>{
              const angle=j/39*sign*5.19;
              return new T.Vector3(.145*Math.cos(angle),j/39*1.664,.145*Math.sin(angle));
            });
            object(thread,new T.TubeGeometry(new T.CatmullRomCurve3(path),40,.085,12),sign>0?brass:enamel);
          }
        }
      });
      part(3,()=>driveBase(group,-1.365,1.17,.236,1.068,'x'));
      // El eje del accionamiento es paralelo a los tornillos.
      part(0,()=>{line(group,[[-.716,1.165,-.224],[-.716,1.837,-.224],[-1.178,1.837,-.224]],steel,.115);port(group,-1.178,1.837,-.224,.114,'-x');});
      part(4,()=>{line(group,[[.924,1.17,.23],[1.219,1.17,.23],[1.219,.516,.23],[.968,.516,.23]],hot,.082);port(group,1.192,1.17,.23,.114);gauge(group,1.214,.797,.32);});
      break;
    case 'exchanger': platePack(group, hot); break;
    case 'traydryer':
      part(0,()=>{
        skid(group,1.78,1.23);
        box(group,[1.744,1.949,.152],deep,0,1.074,-.525);
        for(const x of [-.812,.812])box(group,[.119,1.951,1.163],alloy,x,1.074,0);
        for(const y of [.163,2])box(group,[1.744,.149,1.206],deep,0,y,0);
        for(const y of [.366,1.798])box(group,[.129,.237,.085],dark,-.815,y,.62);
        panel(group,.811,1.59,.635,.77);
      });
      part(1,()=>{
        for(let j=0;j<5;j++){
          const y=.494+j*.298;
          box(group,[1.511,.036,.979],steel,0,y,.067);
          box(group,[1.502,.091,.044],alloy,0,y+.04,.549);
          box(group,[.32,.031,.061],dark,0,y+.041,.588);
          for(let i=0;i<7;i++)box(group,[.142,.057,.69],0xc69251,-.601+i*.201,y+.044,.092);
        }
      });
      part(2,()=>{
        cylinder(group,.274,.376,deep,[-1.033,1.416,0],'x');
        drive(group,-1.387,1.416,0,.677).rotation.y=Math.PI/2;
        flangeRing(group,-1.17,1.416,0,.242);
      });
      part(3,()=>{
        for(let i=-2;i<=2;i++)rod(group,[-.677,.323,i*.163],[.677,.323,i*.163],.032,0xbb5b2e);
        box(group,[1.439,.08,.059],0xb96832,0,.327,.516);
      });
      part(4,()=>{line(group,[[.761,1.75,0],[1.123,1.75,0],[1.123,2.168,0]],steel,.142);port(group,1.123,2.149,0,.146,'y');});
      break;
    case 'filterpress':
      part(0,()=>{
        for(let i=0;i<11;i++){
          const x=-.665+i*.133;
          box(group,[.074,1.062,1.014],alloy,x,1.054,0);
          for(const z of [-.535,.535])box(group,[.075,.112,.14],deep,x,1.221,z);
        }
      });
      part(1,()=>{for(let i=0;i<10;i++)box(group,[.032,.978,1.018],0x9d8157,-.599+i*.133,1.057,0);});
      part(2,()=>{
        for(const x of [-.84,.84]){
          box(group,[.18,1.23,1.18],deep,x,1.06,0);
          for(const z of [-.52,.52])support(group,x,z,.549);
        }
        for(const z of [-.55,.55])cylinder(group,.041,1.918,metal,[0,1.12,z],'x');
        cylinder(group,.168,.433,steel,[1.089,1.066,0],'x');
        flange(group,1.27,1.066,0,.195);cylinder(group,.08,.361,graphite,[1.357,1.066,0],'x');
        gauge(group,1.173,1.251,.105,.095);
      });
      part(3,()=>{cylinder(group,.119,.382,steel,[-1.088,1.05,0],'x');port(group,-1.234,1.05,0,.122,'-x');});
      part(4,()=>{box(group,[1.64,.084,.945],steel,0,.452,0);line(group,[[0,.45,0],[0,.39,.8],[0,.39,1.081]],enamel,.091);port(group,0,.39,1.086,.088,'z');});
      break;
    case 'wall':
      part(0,()=>box(group,[.061,1.868,1.256],0xb65a37,-.501,1.049,0));
      part(1,()=>{for(let j=0;j<8;j++)for(let i=0;i<3;i++)box(group,[.473,.224,.404],j%2?0x954a38:0xb66643,-.234,.234+j*.233,-.416+i*.416);});
      part(2,()=>{for(let i=0;i<8;i++)box(group,[.266,.23,1.279],i%2?0xcfba69:0xbda45d,.138,.234+i*.233,0);});
      part(3,()=>{box(group,[.08,1.892,1.325],steel,.316,1.05,0);for(const z of [-.515,0,.515])box(group,[.034,1.91,.056],deep,.369,1.05,z);});
      part(4,()=>{
        for(const side of [-1,1]){
          const layer=box(group,[.093,1.846,1.257],side<0?hot:cold,side<0?-.59:.449,1.043,0);
          layer.material.transparent=true;layer.material.opacity=.32;layer.material.depthWrite=false;layer.castShadow=false;
        }
      });
      box(group,[1.365,.114,1.443],graphite,-.058,.057,0);
      break;
    case 'dryer':
      part(1,()=>{
        skid(group,1.72,.96);
        joint(group,[0,1.03,0],'x',.68,()=>{
          cylinder(group,.592,1.686,steel,[0,1.03,0],'x');
          for(let i=0;i<8;i++){
            const angle=i*Math.PI/4;
            box(group,[1.485,.02,.034],metal,0,1.03+.59*Math.cos(angle),.59*Math.sin(angle)).rotation.x=angle;
          }
          for(let i=0;i<36;i++){
            const angle=i*Math.PI/18;
            box(group,[.088,.051,.051],brass,0,1.03+.647*Math.cos(angle),.647*Math.sin(angle)).rotation.x=angle;
          }
        });
        for(const x of [-.565,.565]){
          cylinder(group,.646,.141,graphite,[x,1.03,0],'x');
          for(const dx of [-.07,.07])ring(group,.639,.019,x+dx,1.03,0,'x',alloy);
          for(const z of [-.381,.381]){
            box(group,[.255,.204,.248],deep,x,.209,z);
            cylinder(group,.133,.218,steel,[x,.352,z],'x');
          }
        }
        for(const x of [-.856,.856]){
          box(group,[.234,1.354,1.09],deep,x,1.01,0);
          for(const z of [-.4,.4])support(group,x,z,.358);
          for(const y of [.478,1.524])box(group,[.237,.034,1.103],brass,x,y,0);
        }
        ring(group,.612,.033,0,1.03,0,'x',brass);
        drive(group,0,.35,.724,.68).rotation.y=-Math.PI/2;
        box(group,[.58,.15,.434],deep,0,.104,.736);
        cylinder(group,.15,.09,graphite,[0,.482,.492],'x');
      });
      part(0,()=>{funnel(group,-.85,1.78,0,.522,.68,.264,.185);cylinder(group,.165,.24,steel,[-1.04,1.03,0],'x');});
      part(2,()=>{line(group,[[-.85,.793,.51],[-.85,.793,.879]],hot,.126);flange(group,-.85,.793,.874,.196,'z');mouth(group,-.85,.793,.916,.145);});
      part(3,()=>{cylinder(group,.168,.585,steel,[.822,1.893,0]);flange(group,.822,2.15,0,.215,'y');mouth(group,.822,2.197,0,.17,'y');});
      part(4,()=>{cylinder(group,.146,.213,steel,[1.053,1.03,0],'x');chute(group,.958,.93,0,.392,.273,-.41);});
      break;
    case 'column':
    case 'absorber': {
      const gas=kind==='absorber';
      part(gas?2:0,()=>{
        shell(group,()=>vessel(group,.457,2.57,steel));
        for(const y of [.727,1.626,2.53]){
          ring(group,.463,.024,0,y,0,'y',deep);
          cylinder(group,.119,.164,deep,[.444,y,0],'x');
          flange(group,.549,y,0,.155);
        }
        for(const y of [.26,1.16,2.27])rod(group,[-.112,y,.424],[-.112,y,.708],.018);
        skid(group,.829,.688);
      });
      part(2,()=>{
        for(let i=0;i<7;i++){
          const y=.73+i*.311;
          cylinder(group,.416,.037,alloy,[0,y,0]);
          box(group,[.059,.257,.35],enamel,i%2 ? 0.298:-.298,y-.119,0);
        }
      });
      part(gas?0:1,()=>{const h=gas ? 0.857:1.78;line(group,[[-1.019,h,0],[-.405,h,0]],enamel,.087);port(group,-1.023,h,0,.092,'-x');});
      if(gas)part(1,()=>{line(group,[[.372,2.582,0],[.964,2.582,0],[.964,2.938,0]],deep,.071);port(group,.964,2.97,0,.079,'y');});
      part(3,()=>{line(group,[[0,3.03,0],[0,3.566,0],[.921,3.566,0]],steel);port(group,.921,3.566,0,.094);});
      part(4,()=>{line(group,[[0,.49,0],[0,.197,0],[.959,.197,0]],deep,.069);port(group,.959,.197,0,.083);});
      break;
    }
    case 'grader': {
      const deck=assembly(group,0,1,0);
      deck.rotation.z=-.115;
      deck.userData.animate=t=>{
        deck.position.x=.013*Math.sin(20*t);
        deck.position.y=1+.016*Math.cos(20*t);
      };
      markNewParts(group,0,()=>{
        funnel(group,-.51,1.37,0,.8,.86,.43,.32);
        for(const z of [-.43,.43]){
          box(group,[.065,.55,.055],graphite,-.51,1.52,z);
          box(group,[.62,.055,.06],steel,-.51,1.78,z);
        }
      });
      markNewParts(deck,1,()=>{
        for(const y of [0,-.23]){
          box(deck,[1.56,.035,.87],graphite,0,y,0);
          for(let i=-14;i<=14;i++)box(deck,[.009,.014,.87],steel,i*.052,y+.02,0);
          for(let i=-7;i<=7;i++)box(deck,[1.55,.014,.009],steel,0,y+.021,i*.055);
          for(const z of [-.46,.46]){
            box(deck,[1.64,.22,.05],enamel,0,y+.055,z);
            box(deck,[1.66,.025,.07],alloy,0,y+.16,z);
            for(let i=-3;i<=3;i++)cylinder(deck,.021,.064,steel,[i*.22,y+.08,z],'z');
          }
        }
        box(deck,[.06,.46,.93],deep,-.795,-.05,0);
        for(const side of [-1,1]){
          cylinder(deck,.146,.12,deep,[-.03,-.05,side*.52],'z');
          cylinder(deck,.112,.03,brass,[-.03,-.05,side*.59],'z');
        }
        bolts(deck,-.03,-.05,.61,.08,6,.015);
      });
      markNewParts(group,2,()=>{
        skid(group,1.4,.92);
        for(const x of [-.6,.6]){
          const seat=.72-.116*x;
          for(const z of [-.46,.46]){
            support(group,x,z,seat-.19);
            for(const y of [seat-.2,seat]) cylinder(group,.092,.033,steel,[x,y,z]);
            helix(group,x,seat-.2,z,.061,.2,4,.016,brass);
          }
          box(group,[.085,.07,.94],deep,x,.32,0);
        }
        for(const z of [-.46,.46])box(group,[1.3,.07,.08],deep,0,.31,z);
        drive(group,0,.31,0,.68);
        panel(group,-.58,.32,.54,.72);
      });
      markNewParts(group,3,()=>chute(group,.73,.92,.20,.38,.44,-.41,alloy));
      markNewParts(group,4,()=>chute(group,.73,.685,-.23,.37,.4,-.56,brass));
      break;
    }
    case 'rotary-filter':
      part(2,()=>{
        skid(group,1.982,1.108);
        box(group,[2.05,.423,1.152],deep,0,.398,0);
        for(const z of [-.577,.577])box(group,[2.071,.058,.055],alloy,0,.603,z);
        for(const x of [-.891,.891]){
          box(group,[.152,.742,.446],steel,x,.756,0);
          cylinder(group,.174,.197,deep,[x,1.095,0],'x');
        }
        serviceTag(group,.615,.407,.583);
      });
      part(0,()=>{
        joint(group,[0,1.1,0],'x',-.59,()=>{
          cylinder(group,.555,1.61,steel,[0,1.1,0],'x');
          for(const x of [-.765,.765]){
            cylinder(group,.587,.074,steel,[x,1.1,0],'x');
            for(let i=0;i<5;i++)box(group,[.075,1.041,.039],deep,x*1.03,1.10,0).rotation.x=i*Math.PI/5;
          }
        });
      });
      part(1,()=>{
        joint(group,[0,1.1,0],'x',-.59,()=>{
          cylinder(group,.572,1.457,0xc8baa0,[0,1.10,0],'x');
          for(let i=0;i<20;i++){
            const a=i*Math.PI/10;
            rod(group,[-.744,1.1+.57*Math.cos(a),.57*Math.sin(a)],[.744,1.1+.57*Math.cos(a),.57*Math.sin(a)],.009,steel);
          }
          for(const x of [-.72,-.36,0,.36,.72])ring(group,.58,.012,x,1.10,0,'x',dark);
        });
      });
      part(3,()=>{line(group,[[.89,1.1,0],[1.291,1.1,0],[1.291,.405,0],[1.603,.405,0]],deep,.096);port(group,1.604,.405,0,.1);gauge(group,1.291,.829,.112);});
      part(4,()=>{
        box(group,[1.584,.044,.445],steel,0,1.141,.736).rotation.x=.386;
        for(const x of [-.711,.711])rod(group,[x,.602,.531],[x,1.104,.769],.032,deep);
        box(group,[1.554,.056,.041],brass,0,1.214,.571);
      });
      break;
    case 'settler':
      part(0,()=>{
        const wall=object(group,new T.CylinderGeometry(1.046,1.046,.633,64,1,true),steel,0,.923,0);wall.material.side=T.DoubleSide;
        for(const y of [.616,1.214])ring(group,1.045,.036,0,y,0,'y',deep);
        object(group,new T.CylinderGeometry(1.046,.128,.379,64),metal,0,.424,0);
        for(const x of [-.724,.724])for(const z of [-.526,.526])support(group,x,z,.648);
        for(const z of [-.19,.19]){
          box(group,[2.227,.079,.086],deep,0,1.269,z);
          rod(group,[-1.084,1.565,z],[1.084,1.565,z],.018,brass);
          for(const x of [-1,-.5,0,.5,1])rod(group,[x,1.29,z],[x,1.565,z],.014,steel);
        }
        box(group,[2.177,.035,.349],graphite,0,1.274,0);
      });
      part(1,()=>{line(group,[[-1.482,1.018,0],[0,1.018,0],[0,.779,0]],deep,.087);port(group,-1.471,1.018,0,.091,'-x');cylinder(group,.26,.211,deep,[0,1.071,0]);});
      part(2,()=>{
        const liquor=cylinder(group,1.021,.451,0x3c9da4,[0,.88,0]);
        liquor.material.transparent=true;liquor.material.opacity=.48;liquor.material.depthWrite=false;liquor.castShadow=false;
        cylinder(group,.038,1.024,alloy,[0,.883,0]);
        drive(group,0,1.51,0,.519).rotation.x=Math.PI/2;
        joint(group,[0,0,0],'y',.4,()=>{
          for(const sign of [-1,1]){
            rod(group,[0,.359,0],[sign*.87,.655,0],.047,brass);
            for(let i=1;i<=4;i++)box(group,[.167,.071,.048],deep,sign*.187*i,.32+.062*i,0).rotation.y=.43;
          }
        });
      });
      part(3,()=>{line(group,[[.912,1.083,.254],[1.43,1.083,.254]],enamel,.098);port(group,1.426,1.083,.254,.098);});
      part(4,()=>{line(group,[[0,.289,0],[0,.131,0],[0,.131,1.231]],dark,.076);port(group,0,.131,1.227,.075,'z');});
      break;
    case 'centrifuge':
      part(1,()=>{
        skid(group,2.036,.962);
        box(group,[1.883,.579,.938],deep,0,.409,0);
        shell(group,()=>{
          cylinder(group,.46,1.376,steel,[0,1.068,0],'x');
          for(const x of [-.69,.69]){
            cylinder(group,.473,.118,deep,[x,1.068,0],'x');
            ring(group,.463,.025,x,1.068,0,'x',metal);
          }
          box(group,[1.48,.07,1.014],alloy,0,1.075,0);
        });
        panel(group,.59,.443,.507,.884);serviceTag(group,-.514,.505,.474);
      });
      part(0,()=>{
        joint(group,[0,1.068,0],'x',2.36,()=>{
          const rotor=object(group,new T.CylinderGeometry(.185,.366,1.193,48),steel,0,1.068,0);
          rotor.rotation.z=Math.PI/2;
          const spiral=Array.from({length:180},(_,i)=>{
            const u=i/179,r=.187+.178*u;
            return new T.Vector3(1.155*(u-.5),1.068+r*Math.cos(u*16*Math.PI),r*Math.sin(u*16*Math.PI));
          });
          object(group,new T.TubeGeometry(new T.CatmullRomCurve3(spiral),220,.019,9),brass);
          cylinder(group,.069,1.612,graphite,[0,1.068,0],'x');
        });
      });
      part(2,()=>{line(group,[[-1.124,1.068,0],[-.691,1.068,0]],metal,.104);port(group,-1.124,1.068,0,.108,'-x');});
      part(3,()=>driveBase(group,1.133,1.068,0,1.006,'-x'));
      part(4,()=>{for(const x of [-.489,.489]){line(group,[[x,.726,0],[x,.243,0],[x,.243,.729]],enamel,.083);port(group,x,.243,.724,.084,'z');}});
      break;
    case 'mill':
      markNewParts(group,0,()=>{
        funnel(group,0,2.135,0,1.17,.96,.325,.235,alloy);
        box(group,[.56,.036,.26],steel,-.095,2.083,0);
        box(group,[.05,.10,.28],graphite,-.36,2.11,0);
      });
      markNewParts(group,1,()=>{
        for(const x of [-.5,.5])for(const z of [-.415,.415])support(group,x,z,.22);
        box(group,[1.23,1.02,1.05],steel,0,.66,0);
        box(group,[1.34,.09,1.15],alloy,0,1.192,0);
        box(group,[1.125,.925,.025],graphite,0,.665,.53);
        for(const x of [-.353,.205])box(group,[x<0 ? 0.406:.696,.9,.028],alloy,x,.664,.548);
        for(const side of [-1,1])for(let i=0;i<10;i++)box(group,[.016,.025,.64],dark,side*.614,.38+i*.055,0);
        for(let i=0;i<5;i++) box(group,[.245,.022,.015],dark,-.35,.36+i*.05,.567);
        panel(group,-.35,.87,.61,.9);
        for(const x of [-.31,.31])box(group,[.135,.26,.46],dark,x,1.31,0);
        shell(group,()=>{
          cylinder(group,.423,.49,steel,[0,1.65,0],'z');
          cylinder(group,.438,.066,deep,[0,1.65,.234],'z');
          cylinder(group,.413,.049,alloy,[0,1.65,.28],'z');
          ring(group,.328,.017,0,1.65,.309,'z',steel);
          cylinder(group,.14,.07,steel,[0,1.65,.337],'z');
          bolts(group,0,1.65,.315,.379,12);
          for(const side of [-1,1]){
            box(group,[.11,.22,.115],graphite,side*.407,1.65,.231);
            cylinder(group,.046,.26,steel,[side*.42,1.65,.26]);
          }
        });
      });
      markNewParts(group,3,()=>{
        drive(group,0,1.65,-.667,1.04);
        box(group,[.5,.17,.64],deep,0,1.311,-.652);
        box(group,[.65,.09,.64],steel,0,1.192,-.776);
        for(const x of [-.235,.235])rod(group,[x,.78,-.50],[x,1.17,-1.02],.033);
      });
      markNewParts(group,4,()=>{
        const out=assembly(group,.19,.82,.545);out.rotation.x=.32;
        cylinder(out,.203,.36,steel,[0,0,.14],'z');
        ring(out,.209,.018,0,0,.06,'z',dark);
        mouth(out,0,0,.32,.218);
      });
      break;
    case 'crusher':
      markNewParts(group,0,()=>funnel(group,-.16,1.75,0,1.12,1.05,.39,.57));
      markNewParts(group,1,()=>{
        skid(group,1.98,1);
        for(const side of [-1,1]){
          for(const x of [-.68,.6])support(group,x,side*.44,.7,.14);
          box(group,[1.94,.155,.18],graphite,0,.636,side*.44);
          shell(group,()=>{
            box(group,[1.42,.88,.082],deep,-.055,1.166,side*.464);
            for(const x of [-.63,-.41,-.19,.03,.25,.47]){
              box(group,[.044,.76,.04],enamel,x,1.17,side*.516);
              for(const y of [.805,1.523])cylinder(group,.024,.041,steel,[x,y,side*.54],'z');
            }
          });
        }
        box(group,[.18,1.04,.9],enamel,-.625,1.19,0);
        const fixed=assembly(group,-.47,1.17,0);
        fixed.rotation.z=.11;
        box(fixed,[.115,1.03,.82],steel,0,0,0);
        for(let i=-5;i<=5;i++)box(fixed,[.06,1.005,.045],alloy,.06,0,i*.074);
      });
      markNewParts(group,2,()=>{
        const jaw=assembly(group,.027,1.17,0);jaw.rotation.z=-.4;
        box(jaw,[.22,1.055,.82],enamel,0,0,0);
        for(let i=-5;i<=5;i++)box(jaw,[.085,1,.05],steel,-.126,0,i*.074);
        const pivot=assembly(group,.215,1.51,0);
        pivot.add(jaw);
        jaw.position.sub(pivot.position);
        pivot.userData.animate=t=>{pivot.rotation.z=.043*Math.sin(t*4.3);};
        cylinder(group,.156,1.21,steel,[.215,1.51,0],'z');
        rod(group,[-.02,.87,0],[.565,.87,0],.087,steel);
      });
      markNewParts(group,3,()=>{
        for(const z of [-.607,.607]){
          const wheel=assembly(group,.215,1.51,z);
          wheel.userData.animate=t=>{wheel.rotation.z=4.3*t;};
          ring(wheel,.376,.052,0,0,0,'z',brass);
          for(let i=0;i<3;i++)box(wheel,[.726,.065,.081],brass,0,0,0).rotation.z=i*Math.PI/3;
          cylinder(wheel,.128,.192,deep,[0,0,0],'z');
          cylinder(wheel,.079,.22,steel,[0,0,0],'z');
        }
        drive(group,.813,.985,.08,.84);
        cylinder(group,.125,.25,graphite,[.813,.985,.53],'z');
        // Guarda perforada sobre la transmisión, con bastidor unido al soporte del motor.
        const guard=assembly(group,.489,1.287,.742);guard.rotation.z=-.731;
        box(guard,[1.348,.034,.096],graphite,0,.204,0);
        box(guard,[1.348,.034,.096],graphite,0,-.204,0);
        for(let i=-14;i<=14;i++)box(guard,[.009,.409,.014],steel,i*.046,0,0);
        for(const x of [-.664,.664])box(guard,[.023,.42,.096],graphite,x,0,0);
        rod(group,[.908,.797,.723],[.908,.737,.315],.027,graphite);
        box(group,[.36,.13,.81],steel,.813,.734,.07);
        for(const [a,b] of [[[.57,1.742,.61],[.92,1.053,.61]],[[-.007,1.158,.61],[.744,.882,.61]]])rod(group,a,b,.03,rubber);
      });
      markNewParts(group,4,()=>{
        const channel=assembly(group,-.25,.579,-.36);channel.rotation.y=-Math.PI/2;
        chute(channel,0,0,0,1.34,.5,-.32);
      });
      break;
    case 'valve':
      part(0,()=>shell(group,()=>{
        const body=object(group,new T.SphereGeometry(.319,42,26),0xb98238,0,.91,0);
        body.scale.set(1.114,.87,.87);
        cylinder(group,.223,.338,0xac7b3a,[0,1.106,0]);
        flange(group,0,1.268,0,.26,'y');
        cylinder(group,.147,.214,deep,[0,1.401,0]);
      }));
      for(const side of [-1,1])part(side<0?1:3,()=>{
        cylinder(group,.132,.464,0xb98238,[side*.432,.91,0],'x');
        port(group,side*.677,.91,0,.142,side<0?'-x':'x');
      });
      part(2,()=>{
        cylinder(group,.035,.519,steel,[0,1.156,0]);
        object(group,new T.CylinderGeometry(.112,.018,.211,32),alloy,0,.912,0);
        ring(group,.112,.027,0,.847,0,'y',dark);
      });
      part(4,()=>{
        cylinder(group,.061,.224,steel,[0,1.617,0]);
        wheel(group,0,1.725,0,.313);
      });
      for(const x of [-.477,.477]){support(group,x,0,.792);box(group,[.181,.054,.582],steel,x,.033,0);ring(group,.144,.017,x,.91,0,'x');}
      break;
    default: throw new Error('Equipo sin geometría: '+kind);
  }
}

function inspect(index) {
  const part = parts[index];
  if (!part) return;
  renderer.shadowMap.needsUpdate=true;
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
  conduits = [];
}

function rebuild(activity) {
  clearModel();
  model = new T.Group();
  scene.add(model);
  plantContext(activity.type);
  const kind=equipmentFor(activity);
  if(['warm-air','cool-air','mix-air','humidifier','fan','fan-axial','fan-mixed'].includes(kind)){
    const fan=kind.startsWith('fan'),radial=kind==='fan',humid=kind==='humidifier',mix=kind==='mix-air';
    const radius=fan?(radial ? 0.313:.433):.246;
    const y=fan?(radial?1.03:1.05):humid ? 0.91:1.075;
    const end=fan?(radial?1.073:1.022):humid?1.272:1.36;
    const inlet=device(mix?'Aire A':'Admisión de aire','La rejilla comunica el conducto con el exterior.');
    airEnd(inlet,-1,mix ? 0.665:y,radius);
    machine(device(activity.name,activity.brief),kind);
    const outY=radial?1.516:y;
    airEnd(device(mix?'Mezcla de aire':'Descarga de aire','La corriente tratada se dirige al conducto de salida.'),1,outY,radial ? 0.245:radius);
    if(mix){
      airEnd(device('Aire B','La segunda corriente aporta aire seco, vapor y entalpía.'),-1,1.485,radius,true);
      line(model,[[-3.151,1.485,0],[-end,1.485,0]],hot,radius);
      for(const z of [-.307,.307])rod(model,[-3.51,.746,z],[-3.51,1.412,z],.027,graphite);
    }
    const feedY=mix ? 0.665:y;
    line(model,radial?[[-3.151,y,0],[-2.231,y,0],[-2.231,y,1.578],[0,y,1.578],[0,y,.455]]:
      [[-3.151,feedY,0],[-end,feedY,0]],cold,radius);
    line(model,[[end,outY,0],[3.151,outY,0]],accent,radial ? 0.245:radius);
  } else if (activity.type === 'chiller') {
    const devices = [
      ['Evaporador', '4 → 1 · absorbe calor a baja presión.', 'exchanger', -2.2, 1.36],
      ['Compresor', '1 → 2 · eleva presión y entalpía.', 'screw', 2.2, 1.36],
      ['Condensador', '2 → 3 · cede calor a alta presión.', 'exchanger', 2.2, -1.36],
      ['Válvula', '3 → 4 · reduce presión con entalpía constante.', 'valve', -2.2, -1.36]
    ];
    devices.forEach(([name, detail, kind, x, z]) => machine(device(name, detail, x, z), kind));
    line(model,[[-1.324,1.45,1.68],[-.36,1.45,1.68],[-.36,1.84,1.136],[1.044,1.84,1.136]],cold);
    line(model,[[3.395,1.17,1.59],[3.835,1.17,1.59],[3.835,1.45,-1.04],[3.065,1.45,-1.04]],hot);
    line(model,[[1.34,.61,-1.04],[.25,.61,-1.04],[.25,.91,-1.36],[-1.53,.91,-1.36]],steel);
    line(model,[[-2.87,.91,-1.36],[-3.748,.91,-1.36],[-3.748,.61,1.68],[-3.068,.61,1.68]],cold);
  } else if (['bypass','recycle','purge'].includes(activity.type)) {
    const isBypass = activity.type === 'bypass';
    const first = device(isBypass ? 'Divisor' : 'Mezclador', isBypass ? 'Divide la alimentación entre la rama tratada y la derivación.' : 'Suma alimentación fresca y recirculación.', -2.55);
    const center = device('Tratamiento',isBypass?'Retira una parte del soluto de la rama tratada.':'Procesa la corriente combinada.');
    const lastPart = device(isBypass ? 'Mezclador de producto' : 'Separador', isBypass ? 'Recombina el flujo tratado con la derivación.' : 'Entrega producto y una corriente de rechazo.', 2.55);
    [first, lastPart].forEach(group => vessel(group, .43, .96, metal));
    vessel(center,.7,1.33,steel);
    for(const [x1,x2] of [[-4,-3.14],[-1.96,-.86],[.86,1.96],[3.14,4]])line(model,[[x1,.91,0],[x2,.91,0]],cold);
    const loop = [[-2.55,.91,0],[-2.55,.91,-1.75],[-2.55,1.55,-1.75],[2.55,1.55,-1.75],[2.55,.91,-1.75],[2.55,.91,0]];
    line(model,isBypass?loop:loop.reverse(),accent);
    if(activity.type==='purge'){
      line(model,[[2.55,1.55,-1.75],[2.732,1.55,-1.75],[2.732,.91,-1.75],[2.844,.91,-1.75]],hot);
      machine(device('Válvula de purga','Retira una fracción del rechazo antes de que el resto recircule.',3.508,-1.75),'valve');
    }
    if(isBypass)line(model,[[0,.91,.67],[0,.91,1.29],[0,.52,1.7]],hot);
  } else if(kind==='absorber' || kind==='column'){
    const absorption=activity.type==='absorber';
    machine(device(activity.name,activity.brief),kind);
    const y=absorption ? 0.857:1.78;
    line(model,[[-3.65,y,0],[-1.02,y,0]],hot);
    line(model,[[.921,3.566,0],[2.115,3.566,0],[2.115,1.393,0],[3.49,1.393,0]],accent);
    support(model,2.115,0,1.343);
    if(absorption){
      line(model,[[-3.65,2.426,-1.125],[.964,2.426,-1.125],[.964,3.156,-1.125],[.964,3.156,0],[.964,2.967,0]],cold);
    }
    line(model,[[.959,.197,0],[3.49,.197,0]],cold,.069);
  } else if(activity.type.startsWith('crystal-')){
    const evap=activity.type==='crystal-evap';
    machine(device('Cristalizador',activity.brief),activity.type);
    const y=evap ? 0.91:1.531;
    line(model,[[-3.65,y,0],[-1.091,y,0]],cold);
    line(model,[[0,evap ? 0.195:.165,1.03],[0,.18,1.821],[1.976,.18,1.821]],accent,.073);
    if(evap){
      const pump=device('Bomba de recirculación','Hace circular la suspensión a través del calentador.',-2.25,-1.32);
      machine(pump,'pump');pump.scale.setScalar(.52);
      const condenser=device('Condensador de vapor','El vapor retirado puede condensarse mediante agua de enfriamiento.',2.708,-.729);
      machine(condenser,'exchanger');condenser.scale.setScalar(.754);
      line(model,[[1.091,2.693,0],[1.816,2.693,0],[1.816,1.093,-.488],[2.077,1.093,-.488]],hot,.08);
      line(model,[[3.362,.46,-.488],[4.03,.46,-.488]],cold);
      line(model,[[-.342,.48,-.358],[-.342,.48,-.683],[-2.25,.48,-.683],[-2.25,.452,-.89]],enamel,.059);
      line(model,[[-1.655,.752,-1.216],[1.115,.752,-1.216],[1.115,.752,-.159]],hot,.059);
    }
  } else if(activity.type==='compressor-multi'){
    const first=device('Etapa 1','Eleva inicialmente la presión del aire.',-2.5);
    const cooler=device('Interenfriador','Reduce la temperatura del aire antes de la etapa siguiente.');
    const second=device('Etapa 2','Eleva el aire hasta la descarga.',2.5);
    machine(first,'compressor-piston');machine(cooler,'exchanger');machine(second,'compressor-piston');
    line(model,[[-4.22,1.749,0],[-3.531,1.749,0]],cold);
    line(model,[[-1.577,2.202,0],[-1.577,2.522,0],[-1.171,2.522,0],[-1.171,1.45,.32],[-.87,1.45,.32]],hot);
    line(model,[[.87,.61,.32],[1.181,.61,.32],[1.181,1.749,0],[1.47,1.749,0]],cold);
    line(model,[[3.423,2.202,0],[3.423,2.471,0],[4.22,2.471,0]],hot);
  } else if(['water-boiler','traydryer','filterpress','rotary-filter','settler','centrifuge','distillation','reactor-combustion','wall'].includes(activity.type)){
    const unit=device(activity.name,activity.brief);
    machine(unit,activity.type);
    // Cada línea termina en la boquilla de su equipo. La pared solo transmite calor.
    const connections={
      'water-boiler':[[[-3.44,.91,0],[-1.179,.91,0]],[[1.091,2.616,0],[3.44,2.616,0]]],
      traydryer:[[[-3.44,1.416,-.615],[-1.057,1.416,-.615],[-1.057,1.416,-.223]],[[1.123,2.149,0],[1.123,2.526,0],[3.44,2.526,0]]],
      filterpress:[[[-3.44,1.05,0],[-1.234,1.05,0]],[[0,.39,1.086],[0,.39,1.46],[3.44,.39,1.46]]],
      'rotary-filter':[[[-3.44,.433,0],[-1.012,.433,0]],[[1.6,.405,0],[3.44,.405,0]]],
      settler:[[[-3.44,1.018,0],[-1.472,1.018,0]],[[1.43,1.083,.254],[3.44,1.083,.254]],[[0,.131,1.227],[0,.131,1.618],[3.44,.131,1.618]]],
      centrifuge:[[[-3.44,1.068,0],[-1.124,1.068,0]],[[.489,.243,.724],[.489,.243,1.11],[3.44,.243,1.11]],[[-.489,.243,.724],[-.489,.243,1.62],[3.44,.243,1.62]]],
      distillation:[[[-3.44,1.65,0],[-1.178,1.65,0]],[[2.128,2.703,0],[3.51,2.703,0]],[[2.128,.576,0],[3.51,.576,0]]],
      'reactor-combustion':[[[-3.44,1.02,0],[-1.73,1.02,0]],[[1.436,1.02,0],[3.44,1.02,0]],[[-3.44,1.755,0],[-1.705,1.755,0]]],
      wall:[]
    };
    connections[activity.type].forEach((link,i)=>line(model,link,i===0?cold:i===1?accent:hot));
    if(activity.type==='wall'){
      // Frente térmico ilustrativo sobre el corte de la pared.
      for(let i=0;i<3;i++){
        const band=box(model,[.028,1.845,.015],hot,0,1.049,.673);
        band.visible=false;band.castShadow=false;flow.push(band);
      }
    }
  } else if (activity.type === 'quinoa') {
    const stages = [
      ['Limpieza y selección', 'Operación mecánica. Retira impurezas y clasifica el grano.', 'grader'],
      ['Acondicionamiento', 'Lavado y desaponificación. Combina operaciones mecánicas y transferencia de masa.', 'mixer'],
      ['Secado', 'Operación térmica. Retira humedad del producto.', 'dryer'],
      ['Molienda', 'Operación mecánica. Reduce el tamaño del producto.', 'mill']
    ];
    stages.forEach(([name, detail, kind], i) => {
      machine(device(name, detail, i * 2.4 - 3.6), kind);
    });
    // Enlaces individuales entre las salidas y entradas de cada etapa.
    const firstLink = [[-2.73,.77,.20],[-2.50,.77,.20],[-2.50,.91,0],[-2.02,.91,0]];
    for (const x of [-2.5, -.116])support(model,x,0,.82,.079);
    const secondLink = [[-.38,.91,0],[-.10,.91,0],[-.10,1.03,0],[.24,1.03,0]];
    box(model,[.265,2.59,.243],deep,2.438,1.295,-.14);
    box(model,[.4,.111,.42],steel,2.438,.056,-.14);
    for(const y of [.36,1.15,1.97,2.534])box(model,[.306,.043,.29],steel,2.438,y,-.14);
    const thirdLink = [[2.16,1.03,0],[2.40,1.03,0],[2.40,2.55,0],[3.60,2.55,0],[3.60,2.46,0]];
    for (const link of [firstLink, secondLink, thirdLink]) line(model,link,accent,.065);

  } else {
    const feed = device('Alimentación', 'En las variables del caso puedes modificar las condiciones de entrada.', -3.25);
    const process = device(activity.name, activity.brief);
    const outlet = device('Salida', 'Las corrientes y cargas calculadas se muestran debajo de la vista 3D.', 3.25);
    vessel(feed, .39, .92, metal);
    vessel(outlet, .39, .92, metal);
    machine(process, activity.type);
    // Coordenadas de las conexiones físicas de cada familia.
    const ports={
      boiler:[[.664,.809,.914],[-.134,2.016,0]],

      mixer:[[-1.03,2.4,0],[0,.174,.964]],
      reactor:[[-1.03,2.4,0],[0,.174,.964]],
      heater:[[-.94,.483,0],[.944,1.778,0]],
      evaporator:[[-1.096,.91,0],[0,.195,1.05]],
      pipe:[[-1.74,.91,0],[1.74,.91,0]],
      pump:[[0,.87,.89],[1.146,1.447,.2]],
      'pump-pd':[[-1.187,1,0],[1.187,1,0]],



      screw:[[-1.178,1.837,-.224],[1.192,1.17,.23]],
      'compressor-piston':[[-1.03,1.749,0],[.923,2.201,0]],
      'compressor-centrifugal':[[0,1.03,.442],[1.242,2.143,0]],
      'compressor-axial':[[-1.02,1.05,0],[1.02,1.05,0]],
      exchanger:[[-.871,.61,.32],[.871,1.45,.32]],
      dryer:[[-1.12,1.03,0],[1.119,1.03,0]]
    };
    const [entry,exit]=ports[activity.type];
    const a=[-2.697,.91,0],b=[2.697,.91,0];
    const toFront=entry[2]>.4,fromFront=exit[2]>.4;
    const rising=['boiler','compressor-piston','compressor-centrifugal'].includes(activity.type);
    const supply=toFront?[a,[-2.17,.91,0],[-2.17,entry[1],1.575],[entry[0],entry[1],1.575],entry]:
      [a,[-2.145,.91,0],[-2.145,entry[1],entry[2]],entry];
    const result=fromFront?[exit,[exit[0],exit[1],1.548],[2.146,exit[1],1.548],[2.146,.91,0],b]:
      [exit,...(rising?[[exit[0],exit[1]+.368,exit[2]]]:[]),[2.143,exit[1]+(rising ? 0.368:0),exit[2]],[2.143,.91,0],b];
    line(model,supply,cold);line(model,result,accent);
    if(activity.type==='mixer'||activity.type==='reactor'){
      line(model,[[3.11,2.402,-1.388],[1.535,2.402,-1.388],[1.535,2.4,0],[1.024,2.4,0]],hot,.062);
      support(model,2.747,-1.388,2.349,.083);
    }
    if(activity.type==='evaporator')line(model,[[1.099,2.693,0],[3.216,2.693,0]],hot);
    if(activity.type==='exchanger'){
      line(model,[[2.989,1.716,-1.087],[1.373,1.716,-1.087],[1.373,.61,.32],[.879,.61,.32]],hot);
      line(model,[[-.875,1.45,.32],[-1.438,1.45,.32],[-1.438,1.45,-1.067],[-2.991,1.45,-1.067]],hot);
    }
  }
  renderer.shadowMap.needsUpdate=true;
  if ($('flow-legend')) {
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
    const sequence=kind==='mix-air'?'Aire A y aire B → cámara de mezcla → aire mezclado':specialPaths[activity.type]??
      (activity.type==='chiller'?[...names,names[0]].join(' → '):names.join(' → '));
    $('flow-legend').textContent='Flujo: '+sequence.replace(/\.$/,'')+'. Las bandas indican el sentido del flujo. Su velocidad es ilustrativa.';
  }
  // Las bandas recorren la misma curva de la malla, incluidos sus codos.
  for(const {curve,radius,color} of conduits){
    const count=Math.max(1,Math.round(curve.getLength()/1.32));
    for(let j=0;j<count;j++){
      const scale=activity.type==='quinoa'?1.1:1.076;
      const band=object(model,new T.CylinderGeometry(radius*scale,radius*scale,.132,18),
        activity.type==='quinoa'?0xe6c282:color===hot?0xffbd78:color===cold?0x99d5ff:0x80f0d8);
      band.castShadow=false;band.visible=false;
      band.material.emissive.copy(band.material.color).multiplyScalar(.3);
      band.userData.track={curve,shift:j/count,count};
      flow.push(band);
    }
  }
  selector.replaceChildren(...parts.map(({name},i)=>new Option(name,i)));
  phase=0;elapsed=0;
  drives=mechanisms(model);
  inspect(['chiller','quinoa'].includes(activity.type) || parts.length===1?0:1);
}
const yAxis=new T.Vector3(0,1,0);
const flowDirection=new T.Vector3();
function moveFlow(){
  flow.forEach((band,i)=>{
    const track=band.userData.track;
    band.visible=true;
    if(!track){
      const t=(phase*.5+i/flow.length)%1;
      band.position.x=-.53+t*.895;
      band.material.color.setHSL(.06+t*.51,.85,.6);
      return;
    }
    const t=(phase/track.count+track.shift)%1;
    track.curve.getPointAt(t,band.position);
    track.curve.getTangentAt(t,flowDirection);
    band.quaternion.setFromUnitVectors(yAxis,flowDirection.normalize());
  });
}

function setRunning(value) {
  running = value&&valid;
  if(renderer)renderer.shadowMap.needsUpdate=true;
  button.setAttribute('aria-pressed', value);
  button.textContent = value ? 'Pausar flujo' : 'Iniciar flujo';
}

try {
  renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  frame.replaceChildren(renderer.domElement);
  scene = new T.Scene();
  scene.background=new T.Color(0x152736);
  studio(renderer,scene,true);
  const deck=object(scene,new T.BoxGeometry(10,.14,6.7),0x526574,0,-.075,0);
  deck.castShadow=false;
  const grid=new T.GridHelper(10,20,0x455969,0x435565);
  grid.position.y=-.003;grid.scale.z=.67;
  scene.add(grid);
  for(const z of [2.67,2.83])box(scene,[8.69,.009,.028],safety,0,.001,z);
  camera = new T.PerspectiveCamera(42, 1, .1, 100);
  camera.position.set(7.4, 5.3, 8.2);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.213, 0);
  controls.enableDamping=true;
  controls.dampingFactor=.09;
  controls.minDistance = 2;
  controls.maxDistance = 32;
  controls.maxPolarAngle=Math.PI*.493;
  controls.update();
  controls.saveState();
  const resize = () => {
    const w = frame.clientWidth;
    if (w <= 0) return;
    const h = w < 480 ? 330 : 430;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    const distance=Math.max(8.7,2.09+12.94/camera.aspect);
    controls.target.set(0,1.213,0);
    camera.position.set(.316,.412,1).normalize().multiplyScalar(distance).add(controls.target);
    controls.update();controls.saveState();
    renderer.shadowMap.needsUpdate=true;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(frame);
  resize();
  listenForPick(renderer.domElement,camera,()=>parts.map(p=>p.group),node=>{
    while(node && node.parent!==model)node=node.parent;
    inspect(parts.findIndex(p=>p.group===node));
  });
  let plantDirty=true;
  controls.addEventListener('change',()=>{plantDirty=true;});
  renderer.setAnimationLoop(time => {
    if (!frame.clientWidth)return;
    if (running) {
      const dt=Math.min(.04,Math.max(0,(time-last)/1000))*motion;
      elapsed+=dt;
      for(const tick of drives)tick(elapsed);
      phase+=dt*.68;
      moveFlow();
    }
    last = time;
    controls.update();
    if(running || plantDirty || renderer.shadowMap.needsUpdate){renderer.render(scene,camera);plantDirty=false;}
  });
} catch {
  scene=null;
  renderer=null;
  button.disabled=selector.disabled=true;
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
  valid=true;
  controls?.reset();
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
  valid=Number.isFinite(value)&&value>=0;
  button.disabled=!scene||!valid;
  if(!valid){
    setRunning(false);
    for(const band of flow)band.visible=false;
    return;
  }
  // La velocidad es ilustrativa, sin escala de tiempo ni de longitud.
  motion = Math.max(.35, Math.min(2.2, value));
}

export function resetPlant(){
  controls?.reset();
  setRunning(false);
  elapsed=phase=0;
  for(const tick of drives)tick(0);
  for(const band of flow)band.visible=false;
}

// Visor independiente de un solo equipo, sin modificar el simulador de práctica.
let theoryRenderer, theoryScene, theoryCamera, theoryControls, theoryModel, theoryBase;
let theoryDirty=true;
const theoryFrame = $('theory-model-view');
const runPart=$('theory-motion'), cut=$('theory-cut'), solo=$('theory-solo');
let selectedPart=-1, isolated=false, reveal=false, playing=false;
let theoryTime=0, previousTime=0, animations=[];
function setPlaying(on){
  playing=on;
  previousTime=0;
  if(!runPart)return;
  runPart.setAttribute('aria-pressed',String(on));
  runPart.textContent=on?'Pausar movimiento':'Animar mecanismo';
}
runPart?.addEventListener('click',()=>{
  if(!playing && cut && !cut.hidden && !isolated)reveal=true;
  setPlaying(!playing);
  paintSelection();
});
cut?.addEventListener('click',()=>{
  reveal=!reveal;
  isolated=false;
  paintSelection();
});
solo?.addEventListener('click',()=>{
  if(selectedPart<0)return;
  isolated=!isolated;
  paintSelection();
  frameEquipment();
});

// Encuadra cada forma desde sus vértices, incluso al cambiar de orientación.
function frameEquipment(){
  if(!theoryModel || !theoryFrame.clientWidth)return;
  theoryModel.updateMatrixWorld(true);
  const bounds=new T.Box3();
  if(isolated){
    theoryModel.traverseVisible(n=>{if(n.isMesh)bounds.expandByObject(n,true);});
  }else bounds.setFromObject(theoryModel,true);
  if(bounds.isEmpty())return;
  const center=bounds.getCenter(new T.Vector3());
  const angle={pump:1.15,wall:.87,'compressor-multi':.26,chiller:.31,crusher:.66}[theoryModel.name]??.49;
  const direction=new T.Vector3(angle,theoryModel.name==='chiller' ? 0.57:.365,1).normalize();
  const right=new T.Vector3().crossVectors(theoryCamera.up,direction).normalize();
  const up=new T.Vector3().crossVectors(direction,right);
  const slope=Math.tan(theoryCamera.fov*Math.PI/360);
  const point=new T.Vector3();
  const projected=[];
  theoryModel.traverse(node=>{
    if(!node.isMesh||(isolated&&!node.visible))return;
    const pos=node.geometry.attributes.position;
    for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/160))){
      point.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld).sub(center);
      projected.push(point.dot(right),point.dot(up),point.dot(direction));
    }
  });
  // Reservar sitio para el borde de la peana sin restar protagonismo al equipo.
  theoryBase.visible=!isolated;
  theoryBase.updateMatrixWorld(true);
  const rim=theoryBase.children[0].geometry.attributes.position;
  for(let i=0;!isolated&&i<rim.count;i++){
    point.fromBufferAttribute(rim,i).applyMatrix4(theoryBase.children[0].matrixWorld).sub(center);
    projected.push(point.dot(right),point.dot(up),point.dot(direction));
  }
  let distance=isolated ? 0.43:1;
  for(let i=0;i<projected.length;i+=3){
    const span=Math.max(Math.abs(projected[i])/theoryCamera.aspect,Math.abs(projected[i+1]));
    distance=Math.max(distance,projected[i+2]+1.17*span/slope);
  }
  // Compensación del desplazamiento óptico de las bases anchas.
  let left=Infinity,bottom=Infinity,top=-Infinity,rightEdge=-Infinity;
  for(let i=0;i<projected.length;i+=3){
    const depth=distance-projected[i+2],x=projected[i]/depth,y=projected[i+1]/depth;
    left=Math.min(left,x);rightEdge=Math.max(rightEdge,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
  }
  center.addScaledVector(right,distance*(rightEdge+left)*.43);
  center.addScaledVector(up,distance*(top+bottom)*.43);
  theoryCamera.position.copy(center).addScaledVector(direction,distance);
  theoryControls.target.copy(center);
  theoryControls.minDistance=distance*.31;
  theoryControls.maxDistance=distance*2.4;
  theoryControls.update();theoryControls.saveState();
  theoryDirty=true;
}

function listenForPick(canvas,camera,getObjects,onPick){
  let anchor;
  canvas.addEventListener('pointerdown',e=>{anchor=e.isPrimary?[e.clientX,e.clientY]:null;});
  canvas.addEventListener('pointercancel',()=>{anchor=null;});
  canvas.addEventListener('click',e=>{
    if(!anchor || Math.hypot(e.clientX-anchor[0],e.clientY-anchor[1])>5)return;
    const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
    const hits=ray.intersectObjects(getObjects(),true);
    const hit=hits.find(({object:o})=>o.visible && o.material.opacity>.18 && (camera!==theoryCamera || Number.isInteger(o.userData.theoryPart)));
    if(hit)onPick(hit.object);
  });
}

try {
  theoryRenderer = new T.WebGLRenderer({antialias:true,alpha:true});
  theoryRenderer.setPixelRatio(Math.min(devicePixelRatio,2));
  theoryFrame.replaceChildren(theoryRenderer.domElement);
  theoryScene = new T.Scene();
  studio(theoryRenderer,theoryScene);
  theoryCamera = new T.PerspectiveCamera(33,1,.035,100);
  theoryControls = new OrbitControls(theoryCamera,theoryRenderer.domElement);
  theoryControls.enablePan=false;
  theoryControls.maxPolarAngle=Math.PI*.495;
  theoryControls.addEventListener('change',()=>{theoryDirty=true;});
  listenForPick(theoryRenderer.domElement,theoryCamera,()=>theoryModel?.children??[],node=>{
    theoryFrame.dispatchEvent(new CustomEvent('theory-part-click',{detail:node.userData.theoryPart}));
  });
  const resizeTheory=()=>{
    const w=theoryFrame.clientWidth;if(!w)return;
    const h=Math.round(Math.min(438,Math.max(308,w*.78)));
    theoryRenderer.setSize(w,h);theoryCamera.aspect=w/h;
    theoryCamera.updateProjectionMatrix();
    frameEquipment();
  };
  new ResizeObserver(resizeTheory).observe(theoryFrame);resizeTheory();
  theoryRenderer.setAnimationLoop(time=>{
    if(!theoryFrame.clientWidth)return;
    if(playing){
      theoryTime+=previousTime?Math.min(.04,(time-previousTime)/1000):0;
      previousTime=time;
      for(const tick of animations)tick(theoryTime);
      theoryDirty=true;
    }
    if(!theoryDirty)return;
    theoryRenderer.render(theoryScene,theoryCamera);theoryDirty=false;
  });
} catch {
  theoryScene=null;
  for(const id of ['theory-camera','theory-whole'])if($(id))$(id).disabled=true;
  theoryFrame.textContent='El modelo 3D no está disponible en este navegador. Puedes consultar su descripción y partes.';
}

export function updateTheoryEquipment(kind){
  if(!theoryScene)return;
  if(theoryModel?.name===kind){selectTheoryPart(-1);return;}
  for(const old of [theoryModel,theoryBase]){
    if(!old)continue;
    theoryScene.remove(old);
    old.traverse(node=>{node.geometry?.dispose();node.material?.dispose();});
  }
  selectedPart=-1;
  isolated=reveal=false;
  setPlaying(false);
  theoryTime=0;
  theoryModel=assembly(theoryScene);
  theoryModel.name=kind;
  machine(theoryModel,kind);
  if(kind==='pump' || kind==='mill'){
    const pump=kind==='pump', y=pump ? 0.87:1.65, z=pump ? 0.32:.13, count=pump?7:6;
    markNewParts(theoryModel,pump?1:2,()=>{
      joint(theoryModel,[0,y,z],'z',pump?-3.15:3.32,()=>{
        cylinder(theoryModel,pump ? 0.414:.315,.04,deep,[0,y,z-.074],'z');
        cylinder(theoryModel,.097,.19,steel,[0,y,z],'z');
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count;
          const arm=assembly(theoryModel,0,y,z);arm.rotation.z=a;
          box(arm,[.061,pump ? 0.34:.24,.103],steel,0,pump ? 0.234:.18,0).rotation.z=-.28;
          if(!pump)cylinder(arm,.039,.144,graphite,[.028,.283,0],'z');
        }
      });
    });
  }
  const hidden={'crystal-cool':1,'compressor-piston':1,pump:1,mill:2,mixer:2,reactor:2,column:2,absorber:2,crusher:2,centrifuge:0,valve:2};
  theoryModel.traverse(node=>{
    if(!node.isMesh)return;
    const d=node.userData;
    d.originalColor=node.material.color.clone();
    d.originalOpacity=node.material.opacity;d.originalTransparent=node.material.transparent;
    d.originalDepth=node.material.depthWrite;
    d.internalPart=hidden[kind]!==undefined && d.theoryPart===hidden[kind] && !d.cover;
    d.concealed=(kind==='pump'||kind==='mill')&&d.internalPart;
    if(d.concealed)node.visible=false;
    if(kind==='pump'&&[0,2].includes(d.theoryPart))d.cover=true;
    if(kind==='crusher'&&d.theoryPart===3)d.cover=true;
    if(kind==='compressor-piston'&&d.theoryPart===2)d.cover=true;
  });
  animations=mechanisms(theoryModel);
  if(runPart)runPart.hidden=animations.length===0;
  if(cut)cut.hidden=hidden[kind]===undefined;
  paintSelection();
  const bounds=new T.Box3().setFromObject(theoryModel,true);
  const size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
  theoryBase=assembly(theoryScene,c.x,bounds.min.y-.008,c.z);
  const r=Math.max(size.x,size.z)*(kind==='wall' ? 0.713:.606);
  cylinder(theoryBase,r,.078,0x263e50,[0,-.04,0]);
  ring(theoryBase,r-.034,.009,0,0,0,'y',0x669096);
  ring(theoryBase,r*.887,.004,0,0,0,'y',0x416076);
  theoryRenderer.shadowMap.needsUpdate=true;
  frameEquipment();
}
export function selectTheoryPart(index){
  if(!theoryModel)return false;
  let found=false,internal=false;
  theoryModel.traverse(n=>{
    if(n.isMesh && n.userData.theoryPart===index){found=true;internal ||= n.userData.internalPart;}
  });
  const wasIsolated=isolated;
  selectedPart=found?index:-1;
  if(!found)isolated=false;
  reveal=internal;
  if(index===-1)setPlaying(false);
  paintSelection();
  if(wasIsolated)frameEquipment();
  return found;
}
const highlight=new T.Color(0xffb23f);
function paintSelection(){
  const found=selectedPart>=0;
  if(solo){
    solo.hidden=!found;
    solo.setAttribute('aria-pressed',String(isolated));
    solo.textContent=isolated?'Mostrar conjunto':'Aislar pieza';
  }
  if(cut){
    cut.disabled=isolated;
    cut.setAttribute('aria-pressed',String(reveal&&!isolated));
    cut.textContent=reveal&&!isolated?'Ver exterior':'Ver interior';
  }
  theoryModel.traverse(n=>{
    if(!n.isMesh)return;
    const d=n.userData,m=n.material,selected=found&&d.theoryPart===selectedPart;
    n.visible=isolated?selected:!d.concealed||reveal;
    const ghost=Boolean(reveal&&!isolated&&d.cover);
    const transparent=ghost || d.originalTransparent;
    if(m.transparent!==transparent){
      m.transparent=transparent;
      m.needsUpdate=true;
    }
    m.depthWrite=!ghost && d.originalDepth;
    m.opacity=ghost ? 0.108:d.originalOpacity;
    m.color.copy(d.originalColor);
    if(!isolated&&selected)m.color.lerp(highlight,.75);
    else if(!isolated&&found)m.color.multiplyScalar(.47);
    m.emissive.setHex(!isolated&&selected?0x713809:0);
    n.castShadow=!ghost && d.originalOpacity===1;
  });
  theoryRenderer.shadowMap.needsUpdate=true;
  theoryDirty=true;
}
export function resetTheoryCamera(){theoryControls?.reset();}
