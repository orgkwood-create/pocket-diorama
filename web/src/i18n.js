// Languages. The Korean text itself is the key. Translations are in i18n/strings.tsv, one "한국어|English|日本語" line each.
// To add a language, add a column to that file and its code to LANGS
import tsv from '../i18n/strings.tsv'
export const LANGS=['ko','en','ja']
const D=new Map(tsv.split('\n').filter(Boolean).map(l=>{const c=l.split('|');return[c[0],c]}))
let cur='ko'
const pick=()=>{let s='auto';try{s=localStorage.lang||'auto'}catch{}if(LANGS.includes(s))return s;const n=(new URLSearchParams(location.search).get('lang')||navigator.language||'en').slice(0,2).toLowerCase();return LANGS.includes(n)?n:'en'}
cur=pick();document.documentElement.lang=cur
export const lang=()=>cur
export function setLang(l){try{if(l==='auto')localStorage.removeItem('lang');else localStorage.lang=l}catch{}cur=pick();document.documentElement.lang=cur}
export function $t(k,...a){const r=D.get(k),i=LANGS.indexOf(cur);let s=r?.[i]||r?.[1]||k;return a.length?s.replace(/\{(\d)\}/g,(m,n)=>a[n]??m):s}
// Prop names: also handles numbered ones such as "바위 2" (Rock 2). Names given by the user stay as they are
export const $n=n=>{const m=/^(.*?)( \d+)?$/.exec(n);return D.has(m[1])?$t(m[1])+(m[2]||''):n}
// Text on the page: remember the Korean seen first, then replace it
const orig=new Map()
export function walk(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),L=[];while(w.nextNode())L.push(w.currentNode);for(const n of L){let k=orig.get(n);if(!k){k=n.data.trim();if(!D.has(k))continue;orig.set(n,k)}n.data=$t(k)}}
