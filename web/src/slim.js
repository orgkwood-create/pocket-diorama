// Shrinks the textures of a heavy GLB to WebP. The shape (faces, skeleton, motion) is untouched. Returns the original if it cannot be reduced
const MIN=6e6
export async function slim(buf,say){
  try{
    const d=new DataView(buf);if(buf.byteLength<MIN||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2)return buf
    const jl=d.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),bo=20+jl+8;if(20+jl>=buf.byteLength)return buf
    const V=j.bufferViews||[],I=j.images||[];if((j.buffers||[]).length!==1||j.buffers[0].uri||V.some(v=>v.extensions)||!I.some(i=>i.bufferView!=null))return buf
    // The size depends on use. Half is enough for roughness and occlusion
    const src=t=>j.textures?.[t?.index]?.extensions?.EXT_texture_webp?.source??j.textures?.[t?.index]?.source,small=new Set(),big=new Set()
    for(const m of j.materials||[]){const p=m.pbrMetallicRoughness||{};for(const t of[p.metallicRoughnessTexture,m.occlusionTexture])if(t)small.add(src(t));for(const t of[p.baseColorTexture,m.normalTexture,m.emissiveTexture])if(t)big.add(src(t))}
    const out=new Map();say?.()
    for(let k=0;k<I.length;k++){const im=I[k],v=V[im.bufferView];if(!v||!/^image\/(png|jpeg|webp)$/.test(im.mimeType||''))continue
      const raw=new Uint8Array(buf,bo+(v.byteOffset||0),v.byteLength),bm=await createImageBitmap(new Blob([raw],{type:im.mimeType}),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),max=small.has(k)&&!big.has(k)?1024:2048,f=Math.min(1,max/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*f));c.height=Math.max(1,Math.round(bm.height*f))
      const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bm,0,0,c.width,c.height);bm.close();const b=await new Promise(r=>c.toBlob(r,'image/webp',.88));c.width=c.height=1;if(b&&b.type==='image/webp'&&b.size<raw.length*.9){out.set(im.bufferView,new Uint8Array(await b.arrayBuffer()));im.mimeType='image/webp';im.webp=true}}
    if(!out.size)return buf
    let n=0;const parts=V.map((v,i)=>{const b=out.get(i)||new Uint8Array(buf,bo+(v.byteOffset||0),v.byteLength),at=n;n+=b.length+3&~3;v.byteOffset=at;v.byteLength=b.length;return[at,b]});if(n>(buf.byteLength-bo)*.9)return buf
    j.buffers[0].byteLength=n;for(const t of j.textures||[])if(t.source!=null&&I[t.source]?.webp){t.extensions={...t.extensions,EXT_texture_webp:{source:t.source}};delete t.source}
    for(const i of I)delete i.webp;for(const k of['extensionsUsed','extensionsRequired'])j[k]=[...new Set([...(j[k]||[]),'EXT_texture_webp'])]
    let s=new TextEncoder().encode(JSON.stringify(j));const sl=s.length+3&~3,o=new Uint8Array(28+sl+n),w=new DataView(o.buffer);o.fill(32,20+s.length,20+sl);w.setUint32(0,0x46546c67,true);w.setUint32(4,2,true);w.setUint32(8,o.length,true);w.setUint32(12,sl,true);w.setUint32(16,0x4e4f534a,true);o.set(s,20);w.setUint32(20+sl,n,true);w.setUint32(24+sl,0x004e4942,true);for(const[at,b]of parts)o.set(b,28+sl+at)
    return o.buffer
  }catch(e){console.warn('slim',e);return buf}}
