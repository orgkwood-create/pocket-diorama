// Face tracking worker: runs apart from drawing, so slow tracking does not make the screen stutter
import {FaceLandmarker} from '@mediapipe/tasks-vision'
let lm=null,busy=Promise.resolve()
const open=async()=>{lm=await FaceLandmarker.createFromOptions({wasmLoaderPath:'mp/vision_wasm_internal.js',wasmBinaryPath:'mp/vision_wasm_internal.wasm'},{baseOptions:{modelAssetPath:'face.task',delegate:'CPU'},runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.35,minFacePresenceConfidence:.35,minTrackingConfidence:.35})}
self.onmessage=async e=>{const d=e.data
  try{
    if(d.open){try{lm?.close()}catch{}lm=null;await open();self.postMessage({ready:1});return}
    const t=performance.now(),w=d.img.width,h=d.img.height,r=lm.detectForVideo(d.img,d.now);d.img.close()
    self.postMessage({now:d.now,p:pack(r.faceLandmarks[0]),w,h,ms:performance.now()-t})
  }catch(x){try{d.img?.close()}catch{}self.postMessage({err:String(x?.message||x),opening:!!d.open})}}
function pack(p){if(!p)return null;let x0=9,x1=-9,y0=9,y1=-9;for(const l of p){x0=Math.min(x0,l.x);x1=Math.max(x1,l.x);y0=Math.min(y0,l.y);y1=Math.max(y1,l.y)}const q=i=>[p[i].x,p[i].y,p[i].z];return{a:q(468),b:q(473),box:[x0,x1,y0,y1]}}
