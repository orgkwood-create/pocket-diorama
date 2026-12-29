// Bundles web/src into web/www and copies the face tracking and Draco files from node_modules
import {build} from 'esbuild'
import {cpSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const R=fileURLToPath(new URL('..',import.meta.url)),W=join(R,'web/www'),N=join(R,'node_modules')
const o={bundle:true,minify:true,loader:{'.tsv':'text'},logLevel:'warning'}
await build({...o,entryPoints:[join(R,'web/src/app.js')],format:'esm',outfile:join(W,'app.js')})
await build({...o,entryPoints:[join(R,'web/src/track.js')],format:'iife',outfile:join(W,'track.js')})
const copy=(from,to,files)=>{mkdirSync(join(W,to),{recursive:true});for(const f of files)cpSync(join(N,from,f),join(W,to,f))}
copy('@mediapipe/tasks-vision/wasm','mp',['vision_wasm_internal.js','vision_wasm_internal.wasm','vision_wasm_module_internal.js','vision_wasm_module_internal.wasm'])
copy('three/examples/jsm/libs/draco/gltf','draco',['draco_decoder.wasm','draco_wasm_wrapper.js'])
console.log('web/www ready')
