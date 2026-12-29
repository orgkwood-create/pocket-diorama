// Snow globe. Lengths take "figure height = 1"; the floor is y=0
import * as T from 'three'
export const GB0={on:'off',k:'snow',n:1,sp:1,sz:1,gl:1,auto:0,sc:1,rm:1,py:0,mic:'off',ms:1}
const KIND={snow:{c:['#ffffff','#eaf3ff'],s:.022,f:'#f3f7ff',id:0,tw:.15,v:1},gold:{c:['#ffcf5a','#fff0b8'],s:.018,f:'#2a2118',id:1,tw:1,v:.85},star:{c:['#ffe27a','#9fd0ff'],s:.026,f:'#111a38',id:2,tw:.8,v:.9},petal:{c:['#ffb3cf','#ffd9e6'],s:.027,f:'#eef3e2',id:3,tw:.05,v:.8}}
export const MAXN=1500
// The smallest globe that holds everything (radius, height)
export function fitGlobe(pts,rm=1){let b=null;const H=Math.max(...pts.map(p=>p[1]));for(let c=H*.3;c<H*.75;c+=H*.01){let R=0;for(const[r,y]of pts)R=Math.max(R,Math.hypot(r,y-c));R=Math.max(R*1.07,c/.9);if(c<R*.52)continue;if(!b||R<b.R)b={R,c}}b??={R:H*.7,c:H*.5};b.c*=rm;b.R*=rm;b.rf=Math.sqrt(b.R*b.R-b.c*b.c);return b}
export function makeGlobe(o,g3){
  const{R,c,rf}=g3,K=KIND[o.k]||KIND.snow,g=new T.Group(),N=Math.round(900*o.n)
  // Glass: only adds reflected light, with slightly darker edges for thickness
  const th=Math.acos(-c/R),geo=new T.SphereGeometry(R,72,48,0,Math.PI*2,0,th),gm=new T.MeshPhysicalMaterial({color:'#000',roughness:.12,metalness:0,envMapIntensity:1,specularIntensity:Math.min(1,.42*o.gl),transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false});gm.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=smoothstep(.16,.62,1.-abs(dot(normal,normalize(vViewPosition))));\n#include <opaque_fragment>')};const glass=new T.Mesh(geo,gm);glass.position.y=c;glass.renderOrder=12
  const rim=new T.Mesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{k:{value:o.gl}},vertexShader:'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'uniform float k;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));float e=smoothstep(.72,1.,f);gl_FragColor=vec4(mix(vec3(.05,.08,.12),vec3(.75,.87,1.),smoothstep(.9,.985,f)*.55),e*.42*k);}'}));rim.position.y=c;rim.renderOrder=11
  // Floor
  const fp=[];for(let i=0;i<=14;i++){const u=1-i/14;fp.push(new T.Vector2(rf*.985*u,.0012+.012*Math.pow(u,5)))}
  const floor=new T.Mesh(new T.LatheGeometry(fp,72),new T.MeshStandardMaterial({color:K.f,roughness:.85}));floor.receiveShadow=true
  // Flakes
  const pos=new Float32Array(N*3),rnd=new Float32Array(N*2),lay=new Float32Array(N),vel=new Float32Array(N*3),st=new Uint8Array(N),fall=new Float32Array(N),bg=new T.BufferGeometry()
  for(let i=0;i<N;i++){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*rf*.96;pos[i*3]=Math.cos(a)*r;pos[i*3+2]=Math.sin(a)*r;pos[i*3+1]=.004+Math.random()*.006;rnd[i*2]=Math.random();rnd[i*2+1]=Math.random();st[i]=1;lay[i]=1;fall[i]=.55+Math.random()*.9}
  const ap=new T.BufferAttribute(pos,3),al=new T.BufferAttribute(lay,1);ap.setUsage(T.DynamicDrawUsage);al.setUsage(T.DynamicDrawUsage);bg.setAttribute('position',ap);bg.setAttribute('rnd',new T.BufferAttribute(rnd,2));bg.setAttribute('lay',al)
  const U={t:{value:0},sz:{value:K.s*o.sz},vp:{value:1},c0:{value:new T.Color(K.c[0])},c1:{value:new T.Color(K.c[1])},tw:{value:K.tw},gain:{value:1},stir:{value:0}}
  const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:U,vertexShader:`uniform float t,sz,vp,stir;attribute vec2 rnd;attribute float lay;varying vec2 r;varying float a,L,fl,q;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float s=length(modelMatrix[0].xyz);r=rnd;L=lay;float w=t*(1.2+rnd.x*2.6)*(1.-lay);a=rnd.y*6.283+w*.7;q=mix(.35+.65*abs(cos(w*1.7+rnd.x*9.)),.42,lay);
fl=pow(abs(sin(w*2.3+rnd.y*20.+rnd.x*7.+position.x*24.+position.y*17.)),18.);gl_PointSize=max(1.2,sz*(.65+rnd.x*.7)*s*projectionMatrix[1][1]*vp*.5/-p.z);}`,
    fragmentShader:`uniform vec3 c0,c1;uniform float tw,gain;varying vec2 r;varying float a,L,fl,q;
void main(){vec2 u=(gl_PointCoord-.5)*2.;if(L>.5){u.y/=q;}else{float s=sin(a),c=cos(a);u=mat2(c,s,-s,c)*u;u.y/=q;}float d;
${['d=length(u);float al=smoothstep(1.,.25,d);','vec2 h=abs(u);d=max(h.x*.866+h.y*.5,h.y);float al=smoothstep(.95,.8,d);','float k=atan(u.x,u.y),m=cos(k*5.)*.5+.5;d=length(u)/mix(.42,1.,m*m);float al=smoothstep(1.,.88,d);','d=length(vec2(u.x*1.7,u.y+.25*u.x*u.x));float al=smoothstep(1.,.85,d);'][K.id]}
if(al<.02)discard;vec3 c=mix(c0,c1,r.x);c*=mix(1.,.45+.55*q,step(.5,float(${K.id})));c+=vec3(1.,.97,.9)*fl*tw*1.6;gl_FragColor=vec4(c*gain,al*${K.id===0?'.92':'1.'});
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),dust=new T.Points(bg,pm);dust.frustumCulled=false;dust.renderOrder=9
  g.add(floor,dust,rim,glass)
  let E=0,sw=0,ux=0,uy=0,uz=0,map=null
  const top=(x,z)=>{let y=.004;if(map){const n=map.n,i=Math.floor((x-map.x0)/map.w*n),j=Math.floor((z-map.z0)/map.w*n);if(i>=0&&j>=0&&i<n&&j<n)y=Math.max(y,map.h[j*n+i])}return y}
  g.userData={setMap(m){map=m},stir(e,s){E=Math.min(1.25,E+e);sw+=s},get E(){return E},rest:()=>st.reduce((a,b)=>a+b,0)/N,
    // gx,gy,gz: down direction (length 1), ax..: shake acceleration (m/s²)
    tick(t,dt,gv,ac,shake,vp,gain){
      U.t.value=t;U.vp.value=vp;U.gain.value=gain
      if(shake>1.6){E=Math.min(1.25,E+(shake-1.2)*dt*.42);sw+=(ac[0]*.35+(Math.random()-.5)*shake*.25)*dt}
      E*=Math.exp(-dt/1.9);sw*=Math.exp(-dt/3.2);sw=Math.max(-2.6,Math.min(2.6,sw));const rl=Math.exp(-dt/.35);ux=ux*rl-ac[0]*dt*.09;uy=uy*rl-ac[1]*dt*.09;uz=uz*rl-ac[2]*dt*.09
      const tilt=gv[1]>-.62,k=1-Math.exp(-dt*5),R2=R*.965,vt=.13*o.sp*K.v,moving=E>.02||tilt;let any=false
      for(let i=0;i<N;i++){const j=i*3;let x=pos[j],y=pos[j+1],z=pos[j+2]
        if(st[i]){if(tilt||E>.1&&Math.random()<E*dt*(5+rnd[i*2]*6)){st[i]=0;lay[i]=0;vel[j]=(Math.random()-.5)*.5*E;vel[j+1]=(tilt?0:.8+Math.random()*2.2)*E;vel[j+2]=(Math.random()-.5)*.5*E}else continue}
        any=true;const cy=y-c,p=rnd[i*2]*6.28,q=rnd[i*2+1]*6.28,e=E*.8,f=fall[i]*vt
        const fx=ux+e*(Math.sin(cy*5.1+t*1.9+p)+.6*Math.sin(z*8.3-t*2.7+q))+sw*z*1.1+Math.sin(t*1.3*fall[i]+p)*.022,fz=uz+e*(Math.sin(x*5.7-t*2.1+q)+.6*Math.sin(cy*7.9+t*2.3+p))-sw*x*1.1+Math.cos(t*1.1*fall[i]+q)*.022,fy=uy+e*(Math.sin(x*4.3+t*1.7+q)+.7*Math.sin(z*6.1-t*1.3+p)+.75)
        vel[j]+=(fx+gv[0]*f-vel[j])*k;vel[j+1]+=(fy+gv[1]*f-vel[j+1])*k;vel[j+2]+=(fz+gv[2]*f-vel[j+2])*k
        const y0=y;x+=vel[j]*dt;y+=vel[j+1]*dt;z+=vel[j+2]*dt
        const Y=y-c,d=Math.sqrt(x*x+Y*Y+z*z);if(d>R2){const m=R2/d,nx=x/d,ny=Y/d,nz=z/d,vn=vel[j]*nx+vel[j+1]*ny+vel[j+2]*nz;x*=m;y=Y*m+c;z*=m;if(vn>0){vel[j]-=vn*nx;vel[j+1]-=vn*ny;vel[j+2]-=vn*nz}}
        const h=top(x,z);if(y<.004||(y0>=h-.004&&y<=h&&h>.02)){y=Math.max(.004,y<.004?.004:h)+rnd[i*2]*.005;if(E<.2&&!tilt){st[i]=1;lay[i]=1}else vel[j+1]=Math.abs(vel[j+1])*.3}
        pos[j]=x;pos[j+1]=y;pos[j+2]=z}
      if(any){ap.needsUpdate=true;al.needsUpdate=true}}}
  return g}
// Height map seen from above. Lets flakes settle on shoulders and head, and finds the spot for the strap
const dm=new T.MeshDepthMaterial({depthPacking:T.BasicDepthPacking});let rt=null
export function topMap(rd,scene,x0,z0,w,yT,yB,n=64){ // World coordinates. The returned h is world y
  if(!rt||rt.width!==n){rt?.dispose();rt=new T.WebGLRenderTarget(n,n)}
  const c=new T.OrthographicCamera(-w/2,w/2,w/2,-w/2,0,yT-yB);c.position.set(x0+w/2,yT,z0+w/2);c.up.set(0,0,-1);c.lookAt(x0+w/2,yB,z0+w/2);c.updateMatrixWorld()
  const cc=rd.getClearColor(new T.Color()),ca=rd.getClearAlpha(),old=scene.overrideMaterial,bk=scene.background,fg=scene.fog,cp=rd.clippingPlanes,sh=rd.shadowMap.autoUpdate;scene.overrideMaterial=dm;scene.background=null;scene.fog=null;rd.clippingPlanes=[];rd.shadowMap.autoUpdate=false
  rd.setRenderTarget(rt);rd.setClearColor(0,0);rd.clear();rd.render(scene,c);const px=new Uint8Array(n*n*4);rd.readRenderTargetPixels(rt,0,0,n,n,px);rd.setRenderTarget(null);rd.setClearColor(cc,ca);scene.overrideMaterial=old;scene.background=bk;scene.fog=fg;rd.clippingPlanes=cp;rd.shadowMap.autoUpdate=sh
  const h=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=px[((n-1-j)*n+i)*4];h[j*n+i]=v?yB+(yT-yB)*v/255:-1e9}return h}
