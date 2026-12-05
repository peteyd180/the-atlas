// The Atlas — laboratory 042 — Pure Wander
(async()=>{
if(location.pathname.replace(/\/$/,'')!='/atlas-lab'||document.querySelector('#atlas-world,input[type=password]'))return;
const root=document.createElement('div');root.id='atlas-world';
root.style.cssText='position:fixed;inset:0;z-index:9999;background:#ffffff;color:#38362f;font-size:16px;font-family:inherit;font-weight:inherit;overflow:hidden;touch-action:none';
root.innerHTML='<style>#atlas-world canvas{display:block;cursor:grab}#atlas-world button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:8px}#atlas-world .hud{position:absolute;z-index:2}#atlas-world .detail{position:absolute;inset:0;background:#ffffff;z-index:4;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px}#atlas-world .detail video,#atlas-world .detail img{max-width:88vw;max-height:78vh;object-fit:contain}#atlas-world .detail .atlas-arrow{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:60px;display:grid;place-items:center;opacity:.65;padding:0;z-index:1}#atlas-world .detail .atlas-arrow:hover,#atlas-world .detail .atlas-arrow:focus-visible{opacity:1}#atlas-world .detail .atlas-arrow:disabled{visibility:hidden}#atlas-world .detail .atlas-arrow svg{width:16px;height:26px;fill:none;stroke:currentColor;stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round}#atlas-world .detail [data-prev]{left:1vw}#atlas-world .detail [data-next]{right:1vw}@media(max-width:600px){#atlas-world .detail video,#atlas-world .detail img{max-width:calc(100vw - 80px)}#atlas-world .detail [data-prev]{left:0}#atlas-world .detail [data-next]{right:0}}#atlas-world .hud button[aria-pressed=true]{text-decoration:underline;text-underline-offset:5px}#atlas-world .atlas-gallery{position:absolute;inset:78px 0 0;z-index:1;background:#fff;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:24px 5vw 64px;box-sizing:border-box}#atlas-world .atlas-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:32px;align-items:center}#atlas-world .atlas-grid button{padding:0;display:block;width:100%;cursor:zoom-in}#atlas-world .atlas-grid video,#atlas-world .atlas-grid img{display:block;width:100%;height:auto;max-height:320px;object-fit:contain}#atlas-world .atlas-gallery h2{font-size:16px;font-family:inherit;font-weight:inherit;margin:28px 0 24px}#atlas-world .atlas-gallery section+section{margin-top:48px}@media(max-width:600px){#atlas-world .atlas-gallery{inset:105px 0 0}#atlas-world .atlas-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}#atlas-world [data-wander],#atlas-world [data-thumbnails]{font-size:12px}}</style><div class="hud" style="top:28px;left:32px">Peter Dawson</div><div class="hud" style="top:20px;right:24px"><button data-wander aria-pressed="true">Wander</button><button data-thumbnails aria-pressed="false">Thumbnails</button></div><div class="hud" data-status style="bottom:24px;left:24px;font-size:12px;max-width:80vw">Reading Projects &amp; Studio Journal…</div><div class="detail"><button class="atlas-arrow" data-prev aria-label="Previous image"><svg viewBox="0 0 16 26" aria-hidden="true"><path d="M13 2 L3 13 L13 24"/></svg></button><img alt=""><video hidden controls playsinline></video><button class="atlas-arrow" data-next aria-label="Next image"><svg viewBox="0 0 16 26" aria-hidden="true"><path d="M3 2 L13 13 L3 24"/></svg></button></div>';
document.body.append(root);
const status=root.querySelector('[data-status]'), detail=root.querySelector('.detail');
let cleanup=()=>{};let stopped=false;

try{
const THREE=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const sourceErrors=[];
async function readSource(path,format='text'){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch(path,{credentials:'same-origin',cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('HTTP '+response.status);
  return await response[format]();
 }finally{clearTimeout(timer)}
}
function parseMarkup(html){
 const template=document.createElement('template');template.innerHTML=html;return template.content;
}
async function readJournal(){
 try{
  const data=await readSource('/studio-journal?format=json-pretty','json');
  return Array.isArray(data.items)?data.items:[];
 }catch(e){sourceErrors.push('Journal');console.warn('Atlas journal',e);return []}
}
async function readProjects(){
 try{
  const index=parseMarkup(await readSource('/projects'));
  const links=new Map();
  for(const a of index.querySelectorAll('a.grid-item[href],#gridThumbs a[href]')){
   const url=new URL(a.getAttribute('href'),location.origin);
   if(url.origin!==location.origin||!/^\/projects\/[^/]+\/?$/.test(url.pathname))continue;
   const path=url.pathname.replace(/\/$/,'');
   if(!links.has(path))links.set(path,a.textContent.trim()||a.querySelector('img')?.alt||path.split('/').pop());
  }
  if(!links.size)throw Error('No portfolio projects found');
  const jobs=[...links],results=new Array(jobs.length);
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(4,jobs.length)},async()=>{
   while(cursor<jobs.length){
    const i=cursor++,[path,title]=jobs[i];
    try{
     const doc=parseMarkup(await readSource(path));
     const gallery=doc.querySelector('#page')||doc.querySelector('main')||doc;
     const media=gallery.querySelectorAll('.gallery-grid-item-wrapper img,.gallery-section img,.gallery img,.sqs-native-video[data-config-video]');
     const holder=document.createElement('template');
     for(const node of media)holder.content.append(node.cloneNode(true));
     if(!media.length)throw Error('No gallery media found');
     results[i]={id:'project:'+path,title,body:holder.innerHTML,tags:[]};
    }catch(e){sourceErrors.push(title);console.warn('Atlas project '+path,e)}
   }
  }));
  return results.filter(Boolean);
 }catch(e){sourceErrors.push('Projects');console.warn('Atlas portfolio',e);return []}
}
const [journalPosts,projectPosts]=await Promise.all([readJournal(),readProjects()]);
const posts=[...journalPosts,...projectPosts];
const entries=[];const seen=new Set();
const atmospheres=new Map();
function journalColor(post){for(const tag of (Array.isArray(post.tags)?post.tags:[])){const m=String(tag).trim().match(/^atmosphere-([0-9a-f]{6})$/i);if(m)return '#'+m[1];}return ['midnight in the valley','bandon','between the pines','ancient junipers'].includes(String(post.title||'').trim().toLowerCase())?'#151515':'#ffffff';}
for(const post of posts){
atmospheres.set(post.id,journalColor(post));
const template=document.createElement('template');template.innerHTML=post.body||'';
for(const el of template.content.querySelectorAll('img[data-image],img[data-src],img[src],.sqs-native-video[data-config-video]')){
if(el.matches('img')){
const img=el;
if(img.closest('.sqs-native-video'))continue;
if(img.closest('noscript'))continue;
const raw=img.getAttribute('data-image')||img.getAttribute('data-src')||img.getAttribute('src');
if(!raw)continue;
let url;try{url=new URL(raw,location.origin)}catch{continue}
if(url.protocol!=='https:'||!['images.squarespace-cdn.com','static1.squarespace.com'].includes(url.hostname))continue;
url.searchParams.delete('format');
const key=post.id+'|'+url.href;if(seen.has(key))continue;seen.add(key);
const [w,h]=(img.getAttribute('data-image-dimensions')||'').split('x').map(Number);
entries.push({id:img.getAttribute('data-image-id')||key,postId:post.id,title:post.title||'Untitled',kind:/\.gif$/i.test(url.pathname)?'gif':'image',url:url.href,ratio:w>0&&h>0?w/h:1.5});
}else{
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
}}}
if(stopped)return;
if(!entries.length)throw Error('No photographs found in Projects or Studio Journal.');
const scene=new THREE.Scene();scene.background=new THREE.Color('#ffffff');scene.fog=new THREE.FogExp2('#ffffff',.003);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,600);camera.position.set(0,0,12);camera.rotation.order='YXZ';
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;root.append(renderer.domElement);
const canvas=renderer.domElement, loader=new THREE.TextureLoader(), objects=[], clusters=new Map();
let loaded=0,failed=0,videoError='';
let hlsModule;const videoTokens=new WeakMap();
const streams=new WeakMap();
function releaseVideo(v){videoTokens.delete(v);streams.get(v)?.destroy();streams.delete(v);v.pause();v.removeAttribute('src');v.load();}
async function attachVideo(v,url,low=false,onError=()=>{}){
const token={};videoTokens.set(v,token);
if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=url;v.load();return;}
try{
const Hls=(await (hlsModule??=import('https://cdn.jsdelivr.net/npm/hls.js@1.6.13/+esm'))).default;
if(videoTokens.get(v)!==token)return;
if(!Hls.isSupported())throw Error('HLS unsupported');
const h=new Hls({startLevel:low?0:-1,capLevelToPlayerSize:false,maxBufferLength:low?12:30,backBufferLength:low?5:30});streams.set(v,h);
h.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal)onError(d.details||d.type)});
h.on(Hls.Events.MANIFEST_PARSED,()=>{if(low)h.autoLevelCapping=0;else if(v.controls)v.play().catch(()=>{});});
h.attachMedia(v);h.loadSource(url);
}catch(e){if(videoTokens.get(v)===token)onError(e.message)}
}
const update=()=>status.textContent='042 · '+clusters.size+' clusters · '+loaded+' active / '+entries.length+' works'+(failed?' · '+failed+' failed':'')+(videoError?' · '+videoError:'')+(sourceErrors.length?' · '+sourceErrors.length+' source errors':'');
function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0}
for(const e of entries){
if(!clusters.has(e.postId))clusters.set(e.postId,[]);
clusters.get(e.postId).push(e);
}let ci=0;
const columns=Math.ceil(Math.sqrt(clusters.size));
const groups=[...clusters.values()], rows=Math.ceil(groups.length/columns);
const spacing=50, verticalSpacing=28, centerZ=-8;
const journalLocations=[];
for(const group of groups){
const row=Math.floor(ci/columns), col=ci%columns, rowCount=Math.min(columns,groups.length-row*columns);
const centerX=(col-(rowCount-1)/2)*spacing+Math.sin(ci*2.17)*4;
const centerY=((rows-1)/2-row)*verticalSpacing+Math.sin(ci*1.73)*3.5;
journalLocations.push({x:centerX,y:centerY,postId:group[0].postId,back:centerZ-(group.length-1)*5.5-8});


group.forEach((e,i)=>{
const seed=hash(e.id),a=i*2.39996+ci*.83;
// Loosely connected constellations: alternate core and peripheral works.
const outer=i%3===1||i%5===3;
const rx=outer?22+(seed%600)/100:7+Math.min(10,Math.sqrt(i)*3);
const ry=outer?13+((seed>>>8)%400)/100:5+Math.min(6,Math.sqrt(i)*2);
const width=(i%5===0?9.5:4.4)+((seed>>>12)%400)/100;
const z=centerZ-i*5.5+(i%5===0?7:0);
const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,width/e.ratio),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
mesh.position.set(centerX+Math.cos(a)*rx,centerY+Math.sin(a)*ry,z);
mesh.rotation.set(0,0,0);mesh.userData=e;mesh.visible=false;scene.add(mesh);objects.push(mesh);
mesh.userData={...e,baseWidth:width,quality:0,wanted:0,loading:false,generation:0,retryAt:0};
});
ci++;
}
const first=journalLocations[0];
const narrow=innerWidth/innerHeight<1.2;
// Open between neighboring clusters, with a wider view of the archive.
if(groups.length>=3){
 const across=journalLocations[1];
 const below=journalLocations[columns];
 const startX=narrow?first.x:first.x+(across.x-first.x)*.76;
 const startY=below?(first.y+below.y)/2:first.y;
 camera.position.set(startX,startY,46);
}else{
 camera.position.set(groups.length===2&&!narrow?0:first.x,first.y,groups.length===2&&!narrow?42:22);
}
update();
let mode='wander';
const mobile=matchMedia('(max-width: 768px), (pointer: coarse)').matches;
const budget=mobile?24:48, videoBudget=mobile?1:2, concurrency=mobile?3:5;
let pending=0,lastPlan=-Infinity;
const viewDirection=new THREE.Vector3(),delta=new THREE.Vector3();
let gifModule;
function clearGif(d){delete d.gifAnimation;}
function unload(m){
 const d=m.userData;d.generation++;d.loading=false;clearGif(d);
 if(d.videoElement){releaseVideo(d.videoElement);delete d.videoElement}
 if(m.material.map){m.material.map.dispose();m.material.map=null;m.material.needsUpdate=true;loaded--}
 m.visible=false;d.quality=0;
}
function requestMedia(m,q){
 const d=m.userData,g=++d.generation;d.loading=true;pending++;
 let done=false,timer;
 const current=()=>!stopped&&d.generation===g;
 const finish=()=>{if(done)return false;done=true;clearTimeout(timer);pending--;if(current())d.loading=false;return true};
 const fail=reason=>{if(!finish()||!current())return;d.retryAt=performance.now()+15000;failed++;if(d.kind==='video'){videoError='Video: '+reason;if(d.videoElement){releaseVideo(d.videoElement);delete d.videoElement}}update()};
 const install=t=>{if(!finish()||!current()){t.dispose();return}t.colorSpace=THREE.SRGBColorSpace;clearGif(d);if(m.material.map)m.material.map.dispose();else loaded++;m.material.map=t;m.material.needsUpdate=true;d.quality=q;m.visible=true;update()};
 timer=setTimeout(()=>fail('load timeout'),20000);
 if(d.kind==='video'){
  const v=document.createElement('video');v.crossOrigin='anonymous';v.muted=true;v.loop=true;v.playsInline=true;v.preload='auto';d.videoElement=v;
  v.addEventListener('loadeddata',()=>{if(current()&&!done)install(new THREE.VideoTexture(v))},{once:true});
  v.addEventListener('error',()=>fail(v.error?.message||'media error'),{once:true});attachVideo(v,d.url,true,fail);return;
 }
 if(d.kind==='gif'&&q===1){
  (async()=>{
   try{
    const [lib,res]=await Promise.all([gifModule??=import('https://cdn.jsdelivr.net/npm/gifuct-js@2.1.2/+esm'),fetch(d.url,{mode:'cors'})]);
    if(!res.ok)throw Error('GIF HTTP '+res.status);
    const bytes=await res.arrayBuffer();if(!current()||done)return;
    const gif=lib.parseGIF(bytes),w=gif.lsd.width,h=gif.lsd.height;
    const pixels=gif.frames.reduce((n,f)=>n+(f.image?f.image.descriptor.width*f.image.descriptor.height:0),0);
    if(w*h>16000000||pixels>(mobile?24000000:48000000))throw Error('GIF exceeds animation memory budget');
    const frames=lib.decompressFrames(gif,true);if(!frames.length)throw Error('No GIF frames');
    const surface=document.createElement('canvas');surface.width=w;surface.height=h;
    const ctx=surface.getContext('2d',{willReadFrequently:true}),patch=document.createElement('canvas'),pc=patch.getContext('2d');
    const output=document.createElement('canvas'),scale=Math.min(1,(mobile?750:1200)/Math.max(w,h));output.width=Math.max(1,Math.round(w*scale));output.height=Math.max(1,Math.round(h*scale));
    const oc=output.getContext('2d'),texture=new THREE.CanvasTexture(output);texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
    let index=0,previous=null,saved=null,due=0;
    const draw=now=>{
     if(previous){const p=previous.dims;if(previous.disposalType===2)ctx.clearRect(p.left,p.top,p.width,p.height);else if(previous.disposalType===3&&saved)ctx.putImageData(saved,p.left,p.top);}
     if(index===0)ctx.clearRect(0,0,w,h);
     const f=frames[index],p=f.dims;saved=f.disposalType===3?ctx.getImageData(p.left,p.top,p.width,p.height):null;
     patch.width=p.width;patch.height=p.height;pc.putImageData(new ImageData(f.patch,p.width,p.height),0,0);ctx.drawImage(patch,p.left,p.top);
     oc.clearRect(0,0,output.width,output.height);oc.drawImage(surface,0,0,output.width,output.height);texture.needsUpdate=true;
     previous=f;index=(index+1)%frames.length;due=now+Math.max(20,f.delay||100);
    };
    draw(performance.now());
    if(!current()||done){texture.dispose();return;}
    m.geometry.dispose();m.geometry=new THREE.PlaneGeometry(d.baseWidth,d.baseWidth*h/w);
    install(texture);d.gifAnimation={tick:now=>{if(now>=due)draw(now)}};
   }catch(e){if(!current()||done)return;console.warn('Atlas GIF animation',e);loader.load(d.url,t=>install(t),undefined,()=>fail('GIF load error'));}
  })();return;
 }
 const u=new URL(d.url);u.searchParams.set('format',q+'w');
 loader.load(u.href,t=>{if(current()&&!done&&t.image.width&&t.image.height){m.geometry.dispose();m.geometry=new THREE.PlaneGeometry(d.baseWidth,d.baseWidth*t.image.height/t.image.width)}install(t)},undefined,()=>fail('image error'));
}
function planMedia(force=false){
 const now=performance.now();if(!force&&now-lastPlan<250)return;lastPlan=now;
 camera.getWorldDirection(viewDirection);
 const ranked=objects.map(m=>{delta.copy(m.position).sub(camera.position);const dist=delta.length(),depth=delta.dot(viewDirection);return {m,dist,score:dist+(depth<-12?100:0)}}).sort((a,b)=>a.score-b.score);
 let images=0,videos=0,gifs=0;const selected=[];
 for(const {m,dist,score} of ranked){
  const d=m.userData;let q=0;
  if(mode==='wander'&&dist<camera.far+10){
   if(d.kind==='video'){if(dist<110&&videos<videoBudget){videos++;q=1}}
   else if(images<budget){images++;if(d.kind==='gif'&&gifs<(mobile?1:2)&&dist<150){gifs++;q=1}else q=dist<35?(mobile?1000:1500):dist<100?750:300}
  }
  d.wanted=q;
  if(!q){if(d.quality||d.loading)unload(m);continue}
  if(!d.loading&&d.quality!==q&&now>=d.retryAt)selected.push({m,q,score:score+(d.quality?40:0)});
 }
 selected.sort((a,b)=>a.score-b.score);
 for(const {m,q} of selected){if(pending>=concurrency)break;requestMedia(m,q)}
 update();
}

let yaw=0,pitch=0,velocity=0,auto=!matchMedia('(prefers-reduced-motion: reduce)').matches,drag=false,lastX=0,lastY=0,distance=0,downTime=0;
const keys=new Set(),forward=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),clock=new THREE.Clock();
let resumeAt=Infinity, driftVelocity=0;
const stop=()=>{resumeAt=Infinity;driftVelocity=0;auto=false};
const resume=()=>{if(mode==='wander'&&detail.style.display!=='flex'&&!drag&&!keys.size){resumeAt=performance.now()+250;}};
let slideX=0,slideY=0;
const flightSpeed=.00768;
let flightDirection=1;
const worldFront=mobile?(groups.length===1?64:100):(groups.length===1?34:52);
const worldBack=Math.min(...journalLocations.map(g=>g.back));
// A periodic XY world: translate rigid planes, never deform the artwork.
const minX=Math.min(...journalLocations.map(g=>g.x))-spacing/2,maxX=Math.max(...journalLocations.map(g=>g.x))+spacing/2;
const minY=Math.min(...journalLocations.map(g=>g.y))-verticalSpacing/2,maxY=Math.max(...journalLocations.map(g=>g.y))+verticalSpacing/2;
const periodX=maxX-minX,periodY=maxY-minY;
const wrap=(v,min,period)=>min+((v-min)%period+period)%period;
const relative=(v,period)=>v-Math.round(v/period)*period;
const tiles=[];
const pickable=[...objects];
for(const m of objects){
 const base=m.position.clone(),copies=[];
 for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
  if(!x&&!y)continue;
  const copy=new THREE.Mesh(m.geometry,m.material);
  copy.visible=false;copy.userData=m.userData;scene.add(copy);pickable.push(copy);
  copies.push({mesh:copy,x,y});
 }
 tiles.push({m,base,copies});
}
function positionTiles(){
 const p=camera.position;
 for(const {m,base,copies} of tiles){
  m.position.x=p.x+relative(base.x-p.x,periodX);
  m.position.y=p.y+relative(base.y-p.y,periodY);
  for(const {mesh,x,y} of copies)mesh.position.set(m.position.x+x*periodX,m.position.y+y*periodY,m.position.z);
 }
}
function syncTiles(){
 for(const {m,copies} of tiles)for(const {mesh} of copies){
  mesh.visible=m.visible;mesh.geometry=m.geometry;mesh.quaternion.copy(m.quaternion);
 }
}
positionTiles();
const atmosphereGroups=[...clusters.keys()].map(id=>({color:new THREE.Color(atmospheres.get(id)||'#ffffff'),meshes:objects.filter(o=>o.userData.postId===id)}));
const white=new THREE.Color('#ffffff'), targetColor=new THREE.Color(), blendColor=new THREE.Color();
function updateAtmosphere(step){
 let nearest=null, nearestDist=Infinity;
 for(const g of atmosphereGroups){let dist=Infinity;for(const m of g.meshes)dist=Math.min(dist,m.position.distanceTo(camera.position));if(dist<nearestDist){nearestDist=dist;nearest=g;}}
 targetColor.copy(white);if(nearest)targetColor.lerp(nearest.color,1-THREE.MathUtils.smoothstep(nearestDist,17,24));
 scene.background.lerp(targetColor,1-Math.pow(.85,step));scene.fog.color.copy(scene.background);
 const c=scene.background;root.style.color=(.2126*c.r+.7152*c.g+.0722*c.b)<.22?'#eeeeee':'#38362f';
}
function boundFlight(){
 const p=camera.position;
 p.x=wrap(p.x,minX,periodX);p.y=wrap(p.y,minY,periodY);
 positionTiles();
 let nearest=null,dist=Infinity;
 for(const g of journalLocations){const d=Math.hypot(relative(p.x-g.x,periodX),relative(p.y-g.y,periodY));if(d<dist){nearest=g;dist=d;}}
 // Reverse automatic flight while several nearby works are still in front of the camera.
 if(auto&&flightDirection===1&&nearest){
  const halfY=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),halfX=halfY*camera.aspect;
  const depths=objects.filter(m=>m.userData.postId===nearest.postId).map(m=>
   m.position.z+Math.max(12,Math.abs(m.position.x-p.x)/halfX,Math.abs(m.position.y-p.y)/halfY)*1.12
  ).sort((a,b)=>a-b);
  const turn=Math.min(worldFront-4,depths[Math.min(3,depths.length-1)]??nearest.back);
  if(p.z<=turn){flightDirection=-1;driftVelocity=0;}
 }
 const back=nearest&&dist<28?nearest.back:worldBack;
 if(p.z<=back){p.z=back;flightDirection=-1;if(velocity>0)velocity=0;if(driftVelocity>0)driftVelocity=0;}
 else if(p.z>=worldFront){p.z=worldFront;flightDirection=1;if(velocity<0)velocity=0;if(driftVelocity<0)driftVelocity=0;}
}
const touches=new Map();
let pinchDistance=0,multiGesture=false;
const span=()=>{const [a,b]=touches.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
function resetPointers(){touches.clear();pinchDistance=0;multiGesture=false;drag=false}
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0)return;
 stop();canvas.setPointerCapture(e.pointerId);
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
 drag=true;
 if(touches.size===1){distance=0;downTime=performance.now();lastX=e.clientX;lastY=e.clientY;multiGesture=false}
 else{multiGesture=true;pinchDistance=span();velocity=slideX=slideY=0}
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||!touches.has(e.pointerId))return;
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(touches.size>=2){
  const next=span();
  if(pinchDistance>8&&next>8){camera.getWorldDirection(forward);camera.position.z-=THREE.MathUtils.clamp(Math.log(next/pinchDistance)*24,-5,5);boundFlight();}
  pinchDistance=next;return;
 }
 const dx=e.clientX-lastX,dy=e.clientY-lastY;distance+=Math.abs(dx)+Math.abs(dy);
 const swipeGain=e.pointerType==='touch'?.045:.018;
 slideX-=dx*swipeGain;slideY+=dy*swipeGain;lastX=e.clientX;lastY=e.clientY;
});
function endPointer(e,cancelled){
 if(!touches.has(e.pointerId))return;
 touches.delete(e.pointerId);
 if(touches.size){const p=touches.values().next().value;lastX=p.x;lastY=p.y;pinchDistance=span();return}
 drag=false;resume();
 const wasMulti=multiGesture;multiGesture=false;pinchDistance=0;
 if(cancelled||wasMulti||distance>8||performance.now()-downTime>500)return;
 const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(pickable.filter(o=>o.visible))[0];if(hit)openPhoto(hit.object.userData);
}
canvas.addEventListener('pointerup',e=>endPointer(e,false));
canvas.addEventListener('pointercancel',e=>endPointer(e,true));
canvas.addEventListener('lostpointercapture',e=>endPointer(e,true));
// Trackpad scrolling pans the world; pinch (Ctrl+wheel) flies through depth.
let gestureScale=null;
canvas.addEventListener('wheel',e=>{
 stop();e.preventDefault();
 const unit=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
 const dx=e.deltaX*unit,dy=e.deltaY*unit;
 if(gestureScale!==null)return;
 if(e.ctrlKey||e.metaKey||e.altKey){
  velocity+=THREE.MathUtils.clamp(-dy*.003,-.45,.45);
 }else{
  slideX+=THREE.MathUtils.clamp(dx*.025,-8,8);
  slideY-=THREE.MathUtils.clamp(dy*.025,-8,8);
 }
 resume();
},{passive:false});
// Safari also exposes native trackpad pinch gestures.
canvas.addEventListener('gesturestart',e=>{
 e.preventDefault();stop();gestureScale=e.scale||1;slideX=slideY=velocity=0;
},{passive:false});
canvas.addEventListener('gesturechange',e=>{
 e.preventDefault();if(gestureScale===null)return;
 const scale=e.scale||1;
 if(scale>0&&gestureScale>0){
  camera.position.z-=THREE.MathUtils.clamp(Math.log(scale/gestureScale)*24,-5,5);
  boundFlight();
 }
 gestureScale=scale;
},{passive:false});
canvas.addEventListener('gestureend',e=>{
 e.preventDefault();gestureScale=null;resume();
},{passive:false});
let detailEntry=null;
const prevButton=detail.querySelector('[data-prev]'),nextButton=detail.querySelector('[data-next]');
const openPhoto=(d)=>{detailEntry=d;const group=clusters.get(d.postId)||[];const index=group.findIndex(e=>e.id===d.id&&e.url===d.url);prevButton.disabled=index<=0;nextButton.disabled=index<0||index>=group.length-1;const bg=atmospheres.get(d.postId)||'#ffffff';detail.style.backgroundColor=bg;const color=new THREE.Color(bg);detail.style.color=(.2126*color.r+.7152*color.g+.0722*color.b)<.22?'#eeeeee':'#38362f';stop();keys.clear();drag=false;velocity=slideX=slideY=0;const image=detail.querySelector('img'),film=detail.querySelector('video');if(videoTokens.has(film))releaseVideo(film);image.removeAttribute('src');image.hidden=d.kind==='video';film.hidden=d.kind!=='video';if(d.kind==='video'){film.muted=false;attachVideo(film,d.fullUrl,false,reason=>console.warn('Atlas detail video',reason));}else{image.src=d.url;image.alt=d.title;}detail.style.display='flex'};
function navigateDetail(step){if(!detailEntry||detail.style.display!=='flex')return;const group=clusters.get(detailEntry.postId)||[];const i=group.findIndex(e=>e.id===detailEntry.id&&e.url===detailEntry.url);if(i>=0&&group[i+step])openPhoto(group[i+step]);}
prevButton.onclick=()=>navigateDetail(-1);nextButton.onclick=()=>navigateDetail(1);
const close=()=>{if(detail.style.display!=='flex')return;detailEntry=null;detail.style.display='none';detail.querySelector('img').removeAttribute('src');const film=detail.querySelector('video');releaseVideo(film);film.hidden=true;keys.clear();velocity=slideX=slideY=driftVelocity=0;auto=false;resumeAt=matchMedia('(prefers-reduced-motion: reduce)').matches?Infinity:performance.now()+250};

const gallery=document.createElement('div');gallery.className='atlas-gallery';gallery.hidden=true;gallery.setAttribute('aria-label','Photograph thumbnails');root.append(gallery);
let galleryBuilt=false;const thumbObserver=new IntersectionObserver(items=>{for(const item of items){const v=item.target;if(item.isIntersecting&&mode==='thumbnails'){if(!videoTokens.has(v))attachVideo(v,v.dataset.stream,true,reason=>console.warn('Atlas thumbnail video',reason))}else if(videoTokens.has(v))releaseVideo(v)}},{root:gallery,rootMargin:'100px'});
function buildGallery(){if(galleryBuilt)return;galleryBuilt=true;for(const group of clusters.values()){const section=document.createElement('section');const heading=document.createElement('h2');heading.textContent=group[0].title;section.append(heading);const grid=document.createElement('div');grid.className='atlas-grid';for(const [i,e] of group.entries()){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',e.title+' — photograph '+(i+1));if(e.kind==='video'){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='metadata';v.dataset.stream=e.url;v.style.aspectRatio=String(e.ratio);b.setAttribute('aria-label',e.title+' — video');b.append(v);thumbObserver.observe(v);b.onclick=()=>openPhoto(e);grid.append(b);continue}const img=document.createElement('img');const u=new URL(e.url);u.searchParams.set('format','750w');img.src=u.href;img.alt=e.title+' — photograph '+(i+1);img.loading='lazy';img.decoding='async';img.style.aspectRatio=String(e.ratio);b.append(img);b.onclick=()=>openPhoto(e);grid.append(b)}section.append(grid);gallery.append(section)}}
function setMode(next){if(mode===next)return;close();stop();keys.clear();resetPointers();velocity=slideX=slideY=0;yaw=camera.rotation.y;pitch=camera.rotation.x;mode=next;const wander=mode==='wander';root.querySelector('[data-wander]').setAttribute('aria-pressed',String(wander));root.querySelector('[data-thumbnails]').setAttribute('aria-pressed',String(!wander));status.hidden=!wander;canvas.style.visibility=wander?'visible':'hidden';gallery.hidden=wander;if(!wander)root.style.color='#38362f';root.style.touchAction=wander?'none':'pan-y';if(wander){for(const v of gallery.querySelectorAll('video'))releaseVideo(v);resume();planMedia(true)}else{planMedia(true);buildGallery();for(const v of gallery.querySelectorAll('video')){thumbObserver.unobserve(v);thumbObserver.observe(v)}}}
root.querySelector('[data-wander]').onclick=()=>setMode('wander');
root.querySelector('[data-thumbnails]').onclick=()=>setMode('thumbnails');
detail.addEventListener('click',e=>{if(e.target===detail)close()});
detail.style.cursor='pointer';detail.querySelector('img').style.cursor='default';
function kd(e){if(e.key==='Escape'){close();return;}if(detail.style.display==='flex'){if(!e.target.closest?.('video')&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();navigateDetail(e.key==='ArrowLeft'?-1:1);}return;}if(mode!=='wander'||e.target.closest?.('button'))return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){stop();e.preventDefault();keys.add(k)}}
function ku(e){if(keys.delete(e.key.toLowerCase()))resume()}
function blur(){gestureScale=null;keys.clear();resetPointers();velocity=slideX=slideY=0;stop()}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
window.addEventListener('focus',resume);window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);window.addEventListener('blur',blur);window.addEventListener('resize',resize);

cleanup=()=>{thumbObserver.disconnect();for(const v of gallery.querySelectorAll('video'))releaseVideo(v);window.removeEventListener('focus',resume);window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);window.removeEventListener('blur',blur);window.removeEventListener('resize',resize);for(const m of objects){const v=m.userData.videoElement;if(v){releaseVideo(v)}m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}renderer.dispose()};
function animate(){if(stopped)return;requestAnimationFrame(animate);const step=Math.min(clock.getDelta(),.05)*60;for(const m of objects){const v=m.userData.videoElement;if(!v)continue;const play=mode==='wander'&&detail.style.display!=='flex'&&!document.hidden&&m.position.distanceTo(camera.position)<100&&!matchMedia('(prefers-reduced-motion: reduce)').matches;if(play&&v.paused&&!v.error&&v.readyState>=2){if(!v.attempting){v.attempting=true;v.play().catch(()=>{}).finally(()=>{v.attempting=false})}}else if(!play&&!v.paused)v.pause()}
if(mode!=='wander'){planMedia();return;}const smoothing=1-Math.pow(.935,step);camera.rotation.y+=(yaw-camera.rotation.y)*smoothing;camera.rotation.x+=(pitch-camera.rotation.x)*smoothing;
if(detail.style.display!=='flex'){if(keys.has('w')||keys.has('arrowup'))velocity+=.012*step;if(keys.has('s')||keys.has('arrowdown'))velocity-=.012*step;if(keys.has('a')||keys.has('arrowleft'))slideX-=.06*step;if(keys.has('d')||keys.has('arrowright'))slideX+=.06*step;velocity=THREE.MathUtils.clamp(velocity,-.4,.4);camera.getWorldDirection(forward);if(!drag&&!keys.size&&performance.now()>=resumeAt){resumeAt=Infinity;auto=!matchMedia('(prefers-reduced-motion: reduce)').matches;}driftVelocity=auto?driftVelocity+(flightSpeed*flightDirection-driftVelocity)*(1-Math.pow(.975,step)):0;camera.position.z-=(velocity+driftVelocity)*step;right.set(1,0,0).applyQuaternion(camera.quaternion);up.set(0,1,0).applyQuaternion(camera.quaternion);const glide=1-Math.pow(.84,step);camera.position.addScaledVector(right,slideX*glide);camera.position.addScaledVector(up,slideY*glide);slideX*=1-glide;slideY*=1-glide;velocity*=Math.pow(.94,step);boundFlight()}
planMedia();
for(const m of objects){m.quaternion.copy(camera.quaternion);if(m.visible&&m.userData.gifAnimation&&detail.style.display!=='flex'&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches)m.userData.gifAnimation.tick(performance.now())}
syncTiles();updateAtmosphere(step);renderer.render(scene,camera)}
animate();
}catch(e){console.error('Atlas',e);status.textContent='Atlas: '+e.message}
})();