// Lattice patterns and the clear box. Lengths are mm
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
// Builds a pattern as a list of segments [x0,y0,x1,y1,width factor,layer]. a and b are the inner half width and half height
export function pattern(kind,a,b,m,o){
  const L=[],v=(x,k=1,l=0,y0=-b,y1=b)=>L.push([x,y0,x,y1,k,l]),h=(y,k=1,l=0,x0=-a,x1=a)=>L.push([x0,y,x1,y,k,l]),wide=a>b
  if(kind==='vig'){ // Dense at the edge, sparser inward, then gone. Two layers shift against each other and shimmer
    const reach=m*o.vgw;let s=m*.0105/o.vgd,t=s*.8,i=0;while(t<reach&&i<60){const f=t/reach,k=Math.max(.3,.62*(1-f*.7)),l=i%2;for(const g of[-1,1]){v(g*(a-t),k,l);h(g*(b-t),k,l)}s*=1.135;t+=s;i++}}
  if(kind==='grid'||kind==='vert'){const V=wide?4:2,H=kind==='grid'?(wide?2:4):0;for(let i=1;i<=V;i++)v(-a+2*a*i/(V+1));for(let i=1;i<=H;i++)h(-b+2*b*i/(H+1))}
  if(kind==='tti'){ // Ttisal: dense vertical bars with three groups of horizontal bands
    const n=Math.max(6,Math.round(2*a/(m*.078)/2)*2);for(let i=1;i<n;i++)v(-a+2*a*i/n,.62);const g=m*.052;for(const c of[b*.76,0,-b*.76])for(const d of(c?[-1,0,1]:[-2,-1,0,1,2]))h(c+d*g,.62)}
  if(kind==='aja'){ // Ajasal: nested rectangles joined by short bars
    const s=m*.115,r=(i)=>[a-s*i,b-s*i],box=(i)=>{const[x,y]=r(i);v(-x,.8,0,-y,y);v(x,.8,0,-y,y);h(-y,.8,0,-x,x);h(y,.8,0,-x,x)};box(1);box(2)
    for(const g of[-1,1]){const[x1,y1]=r(1),[x2,y2]=r(2);for(const p of wide?[-.66,-.33,0,.33,.66]:[-.5,0,.5])v(p*x1,.8,0,g>0?y1:-b,g>0?b:-y1);for(const p of wide?[-.5,0,.5]:[-.66,-.33,0,.33,.66])h(p*y1,.8,0,g>0?x1:-a,g>0?a:-x1);for(const p of[-.75,.75]){v(p*x1,.8,0,g>0?y2:-y1,g>0?y1:-y2);h(p*y1,.8,0,g>0?x2:-x1,g>0?x1:-x2)}}}
  if(kind==='bit'){const s=m*.17,n=Math.ceil((a+b)/s)+1;for(let i=-n;i<=n;i++)for(const g of[1,-1]){ // Bitsal: cuts y=g*x+c to the frame
      const c=(i+.5)*s,x0=Math.max(-a,g>0?-b-c:c-b),x1=Math.min(a,g>0?b-c:c+b);if(x1-x0>.5)L.push([x0,g*x0+c,x1,g*x1+c,.66,g>0?0:1])}}
  if(kind==='door'){h(0,1);h(b*.55,1);h(-b*.55,1)}
  return L}
export const splitX=(L,side)=>L.flatMap(([x0,y0,x1,y1,k,l])=>{if(x0>x1)[x0,y0,x1,y1]=[x1,y1,x0,y0];if(side<0?x0>=0:x1<=0)return[];if(x0<0&&x1>0){const y=y0+(y1-y0)*(-x0)/(x1-x0);return side<0?[[x0,y0,0,y,k,l]]:[[0,y,x1,y1,k,l]]}return[[x0,y0,x1,y1,k,l]]})
const G1=()=>new T.BoxGeometry(1,1,1)
export function bars(L,th,dp,gap,mat,cast){ // Draw the bars as one mesh
  const im=new T.InstancedMesh(G1(),mat,L.length),o=new T.Object3D();L.forEach(([x0,y0,x1,y1,k,l],i)=>{const w=Math.max(.3,th*k);o.position.set((x0+x1)/2,(y0+y1)/2,-l*gap);o.rotation.set(0,0,Math.atan2(y1-y0,x1-x0));o.scale.set(Math.hypot(x1-x0,y1-y0)+w*.4,w,dp*(.7+.3*k));o.updateMatrix();im.setMatrixAt(i,o.matrix)})
  im.castShadow=cast;im.receiveShadow=true;im.frustumCulled=false;return im}
// A clear face that gets brighter at a slant, with streaks of light that move with the viewpoint
export function glassMat(k=1){return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,clipping:true,uniforms:{k:{value:k},t:{value:new T.Color('#dfeaff')}},
  vertexShader:'varying vec3 n,v,w;\n#include <clipping_planes_pars_vertex>\nvoid main(){n=normalMatrix*normal;w=(modelMatrix*vec4(position,1.)).xyz;vec4 mvPosition=modelViewMatrix*vec4(position,1.);v=-mvPosition.xyz;gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}',
  fragmentShader:'uniform float k;uniform vec3 t;varying vec3 n,v,w;\n#include <clipping_planes_pars_fragment>\nvoid main(){\n#include <clipping_planes_fragment>\nvec3 e=normalize(v);float c=abs(dot(normalize(n),e)),f=pow(1.-c,3.);float s=(w.x*.8+w.y*.55+w.z*.7)*.022+e.x*3.2+e.y*1.6;float b=smoothstep(.72,.8,sin(s))*.6+smoothstep(.93,.97,sin(s*1.7+1.3))*.5;gl_FragColor=vec4(t*(min(f,.5)*.2+.01+b*.075)*k,1.);\n#include <colorspace_fragment>\n}'})}
const BC={black:['#17181b',.35,.6],metal:['#c9ccd2',.25,1],gold:['#c79a4b',.28,1],wood:['#8a5a36',.6,0],white:['#f2f0ec',.45,0],clear:['#cfe4f2',.08,.1]}
export function clearBox(w,h,d,th,col,front,k=1){ // The floor is y=0, the center is the origin
  const g=new T.Group(),[c,ro,me]=BC[col]||BC.black,mk=f=>new T.MeshStandardMaterial({color:new T.Color(c).multiplyScalar(f),roughness:ro,metalness:me,...(col==='clear'?{transparent:true,opacity:.42*f+.1,emissive:'#7fa8c4',emissiveIntensity:.35*f}:{})})
  const near=mk(1),mid=mk(.78),far=mk(.5),geo=new RoundedBoxGeometry(1,1,1,2,.12),bar=(sx,sy,sz,x,y,z,m)=>{const o=new T.Mesh(geo,m);o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o)}
  // Farther edges are thinner and darker, which makes the depth clearer
  for(const s of[-1,1])for(const z of[1,-1]){const m=z>0?near:far,t=z>0?th:th*.8;bar(t,h,t,s*(w/2-t/2),h/2,z*(d/2-t/2),m)}
  for(const y of[th/2,h-th/2]){bar(w,th,th,0,y,d/2-th/2,near);bar(w,th*.8,th*.8,0,y,-d/2+th*.4,far);for(const s of[-1,1])bar(th*.9,th*.9,d,s*(w/2-th/2),y,0,mid)}
  const gm=glassMat(k),pane=(a,b,p,r)=>{const o=new T.Mesh(new T.PlaneGeometry(a,b),gm);o.position.set(...p);o.rotation.set(...r);o.renderOrder=5;g.add(o)},q=Math.PI/2
  pane(d,h,[-w/2+th*.3,h/2,0],[0,q,0]);pane(d,h,[w/2-th*.3,h/2,0],[0,-q,0]);pane(w,d,[0,h-th*.3,0],[q,0,0]);pane(w,h,[0,h/2,-d/2+th*.3],[0,0,0]);if(front)pane(w,h,[0,h/2,d/2-th*.3],[0,0,0])
  const f=new T.Mesh(new T.PlaneGeometry(w-th,d-th),new T.MeshStandardMaterial({color:'#101215',roughness:.12,metalness:.3,transparent:true,opacity:.35}));f.rotation.x=-q;f.position.y=.5;f.receiveShadow=true;g.add(f)
  return g}
export function paper(kind){ // Paper and frosted glass: what is behind looks blurred
  if(kind==='glass')return glassMat(1.3)
  if(kind==='frost')return new T.MeshPhysicalMaterial({color:'#eef6fa',transmission:.96,roughness:.42,thickness:0,ior:1.2,side:T.DoubleSide})
  const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');let s=5;const R=()=>(s=s*16807%2147483647)/2147483647;x.fillStyle='#f6ecd6';x.fillRect(0,0,512,512);for(let i=0;i<900;i++){x.strokeStyle=R()<.5?'rgba(150,120,70,.13)':'rgba(255,255,255,.35)';x.lineWidth=.5+R()*1.2;const a=R()*512,b=R()*512,t=R()*6.3,l=14+R()*60;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+Math.cos(t)*l*.5+R()*14,b+Math.sin(t)*l*.5+R()*14,a+Math.cos(t)*l,b+Math.sin(t)*l);x.stroke()}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshPhysicalMaterial({map:t,transmission:.82,roughness:.5,thickness:0,ior:1.2,side:T.DoubleSide,specularIntensity:.2})}
