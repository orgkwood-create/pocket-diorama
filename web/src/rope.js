// Keyring straps. The shape bends along 13 nodes. Lengths are mm, u is the unit of thickness
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const ROPES={chain:'체인',leather:'가죽끈',cord:'매듭끈',thread:'실'}
export const SEG=12
// Properties of each strap. rho air drag, cv, ks how straight and how strongly it stays when slack, sd extra damping when slack, ten straightening force when taut, tk untwisting force, el stretch (relative to strap length), g gravity on a taut strap
const KIND={chain:{rho:1.6,cv:.55,ks:.25,sd:7,ten:.015,g:.45,tk:5,td:.5,el:0},leather:{g:.1,rho:9,cv:.975,ks:.6,sd:16,ten:.3,tk:13,td:1.1,el:0},cord:{g:.25,rho:5,cv:.86,ks:.35,sd:11,ten:.06,tk:4,td:.5,el:.12},thread:{g:.2,rho:5,cv:.6,ks:.2,sd:9,ten:.05,tk:1.6,td:.4,el:0}}
// Material that bends a straight shape along the strap's curve
const bent=(mat,U)=>{mat.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=`uniform vec3 rn[${SEG+1}];uniform vec4 rq[${SEG+1}];uniform float rl,rt;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}vec3 tw(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s);}
`+s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
float rf=clamp(-position.y/rl,0.,1.)*${SEG}.;int ri=int(min(floor(rf),${SEG-1}.));float rk=rf-float(ri);vec4 rQ=normalize(mix(rq[ri],rq[ri+1],rk));objectNormal=qr(rQ,tw(objectNormal,rt*rf/${SEG}.));`).replace('#include <begin_vertex>',`vec3 r0=rn[max(ri-1,0)],r1=rn[ri],r2=rn[ri+1],r3=rn[min(ri+2,${SEG})];
vec3 transformed=.5*(2.*r1+(r2-r0)*rk+(2.*r0-5.*r1+4.*r2-r3)*rk*rk+(3.*r1-r0-3.*r2+r3)*rk*rk*rk)+qr(rQ,tw(vec3(position.x,0.,position.z),rt*rf/${SEG}.));`)};mat.customProgramCacheKey=()=>'rope';return mat}
export function makeRope(kind,len,u){
  const g=new T.Group(),metal=new T.MeshStandardMaterial({color:'#dfe2e8',metalness:1,roughness:.22}),P=Array.from({length:SEG+1},(_,i)=>new T.Vector3(0,-len*i/SEG,0)),Q=P.map(()=>new T.Quaternion()),Q4=P.map(()=>new T.Vector4(0,0,0,1))
  const U={rn:{value:P},rq:{value:Q4},rl:{value:len},rt:{value:0}},add=(geo,m)=>{const o=new T.Mesh(geo,bent(m,U));o.frustumCulled=false;g.add(o);return o},std=(c,r)=>new T.MeshStandardMaterial({color:c,roughness:r})
  let im=null,n=0;const LL=len-u*3 // The lowest u*3 is left for the ring
  if(kind==='chain'){
    const lh=u*2.7,pitch=lh*.74,r=u*.72,pts=[];n=Math.max(3,Math.round(LL/pitch));for(let i=0;i<28;i++){const a=i/28*Math.PI*2;pts.push(new T.Vector3(Math.cos(a)*r,Math.sin(a)*r+Math.sign(Math.sin(a))*(lh/2-r-u*.2),0))}
    im=new T.InstancedMesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),n>40?24:36,u*.21,n>40?6:8,true),metal,n);im.castShadow=true;im.frustumCulled=false;g.add(im)
  }else if(kind==='thread')add(new T.CylinderGeometry(u*.11,u*.11,len-u*.8,8,48).translate(0,-(len-u*.8)/2,0),std('#e9e4da',.7))
  else if(kind==='leather'){add(new T.BoxGeometry(u*1.9,LL,u*.42,2,48,1).translate(0,-LL/2,0),std('#7a4526',.62));const m=Math.min(90,Math.round((len-u*4)/(u*.95))),S=[];for(const s of[-1,1])for(const f of[-1,1])for(let i=0;i<m;i++)S.push(new T.BoxGeometry(u*.13,Math.min(u*.5,(len-u*3.4)/m*.55),u*.08).translate(s*u*.72,-(i+.8)*(len-u*3.4)/m,f*u*.22));add(mergeGeometries(S),std('#e8cfa4',.8));for(const s of S)s.dispose()
    add(new T.CylinderGeometry(u*.42,u*.42,u*.62,20).rotateX(Math.PI/2).translate(0,-(len-u*4.4),0),new T.MeshStandardMaterial({color:'#dfe2e8',metalness:1,roughness:.22}))}
  else{const wv=Math.min(LL/u*1.5,150);for(const[k,c]of[[0,'#c23b3b'],[1,'#f0d9a8']]){const p=[],m=Math.max(60,Math.round(wv*1.4));for(let i=0;i<=m;i++){const a=i/m*wv+k*Math.PI;p.push(new T.Vector3(Math.cos(a)*u*.34,-i/m*LL,Math.sin(a)*u*.34))}add(new T.TubeGeometry(new T.CatmullRomCurve3(p),Math.min(420,m*3),u*.36,7),std(c,.75))}add(new T.SphereGeometry(u*.95,18,14).translate(0,-LL+u*.2,0),std('#c23b3b',.75))}
  // The lower ring follows the strap, the screw eye follows the body
  const ring=new T.Group(),eye=new T.Group(),put=(G,geo,y,ry)=>{const o=new T.Mesh(geo,metal);o.position.y=y;o.rotation.y=ry;o.castShadow=true;G.add(o)};if(kind!=='thread')put(ring,new T.TorusGeometry(u*1.25,u*.2,10,32),u*1.55,.5)
  put(eye,new T.TorusGeometry(u*.55,u*.17,8,20),u*.25,Math.PI/2+.5);put(eye,new T.CylinderGeometry(u*.3,u*.42,u*.42,16),-u*.42,0);g.add(ring,eye)
  const Y=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),q=new T.Quaternion(),q2=new T.Quaternion(),M=new T.Matrix4(),one=new T.Vector3(1,1,1)
  // N: node positions (m, from the anchor), tw: rotation of the body, B: direction of the body
  g.userData.bend=(N,tw,B)=>{for(let i=0;i<=SEG;i++)P[i].fromArray(N[i]).multiplyScalar(1000);c.copy(Y);for(let i=0;i<=SEG;i++){a.copy(P[Math.max(0,i-1)]).sub(P[Math.min(SEG,i+1)]);if(a.lengthSq()<1e-8)a.copy(c);a.normalize();q.setFromUnitVectors(c,a);if(i)Q[i].copy(q).multiply(Q[i-1]).normalize();else Q[0].copy(q);c.copy(a);Q4[i].copy(Q[i])}U.rt.value=tw
    if(im){for(let i=0;i<n;i++){const f=(i+.5)/n*LL/len*SEG,j=Math.min(SEG-1,f|0),k=f-j;a.lerpVectors(P[j],P[j+1],k);q.copy(Q[j]).slerp(Q[j+1],k).multiply(q2.setFromAxisAngle(Y,(i%2?Math.PI/2:0)+tw*f/SEG));im.setMatrixAt(i,M.compose(a,q,one))}im.instanceMatrix.needsUpdate=true}
    ring.position.copy(P[SEG]);ring.quaternion.copy(Q[SEG]).slerp(B,.35).multiply(q2.setFromAxisAngle(Y,tw));eye.position.copy(P[SEG]);eye.quaternion.copy(B).multiply(q2)}
  return g}
// What the strap hangs from: a metal ring around the camera hole, or a small screw ring. The origin is where the strap starts, the lowest point of the ring
export function makeAnchor(kind,r,u){
  const g=new T.Group(),m=new T.MeshStandardMaterial({color:'#dfe2e8',metalness:1,roughness:.2}),R=new T.Group(),t=Math.max(.32,r*(kind==='cam'?.14:.2)),put=(geo,G,x,y,z)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);G.add(o);return o};R.position.y=r;g.add(R)
  put(new T.TorusGeometry(r,t,16,64),R,0,0,0);if(kind==='cam')put(new T.TorusGeometry(r*.84,t*.35,10,56),R,0,0,t*.6);else put(new T.SphereGeometry(t*1.25,18,14),R,0,r,0)
  const l=put(new T.TorusGeometry(Math.max(u*.62,t*1.5),Math.max(u*.18,t*.42),10,28),R,0,-r,0);l.rotation.y=Math.PI/2
  let a=0;g.userData.lean=n=>{a+=(Math.atan2(n[0],-n[1])*.3-a)*.2;R.rotation.z=Math.max(-.35,Math.min(.35,a));l.rotation.x=a};return g}
/* A body hanging from a strap. p is the ring, q the center of mass. Lengths in m, accelerations in m/s². +y is up and the anchor is the origin.
   The body is much heavier, so it is solved first and the light strap nodes follow between the anchor and the ring. The strap can only pull, not push */
const len3=v=>Math.hypot(v[0],v[1],v[2])||1e-9
export class Pend{
  constructor(){this.reset()}
  reset(){this.p=[0,-.06,0];this.q=[0,-.12,0];this.v=[0,0,0];this.w=[0,0,0];this.tw=0;this.tv=0;this.n=null;this.wy=null}
  // Hits the point u away from the ring (0 ring, 1 center of mass, 2 toes) with J. off: how far to the side, -1 to 1
  hit(u,off,J){const a=1-u;for(let k=0;k<3;k++){this.v[k]+=J[k]*a*2;this.w[k]+=J[k]*u*1.25}this.tv+=-J[2]*off*48+J[0]*26}
  pluck(i,J){for(let j=1;j<SEG;j++){const f=Math.max(0,1-Math.abs(j-i)/3);for(let k=0;k<3;k++)this.nv[j][k]+=J[k]*f}for(let k=0;k<3;k++)this.v[k]+=J[k]*.12*i/SEG}
  step(a,wy,dt,L1,L2,o){
    const K=KIND[o.kind]||KIND.chain,n=Math.min(40,Math.max(1,Math.ceil(dt/.004))),h=dt/n*o.spd,da=Math.exp(-h*o.damp),P=this,G=[-a[0]*o.gain,-a[1],-a[2]*o.gain]
    if(!P.n||Math.abs(P.L-L1)>1e-6){if(!P.n||P.L){const d=len3(P.p),f=L1/d,e=P.p.map(x=>x*f-x);for(let k=0;k<3;k++){P.p[k]+=e[k];P.q[k]+=e[k]}}P.L=L1;P.n=Array.from({length:SEG+1},(_,i)=>P.p.map(x=>x*i/SEG));P.nv=P.n.map(()=>[0,0,0])}
    if(!o.mute)P.tv-=(wy-(P.wy??wy))*1.6;P.wy=wy
    const H=o.hold,hi=H?H.i:0,A=H?[H.x,H.y,H.z]:[0,0,0];if(H){const d=len3(A),m=L1*hi/SEG;if(d>m)for(let k=0;k<3;k++)A[k]*=m/d}
    const L=L1*(1-hi/SEG),e=K.el*o.el*L,soft=e>L*.012,w2=soft?9.81/e:0,L0=L-e,Lm=soft?L*1.6:L,X=P.n
    for(let i=0;i<n;i++){const p0=[...P.p],q0=[...P.q]
      if(soft){const r=[0,1,2].map(k=>P.p[k]-A[k]),d=len3(r);if(d>L0){const vr=(P.v[0]*r[0]+P.v[1]*r[1]+P.v[2]*r[2])/d,f=Math.max(0,5*w2*(d-L0)+1.3*Math.sqrt(w2)*vr);for(let k=0;k<3;k++)P.v[k]-=r[k]/d*f*h}}
      if(o.pull){const u=o.pull.u,t=[o.pull.x,o.pull.y,o.pull.z],s=o.pull.s,W=u<.3?P.v:P.w;for(let k=0;k<3;k++){const r=P.p[k]+(P.q[k]-P.p[k])*u,v=P.v[k]+(P.w[k]-P.v[k])*u;W[k]+=s*Math.max(-500,Math.min(500,(t[k]-r)*(k===2?900:1900)-v*(k===2?36:52)))*h} // Pull of the finger
        const b=[0,L2,0];for(let k=0;k<3;k++)P.v[k]+=s*((b[k]-(P.p[k]-P.q[k]))*900-(P.v[k]-P.w[k])*14)*h} // Does not flip over while held
      for(let k=0;k<3;k++){P.v[k]=(P.v[k]+G[k]*h)*da;P.w[k]=(P.w[k]+G[k]*h)*da;P.p[k]+=P.v[k]*h;P.q[k]+=P.w[k]*h}
      const tie=()=>{const r=[0,1,2].map(k=>P.p[k]-A[k]),d=len3(r);if(d>Lm)for(let k=0;k<3;k++)P.p[k]=A[k]+r[k]*Lm/d}
      for(let j=0;j<6;j++){tie();const r=[0,1,2].map(k=>P.q[k]-P.p[k]),d=len3(r),f=(d-L2)/d;for(let k=0;k<3;k++){P.p[k]+=r[k]*f*.8;P.q[k]-=r[k]*f*.2}}tie()
      for(let k=0;k<3;k++){P.v[k]=(P.p[k]-p0[k])/h;P.w[k]=(P.q[k]-q0[k])/h}
      if(!o.turn){P.tv+=(-P.tw*K.tk-P.tv*K.td*o.damp+P.v[0]*1.4)*h;P.tw+=P.tv*h}
      // Strap nodes
      const du=H?len3(A):0,dl=len3([0,1,2].map(k=>P.p[k]-A[k])),lu=H?Math.min(L1/SEG,du/hi):0,ll=Math.min(L1/SEG*(soft?1.6:1),dl>L*.985?dl/(SEG-hi):L/(SEG-hi)),t=Math.max(0,Math.min(1,(dl/L-.9)/.1)),tau=K.ten*t,gr=1-(1-K.g)*t,dr=Math.exp(-h*(K.rho+K.sd*(1-t))),x0=X.map(x=>[...x])
      for(let j=1;j<SEG;j++)for(let k=0;k<3;k++){P.nv[j][k]=(P.nv[j][k]+G[k]*gr*h)*dr;X[j][k]+=P.nv[j][k]*h}
      for(let k=0;k<3;k++){X[0][k]=0;X[SEG][k]=P.p[k];if(H)X[hi][k]=A[k]}
      if(t>=1)for(let j=1;j<SEG;j++)if(!(H&&j<=hi)){const f=(j-hi)/(SEG-hi);for(let k=0;k<3;k++)X[j][k]+=(A[k]+(P.p[k]-A[k])*f-X[j][k])*.01}
      const fix=j=>j===0||j===SEG||H&&j===hi
      // When slack, stiffness is a smallest allowed distance between every second node. It bows the strap without shortening it, so it never fights the fixed length
      if(t<1)for(let j=1;j<SEG;j++)X[j][2]-=2e-5*Math.sin(j/SEG*Math.PI) // A perfectly straight strap would not know which way to bend
      const bow=K.ks*(1-t);let mv=null
      for(let m=0;m<12;m++){if(tau)for(let j=1;j<SEG;j++)if(!fix(j))for(let k=0;k<3;k++)X[j][k]+=tau*((X[j-1][k]+X[j+1][k])/2-X[j][k])
        if(bow>.01)for(const w of[2,4])for(let y=0;y<=SEG-w;y++){const j=m%2?SEG-w-y:y,B=X[j],C=X[j+w],r=[C[0]-B[0],C[1]-B[1],C[2]-B[2]],d=len3(r),q=(H&&j<hi?lu:ll)*w*(w===2?K.cv:K.cv**3.2);if(d>=q)continue;const fa=fix(j),fb=fix(j+w);if(fa&&fb)continue;const f=(d-q)/d*bow*.5,wa=fa?0:fb?1:.5;for(let k=0;k<3;k++){B[k]+=r[k]*f*wa;C[k]-=r[k]*f*(1-wa)}}
        for(let y=0;y<SEG;y++){const j=m%2?SEG-1-y:y,B=X[j],C=X[j+1],r=[C[0]-B[0],C[1]-B[1],C[2]-B[2]],d=len3(r),f=(d-(H&&j<hi?lu:ll))/d,fa=fix(j),fb=fix(j+1);if(fa&&fb)continue;const wa=fa?0:fb?1:.5;for(let k=0;k<3;k++){B[k]+=r[k]*f*wa;C[k]-=r[k]*f*(1-wa)}}}
      // Moves a slack strap to the back so it does not go through the head
      if(t<1&&o.r){const ax=[0,1,2].map(k=>(P.q[k]-P.p[k])/L2);for(let j=1;j<SEG;j++){if(fix(j))continue;const r=[0,1,2].map(k=>X[j][k]-P.p[k]),s=r[0]*ax[0]+r[1]*ax[1]+r[2]*ax[2];if(s<=0||s>L2*2)continue;const e=[0,1,2].map(k=>r[k]-ax[k]*s);e[2]-=o.r*.2;const d=len3(e),R=o.r*Math.min(1,s/o.r*1.5);if(d<R)for(let k=0;k<3;k++)X[j][k]+=e[k]/d*(R-d)*.5}}
      const q=t<1?.5+.5*Math.min(1,len3(P.v)*12+K.ks):1 // A slack strap on a still figure comes to rest instead of folding back and forth
      for(let j=1;j<SEG;j++)for(let k=0;k<3;k++)P.nv[j][k]=Math.max(-3,Math.min(3,(X[j][k]-x0[j][k])/h))*q}
    if(![...P.p,...P.q,...P.v,...P.w,P.tw,P.tv,...X.flat()].every(Number.isFinite)||len3(P.v)>30)P.reset()}
}
