// The Atlas — laboratory 006 — Continuous Flight
(async()=>{
if(location.pathname.replace(/\/$/,'')!='/atlas-lab'||document.querySelector('#atlas-world,input[type=password]'))return;
const root=document.createElement('div');root.id='atlas-world';
root.style.cssText='position:fixed;inset:0;z-index:9999;background:#ffffff;color:#38362f;font:16px Georgia,serif;overflow:hidden;touch-action:none';
root.innerHTML='<style>#atlas-world canvas{display:block;cursor:grab}#atlas-world button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:8px}#atlas-world .hud{position:absolute;z-index:2}#atlas-world .detail{position:absolute;inset:0;background:#ffffff;z-index:4;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px}#atlas-world .detail img{max-width:88vw;max-height:78vh;object-fit:contain}</style><div class="hud" style="top:28px;left:32px">Peter Dawson</div><div class="hud" style="top:20px;right:24px"><button data-reset>Return</button><button data-exit>Exit</button></div><div class="hud" data-status style="bottom:24px;left:24px;font-size:12px;max-width:80vw">Reading Studio Journal…</div><div class="hud" style="bottom:24px;left:50%;transform:translateX(-50%);font-size:10px;letter-spacing:2px;pointer-events:none">DRAG TO EXPLORE · SCROLL TO FLY</div><div class="detail"><img alt=""><span></span><button data-close>Return to field</button></div>';
document.body.append(root);
const status=root.querySelector('[data-status]'), detail=root.querySelector('.detail');
let cleanup=()=>{};let stopped=false;
root.querySelector('[data-exit]').onclick=()=>{stopped=true;cleanup();root.remove()};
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
}}
if(stopped)return;
if(!entries.length)throw Error('No photographs found in journal post bodies.');
const scene=new THREE.Scene();scene.background=new THREE.Color('#ffffff');scene.fog=new THREE.FogExp2('#ffffff',.003);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,600);camera.position.set(0,0,12);camera.rotation.order='YXZ';
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;root.append(renderer.domElement);
const canvas=renderer.domElement, loader=new THREE.TextureLoader(), objects=[], clusters=new Map();
let loaded=0,failed=0;
const update=()=>status.textContent='006 · '+posts.length+' journal entries · '+loaded+' / '+entries.length+' photographs loaded'+(failed?' · '+failed+' failed':'');
function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0}
for(const e of entries){
if(!clusters.has(e.postId))clusters.set(e.postId,[]);
clusters.get(e.postId).push(e);
}
let ci=0;
for(const group of clusters.values()){
const centerZ=-8-ci*55;const centerX=ci===0?0:Math.sin(ci*2.4)*17;
group.forEach((e,i)=>{
const a=i*2.39996;const rad=3.5+Math.sqrt(i)*3.0;const width=3.7+(hash(e.id)%260)/100;
const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,width/e.ratio),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
mesh.position.set(centerX+Math.cos(a)*rad,Math.sin(a)*rad*.53,centerZ-i*5.5);
mesh.rotation.set(0,0,0);mesh.userData=e;mesh.visible=false;scene.add(mesh);objects.push(mesh);
const u=new URL(e.url);u.searchParams.set('format','1500w');
loader.load(u.href,t=>{if(stopped){t.dispose();return}t.colorSpace=THREE.SRGBColorSpace;mesh.material.map=t;mesh.material.needsUpdate=true;if(t.image.width&&t.image.height){mesh.geometry.dispose();mesh.geometry=new THREE.PlaneGeometry(width,width*t.image.height/t.image.width)}mesh.visible=true;loaded++;update()},undefined,()=>{failed++;update()});
});ci++;
}
update();
let yaw=0,pitch=0,velocity=0,auto=!matchMedia('(prefers-reduced-motion: reduce)').matches,drag=false,lastX=0,lastY=0,distance=0,downTime=0;
const keys=new Set(),forward=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),clock=new THREE.Clock();
let resumeAt=Infinity, driftVelocity=0;
const stop=()=>{resumeAt=Infinity;driftVelocity=0;auto=false};
const resume=()=>{if(detail.style.display!=='flex'&&!drag&&!keys.size){resumeAt=performance.now()+250;}};
let slideX=0,slideY=0;
const flightSpeed=.012;
const farEdge=Math.min(...objects.map(o=>o.position.z))-12;
const centerZ=(farEdge+18)/2;
canvas.addEventListener('pointerdown',e=>{stop();drag=true;distance=0;downTime=performance.now();lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;distance+=Math.abs(dx)+Math.abs(dy);slideX-=dx*.018;slideY+=dy*.018;lastX=e.clientX;lastY=e.clientY});
canvas.addEventListener('pointercancel',()=>{drag=false;resume()});
canvas.addEventListener('pointerup',e=>{drag=false;resume();if(distance>8||performance.now()-downTime>500)return;const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(objects.filter(o=>o.visible))[0];if(hit){stop();velocity=slideX=slideY=0;keys.clear();const d=hit.object.userData;detail.querySelector('img').src=d.url;detail.querySelector('span').textContent=d.title;detail.style.display='flex'}});
canvas.addEventListener('wheel',e=>{stop();e.preventDefault();velocity+=THREE.MathUtils.clamp(e.deltaY*.0008,-.45,.45);resume()},{passive:false});
const close=()=>{if(detail.style.display!=='flex')return;detail.style.display='none';detail.querySelector('img').removeAttribute('src');keys.clear();velocity=slideX=slideY=driftVelocity=0;auto=false;resumeAt=matchMedia('(prefers-reduced-motion: reduce)').matches?Infinity:performance.now()+250};
root.querySelector('[data-close]').onclick=close;
detail.addEventListener('click',e=>{if(e.target===detail)close()});
detail.style.cursor='pointer';detail.querySelector('img').style.cursor='default';
function kd(e){if(e.key==='Escape')close();const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){stop();e.preventDefault();keys.add(k)}}
function ku(e){if(keys.delete(e.key.toLowerCase()))resume()}
function blur(){keys.clear();drag=false;velocity=slideX=slideY=0;stop()}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
window.addEventListener('focus',resume);window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);window.addEventListener('blur',blur);window.addEventListener('resize',resize);
root.querySelector('[data-reset]').onclick=()=>{close();keys.clear();camera.position.set(0,0,12);camera.rotation.set(0,0,0,'YXZ');yaw=pitch=velocity=slideX=slideY=driftVelocity=0;resumeAt=Infinity;auto=!matchMedia('(prefers-reduced-motion: reduce)').matches};
cleanup=()=>{window.removeEventListener('focus',resume);window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);window.removeEventListener('blur',blur);window.removeEventListener('resize',resize);for(const m of objects){m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}renderer.dispose()};
function animate(){if(stopped)return;requestAnimationFrame(animate);const step=Math.min(clock.getDelta(),.05)*60;const smoothing=1-Math.pow(.935,step);camera.rotation.y+=(yaw-camera.rotation.y)*smoothing;camera.rotation.x+=(pitch-camera.rotation.x)*smoothing;
if(detail.style.display!=='flex'){if(keys.has('w')||keys.has('arrowup'))velocity+=.012*step;if(keys.has('s')||keys.has('arrowdown'))velocity-=.012*step;if(keys.has('a')||keys.has('arrowleft'))yaw+=.012*step;if(keys.has('d')||keys.has('arrowright'))yaw-=.012*step;velocity=THREE.MathUtils.clamp(velocity,-.4,.4);camera.getWorldDirection(forward);if(auto&&!drag&&!keys.size&&Math.abs(velocity)<.01){const p=camera.position;const outside=p.z<farEdge||p.z>18||Math.abs(p.x)>58||Math.abs(p.y)>29;if(outside){const dx=-p.x,dy=-p.y,dz=centerZ-p.z;const len=Math.hypot(dx,dy,dz);if(len>0&&(forward.x*dx+forward.y*dy+forward.z*dz)/len<.35){const desired=Math.atan2(-dx,-dz);yaw+=Math.atan2(Math.sin(desired-yaw),Math.cos(desired-yaw));pitch=Math.atan2(dy,Math.hypot(dx,dz));}}}if(!drag&&!keys.size&&performance.now()>=resumeAt){resumeAt=Infinity;auto=!matchMedia('(prefers-reduced-motion: reduce)').matches;}driftVelocity=auto?driftVelocity+(flightSpeed-driftVelocity)*(1-Math.pow(.975,step)):0;camera.position.addScaledVector(forward,(velocity+driftVelocity)*step);right.set(1,0,0).applyQuaternion(camera.quaternion);up.set(0,1,0).applyQuaternion(camera.quaternion);const glide=1-Math.pow(.84,step);camera.position.addScaledVector(right,slideX*glide);camera.position.addScaledVector(up,slideY*glide);slideX*=1-glide;slideY*=1-glide;velocity*=Math.pow(.94,step);camera.position.x=THREE.MathUtils.clamp(camera.position.x,-65,65);camera.position.y=THREE.MathUtils.clamp(camera.position.y,-35,35);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-Math.max(100,clusters.size*44+entries.length*4),25)}
for(const m of objects){m.quaternion.copy(camera.quaternion)}
renderer.render(scene,camera)}
animate();
}catch(e){console.error('Atlas',e);status.textContent='Atlas: '+e.message}
})();