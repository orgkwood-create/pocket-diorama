import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {pattern,splitX,bars,paper,clearBox} from './lattice.js'
import {STANDS,measure,build} from './stand.js'
import {makeFire,FIRE0} from './fire.js'
import {makeDisc,discH,RB0} from './disc.js'
import {fitGlobe,makeGlobe,topMap,GB0} from './globe.js'
import {makeRope,makeAnchor,Pend,SEG} from './rope.js'
import {slim} from './slim.js'
import {pack,unpack,seal,open as unseal,sealed} from './share.js'
import {$t,$n,lang,setLang,walk} from './i18n.js'
import {ENV,stage,contact,glow,particles,beam} from './world.js'
import {FaceLandmarker,FilesetResolver} from '@mediapipe/tasks-vision'

const FP=new Float32Array(4) // Campfire spot (relative to the camera) and the radius that stays bright
T.ShaderChunk.fog_pars_fragment+='\n#if defined(USE_FOG)&&defined(STANDARD)\nuniform vec4 fireP;\n#endif\n'
T.ShaderChunk.fog_fragment=T.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix','#ifdef STANDARD\nif(fireP.w>0.){vec3 fd=vViewPosition+fireP.xyz;fogFactor*=1.-.92*exp(-dot(fd,fd)/(fireP.w*fireP.w));}\n#endif\ngl_FragColor.rgb = mix')
for(const k of['standard','physical'])T.ShaderLib[k].uniforms.fireP={value:FP}
const $=s=>document.querySelector(s), q=new URLSearchParams(location.search)
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), D=Math.PI/180
const say=t=>{$('#msg').textContent=t}

/* ---------- Settings ---------- */
const defaults={frame:'full',space:'wide',wide:2.2,deep:3,size:1,room:'warm',move:'on',sleep:'on',gain:1,yaw:0,dist:1,inch:0,mood:'auto',ani:'none',fx:'bloom,vig',light:1,laz:0,lel:0,temp:0,rim:1,bg:1,blur:.22,fade:'full',tilt:'on',zoom:15,slat:'vig',slw:1,slz:6,vgw:.2,vgd:1,door:'swing',pane:'hanji',slsh:'on',acr:'off',acc:'black',acw:1,acs:1,acp:.6,tiltB:'off',imw:'off',imt:.25,im:{},szv:8,slpT:60,objs:[],rb:{...RB0},gb:{on:'off'},car:{},lamp:'on',lampb:1,tvr:'off',gx:0,gy:0,gz:0,nofig:'off',popc:'deep',bez:0,dep:-18,kv:.8,kh:.6,psl:1,dark:.7,dark2:.5,over:8,bzt:0,bzb:0,bzr:0,pang:-15,pfol:1,persp:1,peye:0,pspd:1,ppx:0,ppy:0,popd:1,popf:1,popsh:.42,popsf:4}
const POPK=['dep','kv','kh','psl','dark','dark2','pang','pfol','persp','peye','pspd','ppx','ppy','popd','popf','popsh','popsf']
const oldBez=(o,S)=>{if(!('dep' in o)){S.dep=-18;S.persp=1}S.bez=S.bzt=S.bzb=0;return;if(!('bzt' in o)&&'bez' in o)S.bzt=S.bzb=o.bez}
// Seat: differs with each place the phone stands, so it is not part of a scene. v is the eye position (mm) relative to gravity, k the distance correction
let seat=null;try{seat=JSON.parse(localStorage.seat||'null')}catch{}
const VER='0.18'
// The stand is remembered per model
const FD={sup:'none',mode:'auto',ssz:1,sh:1,fy:0,fz:0,fx:0,syaw:0,bk:'c',bm:'wood',bw:1,bd:1,bt:1}
let fits={};try{fits=JSON.parse(localStorage.fits||'{}')}catch{}
let mkey='sample';const F=()=>{const f=fits[mkey]??={sup:'none',by:{}};return{...FD,...(f.by[f.sup]||{}),sup:f.sup}}
function setF(k,v){const f=fits[mkey]??={sup:'none',by:{}};if(k==='sup')f.sup=v;else(f.by[f.sup]??={})[k]=v;saveFits()}
// While a hidden scene is open (priv), nothing is written to the normal store
let priv=null,HM=0,ST=false;const saveFits=()=>{if(!priv)try{localStorage.fits=JSON.stringify(fits)}catch{}}
let S={...defaults}
const fresh=()=>structuredClone(defaults)
S=fresh();try{const o=JSON.parse(localStorage.fig||'null');if(o){S={...S,...o};oldBez(o,S);if(!('slpT' in o))S.slpT=o.sleep==='off'?0:60;if(!o.szv){S.szv=0;S.tilt='on'}}}catch{}
if(S.slat==='grid'&&!('door' in JSON.parse(localStorage.fig||'{}')))S.slat='vig'
if(!{box:1,wide:1,clear:1,pop:1,park:1,room:1,night:1,xmas:1,neon:1}[S.space])S.space='park'
for(const k of['vgw','vgd','door','pane','slsh','acr','acc','acw','acs','acp','slat','slw','slz','zoom','mood','ani','fx','light','laz','lel','temp','rim','bg','blur','fade','tilt','tiltB','slpT','popc',...POPK,'imw','imt','space','size','wide','deep','frame','room','move','sleep','gain','yaw','dist'])if(q.has(k))S[k]=typeof defaults[k]==='number'?+q.get(k):q.get(k)
if(q.has('size'))S.szv=8;const save=()=>{if(!priv)try{localStorage.fig=JSON.stringify(S)}catch{}}

/* ---------- Real screen size (mm) and camera position ----------
   The app gets these from the phone; a browser is treated as an S25 Ultra (6.9 inch). */
let G
function geometry(){
  let n=null
  try{n=JSON.parse(window.Native.info())}catch{}
  const w=innerWidth,h=innerHeight,diag=Math.hypot(w,h)
  const autoInch=n?.inch||6.9, inch=S.inch||autoInch, mm=inch*25.4/diag
  const W=w*mm,H=h*mm, r=S.inch&&n?inch/autoInch:1
  let camX=0,camY=H/2-4
  if(n&&n.camX!=null){camX=n.camX*r;camY=n.camY*r}
  else if(w>h){camX=-W/2+4;camY=0}
  G={W,H,camX,camY,autoInch,f:n?.focal||0.8}
}

/* ---------- Scene: units are mm, the screen glass is z=0 ----------
   The world group has its origin at the figure's feet and is turned upright as a whole to match the phone's tilt. */
const renderer=new T.WebGLRenderer({canvas:$('#c'),antialias:true,stencil:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.toneMapping=T.NeutralToneMapping
const GP=new T.Plane(new T.Vector3(0,0,-1),0);renderer.localClippingEnabled=true;renderer.clippingPlanes=[GP] // Clip whatever comes out in front of the glass
const scene=new T.Scene(),cam=new T.PerspectiveCamera(),world=new T.Group();scene.add(world)
const key=new T.DirectionalLight(0xffffff,1),rim=new T.DirectionalLight(0xffffff,1),fill=new T.DirectionalLight(0xffffff,.3)
key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0008;key.shadow.normalBias=.3;key.shadow.radius=5
const room=new T.Group(),figure=new T.Group(),land=new T.Group(),air=new T.Group(),stand=new T.Group(),ped=new T.Group(),frontG=new T.Group();scene.add(frontG);const objG=new T.Group(),fireG=new T.Group();const turnG=new T.Group(),figG=new T.Group(),supG=new T.Group();figG.add(figure);supG.add(stand);world.add(turnG,ped,room,land,air,key,key.target,rim,rim.target,fill,fill.target)
let KU=100,EDIT=false,figZ=-50,unit=80,groundY=-80,foot=0,screenMesh=null,shadowMat=null,blobMesh=null,beamMesh=null,parts=[],ledMats=[],glows=[],base=null,token=0
const px=new T.TextureLoader(),pm=new T.PMREMGenerator(renderer),envCache={},propCache={}
const tex=(n,w,h)=>{const t=px.load('env/'+n+'.jpg');t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w/130,h/130);t.anisotropy=8;return t}
async function envMap(n){return envCache[n]??=await new RGBELoader().loadAsync('env/'+n+'.hdr').then(t=>{t.mapping=T.EquirectangularReflectionMapping;const r=pm.fromEquirectangular(t).texture;t.dispose();return r})}
async function backdrop(n){ // Halve large textures on phones that struggle with them
  const b=await(await fetch('env/'+n+'.jpg')).blob(),small=renderer.capabilities.maxTextureSize<8192||(navigator.deviceMemory||8)<=4||q.has('small')
  const im=await createImageBitmap(b,{imageOrientation:'flipY',...(small?{resizeWidth:3072,resizeQuality:'high'}:{})}),t=new T.Texture(im)
  t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;t.onUpdate=()=>{im.close?.();t.onUpdate=null};return t}
const themes={
  warm:{wall:['walnut','#a5714f'],back:['linen','#d8a868'],floor:['walnut','#7d5138'],post:['walnut','#5e3a28'],led:'#ffc27d',key:['#ffe9d0',2.3,-40,44],rim:['#ffbe7a',2.2],amb:.34},
  night:{wall:['black','#8b93b8'],back:['linen','#33457e'],floor:['black','#7a80a0'],post:['black','#50566e'],led:'#7aa6ff',key:['#e2e9ff',2.4,-38,44],rim:['#ff7fb4',1.5],amb:.3},
  white:{wall:['linen','#f4f1ea'],back:['linen','#ffffff'],floor:['oak','#e6c79c'],post:['oak','#f0d2a8'],led:'#fff0d8',key:['#ffffff',2,-38,46],rim:['#dfeaff',1.3],amb:.62}}
function wipe(g){g.traverse(o=>{if(o.userData.keep)return;o.geometry?.dispose?.();for(const m of[].concat(o.material||[])){m.normalMap?.dispose();if(m.map&&!m.map.userData.keep&&o!==screenMesh&&!m.isSpriteMaterial&&!m.isPointsMaterial)m.map.dispose();m.dispose?.()}});g.clear()}
function buildRoom(){
  screenMesh?.material.uniforms.map.value?.dispose();for(const p of land.children)if(p.userData.prop)p.traverse(o=>o.userData.keep=1)
  wipe(room);wipe(land);wipe(ped);wipe(frontG);room.scale.set(1,1,1);RS=null;screenMesh=shadowMat=blobMesh=base=null;ledMats=[];glows=[]
  const {H}=G,half=S.frame==='half',me=++token,kind=S.space
  scene.fog=null;scene.background=null;leaves=[];backMat=null;if(!['box','wide','clear','pop'].includes(kind)&&!ENV[kind])S.space='park'
  groundY=half?-H*1.85:-H/2+(S.space==='pop'?S.bzb:0);renderer.clippingPlanes=S.space==='pop'?[]:[GP];popM=popP=popC=popZ=null;popS=[]
  {const ty=S.space==='pop'?T.PCFShadowMap:T.PCFSoftShadowMap;if(renderer.shadowMap.type!==ty){renderer.shadowMap.type=ty;scene.traverse(o=>{for(const m of[].concat(o.material||[]))m.needsUpdate=true})}key.shadow.radius=5}
  unit=(half?H*.96/.74:H*.96*Math.min(1,.7*S.size)/1.75);land.scale.setScalar(unit);air.scale.setScalar(unit)
  const e=ENV[S.space]
  if(e){foot=0;figZ=-.62*unit;buildEnv(e,S.space,me)}else if(S.space==='clear')buildVoid();else if(S.space==='pop')buildPop();else buildCase(S.space==='wide',half)
  const s=key.shadow.camera,r=Math.max(H*.75,unit*1.5);s.left=s.bottom=-r;s.right=s.top=r;s.near=1;s.far=H*8;s.updateProjectionMatrix()
  envMap(e?S.space:'case').then(t=>{if(me===token)scene.environment=t}).catch(()=>{})
  setFx();maskStand();placeFigure()
}
async function buildEnv(e,n,me){
  shadowMat=new T.ShadowMaterial({opacity:e.shadow,depthWrite:false});const f=new T.Mesh(new T.PlaneGeometry(9,7),shadowMat);f.rotation.x=-Math.PI/2;f.position.set(0,.003,-.8);f.receiveShadow=true;f.renderOrder=-4;land.add(f)
  blobMesh=contact(.42);land.add(blobMesh)
  for(const[x,y,z,s,c]of e.glow||[]){const g=glow(c,s);g.position.set(x,y,z);g.userData.o=.8;land.add(g);glows.push(g)}
  veil=1
  try{const t=await backdrop(n);if(me!==token){t.dispose();return}screenMesh=stage(e,t);land.add(screenMesh)}catch(x){say($t('배경을 불러오지 못했습니다.'));setTimeout(()=>say(''),4000)}
  for(const[file,x,z,h,ry,y=0]of e.props){
    try{const g=(propCache[file]??=await loader.loadAsync('props/'+file+'.glb').then(g=>g.scene)).clone();if(me!==token)return
      const b=new T.Box3().setFromObject(g),k=h/(b.max.y-b.min.y),w=new T.Group();g.position.set(-(b.max.x+b.min.x)/2,-b.min.y,-(b.max.z+b.min.z)/2)
      w.add(g);w.scale.setScalar(k);w.position.set(x,y,z);w.rotation.y=ry;w.userData.prop=1;g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});land.add(w)
      if(!y){const c=contact(Math.max(b.max.x-b.min.x,b.max.z-b.min.z)*k*.62,.5);c.position.set(x,.004,z);land.add(c)}}catch{}}
}
const isClear=()=>S.space==='clear'||(S.acr==='on'&&S.space!=='box'&&S.space!=='pop')
/* Pop-out: a black border along the screen edge looks like the phone's bezel,
   and the figure comes out past the glass and over that border. The background is one seamless color. */
const POPC={deep:['#01040c','#1560b8'],navy:['#26324f','#97a5c6'],gray:['#33363c','#b9bdc6'],wine:['#40162a','#d08a9c'],olive:['#2b3120','#a8ad85'],teal:['#0f3a42','#86c4c4'],sunset:['#5a2c4a','#f2a878'],black:['#050507','#3a3d46'],white:['#c3c8d2','#f4f5f8']}
const POPL={deep:{key:['#e6f2ff',2.2,-38,52],rim:['#3f8dff',4.2],amb:.32}}
const POPT={key:['#fff3e2',2.7,-42,46],rim:['#8fb4ff',2.5],amb:.5}
const popB=new T.Color()
let popZ=null,popM=null,popP=null,popC=null,popS=[],popTok=0;const POPD=70
// Show only inside the window. The border writes 1 to the stencil and these materials skip that area
const inWin=(m,on=true)=>{m.stencilWrite=on;m.stencilRef=1;m.stencilFunc=on?T.NotEqualStencilFunc:T.AlwaysStencilFunc;return m}
const maskStand=()=>stand.traverse(o=>{for(const m of[].concat(o.material||[]))inWin(m,S.space==='pop'&&true)})
function buildPop(){
  const{W,H}=G,l=S.bez,tb=S.bzt,bb=S.bzb,fix=h=>{const a=new T.Color(h),m=Math.min(a.r,a.g,a.b),d=m<.04?.4*Math.sqrt(m)-m:.04;a.r+=d;a.g+=d;a.b+=d;return a},c=(POPC[S.popc]||POPC.navy).map(fix);foot=0;figZ=-1;popB.set((POPC[S.popc]||POPC.navy)[1]);popB.multiplyScalar(1/Math.max(popB.r,popB.g,popB.b,.05));scene.fog=new T.Fog(0,440,640) // Light falls off further in. Blending to black keeps the hue and only darkens it
  const k=document.createElement('canvas');k.width=16;k.height=256;const x=k.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#'+c[0].getHexString());g.addColorStop(1,'#'+c[1].getHexString());x.fillStyle=g;x.fillRect(0,0,16,256)
  const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;popM=new T.Mesh(popGeo(),inWin(new T.MeshBasicMaterial({map:t,fog:false,depthWrite:false})));popM.position.z=-POPD;popM.renderOrder=-12;frontG.add(popM) // Color laid behind the photo
  // Border: drawn first to leave depth at the glass. Anything inside hides behind it and only what comes forward passes over it
  if(l+tb+bb>0){const q=new T.Shape([[-W,-H],[W,-H],[W,H],[-W,H]].map(p=>new T.Vector2(...p))),h=new T.Path(),X=W/2-l,Y=H/2-tb,V=-H/2+bb,R=Math.min(S.bzr,X*.9,(Y-V)*.4);h.moveTo(-X+R,V);h.lineTo(X-R,V);h.quadraticCurveTo(X,V,X,V+R);h.lineTo(X,Y-R);h.quadraticCurveTo(X,Y,X-R,Y);h.lineTo(-X+R,Y);h.quadraticCurveTo(-X,Y,-X,Y-R);h.lineTo(-X,V+R);h.quadraticCurveTo(-X,V,-X+R,V);q.holes.push(h)
    const m=new T.MeshBasicMaterial({color:0,toneMapped:false,fog:false,depthTest:false,depthWrite:false,stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp}),o=new T.Mesh(new T.ShapeGeometry(q,12),m);o.renderOrder=-100;frontG.add(o)
    popZ=new T.Mesh(o.geometry,new T.MeshBasicMaterial({colorWrite:false,depthFunc:T.AlwaysDepth}));popZ.renderOrder=-99;frontG.add(popZ)} // Occluding depth. Parts slightly inside the glass still count as outside, so a wrist is not cut off
  // A background that curves from floor to wall without a seam. It stands upright by gravity, so it moves like a real space with the gaze and tilt
  const B=H*.5*S.popd,r=H*.55,n=90,seg=[],F=H*7,U=H*7;for(let i=0;i<=n;i++){const u=i/n;if(u<.45){const e=u/.45;seg.push([F*(1-e)**3-B*(1-(1-e)**3),0])}else if(u<.75){const a=(u-.45)/.3*Math.PI/2;seg.push([-B-r*Math.sin(a),r*(1-Math.cos(a))])}else{const e=(u-.75)/.25;seg.push([-B-r,r+U*e*e])}}
  const m=48,P=[],C=[],I=[],cc=new T.Color(),sm=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};let arc=0
  for(let i=0;i<=n;i++){const[z,y]=seg[i];if(i&&z<0)arc+=Math.hypot(z-Math.min(0,seg[i-1][0]),y-seg[i-1][1]);for(let j=0;j<=m;j++){const e=j/m*2-1,X=Math.sign(e)*Math.abs(e)**2.4*H*9,rr=Math.hypot(X-H*.08,arc*(.9+.75*S.dark),Math.max(0,z-H*.25)*.45)/H
      const f=1-sm(.04,1.35-.25*S.dark,rr),pool=Math.exp(-(rr*rr)/.1)*.3;cc.copy(c[0]).multiplyScalar(1-.8*S.dark*sm(.5,1.6,rr)).lerp(c[1],clamp(f,0,1)).multiplyScalar(1+(S.popf-1)*f+pool*S.popf);P.push(X,y,z);C.push(cc.r,cc.g,cc.b);if(i<n&&j<m){const q=i*(m+1)+j;I.push(q,q+1,q+m+1,q+1,q+m+2,q+m+1)}}}
  const cy=new T.BufferGeometry();cy.setAttribute('position',new T.Float32BufferAttribute(P,3));cy.setAttribute('color',new T.Float32BufferAttribute(C,3));cy.setIndex(I);cy.computeVertexNormals()
  popC=new T.Mesh(cy,inWin(new T.MeshBasicMaterial({vertexColors:true,fog:false,dithering:true,side:T.FrontSide})));popC.renderOrder=-10;popC.frustumCulled=false;ped.add(popC)
  const sh=new T.Mesh(cy.clone(),inWin(new T.ShadowMaterial({opacity:S.popsh,depthWrite:false,side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})));sh.material.onBeforeCompile=c=>{c.uniforms.hh={value:H};c.vertexShader='varying vec3 lp;\n'+c.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlp=position;');c.fragmentShader='uniform float hh;varying vec3 lp;\n'+c.fragmentShader.replace('#include <fog_fragment>','gl_FragColor.a*=(1.-smoothstep(.02*hh,.2*hh,lp.y))*(1.-smoothstep(.45*hh,1.15*hh,length(lp.xz)));\n#include <fog_fragment>')};sh.receiveShadow=true;sh.renderOrder=-4;sh.frustumCulled=false;ped.add(sh);popS=[sh]
  blobMesh=contact(H*.05,.38);inWin(blobMesh.material);blobMesh.position.y=.4;ped.add(blobMesh);dressPop()
}
function popGeo(){ // The middle, one screen in size, is a single picture; the edge colors continue outside it
  const{W,H}=G,g=new T.PlaneGeometry(W*8,H*5),u=g.attributes.uv,k=1.2;for(let i=0;i<u.count;i++)u.setXY(i,(u.getX(i)-.5)*8/k+.5,(u.getY(i)-.5)*5/k+.5);return g}
async function dressPop(){
  const me=++popTok,k=S.im?.p?.k;let t=null;if(k)try{t=await photo(k)}catch{delete imgs[k]}
  if(me!==popTok||S.space!=='pop')return
  if(popP){frontG.remove(popP);popP.geometry.dispose();popP.material.map.dispose();popP.material.dispose();popP=null}
  popC.visible=!t;if(!t)return;const m=t.clone();m.userData={};m.needsUpdate=true;popP=new T.Mesh(popGeo(),inWin(new T.MeshBasicMaterial({map:m,transparent:true,depthWrite:false,fog:false})));popP.position.z=-POPD+.5;popP.renderOrder=-6;frontG.add(popP);tune()
}
function tunePop(){if(!popP)return;const c=imOf('p'),t=popP.material.map,ia=t.image.width/t.image.height,ra=G.W/G.H,vw=Math.min(1,ra/ia)/c.z,vh=Math.min(1,ia/ra)/c.z;t.repeat.set(vw,vh);t.offset.set(.5-vw/2-c.x*.5,.5-vh/2-c.y*.5);popP.material.opacity=c.o}
let leaves=[],backMat=null,boxG=new T.Group(),boxKey='',doorT=1,doorZ=0,doorHand=null;world.add(boxG)
// Empty stage for the clear box: only a grid floor that sinks into darkness with distance
function buildVoid(){
  const{W,H}=G,c={warm:['#1a130d','#b98d5e'],night:['#080c1a','#5f7fd0'],white:['#aeb3bb','#7c828d']}[S.room]||['#0c0d10','#50545e'];foot=0;figZ=-Math.min(W,H)*.6
  scene.background=new T.Color(c[0]);const k=document.createElement('canvas');k.width=k.height=512;const x=k.getContext('2d');x.fillStyle=c[0];x.fillRect(0,0,512,512);x.strokeStyle=c[1];for(let i=0;i<=8;i++){x.globalAlpha=i%8?.35:.8;x.lineWidth=i%8?1.5:3;x.beginPath();x.moveTo(i*64,0);x.lineTo(i*64,512);x.moveTo(0,i*64);x.lineTo(512,i*64);x.stroke()}
  const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;const L=unit*24;t.repeat.set(L/(unit*1.2),L/(unit*1.2))
  const f=new T.Mesh(new T.PlaneGeometry(L,L),new T.MeshStandardMaterial({map:t,roughness:.55,envMapIntensity:.35}));f.rotation.x=-Math.PI/2;f.receiveShadow=true;room.add(f)
  scene.fog=new T.Fog(c[0],450+unit*2.5,450+unit*12);blobMesh=contact(H*.05,.5);blobMesh.position.y=.4;ped.add(blobMesh)
}
// Clear box: fills the screen exactly like the lattice case. Its size stays the same when the stand changes
let BX=null,faces=[],imTok=0;const imgs={}
const boxDim=()=>{const{W,H}=G,m=Math.min(W,H),k=clamp(S.acs,.5,1);return{m,w:W*.99*k,h:H*.985*k,d:clamp(m*1.3,60,220)*1.32*(.4+.6*k)}}
function fitBox(fd,y){
  if(!isClear()){if(boxKey){wipe(boxG);boxKey='';faces=[]}BX=null;boxG.visible=false;return 0}
  const{m,w,h,d}=boxDim(),key=[h,w,d,S.acw,S.acc,S.room,S.space].map(v=>v.toFixed?.(1)??v).join()
  if(key!==boxKey){wipe(boxG);faces=[];boxG.add(clearBox(w,h,d,m*.022*S.acw,S.acc,false,S.space==='clear'&&S.room==='white'?.45:1));boxKey=key;BX={w,h,d};dress()}
  boxG.visible=true
  // Coming out: touches the front at 40% and pops out beyond that. Limited, because too much would push the box backward
  const out=Math.min(Math.max(0,d/2-fd/2)*Math.min(1,S.acp/.4)+Math.max(0,S.acp-.4)*Math.min(fd,m*.7)*.8,d/2+m*.2-fd/2)
  BX={w,h,d,y,half:clamp(out+fd/2,d/2,d/2+m*.2)+2};return out
}
// Put photos on the inner faces of the box. b back, s sides, f floor
const IM0={z:1,x:0,y:0,l:1,o:1},imOf=f=>({...IM0,...(S.im?.[f]||{})})
async function photo(k){return imgs[k]??=(async()=>{const b=await get('i:'+k);if(!b)throw Error($t('사진이 없습니다'));const t=new T.Texture(await createImageBitmap(b,{imageOrientation:'flipY'}));t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=8;t.needsUpdate=true;t.userData.keep=1;return t})()}
async function dress(){
  if(S.space==='pop')return dressPop()
  const me=++imTok,wrap=S.imw==='on',bk=S.im?.b?.k,src={b:bk,s:wrap?bk:S.im?.s?.k,f:S.im?.f?.k},T3={}
  for(const f in src)if(src[f])try{T3[f]=await photo(src[f])}catch(e){delete imgs[src[f]]}
  if(me!==imTok||!BX)return
  for(const f of faces){boxG.remove(f.o);f.o.geometry.dispose();f.o.material.map.dispose();f.o.material.dispose()}faces=[]
  const used=new Set(Object.values(src));for(const k in imgs)if(!used.has(k)){imgs[k].then(t=>{t.image.close?.();t.dispose()}).catch(()=>{});delete imgs[k]}
  const{w,h,d}=BX,Q=Math.PI/2,add=(f,id,a,b,pos,rot,n,u,v)=>{if(!T3[f])return
    const t=T3[f].clone();t.userData={};t.needsUpdate=true;const c=new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:'#fff',roughness:1,envMapIntensity:.45,transparent:true,side:T.DoubleSide,fog:false}),o=new T.Mesh(new T.PlaneGeometry(a,b),c)
    o.position.set(...pos);o.rotation.set(...rot);o.receiveShadow=true;o.renderOrder=-1;boxG.add(o);faces.push({o,id,f:wrap&&f==='s'?'b':f,a,b,u,v,n:new T.Vector3(...n),fade:0})}
  const i=.35,L=wrap?w+2*d:0
  add('b','b',w,h,[0,h/2,-d/2+i],[0,0,0],[0,0,1],wrap?d:0,L||w);add('s','l',d,h,[-w/2+i,h/2,0],[0,Q,0],[1,0,0],0,L||d);add('s','r',d,h,[w/2-i,h/2,0],[0,-Q,0],[-1,0,0],wrap?d+w:0,L||d);add('f','f',w,d,[0,.9,0],[-Q,0,0],[0,1,0],0,w)
  tune()
}
function tune(){tunePop()
  // Size, position, brightness. Keeps the photo's proportions and fills the face
  for(const f of faces){const c=imOf(f.f),t=f.o.material.map,ia=t.image.width/t.image.height,ra=f.v/f.b,vw=Math.min(1,ra/ia)/c.z,vh=Math.min(1,ia/ra)/c.z
    t.repeat.set(vw*f.a/f.v,vh);t.offset.set(.5-vw/2-c.x*.5+vw*f.u/f.v,.5-vh/2-c.y*.5);f.o.material.color.setScalar(.62*c.l);f.o.material.emissive.setScalar(.38*c.l);f.op=c.o}
  if(blobMesh&&faces.some(f=>f.id==='f'))blobMesh.position.y=S.space in ENV?1.4/unit:1.4
}
// Make only the faces between the eye and the figure translucent
const e1=new T.Vector3(),p1=new T.Vector3(),lqB=new T.Quaternion()
function seeThrough(dt){
  if(!faces.length||!BX||!M)return;e1.set(eye.x,eye.y,eye.z).sub(world.position).applyQuaternion(lqB.copy(world.quaternion).invert());e1.y-=boxG.position.y
  const fz=figure.position.z,X=M.fw/2,by=boxG.position.y,Y0=figY-by,Y1=Y0+M.ft
  for(const f of faces){let c=0;const{n}=f,at=f.o.position,D0=p1.copy(e1).sub(at).dot(n)
    if(D0<0)for(const px of[-X,-X*.5,0,X*.5,X])for(const ky of[.05,.35,.65,.95]){p1.set(px,Y0+(Y1-Y0)*ky,fz);const d1=v3.copy(p1).sub(at).dot(n);if(d1<=0)continue
      v3.copy(e1).lerp(p1,D0/(D0-d1));const g=f.id==='b'?Math.min(BX.w/2-Math.abs(v3.x),Math.min(v3.y,BX.h-v3.y)):f.id==='f'?Math.min(BX.w/2-Math.abs(v3.x),BX.d/2-Math.abs(v3.z)):Math.min(BX.d/2-Math.abs(v3.z),Math.min(v3.y,BX.h-v3.y))
      c=Math.max(c,clamp((g+6)/6,0,1))}
    f.fade+=(c-f.fade)*(q.has('still')?1:1-Math.exp(-dt*7));const o=f.op*(1-f.fade*(1-S.imt)),m=f.o.material;m.opacity=o;m.depthWrite=o>.97;f.o.visible=o>.005}
}
let figY=0,outZ=0,standZ=0,floorY=0
// With the phone lying down, move the figure to the middle of the box so it stays on screen
function slideZ(k){const z=outZ*k,f=z+S.gz*KU,u=S.space in ENV?unit:1;figure.position.z=f;if(SP)stand.position.z=standZ+f;if(blobMesh){blobMesh.position.z=f/u;blobMesh.position.x=GB?0:S.gx*KU/u;blobMesh.visible=S.nofig!=='on'&&S.gy<.03}stand.visible=S.nofig!=='on';objG.position.set(0,EDIT?figY:floorY,z);objG.scale.setScalar(KU);if(disc?.userData.s)disc.position.z=disc.userData.s.c[1]*KU+objG.position.z;if(base&&!SP)base.visible=S.nofig!=='on'&&!GB&&!discH({...RB0,...S.rb})}
function buildCase(big,half){
  const {W,H}=G,t=themes[S.room]||themes.warm,near=clamp(Math.min(W,H)*1.3,60,220),q=Math.PI/2
  figZ=big?-near*.62:-near*.66
  // In the wide case the walls move off screen and the room gets deeper. It also extends forward so the front is not empty when the phone lies down
  const w=big?W*S.wide:W,h=(big?H/2*(1+(S.wide-1)*.45):H/2)-groundY,d=big?near*S.deep:near*1.32,z0=-figZ+H*1.2,z1=-figZ-d,L=z0-z1,zc=(z0+z1)/2
  const add=(a,b,[n,c],p,r,ro=.55)=>{const m=new T.Mesh(new T.PlaneGeometry(a,b),new T.MeshStandardMaterial({map:tex(n,a,b),color:c,roughness:ro,envMapIntensity:.6}));m.position.set(...p);m.rotation.set(...r);m.receiveShadow=n!=='-'&&!r[1];room.add(m);return m}
  RS={w:w/2,h,z:-z1}
  backMat=add(w,h,t.back,[0,h/2,z1],[0,0,0],1).material;backMat.emissive.set(t.led);backMat.emissiveMap=backMat.map;backMat.emissiveIntensity=0;add(L,h,t.wall,[-w/2,h/2,zc],[0,q,0]);add(L,h,t.wall,[w/2,h/2,zc],[0,-q,0]);add(w,L,t.wall,[0,h,zc],[q,0,0]);add(w,L,t.floor,[0,0,zc],[-q,0,0],.78)
  const e=near*(big?.05:.03),pmat=new T.MeshStandardMaterial({map:tex(t.post[0],40,h),color:t.post[1],roughness:.45}),bx=new T.BoxGeometry(1,1,1),bar=(sx,sy,sz,x,y,z,m=pmat)=>{const o=new T.Mesh(bx,m);o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.receiveShadow=m===pmat;room.add(o)}
  const n=big?Math.max(1,Math.round(d/(near*.9))):0;for(let i=0;i<=n;i++){const z=-figZ-(n?i*d/n:d)+e/2;for(const s of[-1,1])bar(e,h,e,s*(w/2-e/2),h/2,z);if(big)bar(w,e,e,0,h-e/2,z)}
  bar(w,e*.8,e*.5,0,e*.4,z1+e*.25)
  const led=new T.MeshBasicMaterial({color:t.led,toneMapped:false});led.userData.c=new T.Color(t.led).multiplyScalar(1.7);ledMats.push(led)
  for(const s of[-1,1])bar(e*.22,h-e,e*.22,s*(w/2-e*1.15),h/2,z1+e*.2,led);bar(w-e*2.3,e*.22,e*.22,0,h-e*1.15,z1+e*.2,led)
  // Indirect light glowing on the back panel
  const c=document.createElement('canvas');c.width=256;c.height=256;const x=c.getContext('2d');for(const[a,b,cc,dd]of[[0,0,95,0],[256,0,161,0],[0,0,0,95]]){const g=x.createLinearGradient(a,b,cc,dd);g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(.35,'rgba(255,255,255,.25)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,256,256)}
  const gm=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),color:t.led,transparent:true,blending:T.AdditiveBlending,depthWrite:false});gm.userData.c=new T.Color(t.led).multiplyScalar(.55);ledMats.push(gm);const hg=new T.Mesh(new T.PlaneGeometry(w-e*2,h-e),gm);hg.position.set(0,h/2,z1+.6);room.add(hg)
  if(!half){const R=Math.min(W*.4,near*.4,H*.3)*(big?.45+.385*Math.min(1.45,S.size):Math.min(1.1,S.size)),bh=Math.min(W,H)*.05
    base=new T.Mesh(new T.LatheGeometry([[0,0],[R*1.04,0],[R*1.04,bh*.5],[R*1.02,bh*.62],[R,bh*.66],[R,bh*.9],[R*.985,bh],[0,bh]].map(p=>new T.Vector2(...p)),96),new T.MeshStandardMaterial({color:S.room==='white'?'#d9c2a0':'#2b1d16',roughness:.22,metalness:.1}));base.receiveShadow=base.castShadow=true;ped.add(base);foot=bh
    blobMesh=contact(R*.5,.5);blobMesh.scale.setScalar(1);blobMesh.position.y=bh+.4;ped.add(blobMesh)
  }else foot=0
  if(!big)buildFront(t,pmat)
}
// Front of the lattice case: frame, lattice pattern, opening doors, paper. It stands inside the glass and has thickness
function buildFront(t,pm){
  const{W,H}=G,m=Math.min(W,H),rw=m*.05,th=m*.018*S.slw,dp=Math.max(3,m*.05),z=-S.slz,cast=S.slsh==='on',g=new RoundedBoxGeometry(1,1,1,2,.08),iron=new T.MeshStandardMaterial({color:'#1b1c1f',roughness:.45,metalness:.7}),mt=S.slat==='grid'?iron:pm
  const rail=(grp,sx,sy,sz,x,y,z,mat=pm)=>{const o=new T.Mesh(g,mat);o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=cast&&grp!==frontG;grp.add(o)}
  const hasDoor=S.door!=='none',fixed=!hasDoor||S.slat==='vig'?S.slat:'none',gap=S.slat==='vig'?dp*.95:dp*.55,zd=z-(fixed==='none'?0:dp+gap)-1
  doorZ=hasDoor?zd-dp:0
  // Frame: outer rim and a recessed inner rim
  const fd=-(hasDoor?zd:z)+dp*1.2;for(const s of[-1,1]){rail(frontG,rw,H,fd,s*(W/2-rw/2),0,-fd/2);rail(frontG,W,rw,fd,0,s*(H/2-rw/2),-fd/2);rail(frontG,rw*.34,H-rw*2,fd*.6,s*(W/2-rw*1.1),0,-fd*.62);rail(frontG,W-rw*2,rw*.34,fd*.6,0,s*(H/2-rw*1.1),-fd*.62)}
  const a=W/2-rw,b=H/2-rw,o={vgw:S.vgw,vgd:S.vgd},L=fixed==='none'||fixed==='rim'?[]:pattern(fixed,a,b,m,o)
  if(L.length){const x=bars(L,th,dp,gap,mt,cast);x.position.z=z-dp/2;frontG.add(x)}
  if(!hasDoor){if(S.pane!=='none'){const p=new T.Mesh(new T.PlaneGeometry(a*2,b*2),paper(S.pane));p.position.z=z-dp-gap-1;frontG.add(p)}return}
  const DL=pattern(['vig','rim','none'].includes(S.slat)?'door':S.slat,a,b,m,o),pmat=S.pane==='none'?null:paper(S.pane),sw=m*.03
  for(const side of[-1,1]){const lf=new T.Group(),inn=new T.Group();lf.add(inn);lf.userData.side=side;lf.position.set(side*a,0,zd);inn.position.x=-side*a // Hinges on the outer side
    const seg=splitX(DL,side);if(seg.length){const x=bars(seg,th,dp*.7,dp*.3,mt,cast);x.position.z=-dp*.4;inn.add(x)}
    rail(inn,sw,b*2,dp,side*sw/2,0,-dp/2);rail(inn,sw,b*2,dp,side*(a-sw/2),0,-dp/2);for(const s of[-1,1])rail(inn,a,sw,dp,side*a/2,s*(b-sw/2),-dp/2)
    if(pmat){const p=new T.Mesh(new T.PlaneGeometry(a-sw*.6,b*2-sw*.6),pmat);p.position.set(side*a/2,0,-dp*.92);inn.add(p)}
    frontG.add(lf);leaves.push(lf)}
}
// Doors: 1 is wide open, 0 is closed
window.__door=()=>+doorT.toFixed(2);function moveDoor(want,dt){
  if(!leaves.length)return
  doorT+=clamp(want-doorT,-dt*.55,dt*.7);const e=doorT*doorT*(3-2*doorT),a=G.W/2-Math.min(G.W,G.H)*.05
  for(const l of leaves){const s=l.userData.side;if(S.door==='slide')l.children[0].position.x=-s*a+s*e*a*.93;else l.rotation.y=-s*e*1.5}
}
/* ---------- Lighting ---------- */
const moods={auto:{},studio:{key:['#ffffff',2.4,-35,40],rim:['#eaf1ff',2],bg:.85,amb:.8},sunset:{key:['#ffb36b',2.6,-68,16],rim:['#ff7d93',3],bg:.85,amb:.6,tint:[1.12,.93,.8]},moon:{key:['#a9c4ff',1.7,45,52],rim:['#7fa6ff',2.6],bg:.38,amb:.45,tint:[.72,.86,1.25]},
  stage:{key:['#fff0d8',4.2,-10,56],rim:['#ffffff',2.4],bg:.2,amb:.3,beam:1},neon:{key:['#ff5fae',2.6,-62,22],rim:['#35d0ff',4.2],bg:.42,amb:.28,tint:[1,.85,1.2]}}
const col=new T.Color(),tint=new T.Color(),dirv=(a,e,l,o)=>o.set(Math.sin(a*D)*Math.cos(e*D),Math.sin(e*D),Math.cos(a*D)*Math.cos(e*D)).multiplyScalar(l)
function lights(t){
  lampTick(t)
  const e=ENV[S.space]||(S.space==='pop'?POPL[S.popc]||POPT:themes[S.room])||themes.warm,m=moods[S.mood]||{},K=m.key||e.key,Rm=m.rim||e.rim,L=G.H*4,y=G.H*.4*S.size
  let az=K[2]+S.laz,el=clamp(K[3]+S.lel,4,88),f=1;const w=S.temp/100
  if(S.ani==='candle')f=1+.13*Math.sin(t*11)*Math.sin(t*4.3)+.08*Math.sin(t*23+1)*Math.sin(t*2.1);if(S.ani==='orbit')az+=t*14
  tint.setRGB(...(m.tint||[1,1,1]));tint.r*=1+.28*w;tint.g*=1+.03*w;tint.b*=1-.38*w
  key.color.set(K[0]).multiply(tint);if(S.ani==='rainbow'){key.color.lerp(col.setHSL(t*.05%1,.9,.6),.65)}
  key.intensity=K[1]*S.light*f;key.target.position.set(0,y,0);dirv(az,el,L,key.position).add(key.target.position)
  rim.color.set(Rm[0]);if(S.ani==='rainbow')rim.color.setHSL((t*.05+.5)%1,.9,.6);rim.intensity=Rm[1]*S.rim*S.light*(S.ani==='candle'?2-f:1);const rs=e.sun||[az<0?152:-152,32];rim.target.position.copy(key.target.position);dirv(rs[0],rs[1],L,rim.position).add(rim.target.position)
  if(popM){fill.position.set(L*.7,-L*.35,L*1.1);fill.color.copy(popB);fill.intensity=(.35+1.5*S.dark)*S.light*S.popf*(m.amb??1)}else{fill.color.set('#fff');fill.position.set(L,L*.3,L*2);fill.intensity=.25*S.light*(m.amb??1)} // In pop-out, light from the bright floor comes from below
  scene.environmentIntensity=e.amb/(e.mean||.71)*(m.amb??1)*S.light
  const bg=S.bg*(m.bg??1)*(1+(f-1)*.4);if(screenMesh){const u=screenMesh.material.uniforms;u.gain.value.copy(tint).multiplyScalar(bg);u.blur.value=S.blur}
  if(popM){for(const o of[popM,popC])o.material.color.copy(tint).multiplyScalar(bg);popS[0].material.opacity=S.popsh;key.shadow.radius=S.popsf}if(popP)popP.material.color.copy(tint).multiplyScalar(bg*imOf('p').l)
  for(const l of ledMats)l.color.copy(l.userData.c).multiply(tint).multiplyScalar(S.bg*f*(m.bg?Math.max(m.bg,.5):1))
  for(const g of glows)g.material.opacity=g.userData.o*clamp(bg,.3,1)*f
  if(beamMesh)beamMesh.visible=!!m.beam
  if(leaves.length){const c=['hanji','frost'].includes(S.pane)?Math.pow(1-doorT,1.5):0;key.intensity*=1-c*.9;rim.intensity*=1-c*.8;fill.intensity*=1-c*.6;scene.environmentIntensity*=1-c*.78;if(backMat)backMat.emissiveIntensity=c*2.2*S.bg*f;for(const l of ledMats)l.color.multiplyScalar(1+c*.6)}
}
/* ---------- Effects ---------- */
let composer=null,bloomPass=null;const has=f=>S.fx.split(',').includes(f)
function setFx(){
  wipe(air);parts=[];for(const k of['dust','snow','leaf'])if(has(k)){const p=particles(k);air.add(p);parts.push(p);if(p.isPoints)p.material.size=p.userData.size*unit}
  beamMesh=beam();air.add(beamMesh);$('#vig').hidden=!has('vig')||S.space==='pop'||EDIT
  const w=innerWidth,h=innerHeight,r=renderer.getPixelRatio()
  composer?.dispose();composer?.renderTarget1.dispose();composer?.renderTarget2.dispose();bloomPass?.dispose();composer=null
  if(has('bloom')){composer=new EffectComposer(renderer,new T.WebGLRenderTarget(w*r,h*r,{type:T.HalfFloatType,samples:4,stencilBuffer:true}));composer.addPass(new RenderPass(scene,cam));bloomPass=new UnrealBloomPass(new T.Vector2(w,h),.3,.6,1.02);composer.addPass(bloomPass);composer.addPass(new OutputPass())}
}
/* ---------- Phone attitude ----------
   Takes the direction of gravity in screen coordinates (x right, y up, z toward the viewer) and turns the world upright. */
const up=new T.Vector3(0,1,0),upT=new T.Vector3(0,1,0),upR=new T.Vector3(0,1,0),AX=new T.Vector3(1,0,0),front=new T.Vector3(0,-1,0),QA=new T.Quaternion(),mx=new T.Matrix4(),a1=new T.Vector3(),a2=new T.Vector3(),a3=new T.Vector3(),ctr=new T.Vector3(),v3=new T.Vector3(),lqA=new T.Quaternion()
let SN='',RS=null,pose=$t('세움'),gAt=0,seg=100,segMid=50,segA=100,midA=50,rad=20
// Eye position in a usual seat (relative to the screen). If never measured, use a point between straight ahead and looking slightly down
const NV=new T.Vector3(0,20,450)
function seatEye(o){if(seat?.v)return o.fromArray(seat.v).applyQuaternion(QA);const ln=Math.asin(clamp(up.z,-1,1)),el=(ln+30*D)/2;return o.set(0,Math.sin(el)*500,Math.cos(el)*500).applyQuaternion(QA)}
// At a slanted view, turn the space instead of stretching the picture. e is the eye position to use, q and p are the rotation and its pivot
let FIT=0
const XF={e:new T.Vector3(0,0,450),q:new T.Quaternion(),p:new T.Vector3()},x1=new T.Vector3(),x2=new T.Vector3()
function popXf(E){
  const z=Math.max(E.z,110),ez=z/S.persp,q=ez/z,ex=E.x*S.gain*q,ey=(E.y+S.peye)*S.gain*q,h=S.frame==='half'?G.H*.9-G.H/2-groundY:M?M.ft/2:0
  XF.p.copy(a3).addScaledVector(up,h);x1.set(ex,ey,ez).sub(XF.p).normalize();const px=XF.p.x,py=XF.p.y
  XF.e.set(px+(ex-px)*(1-S.kh),py+(ey-py)*(1-S.kv),ez);x2.copy(XF.e).sub(XF.p).normalize();XF.q.setFromUnitVectors(x1,x2);XF.p.z*=1-S.psl
}
const ev={x:0,y:20,z:450}
const QB=new T.Quaternion(),PB=new T.Vector3()
function popTurn(){QB.copy(world.quaternion);PB.copy(world.position);ev.x=eye.x;ev.y=eye.y;ev.z=eye.z;if(S.space!=='pop')return;a3.copy(world.position);popXf(eye);world.position.sub(XF.p).applyQuaternion(XF.q).add(XF.p);world.quaternion.premultiply(XF.q);ev.x=XF.e.x;ev.y=XF.e.y;ev.z=XF.e.z
  if(popZ){const v=S.over+(S.frame==='half'?60:0),k=(ev.z+v)/ev.z;popZ.position.set(ev.x*(1-k),ev.y*(1-k),-v);popZ.scale.set(k,k,1)}
  if(scene.fog){scene.fog.near=ev.z-14;scene.fog.far=scene.fog.near+165/Math.max(S.dark2,.02)}}
const tiltK=()=>S.space==='box'?'tiltB':'tilt'
function attitude(now,dt){
  if(now-gAt>50){gAt=now;let g=q.get('up');try{g??=window.Native.gravity();SN=g}catch(e){SN='x '+(e.message||e)}
    if(g){a1.fromArray(g.split(',').map(Number));if(a1.lengthSq()>1&&Number.isFinite(a1.lengthSq())||q.has('up'))upR.copy(a1).normalize()}
    upT.copy(upR);if(S.space==='pop'){if(S.pfol<1)upT.lerp(a1.set(0,1,0),1-S.pfol).normalize();if(S.pang)upT.applyAxisAngle(AX,S.pang*D*Math.hypot(upT.x,upT.y));const zm=Math.min(upR.z,.06);if(upT.z<zm){upT.z=zm;upT.normalize()}} // Keep the correction from lifting the floor in front of the figure
    else if(S[tiltK()]==='off')upT.set(0,1,0);if(GB)upT.set(0,S.space==='pop'?.985:1,S.space==='pop'?.17:0).normalize()}
  up.lerp(upT,q.has('up')?1:1-Math.exp(-dt*6)).normalize()
  const flat=Math.max(0,up.z),tilt=Math.round(Math.asin(clamp(up.z,-1,1))/D)
  pose=Math.abs(tilt)>62?$t('눕힘'):tilt>6?$t('뒤로 {0}°',tilt):tilt<-6?$t('앞으로 {0}°',-tilt):$t('세움')
  // When lying flat, look for the side the person is on and make that the front
  if(flat>.85&&performance.now()-face.at<500&&Math.hypot(eye.x,eye.y)>120){const d=Math.abs(eye.x)>Math.abs(eye.y)*1.25?a1.set(Math.sign(eye.x),0,0):Math.abs(eye.y)>Math.abs(eye.x)*1.25?a1.set(0,Math.sign(eye.y),0):null;if(d)front.lerp(d,1-Math.exp(-dt*2)).normalize()}
  else if(flat<.6)front.set(0,-1,0)
  a1.copy(front).multiplyScalar(Math.abs(up.z));a1.z+=Math.sqrt(1-up.z*up.z);a1.addScaledVector(up,-a1.dot(up)).normalize() // Front
  a2.crossVectors(up,a1);QA.setFromRotationMatrix(mx.makeBasis(a2,up,a1));world.quaternion.copy(QA)
  if(S.space==='pop'){ // Put the feet below the inner edge of the border and stand upright by gravity. If the phone leans back, the upper body comes out past the glass by itself
    const half=S.frame==='half'&&!GB,u=clamp(up.z,0,1),s=half?0:u*u*(3-2*u),pl=Math.hypot(up.x,up.y),x=pl>.02?up.x/pl:-front.x,y=pl>.02?up.y/pl:-front.y,ray=(x,y,l,v)=>Math.min((G.W/2-l)/Math.max(Math.abs(x),1e-4),(G.H/2-v)/Math.max(Math.abs(y),1e-4)),e=ray(x,y,S.bez,S.bzb)-(half?0:1.5),f=ray(front.x,front.y,S.bez,S.bzb)*.56
    const fx=a1.x,fy=a1.y,fz=a1.z;seatEye(NV)
    // Placed by the depth of the middle of the body. By default slightly inside the glass
    a3.set(-x*e*(1-s)+front.x*f*s,-y*e*(1-s)+front.y*f*s,(S.dep-up.z*(M?M.ft:0)/2)*(1-s)-2.5*s)
    if(!half&&M){ // Shift so that the head and feet are on screen from the usual seat. When the viewer moves far to the side or up, let the frame cover them
      const lim=ray(x,y,1.5,1.5)-(seat?1:4),L=Math.min(rad,60)*(1-s);for(let i=0;i<4;i++){popXf(NV);const k=(v,z)=>{v3.set(a3.x+up.x*v+fx*z,a3.y+up.y*v+fy*z,a3.z+up.z*v+fz*z).sub(XF.p).applyQuaternion(XF.q).add(XF.p);const m=XF.e.z/Math.max(XF.e.z-v3.z,60);return(XF.e.x+(v3.x-XF.e.x)*m)*x+(XF.e.y+(v3.y-XF.e.y)*m)*y}
        const h=Math.max(k(M.ft,0),k(M.ft,L*.5)),t=Math.min(k(0,L),k(0,-L*.3)),up1=-lim-t,dn=h-lim;let mv=0;if(up1>0&&dn>0)mv=(up1-dn)/2;else if(up1>0)mv=Math.min(up1,-dn);else if(dn>0)mv=-Math.min(dn,-up1);a3.x+=x*mv;a3.y+=y*mv;FIT=[h,t,mv,lim]}}
    if(half)a3.addScaledVector(up,-(-G.H/2+S.bzb-groundY));if(!GB){a3.x+=S.ppx;a3.y+=S.ppy}
    world.position.copy(a3);scene.environmentRotation.setFromQuaternion(QA);return}
  // Keep the middle of the figure on screen and push it back so the head does not go through the glass
  const w=flat*flat;if(BX)slideZ(1-w);ctr.set(0,(groundY+midA)*(1-w),Math.min(footZ,-(Math.abs(up.z)*segA/2+rad*Math.sqrt(1-up.z*up.z)+4)))
  a3.copy(up).multiplyScalar(-midA).add(ctr)
  let m=0;for(const s of[-1,1])m=Math.min(m,(s*G.W/2-a3.x)*up.x+(-G.H/2-a3.y)*up.y-a3.z*up.z)
  if(S.frame!=='half'&&m<-.01)a3.addScaledVector(up,m)
  world.position.copy(a3)
  if(RS){ // Widen the case with the tilt so no gaps appear at the screen corners
    let nx=RS.w,ny=RS.h,nz=RS.z;const iq=lqA.copy(QA).invert();for(const sx of[-1,1])for(const sy of[-1,1]){v3.set(sx*G.W/2,sy*G.H/2,0).sub(a3).applyQuaternion(iq);nx=Math.max(nx,Math.abs(v3.x));ny=Math.max(ny,v3.y);nz=Math.max(nz,-v3.z+20*flat)}
    room.scale.set(nx/RS.w,ny/RS.h,nz/RS.z)}
  scene.environmentRotation.setFromQuaternion(QA)
}

/* ---------- Figure ---------- */
let M=null
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(new DRACOLoader().setDecoderPath('draco/'))
const norm=s=>s.toLowerCase().replace(/^.*mixamorig\d*:?_?/,'').replace(/^j_bip_[clr]_/,'').replace(/[^a-z0-9]/g,'')
const v1=new T.Vector3(),v2=new T.Vector3(),q1=new T.Quaternion(),q2=new T.Quaternion(),q3=new T.Quaternion(),X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1)
/* Turns bones around the figure's own axes, so the local axes of each bone need not be known. */
function turn(b,axis,a){
  if(!b||!a)return
  M.root.getWorldQuaternion(q3);b.parent.updateWorldMatrix(true,false);b.parent.getWorldQuaternion(q1);q1.premultiply(q3.invert())
  q2.setFromAxisAngle(axis,a);b.quaternion.premultiply(q1.clone().invert().multiply(q2).multiply(q1))
}
function aim(b,c,dir){
  if(!b||!c)return
  M.root.updateWorldMatrix(true,true);b.getWorldPosition(v1);c.getWorldPosition(v2);v2.sub(v1).normalize()
  M.root.getWorldQuaternion(q3);const d=dir.clone().normalize().applyQuaternion(q3)
  const r=new T.Quaternion().setFromUnitVectors(v2,d);b.parent.getWorldQuaternion(q1)
  b.quaternion.premultiply(q1.clone().invert().multiply(r).multiply(q1))
}
const bench=new T.Group()
function drop(root){root.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();o.skeleton?.dispose?.();for(const m of[].concat(o.material)){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}})}
/* Lantern: if the model has a node named lamp, a flickering light is placed there */
const lampL=new T.PointLight('#ff9a3d',0,0,2),halo=new T.Sprite(new T.SpriteMaterial({map:(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#ffcf8a');g.addColorStop(.18,'#c9782e');g.addColorStop(.5,'#3a1d08');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,128,128);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})(),blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false}))
halo.renderOrder=8
function lampTick(t){if(!M?.lamp){halo.visible=false;return}
  const on=S.lamp!=='off',b=on?S.lampb??1:0,f=1+.1*Math.sin(t*9.1)+.07*Math.sin(t*14.7+1.3)+.09*Math.sin(t*3.3+Math.sin(t*1.7)*2)+.05*Math.sin(t*23.1),u=KU*turnG.scale.x
  lampL.intensity=b*f*.052*u*u;for(const m of M.glow)m.emissiveIntensity=b*(1.5+.9*f)
  const show=b>0&&supG.visible&&figure.visible!==false&&figG.visible;halo.visible=show;if(!show)return
  M.lamp.getWorldPosition(v3);halo.position.copy(world.worldToLocal(v3));v3.copy(cam.position);world.worldToLocal(v3).sub(halo.position).normalize();halo.position.addScaledVector(v3,u*.085);halo.scale.setScalar(u*(.34+.05*f));halo.material.opacity=Math.min(1,.5*b*f)}
function setModel(g,own){
  const prev=M?.root;bench.clear()
  const root=g.scene,bones={},morphs={};let tris=0
  root.traverse(o=>{
    if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3
      for(const[k,i]of Object.entries(o.morphTargetDictionary||{}))(morphs[k]??=[]).push([o.morphTargetInfluences,i])
      if(!own){const n=o.material.name
        if(/eyebrow|eyelash/.test(n))o.material.color.set('#24140d')
        if(/body/.test(n)){o.material.roughness=.52}
        if(/high-poly/.test(n)){o.material.roughness=.12;o.castShadow=false}}}
    if(o.isMesh&&own)for(const m of[].concat(o.material)){ // Stop colors of neighboring pattern pieces from bleeding in and looking like cracks
      for(const k of['map','normalMap','roughnessMap'])if(m[k])m[k].anisotropy=8
      m.onBeforeCompile=c=>{c.fragmentShader=c.fragmentShader.replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, -2.0 )')).replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g,'texture2D( normalMap, vNormalMapUv, -1.0 )'))}}
    if(o.isBone)bones[norm(o.name)]??=o})
  const B=(...n)=>n.map(k=>bones[k]).find(Boolean)
  bench.add(root);bench.updateMatrixWorld(true)
  M={root,own,tris,morphs,anim:null,b:{hips:B('hips','pelvis'),spine:B('spine','spine01'),chest:B('spine2','spine02','upperchest','chest','spine1'),neck:B('neck'),head:B('head'),
    la:B('leftarm','leftupperarm'),lf:B('leftforearm','leftlowerarm'),lh:B('lefthand'),ra:B('rightarm','rightupperarm'),rf:B('rightforearm','rightlowerarm'),rh:B('righthand'),
    lhm:B('lefthandmiddle1'),rhm:B('righthandmiddle1'),le:B('lefteye'),re:B('righteye'),ls:B('leftshoulder'),rs:B('rightshoulder'),
    tail:[B('ponytailroot','ponytail1'),B('ponytail2'),B('ponytail3')].filter(Boolean)}}
  const clip=g.animations?.find(a=>a.duration>.2)
  if(clip){M.anim=new T.AnimationMixer(root);M.anim.clipAction(clip).play();M.anim.update(0)}
  else if(M.b.la&&M.b.ra){const b=M.b
    aim(b.la,b.lf,new T.Vector3(.2,-1,-.02));aim(b.lf,b.lh,new T.Vector3(.1,-1,.2));aim(b.lh,b.lhm,new T.Vector3(.0,-1,.16))
    aim(b.ra,b.rf,new T.Vector3(-.2,-1,-.06));aim(b.rf,b.rh,new T.Vector3(-.08,-1,.28));aim(b.rh,b.rhm,new T.Vector3(.02,-1,.2))
    // Legs together with one knee relaxed. The feet keep their direction
    for(const[s,x,z]of[['left',.045,.03],['right',-.075,.10]]){const u=B(s+'upleg',s+'upperleg'),l=B(s+'leg',s+'lowerleg'),f=B(s+'foot');if(!u||!l||!f)continue
      root.updateWorldMatrix(true,true);const w=f.getWorldQuaternion(new T.Quaternion())
      aim(u,l,new T.Vector3(x,-1,z));aim(l,f,new T.Vector3(x*.6,-1,-z*1.1))
      root.updateWorldMatrix(true,true);f.quaternion.copy(f.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w))}
    for(const s of['left','right'])for(const f of['index','middle','ring','pinky'])for(let i=1;i<4;i++)turn(bones[s+'hand'+f+i],Z,(s==='left'?-1:1)*(.10+.05*i))
  }
  M.rest=[];root.traverse(o=>{if(o.isBone)M.rest.push([o,o.quaternion.clone(),o.position.clone()])})
  root.position.set(0,0,0);bench.updateMatrixWorld(true)
  const box=new T.Box3();root.traverse(o=>{if(o.isMesh){if(o.isSkinnedMesh){o.computeBoundingBox();box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld))}else box.expandByObject(o)}})
  if(box.isEmpty()||![...box.min,...box.max].every(Number.isFinite))throw Error($t('모델이 비어 있습니다'))
  {const l=root.getObjectByName('lamp');lampL.removeFromParent();halo.removeFromParent();if(l){l.add(lampL);world.add(halo);M.lamp=l;M.glow=[];root.traverse(o=>{if(o.isMesh)for(const m of[].concat(o.material))if(m.emissiveMap)M.glow.push(m)})}}
  M.box=box;M.m=measure(bench,box,!!M.b.head);A.yaw=A.pitch=A.eyaw=A.epitch=A.py=0;figure.clear();figure.add(root);if(prev&&prev!==root)drop(prev);placeFigure()
}
let footZ=-50,veil=1,SP=null,standTok=0,ownSup=null,figWmm=60
// Rebuild the stand. When it is ready, seat the figure again
async function makeStand(){
  const f=F(),me=++standTok;if(!M)return
  if(f.sup==='none'||(f.sup==='own'&&!ownSup)){wipe(stand);SP=null;placeFigure(true);return}
  const sit=f.mode==='auto'?M.m.sit:f.mode==='sit',m=sit&&!M.m.sit?{...M.m,...M.m.guess,leg:(M.m.guess?.hz??0)+.16}:M.m
  try{const r=await build(f.sup,m,f,sit,async n=>propCache[n]??=await loader.loadAsync('props/'+n+'.glb').then(g=>g.scene),ownSup);if(me!==standTok)return
    wipe(stand);SP=r&&{...r,sit,m};if(r)stand.add(r.group);maskStand()}catch(e){if(me===standTok){wipe(stand);SP=null}console.error('stand',e)}
  placeFigure(true)
}
function placeFigure(done){
  if(!M||!G)return
  const{W,H}=G,b=M.box,sz=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),half=S.frame==='half'&&S.gb?.on!=='on',tight=S.space==='box',f=F()
  const turned=Math.abs(Math.sin(S.yaw*D)),wide=sz.x*(1-turned)+sz.z*turned,deep=sz.z*(1-turned)+sz.x*turned
  // With a stand, take the figure's height as 1 and work out the total height and width again
  const rb={...RB0,...S.rb};let dh=discH(rb),dr=dh?Math.min(figR()*2.08*rb.r,wide/sz.y*1.7+.2):0;let rise=0,tot=1,wd=wide/sz.y,dp=deep/sz.y
  if(SP){rise=SP.sit?SP.top-SP.m.hip:SP.top-(SP.sink||0);rise+=f.fy;tot=Math.max(1+rise,SP.top);wd=Math.max(wd,Math.min(SP.w,wd*1.5));dp=Math.max(dp,SP.d||0)}
  GB=S.gb?.on==='on'?globeGeo(rise,wide/sz.y,deep/sz.y):null;if(GB){tot=GB.c+GB.R;dh=discH(GB.b);dr=GB.Rb*2;wd=dr;wd=dp=Math.max(GB.R*2,dr)}
  if(dh){tot+=dh;wd=Math.max(wd,dr);dp=Math.max(dp,dr)}
  const ped=SP||dh||isClear()?0:foot;if(base)base.visible=!SP&&!dh&&!isClear()
  // 100% is the size that suits each scenery. Models made smaller by their width can grow beyond it, but the height never exceeds the screen
  const clr=isClear(),pop=S.space==='pop',room=(pop?H*.86-(S.bzt+S.bzb)*.6:tight||clr?H*.86:H*.651)-ped,lim=half?Math.min(H*.96/(tot*(SP?.62:.42)),W*1.15/(wide/sz.y)):Math.min(room/tot,W*(GB?.95:pop?SP?.82:.9:clr?.84:SP?.86:.7)/wd,(tight?-figZ*1.25:clr?boxDim().d*.95:H*1.2)/dp)
  if(S.szv!==8&&done){ // Convert size values used up to 0.7 so that they look the same
    const o=S.size,was=tight||clr||half?lim:Math.min((H*.93*o-ped)/tot,W*(SP?.86:.7)/wd,H*1.2/dp);S.szv=8;S.acs=1;S.size=clamp(Math.round(was/lim*20)/20,.3,2.5);save();queueMicrotask(layout)}
  const top=half?1e9:(pop?H*.96-S.bzb:H*(tight?.93:.97)-ped)/tot,gs=GB?(S.gb.sc??1):S.size,k=GB?Math.min(lim*gs,top*1.4):LOCK||Math.min(lim*gs,top);M.cap=!GB&&lim*S.size>top*1.005;sizeText()
  const tall=tot*k,y00=half?H*.44-tall-groundY:ped,y0=y00+dh*k,ks=k/sz.y
  figure.scale.setScalar(ks);M.root.position.set(-c.x,-b.min.y,-c.z);figure.rotation.set(0,S.yaw*D,0);KU=k;figure.position.set(S.gx*k,y0+(rise+S.gy)*k,0);figure.visible=S.nofig!=='on'
  if(SP){ // Move the stand so that the hips or the middle of the base are above it. It turns together with the figure
    stand.scale.setScalar(k);stand.rotation.set(0,(S.yaw+f.syaw)*D,0)
    const o=v1.set((SP.cx??SP.m.hx)-f.fx,0,(SP.sit?SP.cz:SP.m.hz)-f.fz).applyAxisAngle(Y,S.yaw*D).multiplyScalar(k);stand.position.set(o.x+S.gx*k,y0+S.gy*k,o.z)
  }
  const by=half?-H/2-groundY:0,out=fitBox(dp*k,by);boxG.position.y=by;figY=y0;M.fw=wide/sz.y*k;M.ft=tall;M.wd=wd*k;M.dp=dp*k;M.fd=deep/sz.y*k;outZ=out;standZ=stand.position.z;floorY=GB||dh&&(rb.who==='all'||S.nofig==='on')?y0:half?y00:0;slideZ(1);setObjs()
  if(blobMesh){const env=S.space in ENV;blobMesh.position.z=out/(env?unit:1);blobMesh.scale.setScalar(dh?clamp(dr*k*.75/(env?unit*.42:G.H*.05),.3,6):SP?clamp(SP.w*k*.62/(env?unit*.42:G.H*.05),.3,6):pop?2.3:1);blobMesh.position.y=env?.004:SP||dh?.4:foot+.4}
  M.k=ks;rad=BX?BX.half:dp*k/2;footZ=tight?Math.min(figZ,doorZ-rad-2):clr?-rad:Math.min(figZ,-rad-6);figWmm=wd*k
  seg=half?H*.8:tall+ped;segMid=half?y0+tall-seg/2:seg/2;segA=BX&&!half?BX.h:seg;midA=BX&&!half?BX.h/2:segMid;tune()
}
function sizeText(){const o=document.querySelector('input[data-k=size]')?.parentNode.querySelector('output');if(o)o.textContent=fmt.size(S.size)+(M?.cap?' '+$t('최대'):'')}

/* ---------- Props ----------
   S.objs: {id,t,k,n,x,y,z,r,s,h,f}. Position and size take the figure's height as 1. The origin is the floor where the figure first stood */
const OBJ={fire:['모닥불'],stump:['그루터기','tree_stump_01',.13],crate:['나무 상자','wooden_crate_02',.24],barrel:['나무통','wine_barrel_01',.52],stool:['스툴','wooden_stool_02',.28],chair:['의자','painted_wooden_chair_02',.52],chair2:['초록 의자','GreenChair_01',.62],sofa:['안락의자','modern_arm_chair_01',.5],lantern:['등불','Lantern_01',.22],lantern2:['나무 등','wooden_lantern_01',.24],lamp:['가로등','street_lamp_01',2],rock:['바위','rock_09',.26],pot:['화분','planter_pot_clay',.24],plant:['화초','potted_plant_02',.38],plant2:['작은 화초','potted_plant_04',.22]}
const objs=new Map(),glbs={};let objTok=0,sel=null
const glb=(o)=>o.t==='own'?glbs[o.k]??=get('b:'+o.k).then(b=>{if(!b)throw Error($t('파일이 없습니다'));return loader.parseAsync(b.slice(0),'')}).then(g=>g.scene):propCache[OBJ[o.t][1]]?Promise.resolve(propCache[OBJ[o.t][1]]):loader.loadAsync('props/'+OBJ[o.t][1]+'.glb').then(g=>propCache[OBJ[o.t][1]]=g.scene)
const triOf=g=>{let n=0;g.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3});return n}
async function syncObjs(){ // Create and remove props to match S.objs
  const me=++objTok,ids=new Set(S.objs.map(o=>o.id));for(const[id,e]of objs)if(!ids.has(id)){objG.remove(e.g);if(e.fire)wipe(e.g);objs.delete(id)}
  for(const o of S.objs){if(objs.has(o.id))continue
    try{let g=new T.Group(),e={g,tri:0,size:new T.Vector3(1,1,1)};objs.set(o.id,e)
      if(o.t==='fire'){const f=makeFire();g.add(f);e.fire=f;e.size.set(.4,.4,.4);e.tri=30000;f.traverse(m=>{for(const x of[].concat(m.material||[]))x.fog=false})}
      else{const src=await glb(o);if(!objs.has(o.id)||objs.get(o.id)!==e)continue;const c=src.clone(true),b=new T.Box3().setFromObject(c),z=b.getSize(new T.Vector3()),h=o.t==='own'?1/Math.max(z.x,z.y,z.z,1e-6)*.4:OBJ[o.t][2]/z.y,w=new T.Group();c.position.sub(new T.Vector3((b.min.x+b.max.x)/2,b.min.y,(b.min.z+b.max.z)/2));w.add(c);w.scale.setScalar(h);g.add(w);e.size.copy(z).multiplyScalar(h);e.tri=triOf(c)
        c.traverse(m=>{m.userData.keep=1;if(m.isMesh)m.castShadow=m.receiveShadow=true})}
      objG.add(g)}catch(x){objs.delete(o.id);console.error('obj',x);if(me===objTok){say($t('소품을 불러오지 못했습니다 ({0})',$n(o.n||'')));setTimeout(()=>say(''),3000)}}}
  setObjs();drawObjs()}
function setObjs(){turnG.children.length||(turnG.add(objG,figG,supG,discP,globeP),world.add(ropeG));for(const o of S.objs){const e=objs.get(o.id);if(!e)continue;e.g.position.set(o.x,o.y,o.z);e.g.rotation.y=o.r*D;e.g.scale.setScalar(o.s);e.g.visible=o.h!==1}if(!HM){setDisc();setGlobe()}}
/* Fire light: one light around each fire, plus one more at the strongest fire that casts the figure's shadow */
const fl=[0,1].map(()=>new T.PointLight('#ff8433',0,0,2)),fs=new T.SpotLight('#ff8f3c',0,0,1.15,.7,2);fs.castShadow=true;fs.shadow.mapSize.set(1024,1024);fs.shadow.bias=-.0012;fs.shadow.normalBias=.4;fs.shadow.radius=5;let life=1,fireOn=false,lf=null
function fires(t,dt){
  const L=S.objs.filter(o=>o.t==='fire'&&o.h!==1&&objs.get(o.id)?.fire),on=L.length>0,want=S.slpT>0&&!EDIT&&face.ever&&performance.now()-idle>Math.min(20000,S.slpT*450)?0:1;life+=(want-life)*(1-Math.exp(-dt*(want?1.1:.35)))
  if(on!==fireOn){fireOn=on;if(on)turnG.add(...fl,fs,fs.target);else turnG.remove(...fl,fs,fs.target)}if(!on){FP[3]=0;return}
  const pr=renderer.getPixelRatio()*innerHeight,flat=S.space==='pop'||S.space in ENV,b=S.light>1?1:Math.max(.5,S.light);for(const f of fl)f.intensity=0;let best=null,bp=0
  L.forEach((o,i)=>{const e=objs.get(o.id),c={...FIRE0,...o.f},p=e.fire.userData.tick(t+i*7.3,c,life,pr,1);e.fire.userData.glow.visible=flat||EDIT;const s=o.s*KU,x=o.x*KU,y=objG.position.y+(o.y+.15*o.s)*KU,z=objG.position.z+o.z*KU,j=Math.sin(t*7.7+i)*.012*s*c.fl
    if(i<2){fl[i].position.set(x+j,y,z-j);fl[i].intensity=p*2.1*(s*.62)**2*b}
    if(p*o.s>bp){bp=p*o.s;best=[x+j*1.6,y+.05*s+j,z,p*5.2*(s*.62)**2*b,s]}})
  if(!best)FP[3]=0;if(best){fs.position.set(best[0],best[1],best[2]);fs.intensity=best[3];const q=figure.position,h=(M?.ft||KU)*.42;fs.target.position.set(q.x,figY+h,q.z);if(Math.hypot(q.x-best[0],q.z-best[2])<.12*KU)fs.target.position.z-=KU;fs.shadow.camera.near=Math.max(1,.2*best[4]);fs.shadow.camera.far=KU*6;fs.getWorldPosition(v3);FP[0]=v3.x-ev.x;FP[1]=v3.y-ev.y;FP[2]=v3.z-ev.z;FP[3]=KU*.62*Math.sqrt(best[4]/KU)*(.3+.7*life)}
}

/* ---------- Lifelike motion ---------- */
const A={yaw:0,pitch:0,eyaw:0,epitch:0,blink:0,nextBlink:2,smile:.1,nod:9,away:0,nextAway:9,ax:0,ay:0,tail:[0,0],tv:[0,0],py:0}
const morph=(n,v)=>{for(const[a,i]of M.morphs[n]||[])a[i]=v}
const lq=new T.Quaternion();function look(p,bone){ // Direction to the viewer, relative to the figure
  if(HM&&HM!==5){v2.set(0,0,1);return} // In a hologram the figure just looks ahead as it turns
  if(bone)bone.getWorldPosition(v1);else figure.getWorldPosition(v1);v2.set(ev.x,ev.y,ev.z).sub(v1).applyQuaternion((HM===5?turnG:world).getWorldQuaternion(lq).invert()).applyAxisAngle(Y,-S.yaw*D)}
function animate(t,dt,eye,seen){
  if(!M)return
  if(M.anim&&S.move==='on')M.anim.update(dt);else for(const[o,r,p]of M.rest){o.quaternion.copy(r);o.position.copy(p)}
  if(S.move!=='on')return
  const b=M.b,br=Math.sin(t*1.55),sw=Math.sin(t*.37),s2=Math.sin(t*.53+1)
  if(!b.head){ // Model without a skeleton: a very slight breathing motion, turning a little toward the viewer
    look(figure.position);const a=clamp(Math.atan2(v2.x,v2.z),-.6,.6)*.18;A.yaw+=(a-A.yaw)*(1-Math.exp(-dt*2))
    figure.rotation.y=S.yaw*D+(SP?.sit?0:A.yaw);figure.scale.set(M.k,M.k*(1+.0035*br),M.k);return}
  // Breathing and shifting weight
  if(!M.anim){
    turn(b.spine,X,.012*br+.01*s2);turn(b.spine,Z,.014*sw);turn(b.chest,X,-.02*br)
    turn(b.ls,Z,.018*br);turn(b.rs,Z,-.018*br);turn(b.la,Z,-.012*br-.008*sw);turn(b.ra,Z,.012*br-.008*sw)
    turn(b.lf,X,-.02*s2);turn(b.rf,X,.02*sw)}
  // Head and eyes follow the viewer
  look(null,b.head)
  let ty=Math.atan2(v2.x,v2.z),tp=-Math.atan2(v2.y-0,Math.hypot(v2.x,v2.z))
  if(Math.abs(ty)>1.9)ty=tp=0
  A.nextAway-=dt;if(A.nextAway<0){A.away=1+Math.random()*1.2;A.nextAway=9+Math.random()*12;A.ax=(Math.random()<.5?-1:1)*(.3+Math.random()*.3);A.ay=(Math.random()-.4)*.3}
  A.away-=dt;const aw=A.away>0&&!q.has('still')
  if(aw){ty+=A.ax;tp+=A.ay}
  ty=clamp(ty,-1.05,1.05);tp=clamp(tp,-.45,.45)
  const kh=1-Math.exp(-dt*3.2),ke=1-Math.exp(-dt*14)
  A.yaw+=(ty*.8-A.yaw)*kh;A.pitch+=(tp*.75-A.pitch)*kh
  A.eyaw+=(clamp(ty-A.yaw,-.42,.42)-A.eyaw)*ke;A.epitch+=(clamp(tp-A.pitch,-.25,.25)-A.epitch)*ke
  A.nod+=dt;const nod=A.nod<1.1?Math.sin(A.nod/1.1*Math.PI*2)*.07*(1-A.nod/1.1):0
  turn(b.chest,Y,A.yaw*.15);turn(b.neck,Y,A.yaw*.35);turn(b.head,Y,A.yaw*.5)
  turn(b.neck,X,A.pitch*.4+nod);turn(b.head,X,A.pitch*.6+nod);turn(b.head,Z,.03*sw-A.yaw*.05)
  turn(b.le,Y,A.eyaw);turn(b.re,Y,A.eyaw);turn(b.le,X,A.epitch);turn(b.re,X,A.epitch)
  // Tied hair: sways after the head moves
  const w=(A.yaw-A.py)/Math.max(dt,.001);A.py=A.yaw
  A.tv[0]+=(-38*A.tail[0]-4.5*A.tv[0]-w*7+1.1*Math.sin(t*.9)*Math.sin(t*.31))*dt;A.tail[0]=clamp(A.tail[0]+A.tv[0]*dt,-.5,.5)
  b.tail.forEach((o,i)=>{turn(o,Z,A.tail[0]*(.25+.2*i));turn(o,X,.02*Math.sin(t*.8-i*.6))})
  // Facial expression
  A.nextBlink-=dt;if(A.nextBlink<0){A.blink=.001;A.nextBlink=Math.random()<.15?.35:2+Math.random()*4}
  let bl=0;if(A.blink){A.blink+=dt/.2;bl=A.blink<1?Math.sin(A.blink*Math.PI):(A.blink=0)}
  if(q.has('blink'))bl=+q.get('blink')
  const near=seen&&eye.z<380?1:0;A.smile+=((seen?.32:.12)+near*.35-A.smile)*(1-Math.exp(-dt*1.5))
  const dn=clamp(A.epitch*2,0,.5),sm=A.smile
  for(const s of['Left','Right']){morph('eyeBlink'+s,clamp(bl+dn*.4,0,1));morph('mouthSmile'+s,sm);morph('cheekSquint'+s,sm*.5);morph('eyeSquint'+s,sm*.25)}
  morph('browInnerUp',.08+.06*Math.max(0,s2));morph('blink',bl);morph('happy',sm*.4)
}

/* ---------- Face tracking ---------- */
// One Euro filter: suppresses jitter at rest and follows at once when moving
class Euro{constructor(m,b){this.m=m;this.b=b;this.x=null;this.d=0}
  f(x,dt){if(this.x===null){this.x=x;return x}const a=c=>1/(1+1/(2*Math.PI*c*dt)),dx=(x-this.x)/dt;this.d+=(dx-this.d)*a(1);this.x+=(x-this.x)*a(this.m+this.b*Math.abs(this.d));return this.x}}
const EF={x:new Euro(1.1,.012),y:new Euro(1.1,.012),z:new Euro(.6,.004)}
const face={vis:1,ever:false,m:1,vm:0,x:0,y:0,z:450,vx:0,vy:0,at:-1e9,first:0,ms:0,n:0,fps:0}
let video,lm,trackErr='',files,fails=0,streak=0,failAt=0,pad
// GPU inference returns NaN on some phones, so run on the CPU
let useWk=!q.has('main')&&typeof OffscreenCanvas!=='undefined',inflight=0,lastUse=0
async function openTracker(){
  if(useWk)try{
    const w=new Worker('track.js');await new Promise((ok,no)=>{const to=setTimeout(()=>no(Error($t('응답 없음'))),12000);w.onerror=e=>no(Error(e.message||'worker'));w.onmessage=e=>{clearTimeout(to);e.data.ready?ok():no(Error(e.data.err))};w.postMessage({open:1})})
    w.onmessage=e=>{const d=e.data;inflight=0;if(!lm||lm.w!==w)return;if(d.err){recover(Error(d.err));return}
      face.ms+=(d.ms-face.ms)*.1;face.n++;const dt=clamp((d.now-lastUse)/1000,.005,.2);lastUse=d.now;try{if(d.p)useFace(d.p,d.w,d.h,d.now,dt)}catch(x){recover(x)}}
    w.onerror=e=>recover(Error(e.message||'worker'));lm={w,close(){w.terminate()}};inflight=0;return
  }catch(e){useWk=false;console.warn('worker',e.message)}
  files??=await FilesetResolver.forVisionTasks('mp')
  lm=await FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'face.task',delegate:'CPU'},runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.35,minFacePresenceConfidence:.35,minTrackingConfidence:.35})}
// Once the tracker breaks it only returns errors. Throw it away and make a new one; from the second time on, copy the video into a small picture first
async function recover(e){
  const old=lm;lm=null;fails++;streak=performance.now()-failAt>30000?1:streak+1;failAt=performance.now();const why=String(e?.message||e).match(/NaN|INVALID_ARGUMENT|WebGL|memory/i)?.[0]||String(e?.message||e).slice(0,60)
  try{old?.close()}catch{}
  if(streak>6){trackErr=$t('얼굴 추적이 자주 중단됩니다 ({0})',why);return}
  if(fails>1&&!pad&&!useWk){pad=document.createElement('canvas');pad.getContext('2d',{willReadFrequently:true})}
  await new Promise(r=>setTimeout(r,300*streak));try{await openTracker()}catch(x){recover(x)}
}
let lastFrame=-1e9,opening=false,camLoop=0
const camLive=()=>performance.now()-lastFrame<1500
// Turn the camera off in modes that do not need to see a face
const noCam=()=>ST||HM===2||HM===4||HM===5&&pv,camOff=()=>{camLoop++;lastFrame=-1e9;video?.srcObject?.getTracks().forEach(t=>t.stop());if(video)video.srcObject=null},camOn=()=>{idle=touchAt=performance.now();if(!q.has('nocam'))setTimeout(()=>{if(!noCam()&&!camLive())openCamera()},150)}
async function openCamera(){
  if(opening||noCam())return;opening=true
  try{
    const old=video?.srcObject;old?.getTracks().forEach(t=>t.stop())
    if(!video){video=document.createElement('video');video.playsInline=video.muted=true}
    const st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},aspectRatio:{ideal:4/3},frameRate:{ideal:30},resizeMode:{ideal:'none'}}})
    if(noCam()){st.getTracks().forEach(t=>t.stop());opening=false;return}video.srcObject=st;await video.play();trackErr='';lastFrame=performance.now()
    // If zoom is on, set it to the widest
    const tr=st.getVideoTracks()[0],z=tr.getCapabilities?.().zoom;if(z&&tr.getSettings().zoom>z.min)tr.applyConstraints({advanced:[{zoom:z.min}]}).catch(()=>{})
    const me=++camLoop;let last=0
    const step=now=>{if(me!==camLoop)return;lastFrame=performance.now()
      if(!asleep||now-last>450){const dt=clamp((now-last)/1000,.005,.2);last=now;if(lm)try{detect(now,dt)}catch(e){recover(e)}}
      video.requestVideoFrameCallback(step)}
    video.requestVideoFrameCallback(step)
  }catch(e){trackErr=e.name==='NotAllowedError'?$t('카메라 권한이 꺼져 있습니다'):$t('카메라를 열지 못했습니다 ({0})',e.message||e)}
  opening=false
}
async function startTracking(){
  await openCamera()
  try{await openTracker()}catch(e){trackErr=$t('얼굴 추적을 시작하지 못했습니다 ({0})',e.message||e)}
  // The camera may have stopped after picking a file or visiting another app
  let tries=0;setInterval(()=>{if(document.hidden||opening||noCam())return;if(camLive()){tries=0;return}
    if(video?.paused&&tries++<1)video.play().catch(()=>{});else if(performance.now()-lastFrame>2000&&(tries<8||Math.random()<.1)){tries++;openCamera()}},700)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){tries=0;idle=performance.now();setTimeout(()=>{if(!camLive())openCamera()},900)}})
}
let nanN=0
const FS=-.03,FE=.38 // Dims when the face starts to be cut off at the edge of the camera picture, and goes fully dark at about one third
function detect(now,dt){
  if(lm.w){if(inflight&&now-inflight<1500)return;inflight=now;const w=lm.w;createImageBitmap(video).then(img=>w.postMessage({img,now},[img])).catch(()=>{inflight=0});return}
  let src=video
  if(pad){const k=360/Math.max(video.videoWidth,video.videoHeight);pad.width=video.videoWidth*k;pad.height=video.videoHeight*k;pad.getContext('2d').drawImage(video,0,0,pad.width,pad.height);src=pad}
  const t0=performance.now(),r=lm.detectForVideo(src,now),p=r.faceLandmarks[0];face.ms+=(performance.now()-t0-face.ms)*.1;face.n++
  if(!p)return
  let x0=9,x1=-9,y0=9,y1=-9;for(const l of p){x0=Math.min(x0,l.x);x1=Math.max(x1,l.x);y0=Math.min(y0,l.y);y1=Math.max(y1,l.y)}
  const c=i=>[p[i].x,p[i].y,p[i].z];useFace({a:c(468),b:c(473),box:[x0,x1,y0,y1]},video.videoWidth,video.videoHeight,now,dt)
}
function useFace(p,w,h,now,dt){
  if(q.has('nan')&&++nanN%40===20)p.a[0]=NaN
  // How far the face is from the edge of the camera picture (in face sizes). If it is leaving quickly, dim ahead of time
  const[x0,x1,y0,y1]=p.box,f=G.f*Math.max(w,h),[ax,ay,az]=p.a,[bx,by,bz]=p.b
  const m0=Math.min(x0/(x1-x0),(1-x1)/(x1-x0),y0/(y1-y0),(1-y1)/(y1-y0));if(Number.isFinite(m0)){face.edge=[[y0/(y1-y0),'top'],[(1-y1)/(y1-y0),'bottom'],[x0/(x1-x0),'side'],[(1-x1)/(x1-x0),'side']].sort((a,b)=>a[0]-b[0])[0];face.vm+=((now-face.at<200?(m0-face.m)/dt:0)-face.vm)*.4;face.m=m0;const u=clamp((m0+Math.min(0,face.vm)*.08+FE)/(FE+FS),0,1);face.vis=u*u*(3-2*u)}
  // The average distance between the pupils is 63 mm. It looks smaller when the head turns, so depth is included
  const px=Math.hypot((ax-bx)*w,(ay-by)*h,(az-bz)*w),z=clamp(f*63/px*S.dist*(seat?.k||1),120,2000)
  const x=G.camX-((ax+bx)/2-.5)*w/f*z,y=G.camY-((ay+by)/2-.5)*h/f*z
  if(![x,y,z].every(Number.isFinite))throw Error('NaN')
  if(now-face.at>1500){for(const k in EF)EF[k].x=null;if(now-face.at>6000){A.nod=0;A.away=0;A.nextAway=8}}
  const ox=face.x,oy=face.y;face.x=EF.x.f(x,dt);face.y=EF.y.f(y,dt);face.z=EF.z.f(z,dt)
  if(now-face.at<200){face.vx+=((face.x-ox)/dt-face.vx)*.4;face.vy+=((face.y-oy)/dt-face.vy)*.4}else face.vx=face.vy=0
  face.at=now;face.ever=true
}

/* ---------- Drawing ---------- */
const eye={x:0,y:20,z:450};let asleep=false,lastT=0,idle=performance.now()
const fixed=q.get('eye')?.split(',').map(Number)
function view(){ // Asymmetric frustum from the eye through the four corners of the screen
  const n=5,{W,H}=G,p=S.space==='pop'?-1:S.zoom/100,z=Math.max(eye.z,110)
  // Minus: true distance like a window; 0: ignore distance; plus: enlarge when coming closer
  const pp=S.space==='pop',ez=pp?ev.z:p<0?450+(z-450)*-p:450,q=ez/z,ex=pp?ev.x:eye.x*S.gain*q,ey=pp?ev.y:eye.y*S.gain*q
  let x0=-W/2,x1=W/2,y0=-H/2,y1=H/2
  if(p>0){
    // Find how much of the screen the figure covers and enlarge it only until just before it is cut off
    const pr=(v,s)=>{v1.copy(world.position).addScaledVector(up,v);const f=ez/(ez-v1.z);return s==='s'?f:s==='x'?ex+(v1.x-ex)*f:ey+(v1.y-ey)*f}
    const ya=pr(segMid-seg/2,'y'),yb=pr(segMid+seg/2,'y'),a=Math.min(ya,yb),b=Math.max(ya,yb),cx=(pr(segMid-seg/2,'x')+pr(segMid+seg/2,'x'))/2,fw=figWmm*pr(segMid,'s')
    const max=S.frame==='half'?1.35:clamp(Math.min(H*.9/Math.max(b-a,1),W*.97/Math.max(fw,1)),1,2.6),mag=clamp(Math.pow((S.space==='box'||isClear()?430:620)/z,p),1,max)
    const hw=W/2/mag,hh=H/2/mag,mx=clamp(cx,-W/2+hw,W/2-hw),my=clamp((a+b)/2,-H/2+hh,H/2-hh);x0=mx-hw;x1=mx+hw;y0=my-hh;y1=my+hh}
  const k=n/ez
  cam.position.set(ex,ey,ez);cam.near=n;cam.far=ez+unit*40+3000
  cam.projectionMatrix.makePerspective((x0-ex)*k,(x1-ex)*k,(y1-ey)*k,(y0-ey)*k,n,cam.far)
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
}
const PR=[2,1.65,1.35]
/* ---------- Arrange mode: clears the background and moves things in front, top, side and free views ----------
   Same units as props (figure height = 1). Front, top and side have no perspective */
const OB={v:'free',y:.45,p:.16,ty:.45,tp:.16,d:3,x:0,h:0,cx:0,cy:.5,cz:0,span:1},editG=new T.Group(),pts=new Map(),ocam=new T.OrthographicCamera();editG.visible=false;world.add(editG)
let moved=0,LOCK=0,snapOn=true,hot=false,drag=null;const undo=[],EB=new T.Box3(),EV=new T.Vector3(),RC=new T.Raycaster()
const selBox=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1)),new T.LineBasicMaterial({color:'#ffae55',depthTest:false,transparent:true}));selBox.renderOrder=50;selBox.visible=false;world.add(selBox)
function buildEdit(){
  const k=document.createElement('canvas');k.width=k.height=512;const x=k.getContext('2d');x.strokeStyle='#8f97a6';for(let i=0;i<=8;i++){x.globalAlpha=i%8?.3:.7;x.lineWidth=2;x.beginPath();x.moveTo(i*64,0);x.lineTo(i*64,512);x.moveTo(0,i*64);x.lineTo(512,i*64);x.stroke()}
  const t=new T.CanvasTexture(k);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(12,12);t.anisotropy=8;const f=document.createElement('canvas');f.width=f.height=256;const y=f.getContext('2d'),q=y.createRadialGradient(128,128,40,128,128,128);q.addColorStop(0,'#fff');q.addColorStop(1,'#000');y.fillStyle=q;y.fillRect(0,0,256,256)
  const grid=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshBasicMaterial({map:t,alphaMap:new T.CanvasTexture(f),transparent:true,depthWrite:false,side:T.DoubleSide}));grid.renderOrder=-3
  const sh=new T.Mesh(new T.PlaneGeometry(12,12),new T.ShadowMaterial({opacity:.35,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.001;sh.receiveShadow=true
  const a=new T.Mesh(new T.ShapeGeometry(new T.Shape([[-.05,0],[.05,0],[0,.09]].map(p=>new T.Vector2(...p)))),new T.MeshBasicMaterial({color:'#e59a4a',side:T.DoubleSide}));a.rotation.x=Math.PI/2;a.position.set(0,.002,.62)
  const fl=new T.Mesh(new T.BoxGeometry(12,.006,.006),new T.MeshBasicMaterial({color:'#d5dae3'})),gl=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:'#3fc8ff',depthTest:false,transparent:true,opacity:.9}));gl.renderOrder=40
  const pc1=new T.Group(),pm1=new T.MeshBasicMaterial({color:'#ff5fa8',depthTest:false,transparent:true,side:T.DoubleSide}),ad=(g,x=0)=>{const o=new T.Mesh(g,pm1);o.rotation.x=-Math.PI/2;o.renderOrder=45;pc1.add(o)};ad(new T.RingGeometry(.05,.062,40));ad(new T.PlaneGeometry(.17,.008));ad(new T.PlaneGeometry(.008,.17));editG.add(grid,sh,a,fl,gl,pc1);Object.assign(editG.userData,{grid,a,fl,gl,piv:pc1})} // The orange arrow points to the front
const HIDE=[room,land,ped,air,frontG]
const items=()=>[...(EDH&&EDIT?['piv']:[]),...(M&&S.nofig!=='on'?['fig',...(SP?['sup']:[])]:[]),...S.objs.filter(o=>o.h!==1&&objs.has(o.id)).map(o=>o.id)]
// Box taken up by a prop. Same origin and units as S.objs
function boxOf(id,out=new T.Box3()){
  if(id==='piv')return out.set(new T.Vector3(HL.cx-.06,0,HL.cz-.06),new T.Vector3(HL.cx+.06,.02,HL.cz+.06))
  if(id==='fig'){const y=(figure.position.y-figY)/KU,w=M.fw/KU/2,d=M.fd/KU/2;return out.set(new T.Vector3(S.gx-w,y,S.gz-d),new T.Vector3(S.gx+w,y+M.box.getSize(EV).y*M.k/KU,S.gz+d))}
  if(id==='sup'){out.setFromObject(stand);for(const p of[out.min,out.max]){p.y-=figY;p.z-=objG.position.z;p.divideScalar(KU)}return out}
  const o=S.objs.find(o=>o.id===id),e=objs.get(id);if(!o||!e)return out.makeEmpty();const c=Math.abs(Math.cos(o.r*D)),s=Math.abs(Math.sin(o.r*D)),w=(e.size.x*c+e.size.z*s)*o.s/2,d=(e.size.x*s+e.size.z*c)*o.s/2;return out.set(new T.Vector3(o.x-w,o.y,o.z-d),new T.Vector3(o.x+w,o.y+e.size.y*o.s,o.z+d))}
const getP=id=>{if(id==='piv')return{x:HL.cx,y:0,z:HL.cz,r:0,s:1};if(id==='fig'||id==='sup'){const f=F();return{x:S.gx,y:id==='fig'&&SP?f.fy:S.gy,z:S.gz,r:id==='fig'?S.yaw:f.syaw,s:id==='fig'?S.size:f.ssz}}return S.objs.find(o=>o.id===id)}
function moveBy(id,dx,dy,dz){if(id==='piv'){HL.cen='own';HL.cx+=dx;HL.cz+=dz;hsave();setDisc();return} // Moving the stand moves the figure too; moving only the figure leaves the stand in place
  if(id!=='fig'&&id!=='sup'){const o=getP(id);o.x+=dx;o.y+=dy;o.z+=dz;setObjs();return}
  if(id==='fig'&&SP){const f=F(),v=new T.Vector3(dx,0,dz).applyAxisAngle(Y,-S.yaw*D);if(dx||dz){setF('fx',f.fx+v.x);setF('fz',f.fz+v.z)}if(dy)setF('fy',f.fy+dy);S.gx+=dx;S.gz+=dz}else{S.gx+=dx;S.gy+=dy;S.gz+=dz}
  placeFigure()}
const shot0=()=>JSON.stringify({objs:S.objs,gx:S.gx,gy:S.gy,gz:S.gz,nofig:S.nofig,yaw:S.yaw,size:S.size,piv:[HL.cen,HL.cx,HL.cz],fit:fits[mkey],k:mkey});let undoAt=0
function hist(force){const n=performance.now();if(!force&&n-undoAt<900){undoAt=n;return}undoAt=n;const s=shot0();if(undo[undo.length-1]!==s)undo.push(s);if(undo.length>40)undo.shift();$('#undo').disabled=false}
async function goBack(){let s=undo.pop();const now=shot0();while(s&&s===now)s=undo.pop();$('#undo').disabled=!undo.length;if(!s)return;const{fit,k,piv,...o}=JSON.parse(s);Object.assign(S,o);if(EDH&&piv){[HL.cen,HL.cx,HL.cz]=piv;hsave()}if(k===mkey&&fit)fits[mkey]=fit;saveFits();if(!getSel())sel=null;save();await syncObjs();await makeStand();placeFigure();sync()}
const getSel=()=>sel&&(sel==='fig'||(sel==='piv'&&EDH)||(sel==='sup'&&SP)||S.objs.some(o=>o.id===sel))?sel:null
let held=false;function pick(id,h=false){sel=id;held=h;drawObjs()} // A prop picked from the list stays selected until another one is tapped
function fitView(){EB.makeEmpty();const b=new T.Box3();for(const i of items())EB.union(boxOf(i,b));if(EB.isEmpty())EB.set(new T.Vector3(-.5,0,-.5),new T.Vector3(.5,1,.5));const c=EB.getCenter(new T.Vector3()),s=EB.getSize(new T.Vector3()),w=innerWidth,h=innerHeight,fr=free(),ar=w/(fr.b-fr.t)
  const[a,b2]=OB.v==='front'?[s.x,s.y]:OB.v==='top'?[s.x,s.z]:OB.v==='side'?[s.z,s.y]:[Math.hypot(s.x,s.z),s.y];OB.cx=c.x;OB.cy=c.y;OB.cz=c.z;OB.span=Math.max(b2*1.25,a*1.25/ar,.6)*h/(fr.b-fr.t);OB.d=Math.max(b2*1.2,a*1.15/Math.min(1,ar))*2.3;OB.x=OB.h=0}
const free=()=>{const h=innerHeight,u=$('#ui'),on=u.classList.contains('on')&&innerWidth<h;return{t:66,b:on?Math.max(h-u.offsetHeight,180):h-20}}
function setView(v){OB.v=v;document.querySelectorAll('#edbar [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));if(v==='free'){OB.y=OB.ty=.45;OB.p=OB.tp=.16}fitView()}
function setEdit(on){
  if(on===EDIT||!M)return;if(on)setHolo(0);EDIT=on;document.body.classList.toggle('edit',on);pts.clear();drag=null;LOCK=0
  if(on){if(!editG.children.length)buildEdit();page('scene');if(!['ob','su'].includes($('#tabs .on')?.dataset.t))$('#tabs [data-t=ob]').click();$('#ui').classList.add('on');$('#ui').scrollTop=0;const o=$('[data-f=sup] .on');if(o)o.parentNode.scrollLeft=o.offsetLeft-o.parentNode.offsetLeft-60
    slideZ(1);if(!getSel())sel=S.objs.length?S.objs[S.objs.length-1].id:S.nofig!=='on'?'fig':null;$('#undo').disabled=!undo.length;drawObjs();setFx();setTimeout(()=>EDIT&&setView('front'),30);setView('front')}
  else{for(const g of HIDE)g.visible=true;editG.visible=selBox.visible=false;$('#gl').style.display='none';cam.rotation.set(0,0,0);cam.clearViewOffset();const h=EDH;EDH=false;$('#ui').classList.toggle('on',h);if(h)page('home'),setMT('ho');save();layout()}
}
const camE=()=>OB.v==='free'?cam:ocam
function editFrame(t,dt){
  for(const g of HIDE)g.visible=false;boxG.visible=false;editG.visible=true;renderer.clippingPlanes=[];scene.fog=null;if(!scene.background?.isColor)scene.background=new T.Color();scene.background.set('#454a54')
  world.quaternion.identity();world.position.set(0,0,0);scene.environmentRotation.set(0,0,0)
  const K=KU,z0=objG.position.z,u=editG.userData,v=OB.v;editG.scale.setScalar(K);editG.position.set(0,figY,z0)
  u.grid.rotation.set(v==='front'||v==='side'?0:-Math.PI/2,v==='side'?Math.PI/2:0,0);u.grid.position.set(v==='side'?-5:0,0,v==='front'?-5:0);u.a.visible=v!=='front'&&v!=='side';u.fl.visible=!u.a.visible;u.fl.rotation.y=v==='side'?Math.PI/2:0
  for(const[o,r,p]of M.rest){o.quaternion.copy(r);o.position.copy(p)}figure.rotation.set(0,S.yaw*D,0);figure.scale.setScalar(M.k)
  lights(t);key.intensity=2.3;key.color.set('#fff');rim.intensity=1.3;rim.color.set('#dfe8ff');fill.color.set('#fff');fill.position.set(G.H*4,G.H,G.H*8);fill.intensity=.5;scene.environmentIntensity=.75
  const az=v==='free'?OB.y/D:v==='side'?90:0;key.target.position.set(OB.cx*K,figY+K*.4,z0);dirv(az-35,v==='top'?70:48,G.H*4,key.position).add(key.target.position);fires(t,dt)
  const w=innerWidth,h=innerHeight,fr=free(),mid=(fr.t+fr.b)/2,off=Math.round(h/2-mid);let c=cam
  v1.set(OB.cx*K,figY+OB.cy*K,z0+OB.cz*K)
  if(v==='free'){const e=1-Math.exp(-dt*14);OB.y+=(OB.ty-OB.y)*e;OB.p+=(OB.tp-OB.p)*e;const q=Math.cos(OB.p),d=OB.d*K;v1.x+=OB.x*K*Math.cos(OB.y);v1.z-=OB.x*K*Math.sin(OB.y);v1.y+=OB.h*K
    cam.position.set(v1.x+Math.sin(OB.y)*q*d,v1.y+Math.sin(OB.p)*d,v1.z+Math.cos(OB.y)*q*d);cam.up.set(0,1,0);cam.lookAt(v1);cam.fov=2*Math.atan(Math.tan(15*D)*h/(fr.b-fr.t))/D;cam.aspect=w/h;cam.near=2;cam.far=d*12+2000;cam.setViewOffset(w,h,0,off,w,h);cam.updateProjectionMatrix()}
  else{c=ocam;const s=OB.span*K/2;ocam.left=-s*w/h;ocam.right=s*w/h;ocam.top=s;ocam.bottom=-s;ocam.near=1;ocam.far=K*40;ocam.up.set(0,v==='top'?0:1,v==='top'?-1:0);ocam.position.copy(v1);if(v==='front')ocam.position.z+=K*20;else if(v==='top')ocam.position.y+=K*20;else ocam.position.x+=K*20;ocam.lookAt(v1);ocam.setViewOffset(w,h,0,off,w,h);ocam.updateProjectionMatrix()}
  // Where the glass meets the floor (top view) and its angle (side view)
  const n=EV.set(0,0,1).applyQuaternion(lq.copy(QB).invert()),gz=y=>-(n.y*(figY+y*K)+PB.z)/n.z,ok=Math.abs(n.z)>.25&&v!=='front',lab=$('#gl');u.gl.visible=ok;lab.style.display=ok&&v!=='free'?'block':'none'
  if(ok){const a=(gz(0)-z0)/K,b=(gz(1.3)-z0)/K;if(v==='side'){u.gl.scale.set(.004,Math.hypot(1.3,b-a),.008);u.gl.position.set(0,.65,(a+b)/2);u.gl.rotation.set(Math.atan2(b-a,1.3),0,0);v1.set(0,1.36,b+(b-a)*.05)}else{u.gl.scale.set(6,.004,.008);u.gl.position.set(0,.004,a);u.gl.rotation.set(0,0,0);v1.set(OB.cx,0,a)}
    if(v!=='free'){ocam.updateMatrixWorld();v1.multiplyScalar(K).add(editG.position).project(ocam);lab.style.left=(v==='top'?34:clamp((v1.x+1)/2*w,30,w-30))+'px';lab.style.top=clamp((1-v1.y)/2*h,fr.t+14,fr.b-14)+'px'}}
  globeP.visible=false;u.piv.visible=EDH;u.piv.position.set(HL.cx,.004,HL.cz);u.piv.rotation.set(0,0,0);setDisc();disc?.userData.tick?.(t)
  const s=getSel();selBox.visible=!!s;if(s){const b=boxOf(s,EB);b.getSize(selBox.scale).multiplyScalar(K).addScalar(K*.012);b.getCenter(selBox.position).multiplyScalar(K);selBox.position.y+=figY;selBox.position.z+=z0;selBox.material.color.set(hot?'#7dff9a':'#ffae55')}
  $('#st').textContent=v==='free'?$t('한 손가락: 회전 · 두 손가락: 확대, 이동 · 탭: 선택'):$t('드래그: 소품 이동 · 두 손가락: {0} · 빈 곳 드래그: 화면 이동',v==='top'?$t('크기, 회전'):$t('크기'))
  renderer.render(scene,c)
}
function hitAt(x,y,any){const c=camE();c.updateMatrixWorld();RC.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),c);let best=null,ar=1e9;const b=new T.Box3();for(const id of items()){boxOf(id,b);const s=b.getSize(new T.Vector3());b.expandByScalar(.015);for(const p of[b.min,b.max]){p.multiplyScalar(KU);p.y+=figY;p.z+=objG.position.z}
    if(!RC.ray.intersectsBox(b))continue;if(held&&!any&&id===getSel())return id;const a=OB.v==='top'?s.x*s.z:s.x*s.y;if(a<ar){ar=a;best=id}}return best}
// Magnet: snaps to the floor and to the centers and edges of other props
function snapTo(id,ax,val,half,c0){if(!snapOn)return[val,false];const th=11*OB.span/innerHeight,C=ax==='y'?[0]:[0-c0],b=new T.Box3();for(const j of items()){if(j===id||(id==='sup'&&j==='fig')||(id==='fig'&&j==='sup'))continue;boxOf(j,b);if(ax==='y'){C.push(b.max.y)}else{const lo=b.min[ax],hi=b.max[ax];C.push((lo+hi)/2-c0,lo-half-c0,hi+half-c0)}}
  let r=val,d=th;for(const c of C)if(Math.abs(c-val)<d){d=Math.abs(c-val);r=c}return[r,d<th]}
{const c=$('#c'),two=()=>{const[a,b]=[...pts.values()];return{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.hypot(a[0]-b[0],a[1]-b[1]),a:Math.atan2(b[1]-a[1],b[0]-a[0])}}
const end=()=>{if(drag?.on){LOCK=0;save();if(drag.id==='sup'&&drag.sz)makeStand();else placeFigure();sync()}drag=null;hot=false}
c.addEventListener('pointerdown',e=>{if(!EDIT)return;if(!pts.size)moved=0;pts.set(e.pointerId,[e.clientX,e.clientY]);try{c.setPointerCapture(e.pointerId)}catch{}
  if(pts.size===1){const id=hitAt(e.clientX,e.clientY);drag={id,ax:e.clientX,ay:e.clientY,on:false};if(id&&OB.v!=='free'){const b=boxOf(id),p=getP(id);drag.p={x:p.x,y:p.y,z:p.z};drag.half=b.getSize(new T.Vector3()).multiplyScalar(.5);drag.c0=b.getCenter(new T.Vector3()).sub(new T.Vector3(p.x,p.y,p.z))}}
  else if(pts.size===2&&drag?.id&&OB.v!=='free'){const p=getP(drag.id);drag.two={...two(),s:p.s,r:p.r}}})
c.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!EDIT||!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);const u=OB.span/innerHeight,v=OB.v,was=pts.size===2?two():null;p[0]=e.clientX;p[1]=e.clientY
  if(pts.size===1){
    if(v==='free'){OB.ty-=dx*.0095;OB.tp=clamp(OB.tp+dy*.0075,-.35,1.5);return}
    if(!drag?.id||drag.two){if(drag?.two)return;if(v==='side')OB.cz+=dx*u;else OB.cx-=dx*u;if(v==='top')OB.cz-=dy*u;else OB.cy+=dy*u;return}
    if(moved<8)return;if(!drag.on){hist(true);drag.on=true;LOCK=KU;if(sel!==drag.id)pick(drag.id,held)}
    const X=(e.clientX-drag.ax)*u,Yv=(e.clientY-drag.ay)*u,w={...drag.p};if(v==='side')w.z-=X;else w.x+=X;if(v==='top')w.z+=Yv;else w.y-=Yv
    hot=false;const N=getP(drag.id),t={};for(const a of['x','y','z']){let q=w[a];if(q!==drag.p[a]){const r=snapTo(drag.id,a,q,drag.half[a],drag.c0[a]);q=r[0];hot||=r[1];if(a==='y'&&!(drag.id==='fig'&&SP))q=Math.max(0,q)}t[a]=q-N[a]}
    moveBy(drag.id,t.x,t.y,t.z);propText()}
  else if(pts.size===2){const n=two();
    if(drag?.two){if(!drag.on){hist(true);drag.on=true;LOCK=KU;if(sel!==drag.id)pick(drag.id)}const k=n.d/Math.max(drag.two.d,20),r=v==='top'?-(n.a-drag.two.a)/D:0;setProp(drag.id,'s',drag.two.s*k,true);if(r)setProp(drag.id,'r',Math.round(((drag.two.r+r+540)%360)-180),true);if(drag.id==='sup')drag.sz=1;propText();return}
    const k=was.d/Math.max(n.d,10);if(v==='free'){OB.d=clamp(OB.d*k,.4,12);const m=OB.d*.6/innerHeight;OB.x-=(n.x-was.x)*m;OB.h+=(n.y-was.y)*m}else{OB.span=clamp(OB.span*k,.3,14);if(v==='side')OB.cz+=(n.x-was.x)*u;else OB.cx-=(n.x-was.x)*u;if(v==='top')OB.cz-=(n.y-was.y)*u;else OB.cy+=(n.y-was.y)*u}}})
for(const n of['pointerup','pointercancel'])c.addEventListener(n,e=>{if(!pts.delete(e.pointerId)||pts.size||!EDIT)return;if(moved<8&&n==='pointerup'){const id=hitAt(e.clientX,e.clientY,true);if(id)pick(id);else $('#ui').classList.toggle('on')}end()})}
/* Prop list and properties */
function setProp(id,k,v,quiet){
  if(id==='piv')return;if(id==='fig'||id==='sup'){if(k==='r'){if(id==='fig')S.yaw=v;else setF('syaw',v)}else if(k==='s'){if(id==='fig')S.size=clamp(v,.3,2.5);else setF('ssz',clamp(v,.5,2.5))}
    if(k==='s'&&id==='sup'&&!quiet){clearTimeout(window.st2);window.st2=setTimeout(makeStand,90)}else if(k==='s'&&id==='fig'&&!quiet){clearTimeout(window.lt);window.lt=setTimeout(layout,150)}else placeFigure();return}
  const o=getP(id);if(!o)return;if(k==='s')v=clamp(v,.1,5);o[k]=v;setObjs()}
const pfmt=(k,v)=>k==='r'?Math.round(v)+'°':k==='s'||k==='big'||k==='lit'||k==='fl'?pc(v):(v>0?'+':'')+Math.round(v*100)
function propText(){const id=getSel();if(!id)return;const p=getP(id),f={...FIRE0,...p.f};document.querySelectorAll('input[data-o]').forEach(i=>{const k=i.dataset.o,v=k in FIRE0?f[k]:p[k];i.value=v;i.parentNode.querySelector('output').textContent=pfmt(k,v)})}
function drawObjs(){
  if(!$('#oblist'))return;const id=getSel(),mk=(n,i,hid)=>{const b=document.createElement('button');b.textContent=n;b.className=(i===id?'on':'')+(hid?' hid':'');b.onclick=()=>pick(i,true);return b}
  $('#oblist').replaceChildren(...(EDH&&EDIT?[mk($t('회전 중심'),'piv',false)]:[]),mk($t('피규어'),'fig',S.nofig==='on'),...(SP?[mk($t('받침'),'sup',S.nofig==='on')]:[]),...S.objs.map(o=>mk($n(o.n),o.id,o.h===1)));const on=$('#oblist .on');if(on){const L=$('#oblist');if(on.offsetLeft-L.offsetLeft<L.scrollLeft||on.offsetLeft-L.offsetLeft+on.offsetWidth>L.scrollLeft+L.clientWidth)L.scrollLeft=on.offsetLeft-L.offsetLeft-40}
  $('#obp').hidden=!id;$('#obempty').hidden=!!id;const pvS=id==='piv';$('#obact').hidden=pvS;for(const k of['y','r','s'])$(`input[data-o=${k}]`).closest('.r').hidden=pvS;const own=id&&id!=='fig'&&id!=='sup'&&!pvS,o=own?getP(id):null;$('[data-fire]').hidden=o?.t!=='fire';for(const b of['#obcopy','#obname','#obdel'])$(b).hidden=!own;$('#obhide').hidden=id==='sup'||pvS;$('#obhide').textContent=(own?o.h===1:S.nofig==='on')?$t('보이기'):$t('숨기기')
  if(o?.t==='fire'){const f={...FIRE0,...o.f};document.querySelectorAll('[data-of]').forEach(b=>b.classList.toggle('on',f[b.dataset.of]==='on'))}propText()
  document.querySelectorAll('#slp button').forEach(b=>b.classList.toggle('on',+b.dataset.t===S.slpT))}
/* ---------- Round base ----------
   The normal screen uses S.rb, the hologram HL.rb. Same units as props (figure height = 1) */
const rbOf=()=>({...RB0,...(HM===1||HM===2||EDH?HL.rb:S.rb)}),discP=new T.Group();let discK='',disc=null
const figR=()=>{if(SP)return Math.hypot(SP.w||.3,SP.d||SP.w||.3)/2*1.03;const m=M.m;if(m.sit){const b=M.box.getSize(new T.Vector3());return Math.hypot(b.x,b.z)/b.y/2}return Math.max(.2,Math.hypot(m.bw,m.bd)/2*1.3+.03)}
function figC(){if(SP){const f=F();v1.set((SP.cx??SP.m.hx)-f.fx,0,(SP.sit?SP.cz:SP.m.hz)-f.fz).applyAxisAngle(Y,S.yaw*D);return[S.gx+v1.x,S.gz+v1.z]}const m=M.m;if(m.sit)return[S.gx,S.gz];v1.set(m.hx,0,m.hz).applyAxisAngle(Y,S.yaw*D);return[S.gx+v1.x,S.gz+v1.z]}
// Footprint of what stands on the floor. A circle for the figure, four corners for props
function feet(){const P=[];if(M&&S.nofig!=='on'){const[x,z]=figC(),r=figR();for(let i=0;i<16;i++)P.push([x+Math.cos(i*Math.PI/8)*r,z+Math.sin(i*Math.PI/8)*r])}
  const b=new T.Box3();for(const o of S.objs){if(o.h===1||!objs.has(o.id)||o.y>.25)continue;if(o.t==='fire'){for(let i=0;i<8;i++)P.push([o.x+Math.cos(i*.785)*.2*o.s,o.z+Math.sin(i*.785)*.2*o.s]);continue}boxOf(o.id,b);if(!b.isEmpty())P.push([b.min.x,b.min.z],[b.max.x,b.min.z],[b.min.x,b.max.z],[b.max.x,b.max.z])}return P}
function circle(P){if(!P.length)return[0,0];let x=0,z=0;for(const p of P){x+=p[0]/P.length;z+=p[1]/P.length}for(let i=1;i<160;i++){let f=P[0],d=-1;for(const p of P){const q=Math.hypot(p[0]-x,p[1]-z);if(q>d){d=q;f=p}}x+=(f[0]-x)/(i+1);z+=(f[1]-z)/(i+1)}return[x,z]}
const reach=(P,c)=>P.reduce((m,p)=>Math.max(m,Math.hypot(p[0]-c[0],p[1]-c[1])),0)||.3
const many=()=>S.objs.some(o=>o.h!==1&&objs.has(o.id))
const pivot=()=>HL.cen==='own'?[HL.cx,HL.cz]:HL.cen==='fig'&&S.nofig!=='on'||!many()?figC():circle(feet())
function discSpec(){const b=rbOf(),holo=HM===1||HM===2||EDH;if(GB&&!holo&&(!HM||HM===5))return{b:GB.b,c:GB.C,R:GB.Rb,all:true};if(b.k==='none'||!M)return null;const all=b.who==='all'&&many()||S.nofig==='on',P=all?feet():null,c=all?(holo&&HL.how==='all'?pivot():circle(P)):figC(),R=(all?reach(P,c)*1.05:figR()*1.04)*b.r;return{b,c,R:clamp(R,.05,6),all}}
function setDisc(){const s=discSpec();if(!s){if(disc){wipe(discP);disc=null;discK=''}return}
  const k=JSON.stringify([s.b,+s.R.toFixed(3)]);if(k!==discK||!disc){wipe(discP);disc=makeDisc(s.b,s.R);discP.add(disc);discK=k}
  disc.scale.setScalar(KU);disc.position.set(s.c[0]*KU,figY+.0005*KU,s.c[1]*KU+objG.position.z);disc.rotation.y=HM||EDH?0:(S.yaw&&!s.all?S.yaw*D:0);disc.userData.s=s}
/* ---------- Hologram ----------
   With the phone face down on the case, the image reflected in a 45 degree clear plate floats in the air. The plate flips one direction, so the picture is flipped beforehand.
   HM 0 off, 1 preview (upright), 2 running. One HL per scene, one CS per case */
const HDEF={how:'all',mo:'spin',sec:16,dir:1,sway:40,ang:0,cen:'mid',cx:0,cz:0,hsz:1,hy:0,pit:8,lit:1.25,sup:'with',sp:{},rb:{...RB0,k:'glow'}},hfresh=o=>{const h=structuredClone({...HDEF,...(o||{})});h.rb={...HDEF.rb,...h.rb};return h}
const CDEF={mir:'on',flip:'off',auto:'on',ori:'p',off:120}
let HL=hfresh(),CS={...CDEF},hclean='',EDH=false,pv=false,noHolo=false,downAt=0,upAt=0,laid=false,holoAt=0,phase=0,ph={},fitAt=0,FT=null,FC=null,holoG=0,hz=null,ending=false
try{HL=hfresh(JSON.parse(localStorage.holoS||'null'));CS={...CDEF,...JSON.parse(localStorage.hcase||'{}')};hclean=localStorage.holoSig||''}catch{}
const hsave=()=>{if(!priv)try{localStorage.holoS=JSON.stringify(HL)}catch{}hstat()},csave=()=>{try{localStorage.hcase=JSON.stringify(CS)}catch{}},hsig=()=>JSON.stringify(HL),hdirty=()=>hsig()!==(hclean||JSON.stringify(hfresh()))
function hmark(){hclean=hsig();if(!priv)try{localStorage.holoSig=hclean}catch{}hstat()}
const spOf=id=>({on:id==='sup'?0:S.objs.find(o=>o.id===id)?.t==='fire'?0:1,k:1,d:1,...(HL.sp[id]||{})})
const pivG=(g,x,z,a)=>{g.rotation.set(0,a,0);g.position.set(x-(x*Math.cos(a)+z*Math.sin(a)),0,z-(-x*Math.sin(a)+z*Math.cos(a)))}
const angOf=p=>HL.ang*D+(HL.mo==='spin'?p*Math.PI*2:HL.mo==='sway'?Math.sin(p*Math.PI*2)*HL.sway*D:0)
function holoRest(){if(liftM)liftM.visible=false;for(const g of[turnG,figG,supG,discP]){g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1)}}
function setHolo(m){
  if(m===HM)return;const was=HM;HM=m;FT=FC=null;fitAt=0;document.body.classList.toggle('holo',m===2);$('#hl').hidden=m!==2;$('#hback').hidden=!((m===1||m===5)&&pv);$('#c').style.transform=cssT=$('#c').style.transformOrigin=''
  if(m===2){if(ST)endStart();laid=!!(holoG<-.9);holoAt=performance.now();upAt=0;ending=false;pv=false;$('#ui').classList.remove('on');for(const i of['#num','#nm','#dlg','#xp','#pw'])$(i).classList.remove('on');camOff()
    const a=CS.mir==='on'?[-1,1]:[1,1];if(CS.flip==='on'){a[0]*=-1;a[1]*=-1}$('#c').style.transform=`scale(${a})`;say(laid?'':$t('폰을 엎어서 케이스 위에 얹어 주세요. 화면을 누르면 돌아갑니다.'));try{window.Native.holo(true,CS.ori==='l')}catch{}}
  if(m===4){pv=false;$('#ui').classList.remove('on');for(const i of['#num','#nm','#dlg','#xp','#pw'])$(i).classList.remove('on');camOff();V.runAt=performance.now();V.tap=performance.now()+3000;V.br=null;try{window.Native.car(true)}catch{}}
  if(was===4){V.br=null;try{window.Native.car(false)}catch{}try{localStorage.carMax=JSON.stringify(carMax)}catch{}camOn()}
  const car=n=>n===3||n===4;if(m===5){TV.box=null;tvReset(1);TV.tap=performance.now()+3500;TV.held=false;TV.at=performance.now()}
  if(car(m)&&!car(was)){V.pull=V.hold=null;V.turn=false;V.q=[];V.mute=0;pend.reset();pend.v[0]=.22;pend.w[0]=.3;V.atK='';carZero();V.tr=[]}
  if(was===5){cam.rotation.set(0,0,0);if(!noCam()&&!camLive())camOn()}if(noCam()&&m===5)camOff()
  if(was===5&&m){turnG.position.set(0,0,0);turnG.rotation.set(0,0,0);scene.background=null}
  if(car(was)&&!car(m)){ropeG.visible=false;$('#gm').hidden=true;scene.backgroundIntensity=1;scene.background=null;turnG.scale.setScalar(1);figG.visible=supG.visible=objG.visible=discP.visible=true;setObjs();if(m)holoRest()}
  if(was===2){say('');idle=touchAt=performance.now();downAt=0;$('#sleep').classList.remove('on');try{window.Native.holo(false,false)}catch{}if(!q.has('nocam'))setTimeout(()=>{if(!noCam()&&!camLive())openCamera()},150)}
  if(m===5){for(const g of HIDE)g.visible=true;layout()}else if(m){slideZ(1);if(!was)phase=0}else{holoRest();for(const g of HIDE)g.visible=true;layout()}
  if(was&&m)setDisc()}
// See whether the phone is face down. Start only after it has stayed that way for 1.2 seconds
function holoWatch(now){
  if(now-holoWatch.t<90)return;holoWatch.t=now;let g=window.__g??q.get('up');try{g??=window.Native.gravity()}catch{}if(g){a1.fromArray(String(g).split(',').map(Number));const l=a1.length();holoG=l>1&&Number.isFinite(l)?a1.z/l:0}else holoG=0
  const down=holoG<-.9
  if(HM!==2&&HM!==4){const ok=CS.auto==='on'&&down&&M&&!EDIT&&!working&&!seating&&!hold&&!picked&&!modal()&&!document.hidden&&!quitting&&!(now-face.at<1500)
    if(!ok)downAt=0;else if(!downAt)downAt=now;else if(now-downAt>1200)setHolo(2)}
  else if(HM===2){if(down&&!laid){laid=true;holoAt=now;say('')}
    if(laid&&holoG>-.6&&holoG){if(!upAt)upAt=now;else if(now-upAt>450)leaveHolo()}else upAt=0}
  if(HM!==2&&HM!==4){const on=!EDIT&&!noHolo&&!!M&&!asleep&&!ST&&(pv||$('#ui').classList.contains('on')&&PG==='home');setHolo(!on?0:MT==='tv'?5:MT==='ho'?1:MT==='car'?3:0)
    // While adjusting the snow globe, shrink the picture and move it up so the panel does not cover the globe
    let c='';if(!EDIT&&HM===0&&GB&&PG==='scene'&&!$('#t-bg').hidden&&$('#ui').classList.contains('on')&&innerWidth<innerHeight){const f=free().b,k=clamp(f/(innerHeight*.62),.4,1);c=`translateY(${Math.round(f-innerHeight*k)}px) scale(${k.toFixed(3)})`}if(c!==cssT){cssT=c;const e=$('#c').style;e.transformOrigin=c?'50% 0':'';e.transform=c}}}
holoWatch.t=0
function leaveHolo(){const car=HM===4;setHolo(0);setMT(car?'car':'ho');page('home');$('#ui').classList.add('on');sync()}
// Find a size and height at which nothing is cut off anywhere in the turn
function holoFit(){
  holoRest();world.position.set(0,0,0);world.quaternion.identity();world.updateMatrixWorld(true)
  const oz=objG.position.z/KU,whole=HL.how==='all',Pv=pivot(),Pc=whole?Pv:circle(feet()),its=[],b=new T.Box3(),full=[...Array(24)].map((_,i)=>i*Math.PI/12),A=HL.mo==='spin'?full:HL.mo==='sway'?[...Array(9)].map((_,i)=>(HL.ang+HL.sway*(i/4-1))*D):[HL.ang*D],fc=S.nofig!=='on'?figC():[0,0]
  const add=(id,piv,ang)=>{boxOf(id,b);if(b.isEmpty())return;const P=[];for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z])P.push([x,y,z]);its.push([P,piv,ang])}
  for(const id of items()){if(id==='piv')continue;const s=spOf(id==='sup'&&HL.sup==='with'?'fig':id),o=S.objs.find(o=>o.id===id);add(id,whole?Pv:o?[o.x,o.z]:fc,whole||(id==='sup'?HL.sup==='with'&&s.on:s.on)?A:[0])}
  const sp=discSpec();if(sp){const h=discH(sp.b),P=[];for(let i=0;i<16;i++)for(const y of[0,-h])P.push([sp.c[0]+Math.cos(i*Math.PI/8)*sp.R,y,sp.c[1]+Math.sin(i*Math.PI/8)*sp.R]);its.push([P,whole?Pv:sp.c,[0]])}
  const pts=[];let R=.3,y0=1e9,y1=-1e9;for(const[P,c,an]of its)for(const a of an){const s=Math.sin(a),k=Math.cos(a);for(const[x,y,z]of P){const X=x-c[0],Z=z-c[1],x2=X*k+Z*s+c[0]-Pc[0],z2=-X*s+Z*k+c[1]-Pc[1];pts.push([x2*KU,y*KU,z2*KU]);R=Math.max(R,Math.hypot(x2,z2));y0=Math.min(y0,y);y1=Math.max(y1,y)}}
  const u=$('#ui').classList.contains('on')&&HM===1,f=u?free():{t:0,b:innerHeight},mm=G.H/innerHeight,side=u&&innerWidth>innerHeight,lw=Math.max(110,(innerWidth-460)/2),Wa=(side?lw*mm:G.W)*.95,Ha=(f.b-f.t)*mm*.95,cp=Math.cos(HL.pit*D),sn=Math.sin(HL.pit*D);let k=1,cy=0
  if(pts.length)for(let i=0;i<14;i++){const E=450/k;let xm=1,a=1e9,c=-1e9;for(const[x,y,z]of pts){const Y=y*cp-z*sn-cy,z2=y*sn+z*cp,F=E/Math.max(E-z2,E*.2);xm=Math.max(xm,Math.abs(x)*F);a=Math.min(a,Y*F);c=Math.max(c,Y*F)}cy+=(a+c)/2;k*=Math.pow(Math.min(Wa/2/xm,Ha/Math.max(c-a,1))/k,i<10?.8:1)}
  FT={x:Pc[0]*KU,z:(Pc[1]+oz)*KU,k:k*HL.hsz,cy:cy,ox:side?(lw/2-innerWidth/2)*mm:0,oy:(innerHeight/2-(f.t+f.b)/2)*mm+HL.hy*Ha,R:R*KU,y0,y1,pv:Pv,fc,oz}
  if(!FC)FC={...FT}}
function holoFrame(t,dt,now){
  for(const g of HIDE)g.visible=false;boxG.visible=globeP.visible=false;$('#vig').hidden=true;$('#veil').style.opacity=veil=0;renderer.clippingPlanes=[];scene.fog=null;scene.background=null;objG.position.y=figY;if(leaves.length)doorT=1
  setDisc();if(now-fitAt>(HM===2?1500:160)){fitAt=now;holoFit()}
  const e=1-Math.exp(-dt*9);for(const k of['x','z','k','cy','ox','oy'])FC[k]+=(FT[k]-FC[k])*e;const oz=FT.oz*KU,dp=dt/HL.sec*HL.dir
  if(window.__ph!=null)phase=window.__ph;else phase+=HL.mo==='stop'?0:dp
  const a=HL.how==='all'?angOf(phase):0,at=(id)=>{const s=spOf(id);if(!s.on)return 0;if(window.__ph!=null)return angOf(window.__ph*s.k*s.d);ph[id]=(ph[id]||0)+(HL.mo==='stop'?0:dp*s.k*s.d);return angOf(ph[id])}
  // turnG turns the whole stage; each prop turns in place by itself
  if(HL.how==='all'){pivG(turnG,FT.pv[0]*KU,FT.pv[1]*KU+oz,a);for(const g of[figG,supG,discP])g.rotation.y=g.position.x=g.position.z=0;setObjs()}
  else{turnG.rotation.y=0;turnG.position.set(0,0,0);const f=at('fig'),x=FT.fc[0]*KU,z=FT.fc[1]*KU+oz;pivG(figG,x,z,f);pivG(supG,x,z,HL.sup==='with'?f:0);if(disc?.userData.s?.all)pivG(discP,0,0,0);else pivG(discP,x,z,f);for(const o of S.objs){const g=objs.get(o.id)?.g;if(g)g.rotation.y=o.r*D+at(o.id)}}
  disc?.userData.tick?.(t)
  world.quaternion.setFromAxisAngle(AX,HL.pit*D);const mid=figY;v1.set(FC.x,mid,FC.z).applyQuaternion(world.quaternion);world.position.set(-v1.x,-v1.y-FC.cy,-v1.z);scene.environmentRotation.set(HL.pit*D,0,0)
  lights(t);const K=HL.lit;v1.set(FC.x,figY+(FT.y0+FT.y1)/2*KU,FC.z);for(const l of[key,rim]){l.position.sub(l.target.position).add(v1);l.target.position.copy(v1)}key.intensity*=K;rim.intensity*=K*1.25;fill.color.set('#fff');fill.position.set(G.H*4,G.H*1.5,G.H*8);fill.intensity=.45*K*S.light;envMap('case').then(t=>{if(HM)scene.environment=t}).catch(()=>{});scene.environmentIntensity=.62*(moods[S.mood]?.amb??1)*S.light*K
  const c=key.shadow.camera,r=Math.max(FT.R*1.15,KU*.75)*1.05;if(Math.abs(c.right-r)>1){c.left=c.bottom=-r;c.right=c.top=r;c.far=G.H*8+r*2;c.updateProjectionMatrix()}
  fires(t,dt);FP[3]=0;for(const o of S.objs){const f=objs.get(o.id)?.fire;if(f)f.userData.glow.visible=false}
  world.updateMatrixWorld();ev.x=0;ev.y=0;ev.z=450;animate(t,dt,eye,true)
  const k=FC.k,E=450/k,n=E*.02,s=n/E,W0=(-G.W/2-FC.ox)/k,W=(G.W/2-FC.ox)/k,H0=(-G.H/2-FC.oy)/k,H1=(G.H/2-FC.oy)/k;cam.position.set(0,0,E);cam.near=n;cam.far=E+KU*30+2000;cam.projectionMatrix.makePerspective(W0*s,W*s,H1*s,H0*s,n,cam.far);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  composer?composer.render():renderer.render(scene,cam)
  if(HM===2){idle=touchAt=now;if(CS.off>0&&now-holoAt>CS.off*6e4&&!ending){ending=true;$('#sleep').classList.add('on');setTimeout(async()=>{quitting=true;save();hsave();if(priv)await draft().catch(()=>{});try{window.Native.quit()}catch{}},5000)}}
  if($('#ui').classList.contains('on'))$('#st').textContent=$t('홀로그램 미리보기 · 실제로 보일 모습입니다.')
}
/* ---------- Motion sensors ----------
   mo.a: average acceleration since the last frame (with gravity, 9.8 upward at rest), mo.w: rotation speed, mo.pk: strongest shake in between */
const mo={a:new T.Vector3(0,9.81,0),w:new T.Vector3(),pk:0,lux:-1,ok:false};let fastOn=false
function readMotion(){let s=window.__mo;try{s??=window.Native.motion()}catch{}if(s){const v=(Array.isArray(s)?s:s.split(',')).map(Number);if(v.slice(0,7).every(Number.isFinite)&&Math.hypot(v[0],v[1],v[2])>.5){mo.a.set(v[0],v[1],v[2]);mo.w.set(v[3],v[4],v[5]);mo.pk=v[6];mo.lux=v[7]??-1;mo.ok=true;return}}
  let g=null;try{g=window.Native.gravity()}catch{}g??=q.get('up');if(g){a1.fromArray(g.split(',').map(Number));if(a1.lengthSq()>1)mo.a.copy(a1).setLength(9.81)}else mo.a.set(0,9.81,0);mo.w.set(0,0,0);mo.pk=0}
const wantFast=()=>{const f=HM===3||HM===4||!!GB&&(!HM||HM===5)&&!EDIT&&!asleep;if(f!==fastOn){fastOn=f;try{window.Native.fast(f)}catch{}}}
/* ---------- Snow globe ---------- */
let GB=null,globe=null,globeK='',mapAt=0,mapK='',zRest=null,zStill=0,autoAt=0;const globeP=new T.Group()
function globeGeo(rise,w,d){const P=[],alone=!many(),c=S.nofig==='on'||!alone?circle(feet()):figC(),add=(x,z,r,y)=>P.push([Math.hypot(x-c[0],z-c[1])+r,y])
  if(S.nofig!=='on'){const r=Math.hypot(w,d)/2,x=S.gx,z=S.gz,y=rise+S.gy;add(x,z,Math.min(r,.13),y+1);add(x,z,r*.92,y+.84);add(x,z,r*.9,y+.3);if(SP){const[a,b]=figC(),s=Math.hypot(SP.w||.3,SP.d||.3)/2;add(a,b,s,0);add(a,b,s,SP.top)}else{const[a,b]=figC();add(a,b,figR(),0)}}
  const b=new T.Box3();for(const o of S.objs){if(o.h===1||!objs.has(o.id))continue;boxOf(o.id,b);for(const X of[b.min.x,b.max.x])for(const Z of[b.min.z,b.max.z])for(const y of[Math.max(0,b.min.y),b.max.y])add(X,Z,0,y)}
  if(!P.length)P.push([.3,0],[.1,.8]);const g=fitGlobe(P,S.gb.rm??1),rb={...RB0,...S.rb};if(rb.k==='none')rb.k='wood';const hb=.2*g.R*rb.h;rb.h=1;rb.h=hb/discH(rb);return{...g,C:c,b:rb,Rb:g.rf*1.13*rb.r}}
// Moving the globe up or down moves the whole picture. Inside a case there is no floor below the screen, so there it is raised on a column instead
let liftM=null,liftK='';const inCase=()=>['box','wide','clear'].includes(S.space),lift=()=>GB&&!HM&&!EDIT&&inCase()?Math.max(0,S.gb.py||0)*G.H/2:0,shiftY=()=>!GB||lift()?0:S.space==='box'?0:S.gb.py||0
function setLift(){const h=lift(),k=[h.toFixed(1),GB&&(GB.Rb*KU).toFixed(1),GB?.b.k,GB?.b.c].join();if(k!==liftK){liftK=k;if(liftM){liftM.removeFromParent();liftM.geometry.dispose();liftM.material.dispose();liftM=null}if(h>1){const R=GB.Rb*KU,e=R*.05,P=[[0,0],[R*1.04,0],[R*1.04,e],[R*.95,e*2.2],[R*.9,e*3],[R*.9,Math.max(e*3,h-e*2.5)],[R*1.02,Math.max(e*3.2,h-e)],[R*1.02,h],[0,h]].map(p=>new T.Vector2(p[0],Math.min(p[1],h)));liftM=new T.Mesh(new T.LatheGeometry(P,72),new T.MeshStandardMaterial({color:S.room==='white'?'#d9d4cb':'#241b15',roughness:.55}));liftM.castShadow=liftM.receiveShadow=true;world.add(liftM)}}if(liftM){liftM.visible=true;liftM.position.set(0,figY-discH(GB.b)*KU,objG.position.z)}}
function setGlobe(){if(!HM){turnG.position.set(GB&&!EDIT?-GB.C[0]*KU:0,lift(),GB&&!EDIT?-GB.C[1]*KU:0);setLift()}else if(liftM)liftM.visible=false;GP.constant=GB&&!HM&&S.gb.py>0&&!inCase()?S.gb.py*500:0;if(!GB||HM&&HM!==5||EDIT){globeP.visible=false;return}const o={...GB0,...S.gb},k=JSON.stringify([o.k,o.n,o.sz,o.gl,o.sp,+GB.R.toFixed(3),+GB.c.toFixed(3)]);if(k!==globeK||!globe){wipe(globeP);globe=makeGlobe(o,GB);globeP.add(globe);globeK=k;mapK='';globe.userData.stir(.75,.8)}
  globeP.visible=true;globe.scale.setScalar(KU);globe.position.set(GB.C[0]*KU,figY,GB.C[1]*KU+objG.position.z)}
// Measure heights from above, leaving out things without shadows such as flames and glass
function heights(x0,z0,w,yT,yB,n){const hid=[],off=o=>{if(o.visible){hid.push(o);o.visible=false}},P=world.position.clone(),Q=world.quaternion.clone();for(const o of[...HIDE,boxG,editG,selBox,discP,globeP,ropeG,halo,...(liftM?[liftM]:[])])off(o);turnG.traverse(o=>{if((o.isMesh||o.isPoints||o.isSprite)&&!o.castShadow&&!o.isBone)off(o)})
  world.position.set(0,0,0);world.quaternion.identity();world.updateMatrixWorld(true);const sk=()=>figure.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton){o.skeleton.update();o.skeleton.frame=-1}});sk();let h;try{h=topMap(renderer,scene,x0,z0,w,yT,yB,n)}finally{world.position.copy(P);world.quaternion.copy(Q);for(const o of hid)o.visible=true;world.updateMatrixWorld(true);sk()}return h}
function globeTick(t,dt,now){
  setGlobe();if(!globe||!GB)return;readMotion();micTick(dt,now)
  const mk=globeK+[KU.toFixed(1),S.yaw,S.gx,S.gz,F().sup,SP?.top,S.objs.length,mkey].join();if(mk!==mapK){mapK=mk;mapAt=now+500}
  if(mapAt&&now>mapAt&&M){mapAt=0;const w=GB.R*2*KU,x0=turnG.position.x+globe.position.x-w/2,z0=turnG.position.z+globe.position.z-w/2,n=96;try{const y0=figY+turnG.position.y,h=heights(x0,z0,w,y0+(GB.c+GB.R)*KU,y0-KU*.02,n);globe.userData.setMap({n,x0:-GB.R,z0:-GB.R,w:GB.R*2,h:h.map(y=>(y-y0)/KU)})}catch(e){console.error('map',e)}}
  // Down direction: the angle at which the phone stands counts as upright; tilting beyond it makes the flakes slide
  const g=v1.set(...(SN||'0,9.8,0').split(',').map(Number));if(!(g.lengthSq()>1&&Number.isFinite(g.lengthSq())))g.set(0,9.8,0);g.normalize();const z=Math.asin(clamp(g.z,-1,1));if(zRest===null)zRest=z;zStill=mo.pk<.5&&Math.abs(z-(globeTick.z??z))<.02&&g.y>-.2?zStill+dt:0;globeTick.z=z;if(zStill>1.2)zRest+=(z-zRest)*(1-Math.exp(-dt*1.5))
  const dz=z-zRest,pl=Math.hypot(g.x,g.y),flat=pl<.3,cx=flat?0:g.x/pl,cy=flat?1:g.y/pl,cd=Math.cos(dz),dn=[-cx*cd,-cy*cd,-Math.sin(dz)],G9=g.multiplyScalar(9.81),ac=mo.ok?[mo.a.x-G9.x,mo.a.y-G9.y,mo.a.z-G9.z]:[0,0,0]
  const au=+(S.gb?.auto||0);if(au&&now-autoAt>au*1000){if(autoAt)globe.userData.stir(.8,(Math.random()<.5?-1:1)*1.1);autoAt=now}
  const lum=.35+.65*clamp(S.light*(S.mood==='moon'?.6:1),.2,1.3);globe.userData.tick(t,dt,dn,ac,mo.pk,innerHeight*renderer.getPixelRatio(),lum)}
/* ---------- Sound ----------
   Only while a snow globe is on screen. Loudness and pitch are read at the moment and thrown away; nothing is recorded or stored */
const mic={st:null,ac:null,an:null,busy:false,at:0,nf:-60,lf:-60,hit:0,blow:0,lv:0};window.__mic=mic
const micWant=()=>!!GB&&S.gb.mic==='on'&&(!HM||HM===5)&&!EDIT&&!asleep&&!ST&&!document.hidden
function micOff(){mic.st?.getTracks().forEach(t=>t.stop());mic.ac?.close().catch(()=>{});mic.st=mic.ac=mic.an=null;mic.lv=0}
async function micOpen(){if(mic.busy)return false;mic.busy=true;try{const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});if(!micWant()&&!mic.force){st.getTracks().forEach(t=>t.stop());return true}const ac=new AudioContext(),an=ac.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=.3;ac.createMediaStreamSource(st).connect(an);ac.resume().catch(()=>{});Object.assign(mic,{st,ac,an,t:new Float32Array(1024),f:new Float32Array(512),nf:-60,lf:-60,blow:0,age:0});return true}catch(e){console.warn('mic',e);return false}finally{mic.busy=false}}
async function micOn(){hold=true;let ok=true;if(window.Native?.mic)ok=await new Promise(r=>{window.__micok=r;window.Native.mic()});if(ok){mic.force=1;ok=await micOpen();mic.force=0}setTimeout(()=>{hold=false},800);if(ok){S.gb={...S.gb,mic:'on'};save()}else{say($t('마이크를 사용할 수 없습니다. 폰 설정에서 이 앱의 마이크 권한을 허용해 주세요.'));setTimeout(()=>say(''),4500)}syncModes()}
function micWatch(now){if(now-mic.at<400)return;mic.at=now;const w=micWant();if(w&&!mic.st&&!mic.busy&&!(now<mic.wait))micOpen().then(ok=>{if(!ok)mic.wait=performance.now()+15000});else if(!w&&mic.st&&!mic.busy)micOff();if(PG==='scene'&&!$('#micon').hidden&&!mic.st)$('#micl i').style.width='0'}
// Returns nothing; stirs the flakes. A steady noise raises the floor (nf) and is ignored, only what rises above it counts
function micTick(dt,now){if(!mic.an)return;let rms,low;if(window.__snd){[rms,low]=window.__snd(now)}else{mic.an.getFloatTimeDomainData(mic.t);let e=0;for(const v of mic.t)e+=v*v;rms=10*Math.log10(e/mic.t.length+1e-10);mic.an.getFloatFrequencyData(mic.f);const hz=mic.ac.sampleRate/1024,band=(a,b)=>{let s=0,n=0;for(let i=Math.max(1,Math.round(a/hz));i<=b/hz;i++){s+=10**(mic.f[i]/10);n++}return 10*Math.log10(s/n+1e-12)};low=band(40,170);mic.hi=band(500,4000)}
  const g=S.gb.ms??1,up=rms>mic.nf;mic.age=(mic.age||0)+dt;mic.nf+=(rms-mic.nf)*(1-Math.exp(-dt*(mic.age<1.2?5:up?.3:1.1)));mic.lf+=(low-mic.lf)*(1-Math.exp(-dt*(low>mic.lf?.9:1.6)))
  const x=clamp((rms-Math.max(mic.nf,-62)-7/g)/24*g,0,1.2);mic.lv+=(x-mic.lv)*(1-Math.exp(-dt*(x>mic.lv?30:6)))
  if(x>.02)globe.userData.stir(x*x*dt*3.4+x*dt*.35,(Math.random()-.5)*x*dt*5)
  if(low-mic.lf>9/g&&rms>-56&&now-mic.hit>190){mic.hit=now;globe.userData.stir(.13*Math.min(1.6,g),(Math.random()<.5?-1:1)*.22)} // A beat
  mic.blow=!window.__snd&&rms>-26&&low>mic.hi+22?mic.blow+dt:0;if(mic.blow>.18)globe.userData.stir(dt*2.6*g,dt*3.2) // Blowing into the microphone is loud and almost only low
  if(PG==='scene'&&$('#ui').classList.contains('on'))$('#micl i').style.width=Math.min(100,mic.lv*100)+'%'}
/* ---------- Motion mount ----------
   HM 3 preview, 4 running. Sensor values swing a two-link pendulum hanging from a strap. The angle of the strap is the G */
const CAR0={what:'fig',ax:0,ay:0,az:0,len:.42,pos:null,anc:'top',ox:0,oy:.05,hx:0,hy:0,hr:1,sup:'off',rope:'chain',th:1,el:1,size:1,gain:1,spd:.8,damp:1,bg:'deep',g:'on',night:'auto',lit:1.1},CP=()=>({...CAR0,...S.car}),ropeG=new T.Group(),pend=new Pend(),carQ=new T.Quaternion()
const V={r0:null,aM:new T.Vector3(),dev:1,still:0,aF:new T.Vector3(0,9.81,0),gx:0,gz:0,night:0,dark:0,ropeK:'',at:null,atK:'',tr:[],br:null,tap:0,gAt:0,bgK:''};let carMax={l:0,r:0,f:0,b:0};try{carMax={...carMax,...JSON.parse(localStorage.carMax||'{}')}}catch{}
let MT='st',PG='home',cssT='';try{MT=localStorage.lastMode||'st'}catch{}if(!['st','car','tv','ho'].includes(MT))MT='st'
const hangOf=()=>{const w=CP().what;return w==='all'||w==='fig'&&S.nofig!=='on'||S.objs.some(o=>o.id===w&&o.h!==1&&objs.has(o.id))?w:S.nofig!=='on'?'fig':'all'}
function carZero(){V.r0=null;V.still=0}
function carShow(){const w=hangOf(),all=w==='all';figG.visible=all||w==='fig';supG.visible=all||w==='fig'&&CP().sup==='on';objG.visible=w!=='fig';for(const o of S.objs){const e=objs.get(o.id);if(e)e.g.visible=o.h!==1&&(all||w===o.id)}discP.visible=all}
// Find the highest point and attach the ring there. Coordinates are relative to turnG (mm)
function carAttach(){
  holoRest();const w=hangOf(),b=new T.Box3(),B=new T.Box3().makeEmpty();for(const id of items()){if(w!=='all'&&!(w==='fig'?id==='fig'||id==='sup'&&CP().sup==='on':id===w))continue;boxOf(id,b);B.union(b)}if(B.isEmpty())B.set(new T.Vector3(-.2,0,-.2),new T.Vector3(.2,1,.2))
  const s=Math.max(B.max.x-B.min.x,B.max.z-B.min.z)*1.1+.05,cx=(B.min.x+B.max.x)/2,cz=(B.min.z+B.max.z)/2,oz=objG.position.z,x0=(cx-s/2)*KU,z0=(cz-s/2)*KU+oz,W=s*KU,yT=figY+(B.max.y+.06)*KU,n=128,y0=figY+(B.min.y-.02)*KU,h=heights(x0,z0,W,yT,y0,n);let m=-1e9,k=0,x=0,z=0;for(const v of h)m=Math.max(m,v)
  if(m>-1e8){for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(h[j*n+i]>m-.018*KU){k++;x+=i+.5;z+=j+.5}x=x0+x/k/n*W;z=z0+z/k/n*W}else{m=yT-.06*KU;x=cx*KU;z=cz*KU+oz}
  V.at={x,y:m,z,lo:figY+B.min.y*KU,w:(B.max.x-B.min.x)*KU,d:(B.max.z-B.min.z)*KU}}
const sky=(k)=>{const c=(k==='none'?['#000','#000']:POPC[k]||POPC.deep),e=document.createElement('canvas');e.width=8;e.height=256;const x=e.getContext('2d'),g=x.createLinearGradient(0,0,0,256);const m=a=>'#'+new T.Color(a).multiplyScalar(k==='white'?.8:.5).getHexString();g.addColorStop(0,m(c[0]));g.addColorStop(1,m(c[1]));x.fillStyle=g;x.fillRect(0,0,8,256);const t=new T.CanvasTexture(e);t.colorSpace=T.SRGBColorSpace;return t}
function carFrame(t,dt,now){
  const c=CP(),run=HM===4;for(const g of HIDE)g.visible=false;boxG.visible=globeP.visible=false;$('#vig').hidden=true;$('#veil').style.opacity=veil=0;renderer.clippingPlanes=[];scene.fog=null;objG.position.y=figY;if(leaves.length)doorT=1
  if(V.bgK!==c.bg){V.bg?.dispose();V.bg=c.bg==='none'?null:sky(c.bg);V.bgK=c.bg}scene.background=V.bg
  const ak=[mkey,KU.toFixed(2),figY.toFixed(1),S.yaw,F().sup,SP?.top,JSON.stringify(S.objs),S.nofig,hangOf(),c.sup,S.gx,S.gz,S.gy,F().fy].join();carShow();ropeG.visible=true;if(ak!==V.atK){V.atK=ak;setDisc();if(disc)disc.position.y=figY;carAttach();V.ropeK=''}
  readMotion()
  // Zero point: first the current gravity, then small corrections whenever the phone has clearly been still for over 2 seconds
  if(!V.r0){let g=null;try{g=window.Native.gravity()}catch{}V.r0=new T.Vector3();if(g&&mo.ok)V.r0.fromArray(g.split(',').map(Number));if(!(V.r0.length()>5))V.r0.copy(mo.a);V.aM.copy(mo.a)}
  const ke=1-Math.exp(-dt/.7);V.aM.lerp(mo.a,ke);V.dev+=(v1.copy(mo.a).sub(V.aM).length()-V.dev)*ke;V.still=V.dev<.12&&mo.w.length()<.03&&Math.abs(V.aM.length()-9.81)<.35?V.still+dt:0;if(V.still>2)V.r0.lerp(V.aM,1-Math.exp(-dt*1.2))
  carQ.setFromUnitVectors(v1.copy(V.r0).normalize(),Y);v2.copy(mo.a).applyQuaternion(carQ);const mute=now<V.mute,Q=V.q??=[];Q.push([now,v2.x,v2.y,v2.z,v3.copy(mo.w).applyQuaternion(carQ).y]);while(Q.length>1&&Q[1][0]<=now-50)Q.shift();if(mute){const k=Q[0];for(const e of Q)for(let i=1;i<5;i++)e[i]=V.calm?.[i]??k[i]}else V.calm=Q[0];const sn=Q[0],wy=sn[4];V.aF.lerp(v2.set(sn[1],sn[2],sn[3]),1-Math.exp(-dt*38)) // Engine vibration is filtered at 6 Hz
  // Screen layout
  const u=$('#ui').classList.contains('on')&&HM===3,f=u?{...free(),t:0}:{t:0,b:innerHeight},mm=G.H/innerHeight,side=u&&innerWidth>innerHeight,lw=Math.max(110,(innerWidth-460)/2),W=side?lw*mm:G.W,H=(side?innerHeight:f.b-f.t)*mm,X0=side?(lw/2-innerWidth/2)*mm:0,Yt=(innerHeight/2-(side?0:f.t))*mm
  const hb=V.at.y-V.at.lo,body=Math.min(H*(G.W<G.H?.47:.56),W*.7*hb/Math.max(V.at.w,V.at.d*.8,1))*c.size,k=body/hb,unit1=clamp(body*.019,.4,3)*c.th,L2=body*.5
  // The figure's place is set by the middle of its body (1 top of the area, 0 middle, -1 bottom edge). The strap takes whatever length that needs
  const anc=c.anc==='cam'&&(G.W>G.H||G.camY<0)?'top':c.anc,rr=anc==='cam'?3.1*c.hr:1.5*c.hr,pos=V.pos=c.pos??clamp(1-2*((H-body)*c.len+body/2)/H,-1,1),AX=anc==='cam'?G.camX+c.hx:anc==='own'?X0+c.ox*W:X0,A0y=anc==='cam'?G.camY-c.hy-rr:anc==='own'?Yt-c.oy*H-rr:Yt+3
  let head=Math.min(Yt+(H/2)*(pos-1)+body/2,Yt+Math.max(0,body-H)),top=A0y;if(anc==='top')top=Math.max(A0y,head+Math.max(8,body*.3));else head=Math.min(head,A0y-Math.max(6,body*.09))
  const L1=top-head,hw=Math.max(V.at.w*k/2,5)
  const pl=V.pull,hd=V.hold,o={kind:c.rope,el:c.el,gain:c.gain,spd:c.spd,damp:c.damp*1.15,mute,turn:V.turn,r:body*.075/1000,hold:hd,pull:pl&&{u:pl.u,s:clamp((now-pl.t0)/150,.05,1),x:pl.x,y:Math.min(pl.y,-(L1*.12+L2*pl.u*.7)/1000),z:pl.z}};if(q.has('still')&&window.__mo==null)o.spd=1;pend.step(V.aF.toArray(),wy,Math.min(dt,.1),L1/1000,L2/1000,o)
  const rk=[c.rope,L1.toFixed(1),unit1.toFixed(2),anc,rr.toFixed(2)].join();if(rk!==V.ropeK){wipe(ropeG);ropeG.add(makeRope(c.rope,L1,unit1));if(anc!=='top')ropeG.add(makeAnchor(anc,rr,unit1));V.ropeK=rk}
  if(ropeG.children[1])ropeG.children[1].userData.lean(pend.n[1])
  const E=450,P1=v1.fromArray(pend.p).multiplyScalar(1000);world.position.set(0,0,0);world.quaternion.identity();scene.environmentRotation.set(0,0,0)
  ropeG.position.set(AX,top,0);ropeG.quaternion.identity()
  // Body: put its ring at the end of the strap and align it with the pendulum
  const B=v3.fromArray(pend.q).sub(e1.fromArray(pend.p)).negate().normalize();turnG.scale.setScalar(k);turnG.quaternion.setFromUnitVectors(Y,B).multiply(q1.setFromAxisAngle(Y,pend.tw));ropeG.children[0].userData.bend(pend.n,pend.tw,q2.setFromUnitVectors(Y,B));const A0=p1.set(V.at.x+c.ax*KU,V.at.y+c.ay*KU,V.at.z+c.az*KU).multiplyScalar(k).applyQuaternion(turnG.quaternion);turnG.position.set(AX+P1.x-A0.x,top+P1.y-A0.y,P1.z-A0.z)
  // Light and night brightness
  if(mo.lux>=0)V.dark=clamp(V.dark+(mo.lux<14?dt:mo.lux>32?-dt:0),0,3);const nt=c.night==='on'||c.night==='auto'&&V.dark>=2.8?1:c.night==='auto'&&V.dark>.2&&V.night>.5?1:0;V.night+=(nt-V.night)*(1-Math.exp(-dt*1.2));const nv=run?(nt?.06:-1):-1;if(nv!==V.br){V.br=nv;try{window.Native.bright(nv)}catch{}}
  lights(t);const K=c.lit*(1-.55*V.night),mid=v1.set(AX,top-L1-body/2,0);for(const l of[key,rim]){l.position.sub(l.target.position).add(mid);l.target.position.copy(mid)}key.intensity*=K;rim.intensity*=K;fill.color.set('#fff');fill.position.set(G.H*3,G.H,G.H*8);fill.intensity=.4*K*S.light;envMap('case').then(t=>{if(HM===3||HM===4)scene.environment=t}).catch(()=>{});scene.environmentIntensity=.7*(moods[S.mood]?.amb??1)*S.light*K;scene.backgroundIntensity=S.bg*(1-.75*V.night)
  const sc=key.shadow.camera,r=Math.max(body,G.W)*.8;if(Math.abs(sc.right-r)>1){sc.left=sc.bottom=-r;sc.right=sc.top=r;sc.far=G.H*8;sc.updateProjectionMatrix()}
  fires(t,dt);FP[3]=0;for(const o of S.objs){const f=objs.get(o.id)?.fire;if(f)f.userData.glow.visible=false}disc?.userData.tick?.(t);world.updateMatrixWorld();ev.x=ev.y=0;ev.z=450;animate(t,dt,eye,true)
  const n=9,s=n/E;cam.position.set(0,0,E);cam.near=n;cam.far=3000;cam.projectionMatrix.makePerspective(-G.W/2*s,G.W/2*s,G.H/2*s,-G.H/2*s,n,3000);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();composer?composer.render():renderer.render(scene,cam)
  V.scr={X0:AX,top,hw,L2,body}
  carG(dt,now,c,run);if(run){idle=touchAt=now;$('#hback').hidden=now>V.tap}
  if(u)$('#st').textContent=mo.ok?$t('동적 거치 미리보기 · 폰을 흔들거나 피규어를 잡아끌어 보세요.'):$t('동적 거치 미리보기 · 피규어를 잡아끌어 보세요.')}
// Direction of the lean (opposite to the car's acceleration). Brief shocks such as speed bumps are left out of the records
function carG(dt,now,c,run){const e=1-Math.exp(-dt*7);V.gx+=(-V.aF.x/9.81-V.gx)*e;V.gz+=(V.aF.z/9.81-V.gz)*e
  if(run&&mo.ok&&now-V.runAt>3000&&!(now<V.noRec)){const m=carMax,a=m.l+m.r+m.f+m.b;m.l=Math.max(m.l,-V.gx);m.r=Math.max(m.r,V.gx);m.f=Math.max(m.f,V.gz);m.b=Math.max(m.b,-V.gz);if(m.l+m.r+m.f+m.b>a+.004)V.dirty=1;if(V.dirty&&now-(V.saved||0)>2000){V.saved=now;V.dirty=0;try{localStorage.carMax=JSON.stringify(m)}catch{}}}
  const el=$('#gm');el.hidden=c.g!=='on';if(el.hidden||now-V.gAt<45)return;V.gAt=now;{const s=V.scr,b=el.getBoundingClientRect(),m=G.H/innerHeight,f=450/(450-pend.q[2]*1000),x=(s.X0+pend.q[0]*1000)*f/m+innerWidth/2,y=innerHeight/2-(s.top+pend.q[1]*1000)*f/m,rx=s.hw/m,ry=s.body/2/m;el.style.opacity=x+rx>b.left&&x-rx<b.right&&y-ry<b.bottom&&y+ry>b.top?.4:1}const cv=el.querySelector('canvas'),x=cv.getContext('2d'),R=cv.width/2,q=R*.9,mx=.8,P=(a,b)=>[R+clamp(a/mx,-1,1)*q,R-clamp(b/mx,-1,1)*q];x.clearRect(0,0,R*2,R*2)
  x.fillStyle='#0008';x.beginPath();x.arc(R,R,R,0,7);x.fill();x.strokeStyle='#ffffff40';x.lineWidth=2;for(const g of[.2,.4,.6,.8]){x.beginPath();x.arc(R,R,q*g/mx,0,7);x.stroke()}x.beginPath();x.moveTo(R-q,R);x.lineTo(R+q,R);x.moveTo(R,R-q);x.lineTo(R,R+q);x.stroke()
  x.strokeStyle='#ff9f45';x.lineWidth=3;x.beginPath();x.moveTo(...P(-carMax.l,0));x.lineTo(...P(0,carMax.f));x.lineTo(...P(carMax.r,0));x.lineTo(...P(0,-carMax.b));x.closePath();x.stroke()
  V.tr.push([V.gx,V.gz]);if(V.tr.length>22)V.tr.shift();V.tr.forEach((p,i)=>{x.globalAlpha=i/40;x.fillStyle='#7fd4ff';x.beginPath();x.arc(...P(...p),R*.07,0,7);x.fill()});x.globalAlpha=1;x.fillStyle='#fff';x.beginPath();x.arc(...P(V.gx,V.gz),R*.1,0,7);x.fill()
  const L=Math.abs(V.gx);el.querySelector('b').textContent=L.toFixed(2);el.querySelector('i').textContent=$t('횡G')+(L<.04?'':V.gx<0?' ←':' →');el.querySelector('span').textContent=$t('최고 {0}',Math.max(carMax.l,carMax.r).toFixed(2))}
/* ---------- Touch view ----------
   HM 5. The background stays and the stage is turned by hand. Zoom works like a lens so the view never goes inside a prop */
const TV={y:0,p:4,z:1,x:0,v:0,cy:4,cz:1,cx:0,cv:0,cyaw:0,sy:0,sp:0,at:0,tap:0},tvReset=(hard)=>{const turn=Math.round(TV.cyaw/360)*360;Object.assign(TV,{y:turn,p:4,z:1,x:0,v:0,sy:0,sp:0});if(hard)Object.assign(TV,{y:0,cyaw:0,cy:4,cz:1,cx:0,cv:0})}
function viewFrame(t,dt,now){
  for(const g of HIDE)g.visible=g!==frontG;boxG.visible=false;ropeG.visible=false;if(popZ)popZ.visible=false;$('#vig').hidden=!has('vig');$('#veil').style.opacity=veil=0;renderer.clippingPlanes=[];if(leaves.length)doorT=1
  if(!TV.held){TV.y+=TV.sy*dt;TV.p=clamp(TV.p+TV.sp*dt,-8,82);const f=Math.exp(-dt*2.6);TV.sy*=f;TV.sp*=f;if(S.tvr==='on'&&now-TV.at>2500)TV.y+=dt*18}
  const e=1-Math.exp(-dt*(TV.held?26:12));TV.cyaw+=(TV.y-TV.cyaw)*e;TV.cy+=(TV.p-TV.cy)*e;TV.cz+=(TV.z-TV.cz)*e;TV.cx+=(TV.x-TV.cx)*e;TV.cv+=(TV.v-TV.cv)*e;if(window.__tv)Object.assign(TV,window.__tv)
  world.position.set(0,0,0);world.quaternion.identity();scene.environmentRotation.set(0,0,0)
  const c=GB?GB.C:pivot(),oz=objG.position.z,P=[c[0]*KU,c[1]*KU+oz],T0=GB?[0,oz]:P,a=TV.cyaw*D,ca=Math.cos(a),sa=Math.sin(a);turnG.scale.setScalar(1);turnG.rotation.set(0,a,0);turnG.position.set(T0[0]-(P[0]*ca+P[1]*sa),0,T0[1]-(-P[0]*sa+P[1]*ca))
  setDisc();if(GB)globeTick(t,dt,now);else globeP.visible=false
  // Scale at which the stage fills the screen
  const k=[now-TV.fit<400?1:0];if(!k[0]||!TV.box){TV.fit=now;const b=new T.Box3(),B=new T.Box3().makeEmpty();let r=.1;if(GB){B.min.y=-GB.b.h*(GB.b.nm?.07:.05);B.max.y=GB.c+GB.R;r=Math.max(GB.R,GB.Rb)}else{for(const id of items()){if(id==='piv')continue;boxOf(id,b);if(b.isEmpty())continue;B.min.y=Math.min(B.min.y,b.min.y);B.max.y=Math.max(B.max.y,b.max.y);if(id==='fig'||id==='sup'||S.nofig==='on')r=Math.max(r,(b.max.x-b.min.x)/2+Math.abs((b.max.x+b.min.x)/2-c[0]))}const s=discSpec();if(s){r=Math.max(r,s.R);B.min.y=Math.min(B.min.y,-discH(s.b))}}if(!(B.max.y>B.min.y)){B.min.y=0;B.max.y=1}TV.box=[B.min.y,B.max.y,r]}
  const[y0,y1,r]=TV.box,mid=figY+(y0+y1)/2*KU,u=$('#ui').classList.contains('on'),f=u?free():{t:0,b:innerHeight},mm=G.H/innerHeight,side=u&&innerWidth>innerHeight,lw=Math.max(110,(innerWidth-460)/2),W=side?lw*mm:G.W,H=(f.b-f.t)*mm,m=Math.min(H*.84/((y1-y0)*KU),W*.92/(r*2*KU))*TV.cz,ox=side?(lw/2-innerWidth/2)*mm:0,oy=(innerHeight/2-(f.t+f.b)/2)*mm-(u?0:H*.02)
  const E=Math.max(620,r*KU*3),p=TV.cy*D,n=20,q=n/E;cam.position.set(T0[0],mid+Math.sin(p)*E,T0[1]+Math.cos(p)*E);cam.up.set(0,1,0);cam.lookAt(T0[0],mid,T0[1]);cam.near=n;cam.far=2e4;const X=ox+TV.cx,Q=oy+TV.cv+(GB?(S.gb.py||0)*H/2:0);cam.projectionMatrix.makePerspective((-G.W/2-X)/m*q,(G.W/2-X)/m*q,(G.H/2-Q)/m*q,(-G.H/2-Q)/m*q,n,2e4);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld()
  world.updateMatrixWorld();ev.x=cam.position.x;ev.y=cam.position.y;ev.z=cam.position.z;if(scene.fog){scene.fog.near=1e5;scene.fog.far=2e5}lights(t);fires(t,dt);disc?.userData.tick?.(t);animate(t,dt,eye,true);composer?composer.render():renderer.render(scene,cam)
  if(pv)idle=touchAt=now;$('#hback').hidden=!(pv&&now<TV.tap);if(u)$('#st').textContent=$t('터치 감상 미리보기 · 화면을 손으로 돌려 보세요.')}
// Draw only the 7 mm around the finger, very small, and return the nearest point touched (mm). null if nothing was touched
let pkT=null,pkC=null,pkM=null;function pickBody(X,Y0){const s=V.scr,p=pend.p,n2=15,R=3.5;if(!s)return null;const cx=s.X0+(p[0]+pend.q[0])*500,cy=s.top+(p[1]+pend.q[1])*500;if(Math.hypot(X-cx,Y0-cy)>Math.hypot(s.body,s.hw*2)*1.1+8)return null
  pkT??=new T.WebGLRenderTarget(n2,n2);pkC??=new T.PerspectiveCamera();pkM??=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide,blending:T.NoBlending});const E=450,n=E-260,f=E+260,k=n/E,c=pkC,rd=renderer;c.position.set(0,0,E);c.updateMatrixWorld();c.projectionMatrix.makePerspective((X-R)*k,(X+R)*k,(Y0+R)*k,(Y0-R)*k,n,f);c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
  const hid=[],off=o=>{if(o.visible){hid.push(o);o.visible=false}};for(const o of[...HIDE,boxG,ropeG,halo,globeP])off(o);turnG.traverse(o=>{if((o.isMesh||o.isPoints||o.isSprite)&&!o.castShadow&&!o.isBone)off(o)})
  const cc=rd.getClearColor(new T.Color()),ca=rd.getClearAlpha(),old=scene.overrideMaterial,bk=scene.background,cp=rd.clippingPlanes,sh=rd.shadowMap.autoUpdate,px=new Uint8Array(n2*n2*4);scene.overrideMaterial=pkM;scene.background=null;rd.clippingPlanes=[];rd.shadowMap.autoUpdate=false
  try{rd.setRenderTarget(pkT);rd.setClearColor(0,0);rd.clear();rd.render(scene,c);rd.readRenderTargetPixels(pkT,0,0,n2,n2,px)}finally{rd.setRenderTarget(null);rd.setClearColor(cc,ca);scene.overrideMaterial=old;scene.background=bk;rd.clippingPlanes=cp;rd.shadowMap.autoUpdate=sh;for(const o of hid)o.visible=true}
  let b=1e9,o=null;for(let j=0;j<n2;j++)for(let i=0;i<n2;i++){const q=(j*n2+i)*4,d=(px[q]+(px[q+1]+px[q+2]/256)/256)/256;if(d<=0)continue;const u=(i+.5)/n2*2-1,v=(j+.5)/n2*2-1,m=u*u+v*v;if(m<b&&m<=1){b=m;const Z=n*f/(f-d*(f-n));o={x:(X+u*R)*Z/E,y:(Y0+v*R)*Z/E,z:E-Z}}}return o}
/* Fingers: turn and zoom in touch view; drag or tap the figure in the motion mount */
let eat=false;{const c=$('#c'),P=new Map();let mv=0,t0=0,two=null,last=0,lt=0,grab=null,vx=0,vy=0
  const mm=()=>G.H/innerHeight,on=()=>!EDIT&&(HM===3||HM===4||HM===5),pair=()=>{const[a,b]=[...P.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),a:Math.atan2(b.y-a.y,b.x-a.x)}}
  // Turn a screen position (px) into a place on the figure. u is 0 at the ring, 1 at the center of mass, 2 at the toes; off is how far to the side
  const hit=(x,y)=>{const s=V.scr;if(!s||!pend.n)return null;const X=(x-innerWidth/2)*mm(),Y0=(innerHeight/2-y)*mm(),w=pickBody(X,Y0);if(!w)return null;const a=pend.p,b=pend.q,L=s.L2/1000,d=[0,1,2].map(k=>(b[k]-a[k])/L),r=[(w.x-s.X0)/1000-a[0],(w.y-s.top)/1000-a[1],w.z/1000-a[2]],t=r[0]*d[0]+r[1]*d[1]+r[2]*d[2];return{u:clamp(t/L,0,2.1),off:clamp((r[0]-d[0]*t)*1000/s.hw,-1,1)}}
  const onRope=(x,y)=>{const s=V.scr;if(!s||!pend.n)return 0;const X=(x-innerWidth/2)*mm(),Y0=(innerHeight/2-y)*mm();let b=4.5,n=0;for(let i=1;i<SEG;i++){const p=pend.n[i],f=450/(450-p[2]*1000),d=Math.hypot((s.X0+p[0]*1000)*f-X,(s.top+p[1]*1000)*f-Y0);if(d<b){b=d;n=i}}return n}
  const strike=(h,vx,vy,j)=>pend.hit(h.u,h.off,[vx,vy,-j]);let tip=null,ropeI=0,struck=0,pt=0
  c.addEventListener('pointerdown',e=>{if(!on())return;try{c.setPointerCapture(e.pointerId)}catch{}if(!P.size){mv=0;t0=e.timeStamp;eat=false}P.set(e.pointerId,{x:e.clientX,y:e.clientY});two=P.size===2?pair():null;last=performance.now();vx=vy=0
    if(HM===5){TV.held=true;TV.sy=TV.sp=0;TV.at=last}else{V.mute=last+280;if(P.size>1)return;struck=0;pt=e.timeStamp;grab=hit(e.clientX,e.clientY);ropeI=grab?0:onRope(e.clientX,e.clientY)
      if(grab){const u=grab.u,a=pend.p,b=pend.q,m=k=>a[k]+(b[k]-a[k])*u;tip={x:m(0),y:m(1),z:m(2),sx:0,sy:0};V.pull={u,x:tip.x,y:tip.y,z:tip.z,t0:last};pend.tv*=.2}else if(ropeI){const n=pend.n[ropeI];tip={x:n[0],y:n[1],z:n[2],sx:0,sy:0};V.hold={i:ropeI,x:n[0],y:n[1],z:n[2]}}}})
  c.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p||!on())return;const dx=e.clientX-p.x,dy=e.clientY-p.y,now=performance.now(),dt=Math.max(4,now-last)/1000;p.x=e.clientX;p.y=e.clientY;mv+=Math.abs(dx)+Math.abs(dy);last=now
    if(HM!==5){const X=dx*mm(),Y1=-dy*mm(),ev=e.timeStamp,de=Math.max(4,ev-pt)/1000;pt=ev;const ks=Math.min(1,de*22);vx+=(X/de-vx)*ks;vy+=(Y1/de-vy)*ks;V.mute=Math.max(V.mute||0,now+120)
      if(grab&&V.pull){tip.sx+=X;tip.sy+=Y1;const D0=16*(1+.8*Math.abs(grab.off)),ax=Math.abs(tip.sx),ay=Math.abs(tip.sy);V.pull.x=tip.x+tip.sx*ax/(ax+D0)/1000;V.pull.y=tip.y+tip.sy*ay/(ay+6)/1000;V.pull.z=tip.z+clamp(tip.sy*.45,-14,14)/1000 // A short drag only spins the figure; a long one pulls it along
        if(mv>6){V.turn=true;const g=X/Math.max(V.scr.hw*.8,5)*(.7+.3*Math.abs(grab.off));pend.tw+=g;pend.tv=vx/Math.max(V.scr.hw*.8,5)*(.7+.3*Math.abs(grab.off))}}
      else if(ropeI&&V.hold){V.hold.x+=X/1000;V.hold.y+=Y1/1000}
      else{const v=Math.hypot(vx,vy);if(v>120){const h=hit(e.clientX,e.clientY);if(h){if(!struck){struck=1;const f=Math.min(v,700)/1000*.55;strike(h,vx/v*f,vy/v*f*.6,.06)}}else struck=0}}
      return}
    TV.at=now;if(P.size===1){const s=200/Math.min(innerWidth,innerHeight);TV.y+=dx*s;TV.p=clamp(TV.p+dy*s*.7,-8,82);const k=Math.min(1,dt*18);vx+=(dx*s/dt-vx)*k;vy+=(dy*s*.7/dt-vy)*k}
    else if(P.size===2&&two){const n=pair(),z=clamp(TV.z*n.d/two.d,.4,8),f=z/TV.z,cx=(n.x-innerWidth/2)*mm(),cy=(innerHeight/2-n.y)*mm(),L=Math.max(1,z);TV.x=clamp(cx-(cx-TV.x-(n.x-two.x)*mm())*f,-G.W*.6*L,G.W*.6*L);TV.v=clamp(cy-(cy-TV.v+(n.y-two.y)*mm())*f,-G.H*.6*L,G.H*.6*L);TV.z=z;let da=n.a-two.a;da=Math.atan2(Math.sin(da),Math.cos(da));TV.y-=da/D;two=n}})
  const up=e=>{if(!P.delete(e.pointerId))return;two=P.size===2?pair():null;const now=performance.now(),tap=mv<10&&e.timeStamp-t0<300&&e.type==='pointerup'
    if(HM===5){if(!P.size){TV.held=false;TV.at=now;const still=now-last>70;TV.sy=still?0:clamp(vx,-900,900);TV.sp=still?0:clamp(vy,-300,300);eat=!tap||pv;if(tap&&pv){if(e.timeStamp-lt<340){tvReset();TV.tap=0;lt=0}else{lt=e.timeStamp;TV.tap=now<TV.tap?0:now+3500}}}else vx=vy=0;return}
    if(HM===3||HM===4){V.mute=now+280;const quick=e.timeStamp-pt<70;if(grab){eat=true;if(tap){strike(grab,0,0,clamp(1.25-(e.timeStamp-t0)/260,.45,1.25)*.14);if(V.turn)pend.tv*=.2}else if(V.turn){pend.tv=quick?clamp(pend.tv,-26,26):0}}
      else if(ropeI){eat=true;if(tap)pend.pluck(ropeI,[(Math.random()<.5?-1:1)*.35,0,-.5])}else if(mv>10||struck)eat=true}
    if(P.size)return;grab=null;tip=null;ropeI=0;V.pull=V.hold=null;V.turn=false}
  c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up)}
let quitting=false,relocking=false,bootSleep=0,touchAt=performance.now(),sleepAt=0,leftAt=0;addEventListener('pointerdown',()=>{touchAt=performance.now()},true);let gate0=false,level=0,slow=0,was=0,fr=0,fT=0;const requestIdle=now=>{fr=face.n=0;fT=now;window.__face=face}
function frame(now){
  requestAnimationFrame(frame)
  const dt=clamp((now-lastT)/1000,.001,.1);lastT=now
  holoWatch(now);const seen=now-face.at<700
  // A face that stays perfectly still (a photo, a person on a screen) or is too far away does not count as a person
  if(seen){const A=face.an;if(!A||Math.hypot(face.x-A[0],face.y-A[1])>6||Math.abs(face.z-A[2])>A[2]*.03){face.an=[face.x,face.y,face.z];face.mv=now}if(now-face.mv<45000&&face.z<1500)idle=now}
  if(!camLive()&&lm&&!asleep)idle=now // A dead camera does not mean the viewer has left
  const T0=S.slpT*1000,uiOn=$('#ui').classList.contains('on'),left=T0-(now-(uiOn?Math.max(idle,touchAt+30000):Math.max(idle,touchAt))),z=T0>0&&left<=0&&(!!lm||bootSleep)&&!q.has('nosleep')
  if(z!==asleep){asleep=z;if(z){$('#ui').classList.remove('on');for(const i of['#num','#nm','#dlg','#xp','#pw'])$(i).classList.remove('on')}sleepAt=bootSleep?now-bootSleep:now;bootSleep=0;$('#sleep').classList.toggle('on',z);clearTimeout(window.nz);window.nz=setTimeout(()=>{try{window.Native.sleep(z)}catch{}},z?4000:0)}
  if(uiOn&&PG==='app'&&now-leftAt>400){leftAt=now;$('#slpleft').textContent=!T0?'':!lm?$t('얼굴 인식이 준비되면 시작됩니다.'):left>T0-1500?$t('얼굴이 보여 화면을 켜 두고 있습니다.'):$t('얼굴이 보이지 않습니다 · {0}초 뒤 화면이 꺼집니다.',Math.ceil(left/1000))}
  wantFast();micWatch(now);if(HM&&M&&!EDIT){if(noCam()||!asleep){(HM===5?viewFrame:HM>2?carFrame:holoFrame)(now/1000,dt,now);fr=face.n=0;fT=now;slow=0;was=0;window.__ok=!!M;if(noCam())return;if(!asleep)return}}
  if(asleep&&priv&&now-sleepAt>4000&&!relocking)relock()
  if(asleep&&now-sleepAt>64000&&!quitting&&!priv){quitting=true;save();try{window.Native.quit()}catch{}} // Quit after one more minute in the dark
  if(asleep&&now-sleepAt>4200)return
  if(EDIT&&M){veil=0;$('#veil').style.opacity=0;editFrame(now/1000,dt);fr=face.n=0;fT=now;slow=0;was=0;lastT=now;window.__ok=!!M;return}
  const t=now/1000,ui=$('#ui').classList.contains('on'),gate=leaves.length>0,dark=!gate&&S.fade!=='off'&&face.ever&&!!lm&&camLive();let tx,ty,tz,s
  if(fixed)[tx,ty,tz]=fixed,s=1
  else if(seen){tx=face.x+clamp(face.vx*.07,-30,30);ty=face.y+clamp(face.vy*.07,-30,30);tz=face.z;s=1-Math.exp(-dt*26*(S.space==='pop'?S.pspd**2:1))}
  else if(dark&&!ui){tx=eye.x;ty=eye.y;tz=eye.z;s=0} // Keep the viewpoint while the screen is dark
  else if(gate&&face.ever&&!ui){tx=0;ty=20;tz=450;s=1-Math.exp(-dt*1.2)} // Straight ahead while the doors are closed
  else{tx=95*Math.sin(t*.45);ty=25+15*Math.sin(t*.3);tz=430;s=1-Math.exp(-dt*1.4)} // Look around slowly when nobody is there
  if(![tx,ty,tz].every(Number.isFinite)){tx=0;ty=20;tz=450}
  if(![eye.x,eye.y,eye.z].every(Number.isFinite))Object.assign(eye,{x:0,y:20,z:450})
  if(seen&&veil>.95)s=1 // When the viewer returns in the dark, light up right at that spot without sliding
  eye.x+=(tx-eye.x)*s;eye.y+=(ty-eye.y)*s;eye.z+=(tz-eye.z)*s
  const vis=ui||!dark?1:Math.max(now-face.at<(face.vis>.9?700:250)?face.vis:0,S.fade==='soft'?.3:0),want=ENV[S.space]&&!screenMesh?1:1-vis
  veil+=(want-veil)*(1-Math.exp(-dt*(want>veil?5.5:5)));$('#veil').style.opacity=veil.toFixed(3)
  if(veil>.995&&!ui&&!q.has('draw')){window.__veil=veil;requestIdle(now);return}
  if(gate){const here=now-face.at<(face.vis>.9?900:300)&&face.vis>.25;if(here&&!gate0)doorHand=null;gate0=here;moveDoor(q.has('doorT')?(doorT=+q.get('doorT')):doorHand!==null?doorHand:ui||!lm||!camLive()||!face.ever||S.fade==='off'||here?1:S.fade==='soft'?.3:0,dt)}
  attitude(now,dt);popTurn();lights(t);fires(t,dt);world.updateMatrixWorld()
  if(GB)globeTick(t,dt,now);else if(globeP.visible||liftM)setGlobe();disc?.userData.tick?.(t);animate(t,dt,eye,seen||!!fixed);seeThrough(dt);view();if(shiftY()){cam.projectionMatrix.elements[9]-=shiftY();cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()} // Move the whole picture, so the globe keeps standing on its floor
  if(S.move==='on')for(const p of parts)p.userData.tick(t);else if(!parts.t){parts.t=1;for(const p of parts)p.userData.tick(3)}
  composer?composer.render():renderer.render(scene,cam)
  fr++;if(now-fT>500){const fps=Math.round(fr*1000/(now-fT)),tf=Math.round(face.n*1000/(now-fT));
    // Only when slow, try one resolution step lower, and go back if that does not help
    const setQ=l=>{level=l;renderer.setPixelRatio(Math.min(devicePixelRatio,PR[l]));renderer.setSize(innerWidth,innerHeight,false);setFx()}
    slow=fps<33&&t>14&&!asleep?slow+1:Math.min(slow,0);if(!q.has('nocam')&&!q.has('still')&&slow>-900){
      if(was&&slow>=0&&++was.n>8){if(fps<was.f*1.15){setQ(level-1);slow=-1e9}was=0}
      else if(!was&&slow>7){slow=0;if(level<PR.length-1){was={f:fps,n:0};setQ(level+1)}else slow=-1e9}}
    fr=face.n=0;fT=now
    if($('#ui').classList.contains('on'))$('#st').textContent=(trackErr||(lm&&!camLive()?$t('카메라 다시 연결 중'):!lm?fails?$t('얼굴 추적 다시 시작 중'):$t('얼굴 인식 준비 중'):seen?$t('얼굴 인식 중')+(face.edge?.[0]<.1?' '+{top:$t('(카메라 위쪽 끝)'),bottom:$t('(카메라 아래쪽 끝)'),side:$t('(카메라 옆쪽 끝)')}[face.edge[1]]:'')+' · '+$t('거리 {0}cm',Math.round(face.z/10)):$t('얼굴을 찾는 중')))+' · '+$t('자세 {0}',S.space!=='pop'&&S[tiltK()]==='off'?$t('꺼짐'):pose)+' · '+$t('화면 {0}fps · 추적 {1}회/초 ({2}ms)',fps,tf,Math.round(face.ms))+(fails?' · '+$t('복구 {0}',fails):'')+(M?' · '+$t('{0}천 면',Math.round((M.tris+[...objs.values()].reduce((a,e)=>a+e.tri,0))/1000)):'')+(level?' · '+$t('화질 -{0}',level):'')+' · v'+VER
    if(PG==='app'&&$('#ui').classList.contains('on'))sensorText()}
  window.__ok=!!M;window.__face=face;window.__fails=fails;window.__veil=veil;window.__eye=eye
}
const f1=v=>(v>=0?'+':'')+(+v).toFixed(1);let snN=0,snT=0
function sensorText(){let d=null;try{d=JSON.parse(window.Native.sensors())}catch(e){$('#sens').textContent=$t('센서를 연결할 수 없습니다 ({0})',window.Native?e.message:$t('앱에서만 지원됩니다'));return}
  const[x,y,z]=SN.split(',').map(Number),hz=snT?Math.round((d.n-snN)/((performance.now()-snT)/1000)):0;snN=d.n;snT=performance.now()
  const L=Math.hypot(x,y,z)||1;$('#sens').textContent=[$t('센서: {0} · {1}회/초 · 화면 회전 {2}°',d.name?$t(d.name):$t('없음'),hz,d.rot),$t('중력  x {0}  y {1}  z {2}',f1(x),f1(y),f1(z)),$t('각도  앞뒤 {0}°  좌우 {1}°',f1(Math.asin(clamp(z/L,-1,1))/D),f1(Math.atan2(-x,Math.hypot(y,z)*(y<0?-1:1)||1e-6)/D)),$t('자이로  x {0}  y {1}  z {2} °/초',f1(d.g[0]/D),f1(d.g[1]/D),f1(d.g[2]/D))].join('\n')}
function layout(){geometry();renderer.setPixelRatio(Math.min(devicePixelRatio,PR[level]));renderer.setSize(innerWidth,innerHeight,false);buildRoom();sync()}
addEventListener('resize',layout);window.relayout=layout

/* ---------- Settings panel ---------- */
const switches=[...document.querySelectorAll('.r>.s')].filter(e=>{const b=[...e.children];return b.length===2&&b.some(x=>x.dataset.v==='on'&&x.textContent==='켜기')&&b.some(x=>x.dataset.v==='off')});for(const e of switches){e.classList.add('sw');e.parentNode.classList.add('swr');e.setAttribute('role','switch');e.tabIndex=0;const f=()=>{const on=e.querySelector('[data-v=on]').classList.contains('on');e.classList.toggle('is',on);e.setAttribute('aria-checked',on)};new MutationObserver(f).observe(e,{subtree:true,attributes:true,attributeFilter:['class'],childList:false});f();e.addEventListener('click',x=>{if(x.target===e)e.querySelector(e.classList.contains('is')?'[data-v=off]':'[data-v=on]').click()})}
const pc=v=>Math.round(v*100)+'%',dg=v=>(v>0?'+':'')+v+'°',fmt={lampb:pc,zoom:v=>+v===0?$t('고정'):v>0?$t('커짐 {0}',v):$t('창문 {0}',-v),light:pc,rim:pc,bg:pc,blur:pc,laz:dg,lel:dg,temp:v=>+v===0?$t('기본'):v>0?$t('따뜻 {0}',v):$t('차갑 {0}',-v),gain:v=>Math.round(v*100)+'%',yaw:v=>v+'°',dist:v=>Math.round(v*100)+'%',size:v=>Math.round(v*100)+'%',imt:pc,wide:v=>$t('{0}배',(+v).toFixed(1)),deep:v=>$t('{0}배',(+v).toFixed(1)),vgw:pc,vgd:pc,acs:pc,acw:pc,acp:pc,slw:pc,slz:v=>v+'mm',...Object.fromEntries(['bez','bzt','bzb','bzr'].map(k=>[k,v=>(+v).toFixed(1)+'mm'])),dep:v=>+v===0?$t('유리'):v<0?$t('안쪽 {0}',-v):$t('앞 {0}',v),over:v=>v+'mm',kv:pc,kh:pc,psl:pc,dark:pc,dark2:pc,pang:dg,pfol:pc,persp:pc,pspd:pc,peye:v=>(v>0?'+':'')+v+'mm',ppx:v=>(v>0?'+':'')+v+'mm',ppy:v=>(v>0?'+':'')+v+'mm',popd:pc,popf:pc,popsh:pc,popsf:v=>(+v).toFixed(1),inch:v=>(+v).toFixed(1)+'″'}
const ffmt=(k,v)=>k==='syaw'?dg(+v):['fy','fz','fx'].includes(k)?(v>0?'+':'')+Math.round(v*100):pc(v)
function sync(){
  const f=F();document.querySelectorAll('.s[data-f] button').forEach(b=>b.classList.toggle('on',f[b.parentNode.dataset.f]===b.dataset.v))
  document.querySelectorAll('input[data-f]').forEach(i=>{i.value=f[i.dataset.f];i.parentNode.querySelector('output').textContent=ffmt(i.dataset.f,f[i.dataset.f])})
  document.querySelectorAll('[data-sup]').forEach(e=>e.hidden=e.dataset.sup==='any'?f.sup==='none':f.sup!==e.dataset.sup)
  document.querySelectorAll('.s[data-k] button').forEach(b=>{const k=b.parentNode.dataset.k;b.classList.toggle('on',S[k==='tilt'?tiltK():k]===b.dataset.v)})
  document.querySelectorAll('.s[data-m] button').forEach(b=>b.classList.toggle('on',has(b.dataset.v)))
  document.querySelectorAll('[data-for]').forEach(e=>{const f=e.dataset.for.split(' ');e.hidden=!(f.includes(ENV[S.space]?'photo':S.space)||(f.includes('acr')&&isClear()))||(e.dataset.vig&&S.slat!=='vig')})
  document.querySelectorAll('[data-not]').forEach(e=>e.hidden=e.dataset.not===S.space)
  document.querySelectorAll('input[data-k]').forEach(i=>{const k=i.dataset.k;i.value=k==='inch'?S.inch||G.autoInch:S[k];i.parentNode.querySelector('output').textContent=fmt[k](i.value)})
  $('#lampr').hidden=!M?.lamp;sizeText();syncIm();drawObjs();syncHolo();syncModes()
}
// Put a photo in the box
let imF='b';const IF=()=>S.space==='pop'?'p':imF,imOn=()=>isClear()||S.space==='pop'
function syncIm(){const c=imOf(IF()),on=!!c.k;document.querySelectorAll('#imf button').forEach(b=>{b.classList.toggle('on',b.dataset.v===imF);b.disabled=b.dataset.v==='s'&&S.imw==='on'})
  $('#impick').textContent=on?$t('다른 사진'):$t('사진 선택');$('#imdel').hidden=!on;document.querySelectorAll('[data-im]').forEach(e=>e.hidden=!imOn()||!on)
  document.querySelectorAll('[data-imany]').forEach(e=>e.hidden=!isClear()||!['b','s','f'].some(f=>S.im?.[f]?.k))
  document.querySelectorAll('input[data-i]').forEach(i=>{i.value=c[i.dataset.i];i.parentNode.querySelector('output').textContent=imfmt(i.dataset.i,c[i.dataset.i])})}
const imfmt=(k,v)=>k==='x'||k==='y'?(v>0?'+':'')+Math.round(v*100):pc(v)
const REFIT=['nofig','acs','acw','acp','acc'],REBUILD=['popc','bez','bzt','bzb','bzr','popd','popf','dark','acr','vgw','vgd','door','pane','slsh','slat','slw','slz','space','room','frame','inch','wide','deep','size']
document.querySelectorAll('.s[data-k] button').forEach(b=>b.onclick=()=>{let k=b.parentNode.dataset.k;if(k==='tilt')k=tiltK();S[k]=b.dataset.v;save();if(k==='imw'){dress();sync()}else if(REBUILD.includes(k))layout();else{if(REFIT.includes(k))placeFigure();sync()}})
document.querySelectorAll('.s[data-m] button').forEach(b=>b.onclick=()=>{const f=new Set(S.fx.split(',').filter(Boolean)),v=b.dataset.v;f.has(v)?f.delete(v):f.add(v);S.fx=[...f].join();save();setFx();sync()})
document.querySelectorAll('input[data-k]').forEach(i=>i.oninput=()=>{const k=i.dataset.k;S[k]=+i.value;save();i.parentNode.querySelector('output').textContent=fmt[k](i.value);if(REBUILD.includes(k)){clearTimeout(window.lt);window.lt=setTimeout(layout,150)}else if(k==='yaw'||REFIT.includes(k))placeFigure()})
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#tabs button').forEach(x=>x.classList.toggle('on',x===b));document.querySelectorAll('.tab').forEach(x=>x.hidden=x.id!=='t-'+b.dataset.t)})
document.querySelectorAll('#imf button').forEach(b=>b.onclick=()=>{imF=b.dataset.v;syncIm()})
document.querySelectorAll('input[data-i]').forEach(i=>i.oninput=()=>{const k=i.dataset.i;(S.im[IF()]??={})[k]=+i.value;save();i.parentNode.querySelector('output').textContent=imfmt(k,+i.value);tune()})
$('#impick').onclick=()=>$('#ifile').click()
$('#imdel').onclick=async()=>{delete S.im[IF()];save();await dress();sync();prune()}
$('[data-k=imw]').addEventListener('click',()=>{if(S.imw==='on'&&imF==='s'){imF='b';syncIm()}})
$('#ifile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||working)return;working=true;const to=IF();say($t('사진을 불러오는 중입니다…'))
  try{const im=await createImageBitmap(f),k=Math.min(1,2048/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close()
    const b=await new Promise(o=>c.toBlob(o,f.type==='image/png'?'image/webp':'image/jpeg',.9)),id=keyOf(await b.arrayBuffer());await put('i:'+id,b);S.im[to]={...(S.im[to]||{}),k:id,z:1,x:0,y:0};save();await dress();sync();say('');await prune()}
  catch(err){say($t('열 수 없는 사진입니다. JPG 또는 PNG 형식으로 다시 선택해 주세요.'));setTimeout(()=>say(''),5000)}finally{working=false}}
for(const b of document.querySelectorAll('.edon'))b.onclick=()=>setEdit(true);$('#edoff').onclick=()=>setEdit(false);window.__edit=setEdit;window.__scr=id=>{if(id==='last')id=S.objs[S.objs.length-1].id;const v=boxOf(id).getCenter(new T.Vector3()).multiplyScalar(KU);v.y+=figY;v.z+=objG.position.z;const c=camE();c.updateMatrixWorld();v.project(c);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};window.__OB=OB
document.querySelectorAll('#edbar [data-v]').forEach(b=>b.onclick=()=>setView(b.dataset.v))
$('#popreset').onclick=()=>{for(const k of POPK)S[k]=defaults[k];save();layout()}
/* Seat calibration: measures the eye position and phone angle for 3 seconds and asks for the real distance */
let seating=false;const hint=e=>!e||e[0]>.1?'':{top:$t('얼굴이 카메라 위쪽 끝에 있습니다. 폰을 뒤로 조금 더 눕혀 주세요.'),bottom:$t('얼굴이 카메라 아래쪽 끝에 있습니다. 폰을 조금 더 세워 주세요.'),side:$t('얼굴이 카메라 옆쪽 끝에 있습니다. 폰을 얼굴 쪽으로 조금 돌려 주세요.')}[e[1]]
async function seatNow(){
  if(seating)return;seating=true;const wt=t=>new Promise(r=>setTimeout(r,t)),L=[],E=[];$('#ui').classList.remove('on')
  try{
    if(!lm||!camLive()){say($t('카메라를 준비하고 있습니다. 잠시 후 다시 눌러 주세요.'));await wt(3000);return}
    say($t('폰을 놓고 평소처럼 앉아 피규어를 바라봐 주세요.'));await wt(2200);let at=0
    for(let i=0;i<30;i++){say($t('측정 중… {0}',Math.ceil((30-i)/10)));if(face.at!==at&&performance.now()-face.at<400){at=face.at;L.push([face.x,face.y,face.z]);if(face.edge)E.push(face.edge)}await wt(100)}
    if(L.length<4){say($t('얼굴이 잘 보이지 않습니다. 주변을 조금 밝게 하거나 폰을 얼굴 쪽으로 돌린 뒤 다시 시도해 주세요.'));await wt(4000);return}
    const md=i=>L.map(a=>a[i]).sort((a,b)=>a-b)[L.length>>1],v=[md(0),md(1),md(2)],k0=seat?.k||1,cm=Math.hypot(...v)/10,h=hint(E.sort((a,b)=>a[0]-b[0])[E.length>>1])
    const put1=f=>{seat={v:new T.Vector3(...v).multiplyScalar(f).applyQuaternion(QA.clone().invert()).toArray(),k:k0*f};try{localStorage.seat=JSON.stringify(seat)}catch{}for(const n in EF)EF[n].x=null}
    put1(1);say(h);if(h)await wt(4200);say('')
    askNum($t('눈에서 폰까지 실제 거리 (cm) · 측정값 {0}',Math.round(cm)),Math.round(cm),n=>{if(n>=15&&n<=200)put1(clamp(n/cm,.5,2)/1);say($t('자리를 맞췄습니다.'));setTimeout(()=>say(''),1800);seatText()},$t('측정값 사용'))
  }finally{seating=false;seatText();if(!$('#num').classList.contains('on'))setTimeout(()=>say(''),50)}
}
function askNum(label,val,ok){let t='';const box=$('#num'),b=box.querySelector('b'),show=()=>{b.textContent=t||val;b.style.opacity=t?1:.45};box.querySelector('i').textContent=label;box.classList.add('on');show()
  box.onclick=e=>{const c=e.target.dataset.n;if(e.target===box||c==='x'){box.classList.remove('on');ok(NaN);return}if(!c)return;if(c==='ok'){box.classList.remove('on');ok(parseFloat(t||val));return}
    if(c==='<')t=t.slice(0,-1);else if(c==='.'){if(!t.includes('.'))t+=t?'.':'0.'}else if(c!=='-'&&t.length<5)t+=c;show()}}
function seatText(){$('#seat').textContent=seat?$t('자리 다시 맞추기'):$t('자리 맞추기');$('#seatx').hidden=!seat;$('#seatt').textContent=seat?$t('측정한 자리: 폰에서 {0}cm, {1}° 위에서 내려다보는 위치',Math.round(Math.hypot(...seat.v)/10),Math.round(Math.atan2(seat.v[1],Math.hypot(seat.v[0],seat.v[2]))/D)):$t('폰을 놓을 자리에 두고, 평소 자리에 앉아 눌러 주세요.')}
$('#seat').onclick=seatNow;$('#seatx').onclick=()=>{seat=null;try{localStorage.removeItem('seat')}catch{}seatText()};seatText()
window.__fit=()=>{a3.copy(world.position);const g=(E)=>{const v=new T.Vector3(0,figY+M.ft,0).applyMatrix4(world.matrixWorld),w=new T.Vector3(0,0,0).applyMatrix4(world.matrixWorld),k=v=>ev.y+(v.y-ev.y)*ev.z/(ev.z-v.z);return[k(v),k(w)].map(v=>+v.toFixed(1))};return[g(),G.H/2,M.ft,FIT]};window.__seat=()=>({seat,NV:NV.toArray().map(Math.round),w:world.position.toArray().map(v=>+v.toFixed(1))});window.__setSeat=v=>{seat=v}
$('#lreset').onclick=()=>{for(const k of['mood','ani','light','laz','lel','temp','rim','bg','blur'])S[k]=defaults[k];save();sync()}
/* ---------- Hologram settings ---------- */
const hfmt={sec:v=>$t('{0}초',v),sway:v=>'±'+v+'°',ang:dg,hsz:pc,hy:v=>(v>0?'+':'')+Math.round(v*100),pit:v=>v+'°',lit:pc,sk:v=>$t('{0}배',(+v).toFixed(2).replace(/0$/,'')),r:pc,h:pc,fl:pc}
const rbFor=c=>c==='h'?HL:S,rbSet=(c,k,v)=>{const o=rbFor(c);o.rb={...RB0,...o.rb,[k]:v};if(c==='h')hsave();else{save();clearTimeout(window.rt);window.rt=setTimeout(()=>{placeFigure();setDisc()},60)}syncHolo()}
let hsel='fig'
const HP0=[['천천히 전체 회전',{how:'all',mo:'spin',sec:24,dir:1,sway:40,ang:0}],['좌우로 살랑살랑',{how:'all',mo:'sway',sec:7,dir:1,sway:35,ang:0}],['제자리에서 따로 회전',{how:'each',mo:'spin',sec:14,dir:1,sway:40,ang:0}]]
let hpre=[],hpArm=null;try{hpre=JSON.parse(localStorage.hpre||'[]')}catch{}
const PK=['how','mo','sec','dir','sway','ang'],pkey=o=>JSON.stringify(PK.map(k=>o[k]))
function hstat(){const e=$('#hstat');if(!e)return;const o=(priv?vs:scenes).find(o=>o.id===openId);e.textContent=(o?$t('열린 씬: {0}',o.name):$t('아직 저장하지 않은 씬입니다.'))+(hdirty()?' · '+$t('저장하지 않은 홀로그램 변경이 있습니다.'):'')}
function syncHolo(){
  document.querySelectorAll('.s[data-h] button').forEach(b=>b.classList.toggle('on',String(HL[b.parentNode.dataset.h])===b.dataset.v));document.querySelectorAll('.s[data-c] button').forEach(b=>b.classList.toggle('on',String(CS[b.parentNode.dataset.c])===b.dataset.v))
  document.querySelectorAll('input[data-h]').forEach(i=>{const k=i.dataset.h,v=k==='sk'?spOf(hsel).k:HL[k];i.value=v;i.parentNode.querySelector('output').textContent=hfmt[k](v)})
  document.querySelectorAll('[data-hif]').forEach(e=>e.hidden=!e.dataset.hif.split(' ').every(c=>{const[k,v]=c.split('=');return v.split('|').includes(HL[k])}))
  for(const c of['s','h']){const b={...RB0,...rbFor(c).rb},root=$('#rb-'+c);root.querySelectorAll('.s[data-rb] button').forEach(x=>x.classList.toggle('on',(b[x.parentNode.dataset.rb]||(x.parentNode.dataset.rb==='t'?b.k==='glow'?'blue':b.k==='wood'?'':'gold':''))===x.dataset.v));root.querySelectorAll('input[data-rb]').forEach(i=>{const k=i.dataset.rb;i.value=b[k];i.parentNode.querySelector('output').textContent=pc(b[k])})
    root.querySelector('.rbn').textContent=b.nm||$t('글자 넣기');root.querySelector('.rbx').hidden=!b.nm;root.querySelectorAll('[data-rbk]').forEach(e=>e.hidden=b.k==='none'||!e.dataset.rbk.split(' ').some(k=>k==='any'||k===b.k))}
  // Rotation per prop
  if(!['fig','sup'].includes(hsel)&&!S.objs.some(o=>o.id===hsel)||hsel==='sup'&&!SP)hsel='fig';const mk=(n,i)=>{const b=document.createElement('button');b.textContent=n;b.className=i===hsel?'on':'';b.onclick=()=>{hsel=i;syncHolo()};return b}
  $('#hlist').replaceChildren(...(S.nofig==='on'?[]:[mk($t('피규어'),'fig'),...(SP?[mk($t('받침'),'sup')]:[])]),...S.objs.filter(o=>o.h!==1).map(o=>mk($n(o.n),o.id)));const sup=hsel==='sup',s=spOf(hsel);$('#hsupr').hidden=!sup||HL.how!=='each';$('#hone').hidden=sup||HL.how!=='each'
  document.querySelectorAll('#hone [data-son]').forEach(b=>b.classList.toggle('on',+b.dataset.son===s.on));document.querySelectorAll('#hone [data-sd]').forEach(b=>b.classList.toggle('on',+b.dataset.sd===s.d))
  const all=[...HP0.map(p=>[p[0],p[1],0]),...hpre.map((p,i)=>[p[0],p[1],i+1])];$('#hpres').replaceChildren(...all.map(([n,o])=>{const b=document.createElement('button');b.textContent=$t(n);b.className=pkey(o)===pkey(HL)?'on':'';b.onclick=()=>{for(const k of PK)HL[k]=o[k];hsave();syncHolo()};return b}));const mine=hpre.findIndex(p=>pkey(p[1])===pkey(HL));$('#hpdel').hidden=mine<0;$('#hpdel').textContent=$t('프리셋 삭제');hpArm=null;hstat()}
document.querySelectorAll('.s[data-h] button').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.h,v=b.dataset.v;if(k==='cen'&&v==='own'&&HL.cen!=='own'){const p=pivot();HL.cx=+p[0].toFixed(3);HL.cz=+p[1].toFixed(3)}HL[k]=typeof HDEF[k]==='number'?+v:v;hsave();syncHolo()})
document.querySelectorAll('.s[data-c] button').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.c;CS[k]=typeof CDEF[k]==='number'?+b.dataset.v:b.dataset.v;csave();syncHolo()})
document.querySelectorAll('input[data-h]').forEach(i=>i.oninput=()=>{const k=i.dataset.h;if(k==='sk')HL.sp[hsel]={...HL.sp[hsel],k:+i.value};else HL[k]=+i.value;hsave();i.parentNode.querySelector('output').textContent=hfmt[k](+i.value)})
document.querySelectorAll('#hone [data-son]').forEach(b=>b.onclick=()=>{HL.sp[hsel]={...HL.sp[hsel],on:+b.dataset.son};hsave();syncHolo()});document.querySelectorAll('#hone [data-sd]').forEach(b=>b.onclick=()=>{HL.sp[hsel]={...HL.sp[hsel],d:+b.dataset.sd};hsave();syncHolo()})
for(const c of['s','h']){const root=$('#rb-'+c);root.querySelectorAll('.s[data-rb] button').forEach(b=>b.onclick=()=>rbSet(c,b.parentNode.dataset.rb,b.dataset.v));root.querySelectorAll('input[data-rb]').forEach(i=>i.oninput=()=>rbSet(c,i.dataset.rb,+i.value));root.querySelector('.rbn').onclick=()=>askName(rbFor(c).rb?.nm||'',v=>rbSet(c,'nm',v));root.querySelector('.rbx').onclick=()=>rbSet(c,'nm','')}
$('#hpv').onclick=()=>{pv=true;$('#ui').classList.remove('on');setHolo(1);$('#hback').hidden=false}
$('#hback').onclick=()=>{page('home');if(HM===4){leaveHolo();return}pv=false;if(HM===5)camOn();$('#hback').hidden=true;$('#ui').classList.add('on')}
$('#hedit').onclick=()=>{EDH=true;if(HL.cen!=='own'){const p=pivot();HL.cx=+p[0].toFixed(3);HL.cz=+p[1].toFixed(3)}setHolo(0);sel='piv';setEdit(true);setTimeout(()=>EDIT&&setView('top'),60)}
$('#hreset').onclick=()=>{HL=hfresh();hsave();syncHolo()}
$('#hsave').onclick=()=>busy(async()=>{const L=priv?vs:scenes,o=L.find(o=>o.id===openId);if(!o){const n=await capture();curScene=n.id;if(priv){await saveHidden(n);priv.id=openId=n.id}else{scenes.push(n);setOpen(n.id);await saveScenes()}mark();hmark();drawScenes();toast($t('새 씬으로 저장했습니다.'));return}
  o.H=structuredClone(HL);if(priv)await saveHidden(o);else await rput('scenes',scenes);hmark();toast($t('홀로그램 설정만 저장했습니다.'))})
$('#hpadd').onclick=()=>askName($t('내 회전 {0}',hpre.length+1),v=>{hpre.push([v,Object.fromEntries(PK.map(k=>[k,HL[k]]))]);try{localStorage.hpre=JSON.stringify(hpre)}catch{}syncHolo()})
$('#hpdel').onclick=()=>{if(!hpArm){hpArm=1;$('#hpdel').textContent=$t('한 번 더 누르면 삭제');return}hpre=hpre.filter(p=>pkey(p[1])!==pkey(HL));try{localStorage.hpre=JSON.stringify(hpre)}catch{}syncHolo()}
{const h=$('#hl');let t=0;h.onpointerdown=e=>{e.preventDefault();if(holoG<-.75)return;clearTimeout(t);t=setTimeout(leaveHolo,holoG||!window.Native?0:1300)};h.onpointerup=h.onpointercancel=()=>{if(!holoG&&window.Native)clearTimeout(t)}} // Does not react to touch while face down. Without a sensor, a long press leaves the mode
/* ---------- Modes: motion mount and snow globe settings ---------- */
function setMT(m){MT=m;document.querySelectorAll('#modes .mt').forEach(b=>b.classList.toggle('on',b.dataset.v===m));for(const k of['st','car','tv','ho'])$('#m-'+k).hidden=k!==m}
document.querySelectorAll('#modes .mt').forEach(b=>b.onclick=()=>{setMT(b.dataset.v);$('#ui').scrollTop=0})
const sg=v=>(v>0?'+':'')+(+v).toFixed(1)+'mm',cfmt={pos:v=>(v>0?'+':'')+Math.round(v*100),ox:v=>(v>0?'+':'')+Math.round(v*100),oy:pc,hx:sg,hy:sg,hr:pc,th:pc,el:pc,size:pc,ax:v=>(v>0?'+':'')+Math.round(v*100),ay:v=>(v>0?'+':'')+Math.round(v*100),az:v=>(v>0?'+':'')+Math.round(v*100),gain:pc,spd:pc,damp:pc,lit:pc},gfmt={py:v=>(v>0?'+':'')+Math.round(v*100),ms:pc,sc:pc,rm:pc,n:pc,sp:pc,sz:pc,gl:pc}
function syncModes(){const c=CP(),o={...GB0,...S.gb};$('#celr').hidden=c.rope!=='cord';document.querySelectorAll('.s[data-car] button').forEach(b=>b.classList.toggle('on',c[b.parentNode.dataset.car]===b.dataset.v));document.querySelectorAll('input[data-car]').forEach(i=>{const k=i.dataset.car,v=k==='pos'?+(c.pos??V.pos??.09).toFixed(2):c[k];i.value=v;i.parentNode.querySelector('output').textContent=cfmt[k](v)});document.querySelectorAll('[data-anc]').forEach(e=>e.hidden=!e.dataset.anc.split(' ').includes(c.anc));$('#ancn').hidden=c.anc!=='cam';$('#csup').hidden=!SP||hangOf()!=='fig';$('#micon').hidden=o.mic!=='on'
  document.querySelectorAll('.s[data-gb] button').forEach(b=>b.classList.toggle('on',String(o[b.parentNode.dataset.gb])===b.dataset.v));document.querySelectorAll('input[data-gb]').forEach(i=>{const k=i.dataset.gb;i.value=o[k];i.parentNode.querySelector('output').textContent=gfmt[k](o[k])});$('#gbon').hidden=o.on!=='on'
  const w=hangOf(),mk=(n,i)=>{const b=document.createElement('button');b.textContent=n;b.className=i===w?'on':'';b.onclick=()=>{S.car={...S.car,what:i};save();syncModes()};return b};$('#hang').replaceChildren(...(S.nofig==='on'?[]:[mk($t('피규어'),'fig')]),mk($t('무대 전체'),'all'),...S.objs.filter(o=>o.h!==1).map(o=>mk($n(o.n),o.id)));recText()}
const recText=()=>{const m=carMax;$('#grec').textContent=m.l+m.r+m.f+m.b>.02?$t('최고 기록 · 왼쪽 쏠림 {0}G · 오른쪽 쏠림 {1}G · 앞 쏠림(브레이크) {2}G · 뒤 쏠림(가속) {3}G',...[m.l,m.r,m.f,m.b].map(v=>v.toFixed(2))):$t('아직 주행 기록이 없습니다.');const L=carLog.map(o=>{const p=document.createElement('p');p.textContent=$t('{0} · 횡G {1} ({2})',new Date(o.t).toLocaleString(lang(),{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}),Math.max(o.l,o.r).toFixed(2),o.l>o.r?$t('왼쪽'):$t('오른쪽'));return p});if(L.length){const h=document.createElement('p');h.textContent=$t('지난 기록');L.unshift(h)}$('#glog').replaceChildren(...L)}
const carSet=(k,v)=>{const o={...S.car,[k]:v};if(k!=='pos'&&o.pos==null&&V.pos!=null)o.pos=+V.pos.toFixed(2);S.car=o;save()} // Scenes made with a strap length get a place the first time something changes
document.querySelectorAll('.s[data-car] button').forEach(b=>b.onclick=()=>{carSet(b.parentNode.dataset.car,b.dataset.v);syncModes()})
document.querySelectorAll('input[data-car]').forEach(i=>i.oninput=()=>{const k=i.dataset.car;carSet(k,+i.value);i.parentNode.querySelector('output').textContent=cfmt[k](+i.value)})
const gbSet=(k,v,q)=>{if(k==='mic'&&v==='on'){micOn();return}S.gb={...S.gb,[k]:v};save();if(k==='py'){if(!q)syncModes();return}if(k==='on'||k==='sc'||k==='rm'){placeFigure();if(k==='on')layout();else if(!HM)setGlobe()}else if(!q)syncModes()}
document.querySelectorAll('.s[data-gb] button').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.gb;gbSet(k,k==='auto'?+b.dataset.v:b.dataset.v)})
document.querySelectorAll('input[data-gb]').forEach(i=>i.oninput=()=>{const k=i.dataset.gb;i.parentNode.querySelector('output').textContent=gfmt[k](+i.value);clearTimeout(window.gt);window.gt=setTimeout(()=>gbSet(k,+i.value,1),120)})
$('#gstir').onclick=()=>globe?.userData.stir(1.1,(Math.random()<.5?-1:1)*1.4)
$('#tvgo').onclick=()=>{setMT('tv');try{localStorage.lastMode='tv'}catch{}pv=true;camOff();$('#ui').classList.remove('on');if(HM===5){tvReset();TV.tap=performance.now()+3500;TV.box=null}else setHolo(5);$('#hback').hidden=false;toast($t('두 번 두드리면 처음 위치로 돌아갑니다.'))};$('#czero').onclick=()=>{carZero();toast($t('영점을 다시 잡았습니다.'))}
// Clearing the records keeps the last three, unless there was nothing worth keeping
let carLog=[];try{carLog=JSON.parse(localStorage.carLog||'[]').slice(0,3)}catch{}
function clearRec(){const m=carMax;if(Math.max(m.l,m.r,m.f,m.b)>=.05){carLog=[{t:Date.now(),l:m.l,r:m.r,f:m.f,b:m.b},...carLog].slice(0,3);try{localStorage.carLog=JSON.stringify(carLog)}catch{}}carMax={l:0,r:0,f:0,b:0};V.tr=[];V.noRec=performance.now()+1200;try{localStorage.removeItem('carMax')}catch{}recText();toast($t('최고 기록을 지웠습니다.'))}
$('#crec').onclick=clearRec;$('#gm').onclick=()=>{V.mute=performance.now()+400;clearRec()};$('#gm').onpointerdown=()=>{V.mute=performance.now()+400;V.noRec=performance.now()+1200}
$('#creset').onclick=()=>{S.car={...CAR0};save();syncModes()}
const page=n=>{PG=n;for(const k of['home','scene','app'])$('#pg-'+k).hidden=k!==n;$('#ui').scrollTop=0},modal=()=>['#num','#nm','#dlg','#xp','#pw','#cred'].some(i=>$(i).classList.contains('on'))
// Start a mode from the start screen, the menu or by closing the menu
function go(m){setMT(m);try{localStorage.lastMode=m}catch{}page('home');if(m==='car')setHolo(4);else if(m==='tv')$('#tvgo').onclick();else if(m==='ho')setHolo(2);else{pv=false;$('#ui').classList.remove('on');setHolo(0);if(!camLive())camOn()}}
$('#stgo').onclick=()=>go('st');$('#cgo').onclick=()=>go('car');$('#hgo').onclick=()=>go('ho')
$('#goscene').onclick=()=>page('scene');$('#goapp').onclick=()=>page('app');document.querySelectorAll('.bk').forEach(b=>b.onclick=()=>page('home'))
setMT(MT);window.__page=page;window.__go=go
/* ---------- Start screen ----------
   Four modes. The last one starts by itself after five seconds unless that is turned off in the app settings */
let stT=0;const autoGo=()=>localStorage.autoGo!=='off',agoSync=()=>document.querySelectorAll('#ago button').forEach(b=>b.classList.toggle('on',b.dataset.v===(autoGo()?'on':'off')))
document.querySelectorAll('#ago button').forEach(b=>b.onclick=()=>{try{localStorage.autoGo=b.dataset.v}catch{}agoSync()});agoSync()
function showStart(){ST=true;const e=$('#start');e.hidden=false;document.querySelectorAll('#stm .mt').forEach(b=>{b.classList.toggle('on',b.dataset.v===MT);b.onclick=x=>{x.stopPropagation();pickStart(b.dataset.v)}});e.classList.toggle('hold',!autoGo());$('#stt').textContent=autoGo()?$t('5초 뒤 마지막 모드로 시작합니다'):$t('모드를 선택해 주세요');for(const i of document.querySelectorAll('#stm i'))i.textContent='5'
  e.onclick=()=>{clearInterval(stT);stT=0;e.classList.add('hold');$('#stt').textContent=$t('모드를 선택해 주세요')}} // A tap beside the icons stops the countdown
function runStart(){if(!ST)return;if(wantGo){pickStart(wantGo);return}if($('#start').classList.contains('hold'))return;const t0=performance.now(),b=$('#stm .on');stT=setInterval(()=>{if(document.hidden)return;const p=(performance.now()-t0)/5000;b?.style.setProperty('--p',Math.max(0,100-p*100)+'%');const i=b?.querySelector('i');if(i)i.textContent=Math.max(1,Math.ceil(5-p*5));if(p>=1)pickStart(MT)},60)}
let wantGo='';function endStart(){clearInterval(stT);ST=false;wantGo='';$('#start').hidden=true}
function pickStart(m){if(!M||working){wantGo=m;clearInterval(stT);$('#stt').textContent=$t('준비하는 중입니다…');document.querySelectorAll('#stm .mt').forEach(b=>b.classList.toggle('on',b.dataset.v===m));$('#start').classList.add('hold');return}endStart();go(m)}
/* ---------- Language ---------- */
function applyLang(){walk(document.body);document.title=$t('포켓 디오라마');try{window.Native.lang(lang())}catch{}document.querySelectorAll('#lang button').forEach(b=>b.classList.toggle('on',b.dataset.v===(localStorage.lang||'auto')));drawPick();seatText();drawScenes();if(M)sync()}
document.querySelectorAll('#lang button').forEach(b=>b.onclick=()=>{setLang(b.dataset.v);applyLang()})
$('#credb').onclick=()=>{$('#cred').classList.add('on');fetch('credits.'+lang()+'.html').then(r=>r.text()).then(h=>{$('#credt').innerHTML=h;$('#credt').querySelectorAll('[data-f]').forEach(a=>a.onclick=async()=>{const p=a.nextElementSibling;if(p?.className==='lic'){p.remove();return}const e=document.createElement('pre');e.className='lic';e.textContent=await(await fetch('licenses/'+a.dataset.f)).text();a.after(e)})}).catch(()=>{})}
$('#credx').onclick=()=>$('#cred').classList.remove('on')
// Number pad: made by hand so that the keyboard does not push the screen
const P100=new Set(['light','rim','bg','blur','slw','vgw','vgd','acs','acw','acp','size','gain','dist','ssz','sh','fy','fz','fx','bw','bd','bt','z','x','y','l','o','imt','o_x','o_y','o_z','o_s','o_big','o_lit','o_fl','kv','kh','psl','dark','dark2','pfol','persp','pspd','popd','popf','popsh','lampb','h_hsz','h_hy','h_lit','rb_r','rb_h','rb_fl',...['pos','ox','oy','hr','size','ax','ay','az','gain','spd','damp','lit'].map(k=>'c_'+k),'g_py','g_ms','g_sc','g_rm','g_n','g_sp','g_sz','g_gl'])
const shown=(k,v)=>{const x=P100.has(k)?v*100:+v;return String(Math.round(x*100)/100)}
function setRange(i,v){i.value=clamp(v,+i.min,+i.max);i.oninput()}
function pad10(i){const k=i.dataset.k||i.dataset.f||i.dataset.i||(i.dataset.h?'h_'+i.dataset.h:i.dataset.rb?'rb_'+i.dataset.rb:i.dataset.car?'c_'+i.dataset.car:i.dataset.gb?'g_'+i.dataset.gb:'o_'+i.dataset.o),box=$('#num'),lab=i.closest('.r').querySelector('span').textContent;let t='',fresh=shown(k,+i.value)
  const lo=shown(k,+i.min),hi=shown(k,+i.max),show=()=>{box.querySelector('b').textContent=t||fresh;box.querySelector('b').style.opacity=t?1:.45};box.querySelector('i').textContent=lab+'  '+lo+' ~ '+hi;box.classList.add('on');show()
  box.onclick=e=>{const c=e.target.dataset.n;if(e.target===box||c==='x'){box.classList.remove('on');return}if(!c)return
    if(c==='ok'){const v=parseFloat(t);if(Number.isFinite(v))setRange(i,P100.has(k)?v/100:v);box.classList.remove('on');sync();return}
    if(c==='<')t=t.slice(0,-1);else if(c==='-')t=t.startsWith('-')?t.slice(1):'-'+t;else if(c==='.'){if(!t.includes('.'))t+=t?'.':'0.'}else if(t.length<7)t+=c;show()}}
document.querySelectorAll('.r input[type=range]').forEach(i=>{const mk=(c,s)=>{const b=document.createElement('button');b.className='st';b.textContent=c;let h=0,n=0;const go=()=>{setRange(i,+(+i.value+s*(+i.step||1)).toFixed(4));n++;h=setTimeout(go,n<2?380:70)};b.onpointerdown=e=>{e.preventDefault();n=0;go()};b.onpointerup=b.onpointerleave=b.onpointercancel=()=>clearTimeout(h);return b}
  i.before(mk('−',-1));i.after(mk('+',1));const o=i.parentNode.querySelector('output');o.onclick=()=>pad10(i)})
$('#def').onclick=()=>{S=fresh();save();layout()}
let tapT=0;$('#c').onclick=()=>{idle=performance.now();if(EDIT)return;if(eat){eat=false;return}if(HM===4){V.tap=performance.now()+4000;return}if(tapT){clearTimeout(tapT);tapT=0;if(leaves.length)doorHand=doorT>.5?0:1;return}
  tapT=setTimeout(()=>{tapT=0;const u=$('#ui').classList;if(!u.contains('on')){page('home');u.add('on')}else if(PG==='home'&&(MT==='car'||MT==='tv'))go(MT);else{u.remove('on');setMT('st');try{localStorage.lastMode='st'}catch{}}},leaves.length&&!$('#ui').classList.contains('on')?230:0)}
$('#load').onclick=()=>{picking='own';$('#file').click()}
$('#sload').onclick=()=>{picking='sup';$('#file').click()}
document.querySelectorAll('.s[data-f] button').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.f,v=b.dataset.v;if(v==='own'&&!ownSup){$('#sload').click();return}setF(k,v);makeStand();sync()})
document.querySelectorAll('input[data-f]').forEach(i=>i.oninput=()=>{const k=i.dataset.f;setF(k,+i.value);i.parentNode.querySelector('output').textContent=ffmt(k,i.value);if(['fy','fz','fx','syaw'].includes(k))placeFigure();else{clearTimeout(window.st2);window.st2=setTimeout(makeStand,90)}})
$('#sreset').onclick=()=>{const f=fits[mkey];if(f)delete f.by[f.sup];setF('sup',f?.sup||'none');makeStand();sync()}
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('fig',1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const store=async(mode,fn)=>{const d=await db();return new Promise((ok,no)=>{const r=fn(d.transaction('m',mode).objectStore('m'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const keyOf=b=>{const v=new Uint8Array(b);let h=b.byteLength;for(let i=0;i<v.length;i+=Math.max(1,v.length>>9))h=(h*31+v[i])>>>0;return'm'+h.toString(36)}
const light=b=>slim(b,()=>say($t('표면 그림을 가볍게 줄이는 중입니다…')))
async function useFile(buf){say($t('모델을 여는 중입니다…'));await new Promise(r=>setTimeout(r,50));const key=keyOf(buf),g=await loader.parseAsync(buf,'');SP=null;setModel(g,true);mkey=key;await makeStand();say('')}
let picking='own';$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||working)return;if(picking==='obj')return addOwn(f);if(picking==='imp')return importScenes(f);working=true
  try{const raw=await f.arrayBuffer();let buf=await light(raw)
    if(picking==='sup'){say($t('받침을 여는 중입니다…'));try{await useSup(buf.slice(0))}catch(e){if(buf===raw)throw e;buf=raw;await useSup(buf.slice(0))}supKey=keyOf(buf);setF('sup','own');await makeStand();sync();say('');await put('sup',buf);return}
    try{await useFile(buf.slice(0))}catch(e){if(buf===raw)throw e;buf=raw;await useFile(buf.slice(0))}
    S.yaw=0;S.nofig='off';save();sync();placeFigure()
    if(M.tris>1.5e6){say($t('모델의 면이 {0}만 개로 많아 느려질 수 있습니다. 10만 개 정도로 줄이는 것을 권합니다.',Math.round(M.tris/1e4),(Math.round(M.tris/1e4)*10)+'k'));setTimeout(()=>say(''),6000)}
    await put('own',buf);if(buf!==raw)toast($t('표면 그림을 줄여 저장했습니다. {0}MB → {1}MB',(raw.byteLength/1e6).toFixed(1),(buf.byteLength/1e6).toFixed(1)))}
  catch(err){say($t('열 수 없는 파일입니다. GLB 파일인지 확인해 주세요. ({0})',err.message||err));setTimeout(()=>say(''),7000)}finally{working=false}}
// Scenes: save every setting of the current screen as a whole
let scenes=[],curScene=null,supKey=null;const rget=k=>store('readonly',s=>s.get(k)),rput=(k,v)=>store('readwrite',s=>s.put(v,k)),rdel=k=>store('readwrite',s=>s.delete(k)),rkeys=async p=>(await store('readonly',s=>s.getAllKeys())).map(String).filter(k=>k.startsWith(p))
const get=async k=>priv?.mem.has(k)?priv.mem.get(k):priv&&(k==='own'||k==='sup')?undefined:rget(k),put=async(k,v)=>{if(priv)priv.mem.set(k,v);else await rput(k,v)},del=async k=>{if(priv)priv.mem.delete(k);else await rdel(k)}
function snap(){composer?composer.render():renderer.render(scene,cam);const c=document.createElement('canvas'),r=G.W/G.H;c.height=300;c.width=Math.round(clamp(300*r,130,420));const x=c.getContext('2d'),e=$('#c'),h=e.height,w=Math.min(e.width,h*c.width/c.height);x.drawImage(e,(e.width-w)/2,0,w,h,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82)}
async function capture(old){
  if(EDIT)setEdit(false);noHolo=true;setHolo(0);try{if(!q.has('draw'))await new Promise(r=>setTimeout(r,350))
  const f=F(),o={id:old?.id||'s'+Date.now().toString(36),name:old?.name||$t('씬 {0}',(Math.max(0,...scenes.map(s=>+(/^(?:씬|Scene|シーン) (\d+)$/.exec(s.name)?.[1]||0)))+1)),thumb:snap(),S:structuredClone(S),sup:f.sup,fit:{...(fits[mkey]?.by[f.sup]||{})},model:mkey,own:f.sup==='own'?supKey:null,H:structuredClone(old?old.H||null:HL)}
  if(mkey!=='sample'&&!await get('b:'+mkey)){const b=await get('own');if(!b)throw Error($t('모델 파일을 찾지 못했습니다'));await put('b:'+mkey,b)}
  if(o.own&&!await get('b:'+o.own)){const b=await get('sup');if(b)await put('b:'+o.own,b)}
  return o}finally{noHolo=false}}
async function saveScenes(){await rput('scenes',scenes);if(priv){drawScenes();return}const use=new Set([...scenes.flatMap(s=>[s.model,s.own,...(s.S.objs||[]).map(o=>o.k)]),...S.objs.map(o=>o.k)]);for(const k of await store('readonly',s=>s.getAllKeys()))if(String(k).startsWith('b:')&&!use.has(k.slice(2)))await del(k);await prune();drawScenes()}
async function prune(){if(priv)return;const use=new Set([S,...scenes.map(s=>s.S)].flatMap(x=>Object.values(x.im||{}).map(i=>'i:'+i.k)));for(const k of await store('readonly',s=>s.getAllKeys()))if(String(k).startsWith('i:')&&!use.has(k))await del(k)}
let working=false;window.__busy=()=>working
async function loadScene(o,mem){
  if(working)return;if(EDIT)setEdit(false);working=true;if(priv&&!mem)leavePriv();if(mem){priv={id:o.id,mem};secure()}$('#scenes').style.opacity=.5
  say($t('씬을 불러오는 중입니다…'));await new Promise(r=>setTimeout(r,40))
  try{Object.assign(S,{im:{},imw:'off',szv:0,objs:[],rb:{...RB0},gb:{on:'off'},car:{},lamp:'on',lampb:1,tvr:'off',gx:0,gy:0,gz:0,nofig:'off'},structuredClone(o.S));setHolo(0);HL=hfresh(o.H);hsave();oldBez(o.S,S);undo.length=0;sel=null;save()
    if(o.own&&o.own!==supKey){const b=await get('b:'+o.own);if(b){await useSup(b.slice(0));supKey=o.own;await put('sup',b)}}
    const f=fits[o.model]??={sup:'none',by:{}};f.sup=o.sup;f.by[o.sup]={...o.fit};saveFits()
    SP=null;if(o.model!==mkey){if(o.model==='sample'){await del('own');await sample()}else{const b=await get('b:'+o.model);if(!b)throw Error($t('모델 파일이 없습니다'));await useFile(b.slice(0));await put('own',b)}}
    curScene=openId=o.id;await syncObjs();layout();await makeStand();await dress();sync();mark();hmark();drawScenes();say('')
  }catch(e){say($t('씬을 불러오지 못했습니다 ({0})',e.message||e));setTimeout(()=>say(''),4000)}
  finally{working=false;$('#scenes').style.opacity=''}}
let armed=null;function drawScenes(){const g=$('#scenes'),L=vview?vs:scenes,op=(priv?vs:scenes).find(o=>o.id===openId)
  g.replaceChildren(...L.map(o=>{const d=document.createElement('div');d.className='sc'+(o.id===curScene?' on':'')+(o.id===openId?' open':'');const im=new Image;im.src=o.thumb;im.alt='';const n=document.createElement('p');n.textContent=o.name;d.append(im,n);d.onclick=()=>{if(working)return;curScene=o.id;drawScenes()};return d}))
  $('#scempty').hidden=L.length>0;$('#scempty').textContent=vview?$t('숨긴 씬이 없습니다. 씬 목록에서 씬을 선택하고 숨기기를 누르면 이곳으로 옮겨집니다.'):$t('저장한 씬이 없습니다. 마음에 드는 모습을 만들고 저장해 보세요.')
  $('#scact').hidden=!L.some(o=>o.id===curScene);$('#schide').textContent=vview?$t('꺼내기'):$t('숨기기');$('#vbar').hidden=!vview;$('#vcount').textContent=$t('보안 폴더 · 숨긴 씬 {0}개',vs.length);$('#vbtn').hidden=vview
  $('#scsave').textContent=op?$t('저장'):$t('저장 (새 씬)');$('#scopen').textContent=op?$t(priv?'숨긴 씬: {0}':'열린 씬: {0}',op.name):$t('아직 저장하지 않은 씬입니다.');disarm()}
function disarm(){armed=null;$('#scdel').textContent=$t('삭제')}
function ask(b,t){if(armed===b)return true;disarm();armed=b;$(b).textContent=t;clearTimeout(window.at);window.at=setTimeout(disarm,3500);return false}
$('#scload').onclick=()=>{const o=cur();if(o)vview?openHidden(o):loadScene(o)}
const cur=()=>(vview?vs:scenes).find(o=>o.id===curScene),busy=async f=>{if(working)return;working=true;try{await f()}catch(e){say($t('저장하지 못했습니다 ({0})',e.message||e));setTimeout(()=>say(''),4000)}finally{working=false}}
/* Adding props and their properties */
const newId=()=>'o'+Date.now().toString(36)+Math.floor(Math.random()*1e3).toString(36)
const naming=n=>{let k=1;const used=new Set(S.objs.map(o=>o.n));if(!used.has(n))return n;while(used.has(n+' '+(++k)));return n+' '+k}
async function addObj(t,n,k){hist(true);const i=S.objs.length,hw=G.W/KU/2,o={id:newId(),t,n:naming(n),x:+((i%2?-1:1)*hw*(.6+.12*Math.floor(i/2))).toFixed(2),y:0,z:t==='fire'?.14:-.12,r:0,s:t==='fire'?+clamp(hw*1.7,.35,1).toFixed(2):1};if(k)o.k=k;if(t==='fire')o.f={};S.objs.push(o);sel=o.id;save();$('#obpick').hidden=true;await syncObjs();if(EDIT)fitView()
  const n2=M.tris+[...objs.values()].reduce((a,e)=>a+e.tri,0);if(n2>1.5e6){say($t('전체 면이 {0}만 개입니다. 느려지면 소품을 줄여 주세요.',Math.round(n2/1e4),(Math.round(n2/1e4)*10)+'k'));setTimeout(()=>say(''),5000)}}
async function addOwn(f){working=true;say($t('소품을 여는 중입니다…'));try{const raw=await f.arrayBuffer();let b=await light(raw);try{await loader.parseAsync(b.slice(0),'')}catch(e){if(b===raw)throw e;b=raw;await loader.parseAsync(b.slice(0),'')}const k=keyOf(b);await put('b:'+k,b);await addObj('own',f.name.replace(/\.[^.]*$/,'').slice(0,14)||$t('내 소품'),k);say('')}catch(e){say($t('열 수 없는 파일입니다. GLB 파일인지 확인해 주세요.'));setTimeout(()=>say(''),5000)}finally{working=false}}
const drawPick=()=>$('#obpick').replaceChildren(...[...Object.entries(OBJ).map(([k,v])=>[$t(v[0]),()=>addObj(k,v[0])]),[$t('내 GLB'),()=>{picking='obj';$('#file').click()}]].map(([n,f])=>{const b=document.createElement('button');b.textContent=n;b.onclick=f;return b}));drawPick()
$('#obadd').onclick=()=>{$('#obpick').hidden=!$('#obpick').hidden}
document.querySelectorAll('input[data-o]').forEach(i=>i.oninput=()=>{const id=getSel(),k=i.dataset.o,v=+i.value;if(!id)return;hist();const p=getP(id);if(k in FIRE0)(p.f??={})[k]=v;else if(k==='r'||k==='s')setProp(id,k,v);else{const d={x:0,y:0,z:0};d[k]=v-p[k];moveBy(id,d.x,d.y,d.z)}save();i.parentNode.querySelector('output').textContent=pfmt(k,v)})
document.querySelectorAll('[data-of]').forEach(b=>b.onclick=()=>{const p=getP(getSel()),k=b.dataset.of;if(!p)return;hist(true);p.f={...FIRE0,...p.f};p.f[k]=p.f[k]==='on'?'off':'on';save();drawObjs()})
$('#obfloor').onclick=()=>{const id=getSel();if(!id)return;hist(true);const p=getP(id);if(id==='fig'&&SP)setF('fy',0),placeFigure();else moveBy(id,0,-p.y,0);save();propText()}
$('#obcopy').onclick=async()=>{const p=getP(getSel());hist(true);const o={...structuredClone(p),id:newId(),n:naming(p.n.replace(/ \d+$/,'')),x:p.x+.15,z:p.z+.1};S.objs.push(o);sel=o.id;save();await syncObjs()}
$('#obhide').onclick=()=>{const id=getSel();hist(true);if(id==='fig'){S.nofig=S.nofig==='on'?'off':'on';placeFigure()}else{const o=getP(id);o.h=o.h===1?0:1;setObjs()}save();drawObjs()}
$('#obdel').onclick=async()=>{hist(true);const id=getSel();S.objs=S.objs.filter(o=>o.id!==id);sel=null;save();await syncObjs()}
$('#obname').onclick=()=>askName(getP(getSel()).n,v=>{hist(true);getP(getSel()).n=v;save();drawObjs()})
$('#undo').onclick=goBack;$('#zfit').onclick=fitView;$('#snapb').onclick=()=>{snapOn=!snapOn;$('#snapb').classList.toggle('on',snapOn)}
document.querySelectorAll('#slp button').forEach(b=>b.onclick=()=>{S.slpT=+b.dataset.t;save();drawObjs()})
/* Saving scenes. If a scene is open, saving overwrites it */
let openId=null,clean='';try{openId=localStorage.openId||null;clean=localStorage.openSig||''}catch{}
const sig=()=>{const{sleep,slpT,...r}=S;return JSON.stringify([r,F(),mkey])},dirty=()=>sig()!==clean
function setOpen(id){openId=id;if(!priv)try{id?localStorage.openId=id:localStorage.removeItem('openId')}catch{}}
function mark(){clean=sig();setOpen(openId);if(!priv)try{localStorage.openSig=clean}catch{}}
const dlg=(t,bs)=>new Promise(ok=>{const d=$('#dlg');d.querySelector('p').textContent=t;d.querySelector(':scope>div>div').replaceChildren(...bs.map(([n,v,p])=>{const b=document.createElement('button');b.textContent=n;if(p)b.className='pri';b.onclick=()=>{d.classList.remove('on');ok(v)};return b}));d.classList.add('on')})
const toast=t=>{say(t);setTimeout(()=>say(''),1500)}
/* ---------- Private folder ----------
   Android hands over the key only after the phone's lock (fingerprint, PIN) is opened. The key is kept in memory only and dropped when locked.
   'v:id' is scene data, 'vb:name' models and photos. Both are stored encrypted with AES-GCM */
let vkey=null,vs=[],vview=false,hold=false,picked=false,away=0
const enc=async b=>{const iv=crypto.getRandomValues(new Uint8Array(12));return{iv,ct:await crypto.subtle.encrypt({name:'AES-GCM',iv},vkey,b)}},decr=o=>crypto.subtle.decrypt({name:'AES-GCM',iv:o.iv},vkey,o.ct)
const secure=()=>{try{window.Native.secure(!!priv||vview||!!vkey)}catch{}}
const refs=o=>[...new Set([o.model!=='sample'&&'b:'+o.model,o.own&&'b:'+o.own,...(o.S.objs||[]).map(x=>x.k&&'b:'+x.k),...Object.values(o.S.im||{}).map(x=>x.k&&'i:'+x.k)].filter(Boolean))]
async function unlock(){
  if(vkey)return true;if(!window.Native?.vault){toast($t('이 기기에서는 보안 폴더를 사용할 수 없습니다.'));return false}
  hold=true;const a=await new Promise(ok=>{window.__vk=(key,err)=>ok({key,err});window.Native.vault()});setTimeout(()=>{hold=false},1500)
  if(a.err){if(a.err!=='cancel'){say(a.err==='none'?$t('폰에 화면 잠금(PIN, 패턴, 지문)을 먼저 설정해 주세요.'):$t('보안 폴더를 열지 못했습니다. 잠시 후 다시 시도해 주세요.'));setTimeout(()=>say(''),4000)}return false}
  vkey=await crypto.subtle.importKey('raw',Uint8Array.from(atob(a.key),c=>c.charCodeAt(0)),'AES-GCM',false,['encrypt','decrypt']);vs=[]
  for(const k of await rkeys('v:'))try{vs.push(JSON.parse(new TextDecoder().decode(await decr(await rget(k)))))}catch(e){console.error('vault',e)}
  vs.sort((a,b)=>(a.at||0)-(b.at||0));return true}
async function saveHidden(o){o.at??=Date.now()
  for(const k of refs(o)){if((await rkeys('vb:'+k)).includes('vb:'+k))continue;const b=await get(k);if(!b)throw Error($t('파일을 찾지 못했습니다'));const isB=b instanceof Blob;await rput('vb:'+k,{...await enc(isB?await b.arrayBuffer():b),type:isB?b.type:null})}
  await rput('v:'+o.id,await enc(new TextEncoder().encode(JSON.stringify(o))));const i=vs.findIndex(x=>x.id===o.id);if(i<0)vs.push(o);else vs[i]=o;await sweep()}
async function sweep(){const u=new Set(vs.flatMap(refs).map(k=>'vb:'+k));for(const k of await rkeys('vb:'))if(!u.has(k))await rdel(k)}
async function openBlob(k){const o=await rget('vb:'+k);if(!o)throw Error($t('파일을 찾지 못했습니다'));const b=await decr(o);return o.type!==null?new Blob([b],{type:o.type}):b}
async function dropHidden(id){await rdel('v:'+id);vs=vs.filter(o=>o.id!==id);await sweep();if(priv?.id===id){relock(true);return}drawScenes()}
async function openHidden(o){if(working)return;const mem=new Map();say($t('씬을 불러오는 중입니다…'));try{for(const k of refs(o))mem.set(k,await openBlob(k))}catch(e){toast($t('씬을 불러오지 못했습니다.'));return}await loadScene(structuredClone(o),mem)}
function leavePriv(){priv=null;supKey=null;ownSup=null;mkey='';try{fits=JSON.parse(localStorage.fits||'{}')}catch{fits={}}for(const k in imgs)delete imgs[k];secure()}
const keep=async o=>{if(vs.some(x=>x.id===o.id)){await saveHidden(o);drawScenes()}else await saveScenes()} // Save back to where the scene was
// Changes to a hidden scene are saved to it before locking
async function draft(){if(!priv||!vkey||!(dirty()||hdirty()))return;const o=vs.find(x=>x.id===priv.id);if(!o)return;const f=F();await saveHidden({...o,S:structuredClone(S),sup:f.sup,fit:{...(fits[mkey]?.by[f.sup]||{})},model:mkey,own:f.sup==='own'?supKey:null,H:structuredClone(HL)});mark();hmark()}
// If a hidden scene was open, reload the page so memory is cleared too
async function relock(skip){if(relocking)return;relocking=true;$('#cover').classList.add('on');if(!skip)await draft().catch(()=>{});try{sessionStorage.nost=1;asleep?sessionStorage.bs=Math.round(performance.now()-sleepAt):sessionStorage.removeItem('bs')}catch{}location.reload()}
function lockV(){if(priv){relock();return}vkey=null;vs=[];vview=false;curScene=null;secure();drawScenes();$('#cover').classList.remove('on')}
function bootV(){secure();let b=0;try{b=+sessionStorage.bs||0;sessionStorage.removeItem('bs')}catch{}if(b){bootSleep=b;idle=touchAt=-1e9;const e=$('#sleep');e.style.transition='none';e.classList.add('on');setTimeout(()=>{e.style.transition=''},1500)}}
for(const i of['#file','#ifile'])$(i).addEventListener('click',()=>{picked=true})
document.addEventListener('visibilitychange',()=>{if(document.hidden){micOff();away=Date.now();if((priv||vkey)&&!hold&&!picked){$('#cover').classList.add('on');draft().catch(()=>{})}}
  else{const t=Date.now()-away,p=picked;setTimeout(()=>{picked=false},1500);if((priv||vkey)&&!hold&&!p&&t>5000)lockV();else if(!relocking)$('#cover').classList.remove('on')}})
$('#vbtn').onclick=()=>busy(async()=>{if(!await unlock())return;vview=true;curScene=null;secure();drawScenes()})
$('#vlock').onclick=()=>{if(!working)lockV()}
$('#schide').onclick=async()=>{const o=cur();if(!o||working)return
  if(vview){say($t('씬 목록으로 옮기는 중입니다…'));await busy(async()=>{for(const k of refs(o))await rput(k,await openBlob(k));scenes.push(o);await rput('scenes',scenes);await rdel('v:'+o.id);vs=vs.filter(x=>x.id!==o.id);await sweep();curScene=null});if(priv?.id===o.id){try{localStorage.openAfter=o.id}catch{}relock(true);return}drawScenes();toast($t('씬 목록으로 옮겼습니다.'));return}
  if(!await unlock())return;let sw=false;say($t('보안 폴더로 옮기는 중입니다…'));await busy(async()=>{await saveHidden(structuredClone(o));scenes=scenes.filter(x=>x.id!==o.id);curScene=null;sw=!priv&&openId===o.id;if(!sw)await saveScenes();else await rput('scenes',scenes)})
  if(sw){if(scenes.length)await loadScene(scenes[scenes.length-1]);else{setOpen(null);working=true;try{await rdel('own').catch(()=>{});await sample()}finally{working=false}await blank(false)}
    if(o.own&&!scenes.some(x=>x.own===o.own)&&F().sup!=='own'){await rdel('sup').catch(()=>{});ownSup=null;supKey=null}if(o.model!==mkey&&o.model!=='sample'&&!scenes.some(x=>x.model===o.model)){delete fits[o.model];saveFits()};await saveScenes()}
  curScene=null;drawScenes();toast($t('보안 폴더로 옮겼습니다.'))}
const saveAs=()=>busy(async()=>{const o=await capture();curScene=o.id;if(priv){await saveHidden(o);priv.id=o.id;openId=o.id;vview=true}else{scenes.push(o);setOpen(o.id);await saveScenes()}mark();hmark();drawScenes();toast($t('씬을 저장했습니다.'))})
const saveNow=()=>busy(async()=>{if(priv){const o=await capture(vs.find(x=>x.id===priv.id));await saveHidden(o);openId=o.id}
  else{const i=scenes.findIndex(o=>o.id===openId);if(i<0){const o=await capture();scenes.push(o);curScene=o.id;setOpen(o.id);hmark()}else{scenes[i]=await capture(scenes[i]);curScene=openId}await saveScenes()}mark();drawScenes();toast($t('저장했습니다.'))})
$('#scsave').onclick=saveNow
$('#scas').onclick=async()=>{await saveAs();const o=cur();if(o)askName(o.name,v=>busy(async()=>{o.name=v;await keep(o)}))}
/* ---------- Moving scenes to another phone ----------
   Chosen scenes go into one file with their models and photos. Hidden scenes can only go into a file locked with a password */
let xs=null;const xclose=()=>{$('#xp').classList.remove('on');xs?.no?.();xs=null}
function xdraw(){const g=$('#xpl');g.replaceChildren(...xs.L.map(o=>{const d=document.createElement('div');d.className=xs.on.has(o.id)?'on':'';const im=new Image;im.src=o.thumb;im.alt='';const n=document.createElement('p');n.textContent=(xs.hid(o)?'🔒 ':'')+o.name;d.append(im,n);d.onclick=()=>{xs.on.has(o.id)?xs.on.delete(o.id):xs.on.add(o.id);xdraw()};return d}));$('#xpo').disabled=!xs.on.size;$('#xpa').textContent=xs.on.size===xs.L.length&&xs.L.length?$t('모두 해제'):$t('모두 선택');$('#xpo').textContent=xs.go+(xs.on.size?' ('+xs.on.size+')':'')}
const xopen=(title,note,go,L,on,hid,more)=>new Promise(ok=>{xs={L,on,hid,go,no:()=>ok(null),yes:()=>{const v=xs.L.filter(o=>xs.on.has(o.id));xs.no=null;xclose();ok(v)}};$('#xpt').textContent=title;$('#xpn').textContent=note;$('#xpv').hidden=!more;$('#xpv').onclick=more;$('#xp').classList.add('on');xdraw()})
$('#xpc').onclick=xclose;$('#xpo').onclick=()=>xs?.yes();$('#xpa').onclick=()=>{if(xs.on.size===xs.L.length)xs.on.clear();else for(const o of xs.L)xs.on.add(o.id);xdraw()}
const askPass=(text,twice,err)=>new Promise(ok=>{const d=$('#pw'),a=$('#pw1'),b=$('#pw2'),end=v=>{d.classList.remove('on');a.blur();b.blur();a.value=b.value='';ok(v)};d.querySelector('p').textContent=text;$('#pwe').textContent=err||'';b.hidden=!twice;a.placeholder=$t('비밀번호');b.placeholder=$t('한 번 더 입력');d.classList.add('on');a.focus();$('#pwno').onclick=()=>end(null);$('#pwok').onclick=()=>{if(a.value.length<4){$('#pwe').textContent=$t('네 글자 이상 입력해 주세요.');return}if(twice&&a.value!==b.value){$('#pwe').textContent=$t('두 비밀번호가 다릅니다.');return}end(a.value)}})
// Hands a file to the phone's save screen piece by piece, or downloads it in a browser
async function saveFile(blob,name){if(!window.Native?.saveOpen){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);return true}
  hold=true;try{const ok=await new Promise(r=>{window.__sv=r;window.Native.saveOpen(name)});if(!ok)return false;for(let i=0;i<blob.size;i+=786432){const u=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result.slice(f.result.indexOf(',')+1));f.onerror=()=>no(f.error);f.readAsDataURL(blob.slice(i,i+786432))});if(!window.Native.saveWrite(u)){window.Native.saveClose();throw Error($t('저장 공간을 확인해 주세요'))}say($t('저장하는 중입니다… {0}%',Math.round(Math.min(1,(i+786432)/blob.size)*100)))}if(!window.Native.saveClose())throw Error($t('저장 공간을 확인해 주세요'));return true}finally{setTimeout(()=>{hold=false},1500)}}
$('#exb').onclick=async()=>{if(working)return;const isH=o=>vs.some(x=>x.id===o.id),all=()=>[...scenes,...(vkey?vs:[])];if(!scenes.length&&!window.Native?.vault&&!vs.length){toast($t('저장한 씬이 없습니다.'));return}
  const L=await xopen($t('내보낼 씬 선택'),$t('숨긴 씬을 넣으면 비밀번호로 잠근 파일이 됩니다.'),$t('내보내기'),all(),new Set(),isH,vkey||!window.Native?.vault?null:async()=>{if(await unlock()&&xs){secure();xs.L=all();$('#xpv').hidden=true;xdraw()}});if(!L)return
  let pass=null;const hid=L.filter(isH).map(o=>o.id);if(hid.length){pass=await askPass($t('파일을 잠글 비밀번호를 정해 주세요. 잊어버리면 파일을 열 수 없습니다.'),true);if(!pass)return}
  await busy(async()=>{say($t('씬을 묶는 중입니다…'));await new Promise(r=>setTimeout(r,40));const files=new Map();for(const o of L)for(const k of refs(o))if(!files.has(k)){const b=isH(o)?await openBlob(k):await rget(k);if(!b)throw Error($t('파일을 찾지 못했습니다'));files.set(k,b)}
    let b=await pack(L.map(o=>{const c=structuredClone(o);delete c.at;if(hid.includes(o.id))c.hid=1;for(const k of PHONE)if(k!=='szv')delete c.S[k];return c}),files,VER);if(pass)b=await seal(b,pass)
    const d=new Date(),p=v=>String(v).padStart(2,'0'),ok=await saveFile(b,`pocket-diorama-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}.pdio`);toast(ok?$t('씬 {0}개를 내보냈습니다. ({1}MB)',L.length,(b.size/1e6).toFixed(1)):$t('내보내기를 취소했습니다.'))})
  if(!priv&&!vview&&vkey)lockV()}
$('#imb').onclick=()=>{if(working)return;picking='imp';$('#file').click()}
// A file may come from anyone, so only known settings of the right type are taken
function cleanScene(o){const S0=fresh(),S1={};for(const k in o.S||{}){const v=o.S[k],d=S0[k];if(!(k in S0)||typeof v!==typeof d||typeof v==='number'&&!Number.isFinite(v)||Array.isArray(v)!==Array.isArray(d))continue;S1[k]=v}
  S1.objs=(S1.objs||[]).filter(x=>x&&typeof x.id==='string'&&(x.t==='own'?typeof x.k==='string':x.t in OBJ)&&['x','y','z','r','s'].every(k=>Number.isFinite(x[k]))).slice(0,80);for(const x of S1.objs){x.n=String(x.n||'').slice(0,24);x.id=x.id.replace(/[^\w]/g,'').slice(0,24)||newId()}
  for(const k in S1.im||{})if(typeof S1.im[k]?.k!=='string')delete S1.im[k]
  const str=v=>typeof v==='string'&&/^[\w]{1,40}$/.test(v)?v:null,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};return{id:'s'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36),name:String(o.name||$t('이름 없는 씬')).slice(0,24),thumb:/^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/.test(o.thumb)?o.thumb:'',S:S1,sup:str(o.sup)||'none',fit:obj(o.fit),model:str(o.model)||'sample',own:str(o.own),H:o.H?obj(o.H):null,hid:!!o.hid}}
async function importScenes(f){let b=f;const no=t=>{say(t);setTimeout(()=>say(''),5000)}
  try{if(await sealed(b)){let err='';for(;;){const p=await askPass($t('이 파일의 비밀번호를 입력해 주세요.'),false,err);if(!p)return;say($t('파일을 여는 중입니다…'));await new Promise(r=>setTimeout(r,40));const x=await unseal(b,p);say('');if(x){b=x;break}err=$t('비밀번호가 맞지 않습니다.')}}
    var{scenes:A,files,newer}=await unpack(b);if(newer){no($t('더 새로운 버전에서 만든 파일입니다. 앱을 업데이트해 주세요.'));return}A=A.slice(0,200).map(cleanScene)}catch(e){console.warn('import',e);no($t('열 수 없는 파일입니다. 포켓 디오라마에서 내보낸 파일인지 확인해 주세요.'));return}
  const L=await xopen($t('가져올 씬 선택'),$t('지금 있는 씬은 그대로 두고 새로 추가합니다.'),$t('가져오기'),A,new Set(A.map(o=>o.id)),o=>o.hid,null);if(!L)return
  const H=L.filter(o=>o.hid),N=L.filter(o=>!o.hid);if(H.length&&!await unlock()){if(!N.length)return;H.length=0}
  await busy(async()=>{say($t('씬을 가져오는 중입니다…'));await new Promise(r=>setTimeout(r,40));const got=new Map(),load=async k=>{if(got.has(k))return got.get(k);const x=files.get(k);if(!x)throw Error($t('파일을 찾지 못했습니다'));const raw=await x.arrayBuffer();if(keyOf(raw)!==k.slice(2))throw Error($t('파일이 손상되었습니다'));const v=k.startsWith('i:')?new Blob([raw],{type:/^image\/(jpeg|webp|png)$/.test(x.type)?x.type:'image/jpeg'}):raw;got.set(k,v);return v}
    const used=new Set([...scenes,...vs].map(o=>o.name)),name=n=>{let v=n,k=2;while(used.has(v))v=n.slice(0,19)+` (${k++})`;used.add(v);return v},have=new Set((await rkeys('')))
    const put1=async(o,w)=>{for(const k of refs(o))if(!have.has(k)){await w(k,await load(k))}o.name=name(o.name);delete o.hid;return o};for(const o of N){await put1(o,async(k,v)=>{await rput(k,v);have.add(k)});scenes.push(o)}if(N.length){await rput('scenes',scenes)}
    for(const o of H){const m0=priv,mem=new Map();for(const k of refs(o))mem.set(k,await load(k));o.name=name(o.name);delete o.hid;priv={id:m0?.id,mem};try{await saveHidden(o)}finally{priv=m0}}
    drawScenes();toast($t('씬 {0}개를 가져왔습니다.',N.length+H.length))})
  if(H.length&&!priv&&!vview)lockV()
  page('scene');$('#tabs [data-t=sn]').click()}
// Start again from an empty stage. Values fitted to the phone stay
const PHONE=['gain','dist','inch','zoom','fade','tilt','tiltB','slpT','sleep','kv','kh','psl','persp','peye','pspd','szv']
$('#scnew').onclick=async()=>{
  if(working)return;if(dirty()||hdirty()){const a=await dlg($t('저장하지 않은 변경 사항이 있습니다. 저장할까요?'),[[$t('저장하고 새로 만들기'),'y',1],[$t('저장하지 않고 새로 만들기'),'n'],[$t('취소'),'c']]);if(a==='c')return;if(a==='y'){await saveNow();if(hdirty()){const o=(priv?vs:scenes).find(o=>o.id===openId);if(o){o.H=structuredClone(HL);priv?await saveHidden(o):await rput('scenes',scenes);hmark()}}}}
  const k=await dlg($t('새 씬의 피규어를 선택해 주세요.'),[priv?[$t('기본 피규어'),'sample',1]:[$t('현재 피규어 그대로'),'keep',1],[$t('다른 GLB 선택'),'glb'],[$t('피규어 없이'),'none'],[$t('취소'),'c']]);if(k==='c')return
  if(priv||k==='sample'){leavePriv();working=true;try{await rdel('own').catch(()=>{});await sample()}finally{working=false}}
  await blank(k==='none');if(k==='glb'){picking='own';$('#file').click()}}
async function blank(none){if(EDIT)setEdit(false);const p=Object.fromEntries(PHONE.map(k=>[k,S[k]]));Object.assign(S,fresh(),p,{space:'pop',nofig:none?'on':'off'});HL=hfresh();hsave();hmark();setF('sup','none');undo.length=0;sel=null;curScene=null;setOpen(null);save();await syncObjs();layout();await makeStand();sync();drawScenes();mark()}
let nameOk=null;function askName(v,ok){const i=$('#nmi');i.value=v;nameOk=ok;$('#nm').classList.add('on');i.focus();i.select()}
$('#scdel').onclick=()=>{if(working||!ask('#scdel',$t('삭제할까요?')))return;busy(async()=>{const id=curScene;curScene=null;if(vview){await dropHidden(id);return}if(!priv&&openId===id)setOpen(null);scenes=scenes.filter(o=>o.id!==id);await saveScenes()})}
$('#scname').onclick=()=>{const o=cur();askName(o.name,v=>busy(async()=>{o.name=v;await keep(o)}))}
$('#nmok').onclick=()=>{const v=$('#nmi').value.trim();$('#nm').classList.remove('on');$('#nmi').blur();if(v)nameOk?.(v.slice(0,24))}
$('#nmno').onclick=()=>{$('#nm').classList.remove('on');$('#nmi').blur()};$('#nmi').onkeydown=e=>{if(e.key==='Enter')$('#nmok').click()}
const sample=async()=>{const g=await loader.loadAsync('keeper.glb');mkey='sample';SP=null;setModel(g,true);await makeStand()}
async function useSup(buf){const g=await loader.parseAsync(buf,'');ownSup=g.scene}
$('#reset').onclick=async()=>{if(working)return;working=true;try{await del('own').catch(()=>{});S.yaw=0;S.nofig='off';save();await sample();sync()}finally{working=false}}

bootV()
{let n=q.has('still')&&!q.has('start');try{n||=!!sessionStorage.nost;sessionStorage.removeItem('nost')}catch{}if(!n)showStart();else MT='st',setMT('st')}
layout()
;(async()=>{
  try{const b=await store('readonly',s=>s.get('sup'));if(b){await useSup(b.slice(0));supKey=keyOf(b)}}catch{}
  try{scenes=await get('scenes')||[];if(!scenes.some(o=>o.id===openId))openId=null;drawScenes()}catch{}
  let own=null;try{own=await store('readonly',s=>s.get('own'))}catch{}
  try{if(own)await useFile(own);else await sample()}catch{await sample()}
  applyLang();if(!hclean)hmark();await syncObjs().catch(()=>{});sync();say('');window.__H=()=>({HM,HL,CS,FT,holoG,laid,hd:hdirty(),a:[turnG.rotation.y,figG.rotation.y],tr:$('#c').style.transform,disc:disc&&disc.userData.s.R,scenes:scenes.map(s=>[s.name,s.H?.sec,s.S.rb?.k,s.S.space])});window.__tvs=()=>({...TV});window.__car=()=>({HM,p:[...pend.p],q:[...pend.q],tw:pend.tw,g:[V.gx,V.gz],max:{...carMax},still:V.still,at:V.at,night:V.night,scr:V.scr&&[0,.35,1,1.8].map(u=>{const m=G.H/innerHeight,s=V.scr,c=[0,1,2].map(k=>(pend.p[k]+(pend.q[k]-pend.p[k])*u)*1000),f=450/(450-c[2]);return[(s.X0+c[0])*f/m+innerWidth/2,innerHeight/2-(s.top+c[1])*f/m]}),n:pend.n,tv:pend.tv,pull:V.pull,hold:V.hold,pick:pickBody,lean:Math.atan2(pend.q[0],-pend.q[1])/D});window.__hm=()=>{holoRest();const o=[];figure.updateMatrixWorld(true);figure.traverse(m=>{if(m.isMesh)o.push([m.name,m.material.name,m.castShadow,m.isSkinnedMesh,m.material.transparent])});const h=heights(-KU*.6,-KU*.6,KU*1.2,figY+KU*1.1,figY,32);return{KU,figY,o,rows:[...Array(32)].map((_,j)=>[...h.slice(j*32,j*32+32)].map(v=>v<-1e8?'..':String(Math.round((v-figY)/KU*99)).padStart(2)).join(' '))}};window.__gt=(n,g,a,pk)=>{for(let i=0;i<n;i++)globe.userData.tick(i/60,1/60,g||[0,-1,0],a||[0,0,0],pk||0,800,1);return[globe.userData.E,globe.userData.rest()]};window.__globe=()=>globe&&({E:globe.userData.E,rest:globe.userData.rest(),GB});window.__lang=l=>{setLang(l);applyLang()};window.__HL=o=>{Object.assign(HL,o);hsave();sync()};window.__setHolo=setHolo;window.__holoAt=v=>{holoAt-=v};requestAnimationFrame(frame);window.__objs=()=>[...objs].map(([i,e])=>[i,e.tri,e.g.visible]);window.__life=()=>+life.toFixed(2);window.__asleep=()=>asleep;window.__priv=()=>({priv:priv&&priv.id,key:!!vkey,vs:vs.map(o=>o.name),vview});window.__sleepAt=v=>{sleepAt-=v};window.__idle=v=>{idle-=v;touchAt-=v;if(face.mv)face.mv-=v};window.__M=()=>M.m;window.__faces=()=>faces.map(f=>[f.id,+f.fade.toFixed(2),+f.o.material.opacity.toFixed(2)].join(':')).join(' ');window.__k=()=>[S.size,M.cap,+figWmm.toFixed(1),+M.ft.toFixed(1),BX&&+BX.w.toFixed(1),BX&&+BX.h.toFixed(1)].join();window.__SS=()=>structuredClone(S);window.__S=(o)=>{Object.assign(S,o);save();layout()};window.__W=()=>({q:world.quaternion.toArray(),p:world.position.toArray(),pose,rs:room.scale.toArray()});window.__F=(o)=>{for(const k in o)setF(k,o[k]);return makeStand()};window.__ready=()=>!ENV[S.space]||(!!screenMesh&&land.children.filter(o=>o.userData.prop).length>=ENV[S.space].props.length)
  try{const a=scenes.find(o=>o.id===localStorage.openAfter);localStorage.removeItem('openAfter');if(a)await loadScene(a)}catch{}
  runStart()
  if(!q.has('nocam'))await startTracking()
})().catch(e=>say($t('시작하지 못했습니다: {0}',e.message||e)))
