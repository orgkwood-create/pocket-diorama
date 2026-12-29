// Round figure base. Lengths take "figure height = 1"; the top is y=0 and the thickness goes down
import * as T from 'three'
import {marble} from './stand.js'
export const RB0={k:'none',r:1,h:1,c:'',t:'',nm:'',who:'all',fl:1}
const GOLD={gold:['#e2ad4c',1],silver:['#dfe3ea',1],rose:['#e59c86',1],black:['#141416',.4]}
const GLOW={gold:'#ffb648',silver:'#eaf4ff',rose:'#ff6f91',black:'#7c8cff',blue:'#2f9bff',teal:'#1fe0c8',violet:'#9a5cff',pink:'#ff5cc0'}
const BODY={classic:'#0a0a0c',wood:'#8a6350',marble:'#ffffff',glow:'#0d0f14'}
export const discH=b=>b.k==='none'?0:(b.nm?.07:.05)*b.h
let walnut=null,flow=null,top=null
const lathe=(p,m,g,cast=true)=>{const geo=new T.LatheGeometry(p.map(a=>new T.Vector2(...a)),128),q=geo.attributes.position,u=geo.attributes.uv;for(let i=0;i<q.count;i++)u.setXY(i,q.getX(i)*1.1+.5+q.getY(i)*.6,q.getZ(i)*1.1+.5+q.getY(i)*.8);const o=new T.Mesh(geo,m);o.castShadow=cast;o.receiveShadow=true;g.add(o);return o}
const arc=(x,y,r,a,b,n=8)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return[x+Math.cos(t)*r,y+Math.sin(t)*r]})
const keep=t=>{t.userData.keep=1;return t}
function flowTex(){if(flow)return flow;const c=document.createElement('canvas');c.width=512;c.height=4;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,512,0);g.addColorStop(0,'#5a5a5a');g.addColorStop(.55,'#6e6e6e');g.addColorStop(.86,'#fff');g.addColorStop(.93,'#fff');g.addColorStop(1,'#5a5a5a');x.fillStyle=g;x.fillRect(0,0,512,4);flow=keep(new T.CanvasTexture(c));flow.wrapS=T.RepeatWrapping;flow.repeat.x=2;return flow}
function topTex(){if(top)return top;const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),g=x.createRadialGradient(256,256,0,256,256,256);g.addColorStop(0,'#000');g.addColorStop(.45,'#0b0b0b');g.addColorStop(.86,'#3c3c3c');g.addColorStop(.97,'#8a8a8a');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,512,512);x.strokeStyle='#fff';for(const[r,w,a]of[[150,1.5,.35],[205,2.5,.5]]){x.globalAlpha=a;x.lineWidth=w;x.beginPath();x.arc(256,256,r,0,7);x.stroke()}
  x.globalAlpha=.5;x.lineWidth=2;for(let i=0;i<72;i++){const a=i/72*Math.PI*2,r=i%6?222:214;x.beginPath();x.moveTo(256+Math.cos(a)*r,256+Math.sin(a)*r);x.lineTo(256+Math.cos(a)*230,256+Math.sin(a)*230);x.stroke()}
  top=keep(new T.CanvasTexture(c));top.colorSpace=T.SRGBColorSpace;return top}
export function makeDisc(b,R){
  const g=new T.Group(),h=discH(b),m=GOLD[b.t||'gold']||GOLD.gold,e=Math.min(h*.18,R*.05),lit=new T.Color(GLOW[b.t||'blue']||GLOW.blue)
  const metal=new T.MeshStandardMaterial({color:b.k!=='glow'&&GLOW[b.t]&&!GOLD[b.t]?GLOW[b.t]:m[0],metalness:m[1],roughness:.4}),col=b.c||BODY[b.k]
  const cap=(rr,o)=>lathe([[rr,0],[0,0]],new T.MeshPhysicalMaterial({color:col,roughness:.62,specularIntensity:.3,envMapIntensity:.7,...o}),g)
  let rim=R,y0=-h,y1=0 // Side that holds the name plate
  if(b.k==='classic'){
    const mt=new T.MeshPhysicalMaterial({color:col,roughness:.34,clearcoat:.5,clearcoatRoughness:.3}),s=-h*(b.nm?.32:.42),r2=R*.9
    lathe([[0,-h],[R-e,-h],[R,-h+e],...arc(R-e,s-e,e,0,90),[r2,s]],mt,g);lathe([[r2,s],...arc(r2-e,-e,e,0,90)],mt,g);cap(r2-e)
    const ring=(r,y,w)=>lathe(arc(r,y,w,-90,270,10),metal,g,false);ring(r2+.0005,s+w0(h),w0(h));ring(r2-e*.35,-e*.35,h*.035);y1=s-e*.6;y0=-h+e*.6
  }else if(b.k==='wood'){
    walnut??=(()=>{const t=new T.TextureLoader().load('env/walnut.jpg');t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return keep(t)})()
    const mt=new T.MeshPhysicalMaterial({map:walnut,color:col,roughness:.42,clearcoat:.45,clearcoatRoughness:.3}),r=h*.42
    lathe([[0,-h],...arc(R-r*.5,-h+r*.5,r*.5,-90,0),...arc(R-r,-r,r,0,90,12)],mt,g);cap(R-r,{map:walnut});if(b.t)lathe([[R*.86,.0006],[R*.875,.0012],[R*.89,.0006]],metal,g,false);y1=-r;y0=-h+r*.5
  }else if(b.k==='marble'){
    const mt=new T.MeshPhysicalMaterial({map:marble(),color:col,roughness:.2,clearcoat:.6,clearcoatRoughness:.12});lathe([[0,-h],[R-e,-h],...arc(R-e,-h+e,e,-90,0,5),...arc(R-e,-e,e,0,90,5)],mt,g);cap(R-e,{map:marble(),roughness:.5})
    const a=-h*.3;if(!b.nm)lathe([[R,a-h*.09],[R+.0035,a-h*.075],[R+.0035,a+h*.075],[R,a+h*.09]],metal,g,false);else{lathe([[R,-h*.17],[R+.003,-h*.15],[R+.003,-h*.1],[R,-h*.08]],metal,g,false)}y1=-h*.2;y0=-h+e
  }else{
    const mt=new T.MeshPhysicalMaterial({color:col,roughness:.3,metalness:.3,clearcoat:.6}),q=h*.2
    lathe([[0,-h],[R-e,-h],...arc(R-e,-h+e,e,-90,0,5),[R,-q*1.5],[R*.985,-q*1.5]],mt,g);lathe([[R*.985,-q*.5],[R*.985,-e*.3],[R*.975,0]],mt,g);cap(R*.975,{specularIntensity:.06,roughness:.8,envMapIntensity:.4})
    const band=new T.CylinderGeometry(R*.99,R*.99,q,128,1,true),bm=new T.MeshBasicMaterial({map:flowTex(),color:lit.clone().multiplyScalar(2.6),toneMapped:false,fog:false,side:T.DoubleSide}),o=new T.Mesh(band,bm);o.position.y=-q;g.add(o)
    const tm=new T.MeshBasicMaterial({map:topTex(),color:lit.clone().multiplyScalar(1.1),transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}),p=new T.Mesh(new T.CircleGeometry(R*.985,96).rotateX(-Math.PI/2),tm);p.position.y=.0015;p.renderOrder=1;g.add(p)
    // A thin light on the lower rim as well
    const l2=new T.Mesh(new T.CylinderGeometry(R+.0008,R+.0008,h*.05,128,1,true),new T.MeshBasicMaterial({color:lit.clone().multiplyScalar(.9),toneMapped:false,fog:false}));l2.position.y=-h*.93;g.add(l2);y1=-q*1.6;y0=-h*.88
    g.userData.tick=t=>{const f=flowTex();f.offset.x=-t*.16*b.fl;const k=1+.12*Math.sin(t*1.7);bm.color.copy(lit).multiplyScalar(2.6*k);tm.color.copy(lit).multiplyScalar(1.1*(.85+.25*Math.sin(t*1.1)))}
  }
  if(b.nm){ // Name plate bent onto the front side
    const H=(y1-y0)*.82,c=document.createElement('canvas'),x=c.getContext('2d'),fs=92,F=`600 ${fs}px system-ui,sans-serif`;x.font=F;const tw=x.measureText(b.nm).width,asp=Math.min((tw+90)/128,R*2.1/H);c.height=128;c.width=Math.max(64,Math.round(asp*128))
    const glow=b.k==='glow',dark=glow||b.t==='black';x.fillStyle=glow?'#05070b':dark?'#141416':'#'+new T.Color(m[0]).getHexString();x.fillRect(0,0,c.width,128);x.font=F;x.textAlign='center';x.textBaseline='middle';const ink=glow?'#'+lit.getHexString():dark?'#e8cf9a':'#2a1c08';x.strokeStyle=ink;x.globalAlpha=.6;x.lineWidth=3;x.strokeRect(7,7,c.width-14,114);x.globalAlpha=1
    if(!dark){x.fillStyle='#ffffff90';x.fillText(b.nm,c.width/2,70,c.width-50)}x.fillStyle=ink;x.fillText(b.nm,c.width/2,67,c.width-50)
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const r=rim+.0045,a=H*asp/r,geo=new T.CylinderGeometry(r,r,H,24,1,true,-a/2,a)
    const pm=glow?new T.MeshBasicMaterial({map:t,fog:false,toneMapped:false}):new T.MeshStandardMaterial({map:t,metalness:dark?.2:.45,roughness:.35}),o=new T.Mesh(geo,pm);o.position.y=(y0+y1)/2;o.receiveShadow=true;g.add(o)}
  return g}
const w0=h=>h*.06
