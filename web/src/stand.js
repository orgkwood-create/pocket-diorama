// Stands to put or seat the figure on. All lengths take "figure height = 1"
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export const STANDS={pot:'화분',plinth:'대리석 받침대',crate:'나무 상자',stool:'스툴',chair:'의자',barrel:'나무통',rock:'바위',wall:'돌담',swall:'해바라기 돌담',bench:'ㄷ자 벤치',own:'내 오브젝트'}
const FILE={pot:'planter_pot_clay',crate:'wooden_crate_02',stool:'wooden_stool_02',chair:'painted_wooden_chair_02',barrel:'wine_barrel_01',rock:'rock_09'}
// Guess from the shape alone whether the model is seated, where its hips are and how wide its base is
export function measure(root,box,skinned){
  const H=box.max.y-box.min.y,cx=(box.max.x+box.min.x)/2,cz=(box.max.z+box.min.z)/2,P=[];
  if(!skinned)root.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position,st=Math.max(1,Math.floor(a.count/60000)),v=new T.Vector3(),nn=o.geometry.attributes.normal,nm=new T.Matrix3().getNormalMatrix(o.matrixWorld),u=new T.Vector3();for(let i=0;i<a.count;i+=st){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);P.push([(v.x-cx)/H,(v.y-box.min.y)/H,(v.z-cz)/H,nn?u.fromBufferAttribute(nn,i).applyMatrix3(nm).normalize().y:0])}})
  const out={H,w:(box.max.x-box.min.x)/H,d:(box.max.z-box.min.z)/H,sit:false,hip:0,hx:0,hz:0,bw:.3,bd:.2,leg:0}
  if(!P.length)return out
  const span=f=>{const s=f.slice().sort((a,b)=>a-b);return s.length?[s[Math.floor(s.length*.02)],s[Math.floor(s.length*.98)]]:[0,0]}
  const feet=P.filter(p=>p[1]<.06),fz=span(feet.map(p=>p[2])),fx=span(feet.map(p=>p[0]));out.bw=fx[1]-fx[0];out.bd=fz[1]-fz[0];out.hx=(fx[0]+fx[1])/2;out.hz=(fz[0]+fz[1])/2
  // Start at the head and track the center down the body, so a pot or bag beside it does not pull it away
  const mean=(a,i)=>a.reduce((s,p)=>s+p[i],0)/a.length,head=P.filter(p=>p[1]>.8);let bx=head.length?mean(head,0):0,bz=head.length?mean(head,2):0;const path=[]
  for(let y=.74;y>.12;y-=.03){const c=P.filter(p=>Math.abs(p[1]-y)<.03&&Math.hypot(p[0]-bx,p[2]-bz)<.17);if(c.length>8){bx+=(mean(c,0)-bx)*.6;bz+=(mean(c,2)-bz)*.6}path.push([y,bx,bz])}
  const at=y=>path.reduce((a,b)=>Math.abs(b[0]-y)<Math.abs(a[0]-y)?b:a)
  // The underside of the hips is the height just below the body with the most downward faces. Folded feet do not confuse it
  let best=null;const T0=at(.55);for(let y=.12;y<.6;y+=.02){const c=at(Math.min(.56,y+.12)),n=P.filter(p=>p[3]<-.55&&Math.abs(p[1]-y)<.03&&Math.hypot(p[0]-c[1],p[2]-c[2])<.2);if(!best||n.length>best.n.length*1.05)best={y,n,c}}
  let hip=0,c=T0;if(best&&best.n.length>12){hip=best.n.map(p=>p[1]).sort((a,b)=>a-b)[Math.floor(best.n.length*.3)];c=best.c}
  const near=(p,d)=>Math.hypot(p[0]-c[1],p[2]-c[2])<d,th=P.filter(p=>p[1]>hip&&p[1]<hip+.14&&near(p,.5)),reach=Math.max(...th.map(p=>Math.hypot(p[0]-c[1],p[2]-c[2])),0),fwd=th.length?span(th.map(p=>p[2]))[1]-c[2]:0
  const tr=P.filter(p=>p[1]>.52&&p[1]<.64&&near(p,.2)),ts=span(tr.map(p=>p[2])),deep=ts[1]-ts[0]
  out.guess={hip:.32,hx:T0[1],hz:T0[2]}
  if(hip>.1&&hip<.62&&fwd>.2&&fwd>deep*.75&&reach>.2){out.sit=true;out.hip=hip;out.hx=c[1];out.hz=c[2]
    const u=P.filter(p=>p[1]>hip-.02&&p[1]<hip+.07&&Math.abs(p[2]-c[2])<.22&&Math.abs(p[0]-c[1])<.3),x=span(u.map(p=>p[0])),z=span(u.map(p=>p[2]));out.bw=Math.max(.24,x[1]-x[0]);out.bd=z[1]-z[0]
    const l=P.filter(p=>p[1]>hip*.25&&p[1]<hip*.7&&Math.abs(p[0]-c[1])<.42).map(p=>p[2]);out.leg=l.length?span(l)[0]:c[2]+.2}
  // Width including props at hip height
  const h=out.sit?hip:.32,sw=span(P.filter(p=>p[1]>h-.05&&p[1]<h+.1).map(p=>p[0]));out.sx0=sw[0];out.sx1=sw[1]
  return out}
const px=new T.TextureLoader(),tx=(n,u,v,srgb=true)=>{const t=px.load('env/'+n+'.jpg');if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(u,v);t.anisotropy=8;return t}
const mk=(n,u,v,o={},nor)=>new T.MeshStandardMaterial({map:tx(n,u,v),roughness:.8,...(nor?{normalMap:tx(n+'_n',u,v,false)}:{}),...o})
const put=(g,geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o}
const SKIN={wood:(u,v)=>mk('oak',u,v,{color:'#d9a878',roughness:.55}),walnut:(u,v)=>mk('walnut',u,v,{color:'#8a6350',roughness:.5}),concrete:(u,v)=>mk('concrete',u,v,{roughness:.9},1),white:()=>new T.MeshStandardMaterial({color:'#f1efea',roughness:.45})}
/* Returns: group (floor is y=0), top (contact height), front/back (seat edges), w */
let mb;export const marble=()=>mb??=(()=>{ // Veins of white marble
  const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),d=x.createImageData(512,512),h=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5;return s-Math.floor(s)},n=(a,b)=>{const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,f=u*u*(3-2*u),g=v*v*(3-2*v);return(h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g},f=(a,b)=>n(a,b)*.5+n(a*2.1,b*2.1)*.27+n(a*4.3,b*4.3)*.15+n(a*9,b*9)*.08
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){const u=i/90,v=j/90,w=f(u,v),k=Math.pow(1-Math.abs(Math.sin((u*.8+v*1.1+w*5.5)*1.3)),9)*.5+Math.pow(1-Math.abs(Math.sin((u*1.5-v*.6+w*7)*1.1)),16)*.35,b=242-w*20-k*95,q=(j*512+i)*4;d.data[q]=b;d.data[q+1]=b-1;d.data[q+2]=b-3;d.data[q+3]=255}
  x.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.userData.keep=1;return t})()
// A stone wall like in a picture: bricks laid one by one, with ragged ends
function wash(seed,edge){let s=seed;const R=()=>(s=s*16807%2147483647)/2147483647,c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,256,256)
  for(let i=0;i<46;i++){const a=R()*256,b=R()*256,r=18+R()*70,g=x.createRadialGradient(a,b,r*.2,a,b,r),k=R();const col=k<.45?'120,104,84':k<.7?'150,120,80':k<.85?'96,100,104':'255,255,255';g.addColorStop(0,`rgba(${col},${.05+R()*.14})`);g.addColorStop(.86,`rgba(${col},${.07+R()*.14})`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.fillRect(0,0,256,256)}
  for(let i=0;i<900;i++){x.fillStyle=R()<.5?'rgba(90,76,60,.10)':'rgba(255,255,255,.16)';x.fillRect(R()*256,R()*256,1+R()*3,1+R()*2)}
  if(edge){for(const[a,b,w,h]of[[0,0,256,1],[0,1,256,1],[0,0,1,256],[1,0,1,256]]){}x.strokeStyle='rgba(84,66,48,.42)';x.lineWidth=7;x.strokeRect(1,1,254,254);x.strokeStyle='rgba(84,66,48,.18)';x.lineWidth=20;x.strokeRect(3,3,250,250)}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function sunWall(g,R,m,F,sit,lift){
  let s=11;const r=(a,b)=>{s=s*16807%2147483647;return a+(b-a)*s/2147483647},h=lift||.42*F.sh,cap=.055,d=.34,w=Math.max(1.35,sit?m.sx1-m.sx0+.34:0)*F.ssz,rows=Math.max(3,Math.round((h-cap)/.088)),rh=(h-cap)/rows
  const mats=[3,8,21].map(k=>new T.MeshStandardMaterial({map:wash(k*971+5,1),roughness:.95})),cols=['#b9ada0','#a59a90','#cbbda4','#8f8984','#b89f7c','#d8cbb4','#9c9a98','#a98d68'],geo=new RoundedBoxGeometry(1,1,1,2,.07),list=[[],[],[]]
  for(let i=0;i<rows;i++){const in0=r(0,.10)+(i===rows-1?0:r(0,.05)),in1=r(0,.12);let x=-w/2+in0+(i%2?-.05:0);const end=w/2-in1;while(x<end-.04){const bw=Math.min(r(.13,.25),end-x);if(!(x<-w/2+.16&&i>0&&r(0,1)<.2))list[Math.floor(r(0,3))].push([x+bw/2,rh*(i+.5),r(-.008,.01),bw-.009,rh-.009,d+r(-.012,.012),cols[Math.floor(r(0,8))]]);x+=bw}}
  const o=new T.Object3D(),c=new T.Color();list.forEach((L,k)=>{if(!L.length)return;const im=new T.InstancedMesh(geo,mats[k],L.length);L.forEach(([x,y,z,a,b,e,q],i)=>{o.position.set(x,y,z);o.scale.set(a,b,e);o.rotation.set(0,0,r(-.008,.008));o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.set(q))});im.castShadow=im.receiveShadow=true;im.frustumCulled=false;g.add(im)})
  put(g,new T.BoxGeometry(w-.62,h-cap-.01,d-.05),new T.MeshStandardMaterial({color:'#8d8172',roughness:1}),0,(h-cap)/2,0)
  const cm=new T.MeshStandardMaterial({map:wash(77,1),color:'#efe6d3',roughness:.9});let x=-w/2-.03;while(x<w/2+.02){const L=Math.min(r(.3,.5),w/2+.03-x);if(L<.08)break;const b=put(g,geo,cm,x+L/2,h-cap/2+r(-.002,.002),.012);b.scale.set(L-.006,cap,d+.07);x+=L}
  const pl=new T.InstancedMesh(new T.CircleGeometry(.016,7).scale(1,.62,1).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:'#fff',roughness:.8,side:T.DoubleSide}),64);for(let i=0;i<64;i++){const up=i<14;o.position.set(r(-w*.55,w*.55),up?h+.003+r(0,.002):.004+r(0,.004),up?r(-d*.4,d*.5):r(d*.45,d*1.3));o.rotation.set(r(-.25,.25),r(0,6),r(-.25,.25));o.scale.setScalar(r(.7,1.5));o.updateMatrix();pl.setMatrixAt(i,o.matrix);pl.setColorAt(i,c.set(['#f4c02c','#ffd75a','#e9a81e'][i%3]))}pl.receiveShadow=true;pl.frustumCulled=false;g.add(pl)
  R.top=h;R.w=w;R.d=d+.07;R.cz=sit?Math.min(m.hz+.17,Math.max(m.hz+.07,m.leg-.02))-R.d/2:0;if(sit)R.cx=(m.sx0+m.sx1)/2}
export async function build(kind,m,F,sit,load,own){
  const g=new T.Group(),R={group:g,top:0,cz:0,w:0},lift=sit?m.hip*F.sh:0
  if(kind==='bench'){
    const w=Math.max(m.bw*1.9,.55,sit?m.sx1-m.sx0+.1:0)*F.ssz*F.bw,t=.045*F.bt,inside=sit&&F.bk!=='legs'&&m.leg<m.hz+.09,h=lift?lift+(inside?t:0):.42*F.sh,front=sit?Math.min(m.hz+.2,Math.max(m.hz+.09,m.leg-.015)):.17,d=(sit?Math.max(.24,front-(m.hz-.17)):.34)*F.bd
    const S=SKIN[F.bm]||SKIN.wood,b=(x,y,z,X,Y,Z)=>put(g,new RoundedBoxGeometry(x,y,z,3,Math.min(t,x,y,z)*.12),S(Math.max(x,z)*1.6,Math.max(y,Math.min(x,z))*1.6),X,Y,Z)
    b(w,t,d,0,h-t/2,0)
    if(F.bk==='legs'){for(const s of[-1,1])b(t,h-t,d,s*(w/2-t/2),(h-t)/2,0)}
    else{b(w,h-2*t,t,0,h/2,-d/2+t/2);b(w,t,d,0,t/2,0)}
    R.top=h;R.w=w;R.cz=sit?front-d/2:0;if(sit)R.cx=(m.sx0+m.sx1)/2;R.d=d;return R}
  if(kind==='plinth'){
    const s=Math.max(m.bw,m.bd,.26)*1.22*F.ssz,h=lift||.55*F.sh,mm=new T.MeshStandardMaterial({map:marble(),roughness:.22}),mt=()=>mm,b=(k,y0,y1)=>put(g,new RoundedBoxGeometry(s*k,(y1-y0)*h,s*k,3,s*.012),mt(),0,(y0+y1)/2*h,0)
    b(1.16,0,.1);b(1.06,.1,.15);b(.92,.15,.87);b(1.04,.87,.92);b(1.12,.92,1);R.top=h;R.w=s*1.16;R.d=s*1.16;return R}
  if(kind==='wall'){
    const h=lift||.4*F.sh,w=Math.max(1.9,sit?m.sx1-m.sx0+.5:0)*F.ssz,d=.34;const cap=.05
    put(g,new RoundedBoxGeometry(w,h-cap,d,2,.012),mk('stone',w*1.3,h*1.3,{roughness:.95},1),0,(h-cap)/2,0);put(g,new RoundedBoxGeometry(w+.04,cap,d+.05,3,.014),mk('concrete',w*1.2,.3,{color:'#d8ccb8',roughness:.9},1),0,h-cap/2,0)
    R.top=h;R.w=w;R.d=d+.05;R.cz=sit?Math.min(m.hz+.17,Math.max(m.hz+.07,m.leg-.02))-R.d/2:0;return R}
  if(kind==='swall'){sunWall(g,R,m,F,sit,lift);return R}
  const src=kind==='own'?own:await load(FILE[kind]);if(!src)return null
  const o=src.clone(),wrap=new T.Group();wrap.add(o);wrap.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o),sz=b.getSize(new T.Vector3());o.position.sub(new T.Vector3((b.max.x+b.min.x)/2,b.min.y,(b.max.z+b.min.z)/2));wrap.updateMatrixWorld(true)
  o.traverse(x=>{if(x.isMesh){x.castShadow=x.receiveShadow=true;x.userData.keep=1}})
  let top=sz.y;const rc=new T.Raycaster(),hit=(x,z)=>{rc.set(new T.Vector3(x,sz.y*2,z),new T.Vector3(0,-1,0));const h=rc.intersectObject(wrap,true)[0];return h?h.point.y:null}
  if(kind==='pot'){
    // The opening matches the base of the bust, and the soil ends a little below the rim
    const D=Math.max(m.bw,m.bd*1.1,.2)*1.16*F.ssz,k=D/(Math.min(sz.x,sz.z)*.84);wrap.scale.set(k,k*F.sh,k);g.add(wrap);const ht=sz.y*k*F.sh,rr=Math.min(sz.x,sz.z)*k*.445
    const soil=new T.CircleGeometry(rr,48,0,Math.PI*2).rotateX(-Math.PI/2),p=soil.attributes.position;for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i))/rr;p.setY(i,(1-r*r)*.018)}soil.computeVertexNormals()
    put(g,soil,mk('soil',1.2,1.2,{roughness:1},1),0,ht*.9,0);R.top=ht*.9;R.w=sz.x*k;R.d=R.w;R.sink=.045;return R}
  const hs=[hit(0,0),hit(0,sz.z*.12),hit(sz.x*.12,0),hit(-sz.x*.12,0)].filter(v=>v!==null).sort((a,b)=>a-b);if(hs.length)top=hs[Math.floor((hs.length-1)/2)]
  const k=sit?lift/top:Math.max(Math.max(m.bw,.2)*1.25/sz.x,Math.max(m.bd,.14)*1.15/sz.z)*F.ssz,kk=sit?F.ssz:1
  wrap.scale.set(k*kk,sit?k:k*F.sh,k*kk);g.add(wrap);R.top=top*(sit?k:k*F.sh);R.w=sz.x*k*kk;R.d=sz.z*k*kk
  if(sit)R.cz=kind==='chair'?m.hz+.02:Math.min(m.hz+.2,Math.max(m.hz+.07,m.leg-.02))-R.d/2
  if(sit&&R.cz>m.hz+.04&&kind!=='chair')R.cz=m.hz+.04
  return R}
