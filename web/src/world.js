// Spaces made from real 360 degree photos. Units are m, the origin is at the figure's feet, +z is toward the viewer. Photos and props from Poly Haven (CC0)
import * as T from 'three'
// R: from the shooting point to the wall, C: from the figure to the shooting point, mean: average brightness of the lighting HDR (for matching)
// key: color, strength, azimuth (0 = front, + right), elevation / props: file, x, z, height (m), rotation
export const ENV={
park:{hot:.12,R:15,C:2.4,h:1.6,mean:2.2,amb:.95,key:['#fff0d2',2.3,-32,34],rim:['#ffe09a',3.4],sun:[168,24],shadow:.42,props:[['tree_stump_01',-.95,-1.3,.42,.6],['wooden_lantern_01',.62,.12,.4,-.5]]},
room:{hot:0,R:3,C:1.45,h:1.5,mean:.68,amb:.6,key:['#fff0dc',1.9,-48,38],rim:['#fff3df',1.7],shadow:.5,props:[['GreenChair_01',-.78,-.95,1.05,.75],['potted_plant_02',.68,.1,.62,.4]]},
night:{hot:1,R:13,C:2.4,h:1.6,mean:.52,amb:.42,key:['#ffc98a',2,42,48],rim:['#ffb060',2.2],shadow:.55,props:[['street_lamp_01',.86,-1.5,3.5,0],['wine_barrel_01',-.82,-.75,.86,.3]],glow:[[.86,3.02,-1.5,.95,'#ffc27a']]},
xmas:{hot:.8,R:3,C:1.45,h:1.5,mean:.36,amb:.75,key:['#ffe6c8',2.2,-34,40],rim:['#ffb45e',1.8],shadow:.5,props:[['wooden_stool_02',-.8,-.55,.46,.35],['Lantern_01',-.8,-.55,.36,.5,.46],['potted_plant_04',.68,.14,.34,0]],glow:[[-.8,.62,-.55,.4,'#ffa040']]},
neon:{hot:1,R:2.9,C:1.4,h:1.5,mean:.7,amb:.42,key:['#f3e8ff',1.6,-35,40],rim:['#ff3f7a',3],shadow:.5,props:[['modern_arm_chair_01',-.85,-1,.86,.7],['potted_plant_04',.66,.12,.4,0]]}}
const AZ=95*Math.PI/180,E0=-Math.PI/2,E1=48*Math.PI/180
export function stage(e,map){
  // A flat floor and, beyond it, a screen standing as a wall. Texture coordinates are computed per pixel from the direction seen at the shooting point
  const pos=[],idx=[],N=72,rows=[];for(let i=0;i<=10;i++)rows.push([e.R*i/10,0]);for(let i=1;i<=8;i++)rows.push([e.R,(e.h+e.R*Math.tan(E1))*i/8])
  for(const[r,y]of rows)for(let j=0;j<=N;j++){const a=-AZ+2*AZ*j/N;pos.push(Math.sin(a)*r,y,e.C-Math.cos(a)*r)}
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1)}
  const o0=pos.length/3;for(const[x,z]of[[-e.R,e.C-.02],[e.R,e.C-.02],[-e.R,e.C+e.R],[e.R,e.C+e.R]])pos.push(x,0,z);idx.push(o0,o0+2,o0+1,o0+1,o0+2,o0+3)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx)
  const m=new T.ShaderMaterial({side:T.DoubleSide,clipping:true,uniforms:{map:{value:map},cam:{value:new T.Vector3(0,e.h,e.C)},gain:{value:new T.Color(1,1,1)},blur:{value:.4},hot:{value:e.hot}},
    vertexShader:'varying vec3 p;\n#include <clipping_planes_pars_vertex>\nvoid main(){p=position;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}',
    fragmentShader:`uniform sampler2D map;uniform vec3 cam,gain;uniform float blur,hot;varying vec3 p;
#include <clipping_planes_pars_fragment>
void main(){
#include <clipping_planes_fragment>
 vec3 d=p-cam;d.z=-abs(d.z);float az=atan(d.x,-d.z),el=atan(d.y,length(d.xz));
 vec2 uv=vec2((az/${AZ.toFixed(5)}+1.)*.5,(el-(${E0.toFixed(5)}))/${(E1-E0).toFixed(5)});
 float b=blur*smoothstep(.5,3.2,length(p.xz)+p.y*.35);vec2 r=vec2(.0052,.0072)*b;float lod=b*3.2;vec3 c=vec3(0.);float w=0.;
 for(int i=0;i<18;i++){float k=float(i),q=sqrt((k+.5)/18.),t=k*2.39996;vec3 s=texture2D(map,uv+vec2(cos(t),sin(t))*q*r,lod).rgb;float l=1.+1.5*b*hot*smoothstep(.75,1.,max(s.r,max(s.g,s.b)));c+=s*l;w+=l;}
 c/=w;c*=1.+hot*smoothstep(.72,1.,max(c.r,max(c.g,c.b)));gl_FragColor=vec4(c*gain,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`})
  const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=-5;return o}
let blobT;export function contact(r,o=.55){blobT??=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),q=x.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(0,0,0,1)');q.addColorStop(.45,'rgba(0,0,0,.5)');q.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=q;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)})()
  const m=new T.Mesh(new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({map:blobT,transparent:true,opacity:o,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.004;m.renderOrder=-3;return m}
let dotT;const dot=()=>dotT??=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),q=x.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'#fff');q.addColorStop(.3,'rgba(255,255,255,.6)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)})()
export function glow(c,s){const o=new T.Sprite(new T.SpriteMaterial({map:dot(),color:c,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.8}));o.scale.setScalar(s);return o}
let leafT;const leaf=()=>leafT??=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#fff';x.beginPath();x.moveTo(32,2);x.quadraticCurveTo(58,26,32,62);x.quadraticCurveTo(6,26,32,2);x.fill();x.strokeStyle='#999';x.lineWidth=2;x.beginPath();x.moveTo(32,6);x.lineTo(32,60);x.stroke();return new T.CanvasTexture(c)})()
// Floating things: glittering dust, snow, petals
export function particles(kind){
  const n={dust:90,snow:240,leaf:38}[kind],mod=(a,b)=>((a%b)+b)%b,P=Array.from({length:n},()=>[Math.random()*3.6,Math.random()*2.8,Math.random()*3-2.3,Math.random()*6.28,.6+Math.random()*.8])
  if(kind==='leaf'){
    const m=new T.InstancedMesh(new T.PlaneGeometry(.05,.075),new T.MeshStandardMaterial({map:leaf(),alphaTest:.5,side:T.DoubleSide,roughness:.7}),n),o=new T.Object3D(),c=new T.Color();P.forEach((_,i)=>m.setColorAt(i,c.set(['#ffb7c9','#ff9fb8','#ffd9e2','#f7c25a'][i%4])));m.frustumCulled=false
    m.userData.tick=t=>{P.forEach(([x,y,z,p,v],i)=>{o.position.set(mod(x+t*.14*v,3.6)-1.8+Math.sin(t*v+p)*.12,mod(y-t*.16*v,2.8),z);o.rotation.set(t*v+p,t*.8*v,p+t*.3);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.instanceMatrix.needsUpdate=true};return m}
  const g=new T.BufferGeometry(),a=new Float32Array(n*3);g.setAttribute('position',new T.BufferAttribute(a,3))
  const m=new T.Points(g,new T.PointsMaterial({map:dot(),color:kind==='snow'?'#ffffff':'#ffe2ae',size:1,transparent:true,depthWrite:false,blending:kind==='snow'?T.NormalBlending:T.AdditiveBlending,opacity:.9}));m.frustumCulled=false
  m.userData.size=kind==='snow'?.034:.02
  m.userData.tick=t=>{P.forEach(([x,y,z,p,v],i)=>{const s=kind==='snow';a[i*3]=mod(x+(s?.05:.03)*t*v,3.6)-1.8+Math.sin(t*.7*v+p)*.1;a[i*3+1]=s?mod(y-t*.22*v,2.8):mod(y+t*.03*v,2.8);a[i*3+2]=z+Math.sin(t*.4+p)*.08});g.attributes.position.needsUpdate=true;if(kind==='dust')m.material.opacity=.55+.3*Math.sin(t*1.7)};return m}
// Stage light beam
export function beam(){const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,clipping:true,uniforms:{c:{value:new T.Color('#fff1d8')}},
  vertexShader:'varying vec3 p,n,v;\n#include <clipping_planes_pars_vertex>\nvoid main(){p=position;n=normalMatrix*normal;vec4 mvPosition=modelViewMatrix*vec4(position,1.);v=-mvPosition.xyz;gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}',
  fragmentShader:'uniform vec3 c;varying vec3 p,n,v;\n#include <clipping_planes_pars_fragment>\nvoid main(){\n#include <clipping_planes_fragment>\nfloat f=pow(abs(dot(normalize(n),normalize(v))),2.5);gl_FragColor=vec4(c*f*.16*smoothstep(-1.7,1.5,p.y),1.);\n#include <colorspace_fragment>\n}'})
  const o=new T.Mesh(new T.CylinderGeometry(.16,.78,3.4,48,1,true),m);o.position.y=1.7;return o}
