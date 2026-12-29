import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import RAPIER from 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/+esm';

const $=id=>document.getElementById(id);
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x87b8dc); scene.fog=new THREE.Fog(0x87b8dc,90,430);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,1200);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05; $('game').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xcce8ff,0x39465a,2.1));
const sun=new THREE.DirectionalLight(0xffedcf,3.2);sun.position.set(-40,80,35);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-100;sun.shadow.camera.right=100;sun.shadow.camera.top=120;sun.shadow.camera.bottom=-120;scene.add(sun);
const mat=(color,roughness=.65,metalness=.1)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const mats={road:mat(0x303b49,.82,.35),edge:mat(0x14b8d4,.35,.65),red:mat(0xd91f36,.25,.65),glass:new THREE.MeshPhysicalMaterial({color:0x142d42,metalness:.5,roughness:.12,transparent:true,opacity:.8}),rubber:mat(0x101318,.9),rim:mat(0x9baab8,.25,.85),white:mat(0xf4f7fa,.25,.2),yellow:mat(0xffc928,.4,.3),hazard:mat(0xf15a24,.6,.2)};
let world,body,carMesh,wheels=[],level=1,deaths=0,started=false,paused=false,complete=false,checkpointZ=0,checkpointBody=null,levelLength=0,carColor=0xd91f36,firstPerson=false;
const keys={};let touch={left:false,right:false,gas:false,brake:false,hand:false};let last=performance.now(),startTime=0,best=JSON.parse(localStorage.getItem('megaBest')||'{}');
function boxMesh(w,h,d,material,x,y,z,cast=true){let m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m}
function addCollider(desc){return world.createCollider(desc);}
function staticBox(x,y,z,w,h,d,material= mats.road,rotation=0){let mesh=boxMesh(w,h,d,material,x,y,z);mesh.rotation.y=rotation;let rb=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z).setRotation({x:0,y:Math.sin(rotation/2),z:0,w:Math.cos(rotation/2)}));world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setFriction(1.25),rb);return mesh}
function ramp(x,y,z,w,h,d,angle){let m=boxMesh(w,h,d,mats.road,x,y,z);m.rotation.x=angle;let rb=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z).setRotation({x:Math.sin(angle/2),y:0,z:0,w:Math.cos(angle/2)}));world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setFriction(1.1),rb);return m}
function clearWorld(){for(let i=scene.children.length-1;i>=0;i--){let o=scene.children[i];if(o.userData.levelObject){scene.remove(o);o.geometry?.dispose()}}}
function mark(o){o.userData.levelObject=true;return o}
function addPlatform(x,y,z,w,d,angle=0){let o=staticBox(x,y,z,w,.7,d,mats.road,angle);mark(o);for(let side of [-1,1]){let rail=boxMesh(.18,.45,d,mats.edge,x+side*(w/2),y+.48,z);rail.rotation.y=angle;mark(rail);let rb=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x+side*w/2,y+.48,z));world.createCollider(RAPIER.ColliderDesc.cuboid(.09,.23,d/2),rb)}}
function obstacle(x,y,z,type,scale=1){let mesh;if(type==='bar'){mesh=new THREE.Mesh(new THREE.BoxGeometry(5*scale,.55,.65),mats.hazard)}else if(type==='roller'){mesh=new THREE.Mesh(new THREE.CylinderGeometry(.75*scale,.75*scale,7,24),mats.yellow);mesh.rotation.z=Math.PI/2}else{mesh=new THREE.Mesh(new THREE.BoxGeometry(1.1*scale,2.8*scale,1.1*scale),mats.hazard)}mesh.position.set(x,y,z);mesh.castShadow=true;scene.add(mesh);mark(mesh);let rb=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z));if(type==='roller')world.createCollider(RAPIER.ColliderDesc.cylinder(3.5,.75*scale),rb);else world.createCollider(RAPIER.ColliderDesc.cuboid(type==='bar'?2.5*scale:.55*scale,type==='bar'?.28:1.4*scale,type==='bar'?.32:.55*scale),rb);return mesh}
function buildCar(){const group=new THREE.Group();const bodyMat=new THREE.MeshPhysicalMaterial({color:carColor,metalness:.78,roughness:.2,clearcoat:1,clearcoatRoughness:.12});
let shell=new THREE.Mesh(new THREE.BoxGeometry(2.05,.58,4.1),bodyMat);shell.position.y=.72;shell.castShadow=true;group.add(shell);
let hood=new THREE.Mesh(new THREE.BoxGeometry(1.92,.22,1.15),bodyMat);hood.position.set(0,1.02,-1.25);group.add(hood);
let cabin=new THREE.Mesh(new THREE.BoxGeometry(1.55,.68,1.72),mats.glass);cabin.position.set(0,1.28,.15);cabin.castShadow=true;group.add(cabin);
let roof=new THREE.Mesh(new THREE.BoxGeometry(1.48,.12,1.35),bodyMat);roof.position.set(0,1.65,.16);group.add(roof);
let splitter=new THREE.Mesh(new THREE.BoxGeometry(2.2,.12,.48),mats.white);splitter.position.set(0,.45,-2.05);group.add(splitter);
for(let x of [-.82,.82])for(let z of [-1.35,1.35]){let tire=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.32,32),mats.rubber);tire.rotation.z=Math.PI/2;tire.position.set(x,.48,z);tire.castShadow=true;group.add(tire);let rim=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.34,24),mats.rim);rim.rotation.z=Math.PI/2;rim.position.copy(tire.position);group.add(rim);wheels.push(tire)}
for(let x of [-.67,.67]){let lamp=new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.08),new THREE.MeshBasicMaterial({color:0xdff7ff}));lamp.position.set(x,.82,-2.08);group.add(lamp)}
scene.add(group);carMesh=group;}
function createLevel(n){
if(world)world.free();world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=1/60;clearWorld();wheels=[];if(carMesh){scene.remove(carMesh);carMesh=null}
const env=Math.floor((n-1)/13);const skies=[0x87b8dc,0x8da7b4,0xe6b47d,0xb9d7ee,0x101a35,0x59636b,0xff9b66,0x9bc9e9];scene.background=new THREE.Color(skies[env%8]);scene.fog.color.setHex(skies[env%8]);scene.fog.near=100;scene.fog.far=460;
const ground= new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),mat(0x27394a));ground.rotation.x=-Math.PI/2;ground.position.y=-75;scene.add(ground);mark(ground);
const diff=n/100;let z=0,x=0,y=0;const count=9+Math.floor(diff*8);let rng=(n*9301+49297)%233280;const rand=()=>{rng=(rng*9301+49297)%233280;return rng/233280};
addPlatform(0,0,0,9,24);z=13;
for(let i=0;i<count;i++){
let width=Math.max(3.2,8-diff*4.3-(i%3)*.35),len=12+rand()*9;
let turn=(rand()-.5)* (0.12+diff*.65);x+=Math.sin(turn)*len*.55;
y+= (rand()-.35)*diff*2.5;y=Math.max(-1,Math.min(13,y));
if(n>15&&i%4===2){let gap=3+diff*8;z+=gap}
if(n>25&&i%5===3){ramp(x,y+1,z+4,width,1.1,9,-.22-diff*.18);z+=9}
addPlatform(x,y,z,width,len,turn);
if(n>8&&i%3===1)obstacle(x+(rand()-.5)*width*.5,y+1.5,z+len*.25,['bar','pillar','roller'][Math.floor(rand()*3)],.7+diff*.5);
if(n>20&&i%4===0){let p=boxMesh(width*.5,.5,2,mats.yellow,x+width*.25,y+1,z+len*.1);mark(p)}
z+=len;
}
addPlatform(x,y,z,Math.max(5,8-diff*2),22,0);
let finish=boxMesh(8,.18,.35,mats.yellow,x,y+1,z+7);mark(finish);
for(let i=0;i<6;i++){let pillar=boxMesh(.2,5,.2,mats.edge,x-3.8+i*1.52,y+3,z+7);mark(pillar)}
levelLength=z+18;checkpointZ=0;checkpointBody=null;
const start=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0,1.8,1).setRotation({x:0,y:1,z:0,w:0}).setLinearDamping(.18).setAngularDamping(1.8).lockRotations(false));start.setAdditionalMass(950,true);
world.createCollider(RAPIER.ColliderDesc.cuboid(.93,.42,1.85).setFriction(1.3).setRestitution(.05),start);body=start;
buildCar();startTime=performance.now();complete=false;deaths=0;$('deaths').textContent='CRASHES 0';$('level').textContent=`LEVEL ${n} / 100`;updateProgress();
}
function resetCar(){if(!body)return;deaths++;$('deaths').textContent='CRASHES '+deaths;let pos=body.translation();body.setTranslation({x:0,y:2.2,z:checkpointZ+2},true);body.setRotation({x:0,y:1,z:0,w:0},true);body.setLinvel({x:0,y:0,z:0},true);body.setAngvel({x:0,y:0,z:0},true);toast('CRASH! TRY AGAIN');}
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').style.opacity=0,1300)}
function updateProgress(){let z=body?.translation().z||0;$('progressbar').style.width=Math.max(0,Math.min(100,z/levelLength*100))+'%'}
function startGame(n=1){level=n;createLevel(level);$('menu').classList.add('hidden');$('result').classList.add('hidden');$('hud').classList.remove('hidden');started=true;paused=false}
function finishLevel(){complete=true;let t=(performance.now()-startTime)/1000;best[level]=Math.min(best[level]||Infinity,t);localStorage.setItem('megaBest',JSON.stringify(best));let unlock=Math.max(Number(localStorage.getItem('megaUnlock')||1),Math.min(100,level+1));localStorage.setItem('megaUnlock',unlock);$('resulttitle').textContent='LEVEL '+level+' COMPLETE';$('resulttext').textContent=`Time: ${t.toFixed(2)}s · Crashes: ${deaths} · Best: ${best[level].toFixed(2)}s`;$('result').classList.remove('hidden');}
function updateCar(dt){
if(!body||paused||complete)return;let lin=body.linvel(),rot=body.rotation(),vel=Math.hypot(lin.x,lin.z),forward=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion(rot.x,rot.y,rot.z,rot.w));let gas=keys.KeyW||keys.ArrowUp||touch.gas,brake=keys.KeyS||keys.ArrowDown||touch.brake,left=keys.KeyA||keys.ArrowLeft||touch.left,right=keys.KeyD||keys.ArrowRight||touch.right,hand=keys.Space||touch.hand;
let power=gas?10500:0;if(brake)power=-6200;let impulse={x:forward.x*power*dt,y:0,z:forward.z*power*dt};body.applyImpulse(impulse,true);
let steer=(left?1:0)-(right?1:0);let yaw=steer*(.65+Math.min(vel/18,1)*.9)*dt;body.applyTorqueImpulse({x:0,y:yaw*(hand?1.7:1),z:0},true);
if(hand)body.setLinvel({x:lin.x*.985,y:lin.y,z:lin.z*.985},true);
if(vel>35){body.setLinvel({x:lin.x*.995,y:lin.y,z:lin.z*.995},true)}
let p=body.translation();let q=body.rotation();carMesh.position.set(p.x,p.y-.3,p.z);carMesh.quaternion.set(q.x,q.y,q.z,q.w);wheels.forEach(w=>w.rotation.x-=vel*dt*1.6);
let cp=body.translation();if(cp.z>checkpointZ+70&&level%3===0){checkpointZ=cp.z-10;$('checkpoint').textContent='CHECKPOINT ACTIVE'}
if(p.y < -35 || Math.abs(p.x)>95 || (p.z<checkpointZ-20)){resetCar()}
if(p.z>levelLength-4&&!complete)finishLevel();
$('speed').textContent=Math.round(vel*3.6);updateProgress();
}
function updateCamera(dt){if(!body)return;let p=body.translation(),q=body.rotation();let quat=new THREE.Quaternion(q.x,q.y,q.z,q.w);let offset=firstPerson?new THREE.Vector3(0,1.25,-.1):new THREE.Vector3(0,5.2,10.5).applyQuaternion(quat);let target=new THREE.Vector3(p.x,p.y,p.z).add(offset);camera.position.lerp(target,1-Math.pow(.001,dt));let look=new THREE.Vector3(p.x,p.y+.8,p.z+5).add(firstPerson?new THREE.Vector3(0,0,20):new THREE.Vector3(0,0,0));camera.lookAt(look)}
function loop(now){requestAnimationFrame(loop);let dt=Math.min(.033,(now-last)/1000);last=now;if(started&&!paused&&world){world.timestep=dt||1/60;world.step();updateCar(dt);updateCamera(dt)}renderer.render(scene,camera)}
requestAnimationFrame(loop);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR'&&started)resetCar();if(e.code==='KeyC')firstPerson=!firstPerson;if(e.code==='Escape')togglePause()});
addEventListener('keyup',e=>keys[e.code]=false);
function togglePause(){if(!started)return;paused=!paused;$('pause').textContent=paused?'▶':'Ⅱ';toast(paused?'PAUSED':'RESUMED')}
$('play').onclick=()=>startGame(Number(localStorage.getItem('megaUnlock')||1));
$('levels').onclick=()=>{$('levelgrid').classList.toggle('hidden');$('garagebox').classList.add('hidden');let max=Number(localStorage.getItem('megaUnlock')||1);$('levelgrid').innerHTML='';for(let i=1;i<=100;i++){let b=document.createElement('button');b.textContent=i;b.disabled=i>max;b.style.opacity=i>max?.3:1;b.onclick=()=>startGame(i);$('levelgrid').appendChild(b)}};
$('garage').onclick=()=>{$('garagebox').classList.toggle('hidden');$('levelgrid').classList.add('hidden')};
$('paint').onclick=()=>{carColor=[0xd91f36,0x137be8,0xf0bd23,0xeeeeee,0x17191f][Math.floor(Math.random()*5)];toast('PAINT SELECTED — NEXT RUN')};
$('pause').onclick=togglePause;$('retry').onclick=()=>startGame(level);$('next').onclick=()=>startGame(Math.min(100,level+1));
document.querySelectorAll('#mobile button').forEach(b=>{let k=b.dataset.key;const down=e=>{e.preventDefault();touch[k]=true},up=e=>{e.preventDefault();touch[k]=false};b.addEventListener('pointerdown',down);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('pointerleave',up)});
await RAPIER.init();toast('PHYSICS READY · PRESS PLAY');
