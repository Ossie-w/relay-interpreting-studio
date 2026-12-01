import {loadAttemptAudio,storeAttemptAudio} from './attempt-audio.js';
const t=(k)=>window.relayT?window.relayT(k):k;
const keys=['relay-history','relay-plan','relay-direction','relay-daily','relay-daily-en','relay-daily-zh','relay-video-draft-v1'];
async function zipper(){if(!window.JSZip)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./vendor/jszip.min.js';s.onload=resolve;s.onerror=()=>reject(Error(t('backup.loadFailed')));document.head.append(s)});return window.JSZip}
function clean(value){return JSON.parse(JSON.stringify(value,(key,v)=>/api.?key|token|authorization|password|secret/i.test(key)?undefined:v))}
function validRecords(records){if(!Array.isArray(records)||records.length>10000||records.some(r=>!r||typeof r.id!=='string'||typeof r.title!=='string')||new Set(records.map(r=>r.id)).size!==records.length)throw Error(t('backup.invalidFormat'))}
export async function exportBackup(){
 const Zip=await zipper(),zip=new Zip(),data={};
 for(const key of keys){const value=localStorage.getItem(key);if(value!==null)data[key]=clean(JSON.parse(value))}
 const records=data['relay-history']||[];validRecords(records);const audio=[],missing=[];
 for(let i=0;i<records.length;i++){const r=records[i],blob=await loadAttemptAudio(r.id);if(blob){const path='audio/'+i;zip.file(path,await blob.arrayBuffer());audio.push({id:r.id,path,type:blob.type})}else if(r.audioSaved)missing.push(r.title)}
 zip.file('manifest.json',JSON.stringify({format:'relay-backup',version:1,date:new Date().toISOString(),data,audio,missing}));
 return {blob:await zip.generateAsync({type:'blob',compression:'STORE'}),missing};
}
export async function importBackup(file){
 if(file.size>250*1024*1024)throw Error(t('backup.size'));
 const Zip=await zipper(),zip=await Zip.loadAsync(file),entry=zip.file('manifest.json');if(!entry)throw Error(t('backup.notRelay'));
 if((entry._data?.uncompressedSize||0)>10*1024*1024||Object.values(zip.files).reduce((n,f)=>n+(f._data?.uncompressedSize||0),0)>250*1024*1024)throw Error(t('backup.tooLarge'));
 const m=JSON.parse(await entry.async('string'));if(m.format!=='relay-backup'||m.version!==1||!m.data||!Array.isArray(m.audio))throw Error(t('backup.unsupported'));
 const incoming=clean(m.data['relay-history']||[]);validRecords(incoming);const current=JSON.parse(localStorage.getItem('relay-history')||'[]');validRecords(current);
 const byId=new Map(current.map(r=>[r.id,r])),mapping=new Map(),added=[];let skipped=0,conflicts=0;
 for(const r of incoming){const existing=byId.get(r.id);if(existing&&JSON.stringify(existing)===JSON.stringify(r)){skipped++;continue}const copy={...r};if(existing){copy.id=crypto.randomUUID();copy.title+=t('backup.importCopy');conflicts++}mapping.set(r.id,copy.id);added.push(copy)}
 const pending=[];const seen=new Set();
 for(const a of m.audio){if(!a||typeof a.id!=='string'||typeof a.path!=='string'||!/^audio\/\d+$/.test(a.path)||seen.has(a.id)||!incoming.some(r=>r.id===a.id))throw Error(t('backup.badAudioIndex'));seen.add(a.id);const e=zip.file(a.path);if(!e)throw Error(t('backup.missingAudioFile'));if(mapping.has(a.id)){const bytes=await e.async('uint8array');pending.push([mapping.get(a.id),new Blob([bytes],{type:typeof a.type==='string'?a.type:'application/octet-stream'})])}}
 for(const r of added)r.audioSaved=pending.some(([id])=>id===r.id);
 const writes=new Map([['relay-history',JSON.stringify([...added,...current])]]);
 // Existing settings and active drafts win; never replace current work silently.
 for(const key of keys.filter(k=>k!=='relay-history'))if(localStorage.getItem(key)===null&&m.data[key]!==undefined)writes.set(key,JSON.stringify(clean(m.data[key])));
 const before=new Map([...writes.keys()].map(k=>[k,localStorage.getItem(k)]));
 try{for(const [id,blob]of pending)await storeAttemptAudio(id,blob);for(const [key,value]of writes)localStorage.setItem(key,value)}catch(e){for(const [k,v]of before){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}throw Error(t('backup.importFailed'))}
 return {added:added.length,skipped,conflicts};
}
export function mountBackup(host){
 const section=document.createElement('article');section.className='card';section.innerHTML='<h2 data-i18n="backup.title">备份与迁移</h2><p data-i18n="backup.desc">将练习、评分、文稿、笔记、对话及已保存录音打包到 ZIP，在另一浏览器导入。不包含 API Key 或尚未保存的录音。备份包含私人练习内容，请妥善保管。</p><button data-export data-i18n="backup.export">导出备份 ZIP</button> <label data-i18n="backup.import">导入备份 <input data-import type="file" accept=".zip"></label><p data-i18n="backup.rules">相同记录跳过；同编号但内容不同的记录保留为导入副本。当前已有设置和视频草稿不覆盖。</p><p data-status role="status"></p><button data-refresh hidden>'+t('backup.refresh')+'</button>';
 const sync=()=>section.querySelectorAll('[data-i18n]').forEach(el=>{const k=el.dataset.i18n;if(el.childElementCount===0){el.textContent=t(k)}else{const tn=[...el.childNodes].find(n=>n.nodeType===3);if(tn)tn.nodeValue=t(k)}});
 sync();host.prepend(section);const out=section.querySelector('[data-status]'),button=section.querySelector('[data-export]'),input=section.querySelector('[data-import]');let busy=false;
 const run=async fn=>{if(busy)return;busy=true;button.disabled=input.disabled=true;out.textContent=t('backup.processing');try{await fn()}catch(e){out.textContent=e.message}finally{busy=false;button.disabled=input.disabled=false}};
 button.onclick=()=>run(async()=>{const {blob,missing}=await exportBackup(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Relay-backup-'+new Date().toISOString().slice(0,10)+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);out.textContent=t('backup.done')+(missing.length?' '+missing.length+' '+t('backup.missingAudio'):'')});
 input.onchange=()=>{const file=input.files[0];if(!file)return;run(async()=>{const r=await importBackup(file);out.textContent=t('backup.importDone').replace('{added}',r.added).replace('{skipped}',r.skipped).replace('{conflicts}',r.conflicts);section.querySelector('[data-refresh]').hidden=false}).finally(()=>input.value='')};
 section.querySelector('[data-refresh]').onclick=()=>location.reload();
}
