// Builds the APK with Android SDK tools only, without Gradle. Run "npm run build" first
// Needs: JDK 17 or newer, Android SDK (build-tools 35 or newer, platforms;android-35)
// Environment variables: ANDROID_HOME, and for release signing KEYSTORE, KEYSTORE_PASS, KEY_ALIAS
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,readdirSync,rmSync,cpSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {homedir} from 'node:os'
const R=fileURLToPath(new URL('..',import.meta.url)),A=join(R,'android'),O=join(R,'out'),win=process.platform==='win32'
const fail=m=>{console.error(m);process.exit(1)}
const sdk=[process.env.ANDROID_HOME,process.env.ANDROID_SDK_ROOT,join(homedir(),'Android/Sdk'),join(homedir(),'Library/Android/sdk'),join(homedir(),'AppData/Local/Android/Sdk')].find(p=>p&&existsSync(join(p,'build-tools')))
if(!sdk)fail('Android SDK not found. Set ANDROID_HOME.')
const bt=readdirSync(join(sdk,'build-tools')).filter(v=>parseInt(v)>=35).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).pop(),jar=join(sdk,'platforms/android-35/android.jar')
if(!bt)fail('Install Android SDK build-tools 35 or newer.')
if(!existsSync(jar))fail('Install the Android SDK platform "android-35".')
if(!existsSync(join(R,'web/www/app.js')))fail('Run "npm run build" first.')
const run=(c,...a)=>{const bat=win&&c.endsWith('.bat');execFileSync(bat?`"${c}"`:c,bat?a.map(x=>`"${x}"`):a,{stdio:'inherit',shell:bat})}
const tool=(n,bat)=>join(sdk,'build-tools',bt,n+(win?(bat?'.bat':'.exe'):'')),jdk=n=>process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin',n+(win?'.exe':'')):n
const walk=(d,e)=>readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(join(d,f.name),e):f.name.endsWith(e)?[join(d,f.name)]:[])
rmSync(O,{recursive:true,force:true});for(const d of['cls','assets','gen'])mkdirSync(join(O,d),{recursive:true})
cpSync(join(R,'web/www'),join(O,'assets/www'),{recursive:true})
run(tool('aapt2'),'compile','--dir',join(A,'res'),'-o',join(O,'res.zip'))
run(tool('aapt2'),'link','-o',join(O,'u.apk'),'-I',jar,'--manifest',join(A,'AndroidManifest.xml'),...['wasm','glb','task','hdr','jpg'].flatMap(x=>['-0',x]),'-A',join(O,'assets'),join(O,'res.zip'),'--java',join(O,'gen'))
run(jdk('javac'),'-nowarn','-encoding','UTF-8','-source','11','-target','11','-classpath',jar,'-d',join(O,'cls'),...walk(join(A,'src'),'.java'),...walk(join(O,'gen'),'.java'))
run(tool('d8',1),'--release','--min-api','28','--lib',jar,'--output',O,...walk(join(O,'cls'),'.class'))
run(jdk('jar'),'uf',join(O,'u.apk'),'-C',O,'classes.dex')
run(tool('zipalign'),'-f','-p','4',join(O,'u.apk'),join(O,'a.apk'))
// Without a signing key, a development key is made and used. An app signed with it cannot be installed over one signed with another key
let key=process.env.KEYSTORE,pass=process.env.KEYSTORE_PASS,alias=process.env.KEY_ALIAS
if(key){if(!pass||!alias)fail('KEYSTORE needs KEYSTORE_PASS and KEY_ALIAS too.')}
else{key=join(R,'debug.keystore');pass='android';alias='debug';if(!existsSync(key))run(jdk('keytool'),'-genkeypair','-keystore',key,'-storepass',pass,'-keypass',pass,'-alias',alias,'-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=debug')}
const apk=join(R,'pocket-diorama.apk');process.env.PD_PASS=pass
run(tool('apksigner',1),'sign','--ks',key,'--ks-key-alias',alias,'--ks-pass','env:PD_PASS','--out',apk,join(O,'a.apk'))
run(tool('apksigner',1),'verify',apk);console.log(apk)
