// The Atlas — laboratory 016 — Airborne Titles
(async()=>{
if(location.pathname.replace(/\/$/,'')!='/atlas-lab'||document.querySelector('#atlas-world,input[type=password]'))return;
const root=document.createElement('div');root.id='atlas-world';
root.style.cssText='position:fixed;inset:0;z-index:9999;background:#ffffff;color:#38362f;font-size:16px;font-family:inherit;font-weight:inherit;overflow:hidden;touch-action:none';
root.innerHTML='<style>#atlas-world canvas{display:block;cursor:grab}#atlas-world button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:8px}#atlas-world .hud{position:absolute;z-index:2}#atlas-world .detail{position:absolute;inset:0;background:#ffffff;z-index:4;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px}#atlas-world .detail video,#atlas-world .detail img{max-width:88vw;max-height:78vh;object-fit:contain}#atlas-world .hud button[aria-pressed=true]{text-decoration:underline;text-underline-offset:5px}#atlas-world .atlas-gallery{position:absolute;inset:78px 0 0;z-index:1;background:#fff;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:24px 5vw 64px;box-sizing:border-box}#atlas-world .atlas-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:32px;align-items:center}#atlas-world .atlas-grid button{padding:0;display:block;width:100%;cursor:zoom-in}#atlas-world .atlas-grid video,#atlas-world .atlas-grid img{display:block;width:100%;height:auto;max-height:320px;object-fit:contain}#atlas-world .atlas-gallery h2{font-size:16px;font-family:inherit;font-weight:inherit;margin:28px 0 24px}#atlas-world .atlas-gallery section+section{margin-top:48px}@media(max-width:600px){#atlas-world .atlas-gallery{inset:105px 0 0}#atlas-world .atlas-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}#atlas-world [data-wander],#atlas-world [data-thumbnails]{font-size:12px}}</style><div class="hud" style="top:28px;left:32px">Peter Dawson</div><div class="hud" style="top:20px;right:24px"><button data-wander aria-pressed="true">Wander</button><button data-thumbnails aria-pressed="false">Thumbnails</button></div><div class="hud" data-status style="bottom:24px;left:24px;font-size:12px;max-width:80vw">Reading Studio Journal…</div><div class="hud" data-hint style="bottom:24px;left:50%;transform:translateX(-50%);font-size:10px;letter-spacing:2px;pointer-events:none">DRAG TO EXPLORE · SCROLL TO FLY</div><div class="detail"><img alt=""><video hidden controls playsinline></video></div>';
document.body.append(root);
const status=root.querySelector('[data-status]'), detail=root.querySelector('.detail');
let cleanup=()=>{};let stopped=false;

try{
const THREE=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const response=await fetch('/studio-journal?format=json-pretty',{credentials:'same-origin',cache:'no-store'});
if(!response.ok)throw Error('Journal HTTP '+response.status);
const data=await response.json();
const posts=Array.isArray(data.items)?data.items:[];
const entries=[];const seen=new Set();
for(const post of posts){
const template=document.createElement('template');template.innerHTML=post.body||'';
for(const img of template.content.querySelectorAll('img[data-image],img[data-src],img[src]')){
if(img.closest('noscript'))continue;
const raw=img.getAttribute('data-image')||img.getAttribute('data-src')||img.getAttribute('src');
if(!raw)continue;
let url;try{url=new URL(raw,location.origin)}catch{continue}
if(url.protocol!=='https:'||!['images.squarespace-cdn.com','static1.squarespace.com'].includes(url.hostname))continue;
url.searchParams.delete('format');
const key=post.id+'|'+url.href;if(seen.has(key))continue;seen.add(key);
const [w,h]=(img.getAttribute('data-image-dimensions')||'').split('x').map(Number);
entries.push({id:img.getAttribute('data-image-id')||key,postId:post.id,title:post.title||'Untitled',url:url.href,ratio:w>0&&h>0?w/h:1.5});
}
for(const el of template.content.querySelectorAll('.sqs-native-video[data-config-video]')){
try{
const v=JSON.parse(el.getAttribute('data-config-video'));
if(v.systemDataSourceType!=='mp4'||!v.alexandriaUrl?.includes('{variant}'))continue;
const base=new URL(v.alexandriaUrl);
if(base.protocol!=='https:'||base.hostname!=='video.squarespace-cdn.com')continue;
const variants=String(v.systemDataVariants||'').split(',').map(x=>x.split(':').map(Number)).filter(x=>x.length===2&&x.every(n=>n>0)).sort((a,b)=>a[0]-b[0]);
if(!variants.length)continue;
const urlFor=()=>v.alexandriaUrl.replace('{variant}','playlist.m3u8');
const key=post.id+'|'+v.id;if(seen.has(key))continue;seen.add(key);
entries.push({id:v.id||key,postId:post.id,title:post.title||'Untitled',kind:'video',url:urlFor(variants[0]),fullUrl:urlFor(variants[variants.length-1]),ratio:Number(v.aspectRatio)||16/9});
}catch(err){console.warn('Atlas video metadata',err)}
}}
if(stopped)return;
if(!entries.length)throw Error('No photographs found in journal post bodies.');
const scene=new THREE.Scene();scene.background=new THREE.Color('#ffffff');scene.fog=new THREE.FogExp2('#ffffff',.003);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,600);camera.position.set(0,0,12);camera.rotation.order='YXZ';
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;root.append(renderer.domElement);
const canvas=renderer.domElement, loader=new THREE.TextureLoader(), objects=[], clusters=new Map();
let loaded=0,failed=0,videoError='';
let hlsModule;
const streams=new WeakMap();
function releaseVideo(v){streams.get(v)?.destroy();streams.delete(v);v.pause();v.removeAttribute('src');v.load();}
async function attachVideo(v,url,low=false,onError=()=>{}){
if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=url;v.load();return;}
try{
const Hls=(await (hlsModule??=import('https://cdn.jsdelivr.net/npm/hls.js@1.6.13/+esm'))).default;
if(!Hls.isSupported())throw Error('HLS unsupported');
const h=new Hls({startLevel:low?0:-1,capLevelToPlayerSize:false});streams.set(v,h);
h.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal)onError(d.details||d.type)});
h.on(Hls.Events.MANIFEST_PARSED,()=>{if(low)h.autoLevelCapping=0;else if(v.controls)v.play().catch(()=>{});});
h.attachMedia(v);h.loadSource(url);
}catch(e){onError(e.message)}
}
const update=()=>status.textContent='016 · '+posts.length+' journal entries · '+loaded+' / '+entries.length+' media loaded'+(failed?' · '+failed+' failed':'')+(videoError?' · '+videoError:'');
function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0}
for(const e of entries){
if(!clusters.has(e.postId))clusters.set(e.postId,[]);
clusters.get(e.postId).push(e);
}
const titles=[];
await document.fonts.ready;
const type=getComputedStyle(root);
function makeTitle(text){
 const c=document.createElement('canvas'),ctx=c.getContext('2d');
 const font='200 100px '+type.fontFamily;
 ctx.font=font;
 const tw=Math.ceil(ctx.measureText(text).width);
 c.width=Math.max(128,tw+48);c.height=160;
 ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=type.color;ctx.fillText(text,c.width/2,80);
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
 const width=Math.min(8,c.width/160*1.15);
 return new THREE.Mesh(new THREE.PlaneGeometry(width,width*c.height/c.width),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
}
let ci=0;
for(const group of clusters.values()){
const centerZ=-8-ci*55;const centerX=ci===0?0:Math.sin(ci*2.4)*17;

group.forEach((e,i)=>{
const a=i*2.39996;const rad=3.5+Math.sqrt(i)*3.0;const width=3.7+(hash(e.id)%260)/100;
const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,width/e.ratio),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
mesh.position.set(centerX+Math.cos(a)*rad,Math.sin(a)*rad*.53,centerZ-i*5.5);
mesh.rotation.set(0,0,0);mesh.userData=e;mesh.visible=false;scene.add(mesh);objects.push(mesh);
if(e.kind==='video'){
const v=document.createElement('video');v.crossOrigin='anonymous';v.muted=true;v.loop=true;v.playsInline=true;v.preload='auto';mesh.userData.videoElement=v;
v.addEventListener('loadeddata',()=>{if(stopped)return;const t=new THREE.VideoTexture(v);t.colorSpace=THREE.SRGBColorSpace;mesh.material.map=t;mesh.material.needsUpdate=true;mesh.visible=true;loaded++;update()},{once:true});
let reported=false;const fail=(reason)=>{if(reported)return;reported=true;failed++;videoError='Video: '+reason;update()};v.addEventListener('error',()=>fail(v.error?.message||'media error'),{once:true});attachVideo(v,e.url,true,fail);return;
}
const u=new URL(e.url);u.searchParams.set('format','1500w');
loader.load(u.href,t=>{if(stopped){t.dispose();return}t.colorSpace=THREE.SRGBColorSpace;mesh.material.map=t;mesh.material.needsUpdate=true;if(t.image.width&&t.image.height){mesh.geometry.dispose();mesh.geometry=new THREE.PlaneGeometry(width,width*t.image.height/t.image.width)}mesh.visible=true;loaded++;update()},undefined,()=>{failed++;update()});
});
const members=objects.filter(m=>m.userData.postId===group[0].postId);
const label=makeTitle(group[0].title);
const top=Math.max(...members.map(m=>m.position.y+m.geometry.parameters.height/2));
label.position.set(centerX,top+1.5+label.geometry.parameters.height/2,centerZ-(group.length-1)*2.75);
scene.add(label);titles.push({mesh:label,original:label.position.clone(),members});
ci++;
}
update();
let mode='wander';
let yaw=0,pitch=0,velocity=0,auto=!matchMedia('(prefers-reduced-motion: reduce)').matches,drag=false,lastX=0,lastY=0,distance=0,downTime=0;
const keys=new Set(),forward=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),clock=new THREE.Clock();
let resumeAt=Infinity, driftVelocity=0;
const stop=()=>{resumeAt=Infinity;driftVelocity=0;auto=false};
const resume=()=>{if(mode==='wander'&&detail.style.display!=='flex'&&!drag&&!keys.size){resumeAt=performance.now()+250;}};
let slideX=0,slideY=0;
const flightSpeed=.0096;
const originalPositions=objects.map(o=>o.position.clone());
const loopOffset=new THREE.Vector3(), loopForward=new THREE.Vector3();
function recycleField(){
 camera.getWorldDirection(loopForward);
 // Wait until every photograph has passed behind the viewer, including a small clearance.
 const passed=objects.every(o=>loopOffset.copy(o.position).sub(camera.position).dot(loopForward)<-8);
 const beyond=auto&&objects.every(o=>o.position.distanceTo(camera.position)>camera.far+20);
 if(!passed&&!beyond)return;
 // Reuse the existing textures and preserve the original composition in the current direction of flight.
 for(let i=0;i<objects.length;i++){
   loopOffset.copy(originalPositions[i]);loopOffset.z-=30;
   loopOffset.applyQuaternion(camera.quaternion);
   objects[i].position.copy(camera.position).add(loopOffset);
 }
 for(const t of titles){loopOffset.copy(t.original);loopOffset.z-=30;loopOffset.applyQuaternion(camera.quaternion);t.mesh.position.copy(camera.position).add(loopOffset);}
}
canvas.addEventListener('pointerdown',e=>{stop();drag=true;distance=0;downTime=performance.now();lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;distance+=Math.abs(dx)+Math.abs(dy);slideX-=dx*.018;slideY+=dy*.018;lastX=e.clientX;lastY=e.clientY});
canvas.addEventListener('pointercancel',()=>{drag=false;resume()});
canvas.addEventListener('pointerup',e=>{drag=false;resume();if(distance>8||performance.now()-downTime>500)return;const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(objects.filter(o=>o.visible))[0];if(hit){openPhoto(hit.object.userData)}});
canvas.addEventListener('wheel',e=>{stop();e.preventDefault();velocity+=THREE.MathUtils.clamp(e.deltaY*.0008,-.45,.45);resume()},{passive:false});
const openPhoto=(d)=>{stop();keys.clear();drag=false;velocity=slideX=slideY=0;const image=detail.querySelector('img'),film=detail.querySelector('video');image.hidden=d.kind==='video';film.hidden=d.kind!=='video';if(d.kind==='video'){film.muted=false;attachVideo(film,d.fullUrl,false,reason=>console.warn('Atlas detail video',reason));}else{image.src=d.url;image.alt=d.title;}detail.style.display='flex'};
const close=()=>{if(detail.style.display!=='flex')return;detail.style.display='none';detail.querySelector('img').removeAttribute('src');const film=detail.querySelector('video');releaseVideo(film);film.hidden=true;keys.clear();velocity=slideX=slideY=driftVelocity=0;auto=false;resumeAt=matchMedia('(prefers-reduced-motion: reduce)').matches?Infinity:performance.now()+250};

const gallery=document.createElement('div');gallery.className='atlas-gallery';gallery.hidden=true;gallery.setAttribute('aria-label','Photograph thumbnails');root.append(gallery);
let galleryBuilt=false;
function buildGallery(){if(galleryBuilt)return;galleryBuilt=true;for(const group of clusters.values()){const section=document.createElement('section');const heading=document.createElement('h2');heading.textContent=group[0].title;section.append(heading);const grid=document.createElement('div');grid.className='atlas-grid';for(const [i,e] of group.entries()){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',e.title+' — photograph '+(i+1));if(e.kind==='video'){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='metadata';attachVideo(v,e.url,true,reason=>console.warn('Atlas thumbnail video',reason));v.style.aspectRatio=String(e.ratio);b.setAttribute('aria-label',e.title+' — video');b.append(v);b.onclick=()=>openPhoto(e);grid.append(b);continue}const img=document.createElement('img');const u=new URL(e.url);u.searchParams.set('format','750w');img.src=u.href;img.alt=e.title+' — photograph '+(i+1);img.loading='lazy';img.decoding='async';img.style.aspectRatio=String(e.ratio);b.append(img);b.onclick=()=>openPhoto(e);grid.append(b)}section.append(grid);gallery.append(section)}}
function setMode(next){if(mode===next)return;close();stop();keys.clear();drag=false;velocity=slideX=slideY=0;yaw=camera.rotation.y;pitch=camera.rotation.x;mode=next;const wander=mode==='wander';root.querySelector('[data-wander]').setAttribute('aria-pressed',String(wander));root.querySelector('[data-thumbnails]').setAttribute('aria-pressed',String(!wander));root.querySelector('[data-hint]').hidden=!wander;status.hidden=!wander;canvas.style.visibility=wander?'visible':'hidden';gallery.hidden=wander;if(wander)resume();else buildGallery()}
root.querySelector('[data-wander]').onclick=()=>setMode('wander');
root.querySelector('[data-thumbnails]').onclick=()=>setMode('thumbnails');
detail.addEventListener('click',e=>{if(e.target===detail)close()});
detail.style.cursor='pointer';detail.querySelector('img').style.cursor='default';
function kd(e){if(e.key==='Escape')close();if(mode!=='wander'||detail.style.display==='flex'||e.target.closest?.('button'))return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){stop();e.preventDefault();keys.add(k)}}
function ku(e){if(keys.delete(e.key.toLowerCase()))resume()}
function blur(){keys.clear();drag=false;velocity=slideX=slideY=0;stop()}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
window.addEventListener('focus',resume);window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);window.addEventListener('blur',blur);window.addEventListener('resize',resize);

cleanup=()=>{window.removeEventListener('focus',resume);window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);window.removeEventListener('blur',blur);window.removeEventListener('resize',resize);for(const m of objects){const v=m.userData.videoElement;if(v){releaseVideo(v)}m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}for(const t of titles){t.mesh.geometry.dispose();t.mesh.material.map.dispose();t.mesh.material.dispose()}renderer.dispose()};
function animate(){if(stopped)return;requestAnimationFrame(animate);const step=Math.min(clock.getDelta(),.05)*60;for(const m of objects){const v=m.userData.videoElement;if(!v)continue;const play=mode==='wander'&&detail.style.display!=='flex'&&!document.hidden&&m.position.distanceTo(camera.position)<100&&!matchMedia('(prefers-reduced-motion: reduce)').matches;if(play&&v.paused&&!v.error&&v.readyState>=2){if(!v.attempting){v.attempting=true;v.play().catch(()=>{}).finally(()=>{v.attempting=false})}}else if(!play&&!v.paused)v.pause()}
if(mode!=='wander')return;const smoothing=1-Math.pow(.935,step);camera.rotation.y+=(yaw-camera.rotation.y)*smoothing;camera.rotation.x+=(pitch-camera.rotation.x)*smoothing;
if(detail.style.display!=='flex'){if(keys.has('w')||keys.has('arrowup'))velocity+=.012*step;if(keys.has('s')||keys.has('arrowdown'))velocity-=.012*step;if(keys.has('a')||keys.has('arrowleft'))yaw+=.012*step;if(keys.has('d')||keys.has('arrowright'))yaw-=.012*step;velocity=THREE.MathUtils.clamp(velocity,-.4,.4);camera.getWorldDirection(forward);if(!drag&&!keys.size&&performance.now()>=resumeAt){resumeAt=Infinity;auto=!matchMedia('(prefers-reduced-motion: reduce)').matches;}driftVelocity=auto?driftVelocity+(flightSpeed-driftVelocity)*(1-Math.pow(.975,step)):0;camera.position.addScaledVector(forward,(velocity+driftVelocity)*step);right.set(1,0,0).applyQuaternion(camera.quaternion);up.set(0,1,0).applyQuaternion(camera.quaternion);const glide=1-Math.pow(.84,step);camera.position.addScaledVector(right,slideX*glide);camera.position.addScaledVector(up,slideY*glide);slideX*=1-glide;slideY*=1-glide;velocity*=Math.pow(.94,step);recycleField()}
for(const m of objects){m.quaternion.copy(camera.quaternion)}
camera.updateMatrixWorld();
const corner=new THREE.Vector3();
function bounds(m){
 m.updateMatrixWorld();
 const g=m.geometry.parameters;
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const x of [-g.width/2,g.width/2])for(const y of [-g.height/2,g.height/2]){
 corner.set(x,y,0).applyMatrix4(m.matrixWorld).project(camera);
 if(corner.z < -1||corner.z > 1)return null;
 x0=Math.min(x0,corner.x);x1=Math.max(x1,corner.x);y0=Math.min(y0,corner.y);y1=Math.max(y1,corner.y);
 }
 return {x0,x1,y0,y1};
}
const artworkBounds=objects.filter(m=>m.visible).map(bounds).filter(Boolean);
for(const t of titles){
 t.mesh.quaternion.copy(camera.quaternion);
 const b=bounds(t.mesh);
 t.mesh.visible=!!b&&!artworkBounds.some(a=>b.x0<a.x1&&b.x1>a.x0&&b.y0<a.y1&&b.y1>a.y0);
}
renderer.render(scene,camera)}
animate();
}catch(e){console.error('Atlas',e);status.textContent='Atlas: '+e.message}
})();