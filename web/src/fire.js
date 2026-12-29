// Campfire. Lengths take the figure's height as 1. The floor is y=0, the center is the origin
import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
const NOISE=`float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*ns(p);p=p*2.03+17.1;a*=.5;}return v;}`
const CV='\n#include <clipping_planes_pars_vertex>\n',CV2='\n#include <clipping_planes_vertex>\n',CF='\n#include <clipping_planes_pars_fragment>\n',CF2='\n#include <clipping_planes_fragment>\n'
// A plate that always faces the viewer
const BB=`uniform vec2 sz;uniform vec3 off;uniform float fw;varying vec2 u;${CV}
void main(){u=uv;vec4 c=modelViewMatrix*vec4(off,1.);float s=length(modelViewMatrix[0].xyz);vec3 d=isOrthographic?vec3(0,0,1):normalize(-c.xyz),up=normalize((modelViewMatrix*vec4(0,1,0,0)).xyz+d*.02),r=normalize(cross(up,d));vec4 mvPosition=vec4(c.xyz+d*fw*s+r*position.x*sz.x*s+up*(position.y+.5)*sz.y*s,1.);gl_Position=projectionMatrix*mvPosition;${'\n'+CV2}\n}`
const rnd=s=>()=>(s=s*16807%2147483647)/2147483647
const halo=()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),g=x.createRadialGradient(128,128,0,128,128,128);for(let i=0;i<=12;i++){const u=i/12;g.addColorStop(u,`rgba(255,255,255,${(Math.pow(1-u,2)/(1+u*u*9)).toFixed(3)})`)}x.fillStyle=g;x.fillRect(0,0,256,256);return new T.CanvasTexture(c)}
const dot=()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)}
function rough(g,amt,f,R){ // Mix large and small bumps for a rough surface
  if(!g.index){g.deleteAttribute('uv');g.deleteAttribute('normal');g=mergeVertices(g,1e-4)}
  const p=g.attributes.position,v=new T.Vector3(),o=[R()*9,R()*9,R()*9],n=(x,y,z)=>Math.sin(x*1.7+o[0])*Math.sin(y*2.1+o[1])*Math.sin(z*1.9+o[2])+.5*Math.sin(x*4.3+o[1])*Math.sin(y*3.7+o[2])*Math.sin(z*4.1+o[0])
  g.computeBoundingSphere();const q=1/g.boundingSphere.radius;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const x=v.x*q,y=v.y*q,z=v.z*q,k=n(x*2,y*2,z*2)+.16*n(x*5,y*5,z*5);p.setXYZ(i,v.x+v.x*q*k*amt*f[0]*1.6+(R()-.5)*amt*f[0]*.05,v.y+v.y*q*k*amt*f[1]*1.6,v.z+v.z*q*k*amt*f[2]*1.6+(R()-.5)*amt*f[2]*.05)}
  g.computeVertexNormals();return g}
function grain(g,r,R){ // Bark: grooves along the length and a slight bend
  const p=g.attributes.position,o=R()*9,b=(R()-.5)*r*.9;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.1*Math.sin(a*5+o+y*14)+.07*Math.sin(a*9+o*2-y*22)+.05*Math.sin(y*60+a*2);p.setXYZ(i,x*k+b*Math.sin(y*11+o),y,z*k)}g.computeVertexNormals();return g}
function log(len,r,R){ // A log with brown bark, charred at one end and on the side near the fire
  const g=grain(new T.CylinderGeometry(r*.82,r,len,16,12),r,R),p=g.attributes.position,n=g.attributes.normal,C=[],c=new T.Color(),bark=new T.Color('#7a5638'),wood=new T.Color('#b98a58'),char=new T.Color('#1d1714')
  for(let i=0;i<p.count;i++){const y=p.getY(i)/len+.5,cap=Math.abs(n.getY(i))>.8;c.copy(cap?wood:bark).multiplyScalar(.75+R()*.5);const b=Math.min(1,Math.max(0,(y-.52)*2.1+(R()-.5)*.3));c.lerp(char,cap&&y<.5?.12:b);C.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g}
export const FIRE0={big:1,lit:1,fl:1,sp:'on',sm:'on',em:'off'}
export function makeFire(){
  const g=new T.Group(),R=rnd(77),add=(geo,mat,sh=true)=>{const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=sh;g.add(m);return m}
  // Ash and scorched ground
  const dt=dot(),ash=add(new T.PlaneGeometry(.56,.56),new T.MeshBasicMaterial({map:dt,color:'#0b0807',transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),false);ash.rotation.x=-Math.PI/2;ash.position.y=.0015;ash.renderOrder=-2
  // Stones
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2+(R()-.5)*.18,s=.036+R()*.016,m=add(rough(new T.IcosahedronGeometry(1,3),.13,[1,1,1],R),new T.MeshStandardMaterial({color:new T.Color().setHSL(.07+R()*.04,.05+R()*.07,.1+R()*.09),roughness:.95}));m.scale.set(s*(1+R()*.35),s*(.72+R()*.25),s);m.position.set(Math.cos(a)*(.172+R()*.012),s*.52,Math.sin(a)*(.172+R()*.012));m.rotation.set((R()-.5)*.4,R()*6,(R()-.5)*.4)}
  // Logs: five standing in a cone and three lying down
  const wm=new T.MeshStandardMaterial({vertexColors:true,roughness:.92}),Y=new T.Vector3(0,1,0)
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.35+(R()-.5)*.25,len=.25+R()*.035,m=add(log(len,.0185+R()*.004,R),wm),b=new T.Vector3(Math.cos(a)*.115,.012,Math.sin(a)*.115),t=new T.Vector3(-Math.cos(a)*.022+(R()-.5)*.02,.2+R()*.02,-Math.sin(a)*.022+(R()-.5)*.02),d=t.clone().sub(b).normalize();m.quaternion.setFromUnitVectors(Y,d);m.position.copy(b).addScaledVector(d,len/2)}
  for(let i=0;i<3;i++){const a=i*2.15+.9,m=add(log(.2+R()*.03,.019,R),wm);m.rotation.set(Math.PI/2,0,a,'YXZ');m.rotation.set(0,0,Math.PI/2);m.rotateOnWorldAxis(Y,a);m.position.set(Math.cos(a+1.5)*.045,.02,Math.sin(a+1.5)*.045)}
  // Embers: two groups brighten and dim in turn
  const coal=[0,1].map(()=>new T.MeshStandardMaterial({color:'#120c0a',roughness:1,emissive:'#ff2400',emissiveIntensity:1.5}));for(let i=0;i<22;i++){const a=R()*6.28,r=Math.sqrt(R())*.085,s=.009+R()*.011,m=add(rough(new T.IcosahedronGeometry(1,2),.35,[1,1,1],R),coal[i%2]);m.scale.set(s*1.3,s*.8,s);m.position.set(Math.cos(a)*r,s*.55,Math.sin(a)*r);m.rotation.set(R()*3,R()*3,0)}
  const U={t:{value:0},life:{value:1},gain:{value:1},vp:{value:1},big:{value:1}}
  const bed=add(new T.PlaneGeometry(.24,.24),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,clipping:true,uniforms:U,vertexShader:`varying vec2 u;${CV}\nvoid main(){u=uv*2.-1.;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n${CV2}\n}`,
    fragmentShader:`uniform float t,gain,life;varying vec2 u;${NOISE}\n${CF}\nvoid main(){\n${CF2}\nfloat r=length(u),n=fb(u*5.+vec2(0.,t*.05)),p=.6+.4*sin(t*1.3+n*9.);float a=smoothstep(1.,.25,r)*smoothstep(.38,.75,n)*p*(.5+.5*life);gl_FragColor=vec4(mix(vec3(1.,.13,.01),vec3(1.,.5,.1),n*p)*a*1.7*gain,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}),false);bed.rotation.x=-Math.PI/2;bed.position.y=.004;bed.renderOrder=3
  // Flames: four plates with different patterns, one behind another
  const flames=[];for(const[x,z,w,h,sd,k,fw]of[[0,-.018,.3,.4,1.7,.8,0],[-.035,.012,.2,.3,5.1,.75,.02],[.036,.016,.19,.27,9.4,.75,.03],[.004,.0,.17,.22,13.2,.9,.05],[-.02,0,.21,.27,21.3,.5,.125],[.045,0,.13,.18,31.7,.45,.13]]){
    const o=add(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,clipping:true,uniforms:{...U,sz:{value:new T.Vector2(w,h)},off:{value:new T.Vector3(x,.012,z)},fw:{value:fw},sd:{value:sd},k:{value:k}},vertexShader:BB,
      fragmentShader:`uniform float t,life,gain,sd,k,fw;varying vec2 u;${NOISE}\n${CF}
void main(){\n${CF2}
float y=u.y,x=(u.x-.5)*2.,L=clamp(life,.0,1.);y/=max(L,.05);if(y>1.)discard;
float tt=t*1.25+sd*3.;x+=(fb(vec2(y*1.7+sd,tt*.9))-.47)*1.15*y;
float w=mix(.62,.05,pow(y,.75))*smoothstep(-.06,.16,y),d=abs(x)/max(w,.001);
float n=fb(vec2(x*2.6+sd,y*2.4-tt*1.75)),n2=fb(vec2(x*5.5-sd,y*4.6-tt*2.7));
float f=1.12-d*.92+(n-.5)*1.5+(n2-.5)*.75-y*.62;f*=smoothstep(1.,.72,y)*smoothstep(1.02,.8,abs(u.x-.5)*2.);
f-=step(.1,fw)*(1.-smoothstep(.02,.42,y))*.95;float a=smoothstep(.12,.62,f),c=smoothstep(.2,1.15,f);
vec3 q=mix(vec3(.85,.09,.01),vec3(1.,.38,.045),smoothstep(0.,.45,c));q=mix(q,vec3(1.,.74,.28),smoothstep(.4,.85,c));q=mix(q,vec3(1.,.95,.72),smoothstep(.85,1.1,c));
q=mix(q,vec3(.16,.22,1.)*.55,smoothstep(.13,.0,y)*.55);
gl_FragColor=vec4(q*a*(1.05+c*1.15)*gain*k,a*.45*k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}),false);o.frustumCulled=false;o.renderOrder=6;flames.push(o)}
  // Sparks and smoke: the shader computes positions from time
  const pts=(n,V,F,bl)=>{const a=[],b=new T.BufferGeometry();for(let i=0;i<n;i++)a.push(R(),R(),R());b.setAttribute('position',new T.Float32BufferAttribute(a,3));const o=new T.Points(b,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:bl,clipping:true,uniforms:U,vertexShader:`uniform float t,vp,life,big;varying float a;varying vec2 q;${CV}\nvoid main(){vec3 s=position;q=s.xy;vec3 p;float z;${V}\nvec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;gl_PointSize=max(1.5,z*length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*vp*.5/gl_Position.w);\n${CV2}\n}`,fragmentShader:`uniform float gain;varying float a;varying vec2 q;${CF}\nvoid main(){\n${CF2}\nfloat r=length(gl_PointCoord-.5)*2.;${F}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));o.frustumCulled=false;o.renderOrder=7;g.add(o);return o}
  const sparks=pts(34,`float v=.22+s.y*.3,c=fract(t*v+s.x);p=vec3((s.z-.5)*.1,.06+c*(.42+s.y*.4),(s.x-.5)*.1);p.x+=sin(c*9.+s.z*20.+t*.7)*.045*c+(s.y-.5)*.22*c;p.z+=cos(c*8.+s.x*20.)*.045*c+(s.z-.5)*.2*c;a=smoothstep(0.,.08,c)*(1.-c)*smoothstep(.2,.6,life)*(.55+.45*sin(t*17.+s.x*50.));z=.0095*(1.-c*.6);`,'if(r>1.)discard;gl_FragColor=vec4(vec3(1.,.45,.1)*pow(1.-r,1.4)*a*4.*gain,1.);',T.AdditiveBlending)
  const smoke=pts(12,`float c=fract(t*(.07+s.y*.04)+s.x);p=vec3((s.z-.5)*.08,.26+c*.85,(s.x-.5)*.08);p.x+=sin(c*4.+s.z*9.+t*.25)*.09*c;p.z+=cos(c*3.+s.x*9.)*.07*c;a=smoothstep(0.,.22,c)*(1.-c)*(.35+.65*life);z=.13+c*.3;`,'if(r>1.)discard;gl_FragColor=vec4(vec3(.34,.31,.3),pow(1.-r,1.5)*a*.17);',T.NormalBlending);smoke.renderOrder=5
  // Lights: a wide soft one in front, and one behind that casts shadows toward the figure
  const glow=add(new T.PlaneGeometry(1.9,1.9),new T.MeshBasicMaterial({map:halo(),color:'#ff6a1a',transparent:true,premultipliedAlpha:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),false);glow.rotation.x=-Math.PI/2;glow.position.y=.001;glow.renderOrder=-5
  g.traverse(o=>{if(o.isMesh&&(o.material===wm||o.castShadow))o.userData.solid=1})
  g.userData={size:new T.Vector3(.4,.4,.4),glow,tick(t,f,life,vp,gain){ // f holds settings shaped like FIRE0
    const L=f.em==='on'?0:life,n=Math.sin(t*9.1)*.4+Math.sin(t*14.7+1.3)*.3+Math.sin(t*23.3+.4)*.2+Math.sin(t*5.3+2)*.35,k=1+n*.17*f.fl
    U.t.value=t;U.life.value=L;U.vp.value=vp;U.gain.value=gain*Math.sqrt(f.lit);for(const o of flames){o.visible=L>.04;o.scale.setScalar(1);const b=o.userData.b??=o.material.uniforms.sz.value.clone();o.material.uniforms.sz.value.set(b.x*Math.sqrt(f.big),b.y*f.big*(1+n*.07*f.fl))}
    sparks.visible=f.sp==='on'&&L>.1;smoke.visible=f.sm==='on';coal[0].emissiveIntensity=(.62+.34*Math.sin(t*1.1))*gain;coal[1].emissiveIntensity=(.62+.34*Math.sin(t*1.45+2))*gain
    const p=(.12+.88*L)*Math.sqrt(f.big)*f.lit*Math.max(.3,k);glow.material.color.set('#ff6a1a').multiplyScalar(1.05*p*gain);return p}}
  return g
}
