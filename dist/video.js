import {converse} from './video-conversation.js';
import {parseSubtitles,subtitleText} from './subtitles.js';
import {setupVideo,ask,videoID} from './learning.js?v=subtitles-20261127';
import {withDeepSeek} from './deepseek-access.js';
import {transcribeRecording} from './transcription.js?v=20261113c';
import {assess} from './assessment.js';
import {renderAssessment} from './assessment-report.js';
import {storeAttemptAudio} from './attempt-audio.js';

const t=k=>window.relayT?window.relayT(k):k;
const el=id=>document.getElementById(id);
let speech,take,lastReport;
let discussion=[];
function renderPairs(){
 el('pairs').replaceChildren(...speech.pairs.map(pair=>{const li=document.createElement('li'),p=document.createElement('p');const source=document.createElement('div');source.className='pairSource';source.textContent=pair.source;if(Number.isFinite(pair.start)){const time=document.createElement('small');time.textContent=t('video.subtitleTime')+new Date(pair.start*1000).toISOString().slice(11,19)+' – '+new Date(pair.end*1000).toISOString().slice(11,19);source.append(document.createElement('br'),time)}p.textContent=pair.translation;li.append(source,p);return li}));
}
function renderDiscussion(){
 el('videoChat').replaceChildren(...discussion.map(turn=>{const article=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=turn.question;p.textContent=turn.answer;p.style.whiteSpace='pre-wrap';article.append(h,p);return article}));
}
function saveDraft(){
 if(!speech)return;
 try{localStorage.setItem('relay-video-draft-v1',JSON.stringify({speech,discussion,notes:el('notes').value,confirmed:el('confirmed').value,captions:el('captions').value,youtubeLink:el('youtubeLink').value}));return true}
 catch{el('chatStatus').textContent=t('video.storageFull');return false}
}
const flags=new Set();
function lock(name,on){
 if(on)flags.add(name);else flags.delete(name);
 for(const id of ['videoModel','videoDir','take','recognize','evaluateVideo','confirmed','startVideo'])el(id).disabled=flags.size>0;
}
setupVideo(()=>({dir:el('videoDir').value,model:el('videoModel').value}),async material=>{
 if(speech&&(take||el('notes').value)&&!confirm(t('video.discardConfirm')))return false;
 speech={...material,id:crypto.randomUUID()};take=null;el('take').value='';el('notes').value='';el('confirmed').value='';el('feedback').textContent='';el('results').hidden=true;
 discussion=[];el('videoChat').replaceChildren();el('chatStatus').textContent='';
 lastReport=null;el('vocabText').textContent='';el('wordStatus').textContent='';
 renderPairs();
 saveDraft();el('work').hidden=false;el('work').scrollIntoView({behavior:'instant'});return true;
});
el('take').onchange=()=>{take=el('take').files[0];el('confirmed').value='';speech.original='';speech.id=crypto.randomUUID();el('results').hidden=true;el('feedback').textContent=''};
el('recognize').onclick=async()=>{
 if(!take){el('feedback').textContent=t('video.needRecording');return}
 lock('asr',true);
 try{
  const text=await transcribeRecording(take,speech.dir,s=>el('feedback').textContent=s,'cloud');
  if(!text.trim())throw Error(t('video.noSpeechRecording'));
  speech.original=text;el('confirmed').value=text;el('feedback').textContent=t('video.transcribed');
 }catch(e){el('feedback').textContent=e.message}finally{lock('asr',false)}
};
function save(rec){const records=JSON.parse(localStorage.getItem('relay-history')||'[]');localStorage.setItem('relay-history',JSON.stringify([rec,...records.filter(x=>x.id!==rec.id)]))}
el('evaluateVideo').onclick=async()=>{
 const transcript=el('confirmed').value.trim();
 if(!transcript){el('feedback').textContent=t('video.needTranscript');return}
 lock('score',true);
 try{
  const rec={...speech,transcript,notes:el('notes').value,date:new Date().toISOString(),assessmentStatus:'pending'};
  if(take){await storeAttemptAudio(rec.id,take);rec.audioSaved=true}
  save(rec);const report=await assess({...rec,blob:take},transcript,s=>el('feedback').textContent=s);
  Object.assign(rec,report,{reference:rec.pairs.map(p=>p.translation).join('\n\n'),assessmentStatus:'complete'});save(rec);lastReport=rec;
  el('results').innerHTML=renderAssessment(rec);el('results').hidden=false;
  el('feedback').textContent=t('video.savedHistory');
  el('results').scrollIntoView();
 }catch(e){el('feedback').textContent=e.message}finally{lock('score',false)}
};

el('vocab').onclick=async()=>{
 const current=speech,button=el('vocab');button.disabled=true;
 try{
  const r=await withDeepSeek(t('api.vocab'),request=>ask(request,'Return JSON with arrays terms, phrases, patterns, extension. Each item has strings en and zh. For a full talk aim for 10-14 key terms, 8-12 collocations, 5-8 reusable sentence frames, and 10-14 additional topic expressions. Ground the first three categories in the talk. For short input choose fewer relevant items. Avoid duplicates, examples and Markdown.',{source:current.source},current.model));
  const fragment=document.createDocumentFragment();
  for(const [key,title] of Object.entries({terms:t('video.vocabTerms'),phrases:t('video.vocabPhrases'),patterns:t('video.vocabPatterns'),extension:t('video.vocabExtension')})){
   const rows=r[key];if(!Array.isArray(rows)||!rows.length)throw Error(t('video.vocabIncomplete'));
   const heading=document.createElement('h3'),list=document.createElement('ul');heading.textContent=title;
   for(const item of rows){
    if(typeof item?.en!=='string'||typeof item.zh!=='string')throw Error(t('video.entryIncomplete'));
    const li=document.createElement('li');li.textContent=(item.en+'　'+item.zh).replace(/[#*]/g,'');list.append(li);
   }
   fragment.append(heading,list);
  }
  if(speech===current)el('vocabText').replaceChildren(fragment);
 }catch(e){el('vocabText').textContent=e.message}finally{button.disabled=false}
};
el('exportWord').onclick=async()=>{
 const selected=new Set([...el('wordOptions').querySelectorAll('input:checked')].map(x=>x.value));
 const transcript=el('confirmed').value.trim(),out=el('wordStatus');
 try{
  if(!selected.size)throw Error(t('video.exportChoose'));
  if(selected.has('learner')&&!transcript)throw Error(t('video.exportNeedTranscript'));
  const comparison=selected.has('learner')&&selected.size>1;
  if(comparison&&(!lastReport||lastReport.transcript!==transcript||lastReport.id!==speech.id))throw Error(t('video.exportNeedScore'));
  const {Document,Packer,Paragraph,HeadingLevel,TextRun}=await import('./vendor/docx.js');
  const para=text=>new Paragraph({children:[new TextRun({text})],spacing:{after:90}});
  const body=[new Paragraph({text:speech.title,heading:HeadingLevel.TITLE})];
  if(selected.size===1&&selected.has('learner'))body.push(...transcript.split(/\n+/).map(para));
  else speech.pairs.forEach((p,i)=>{
   body.push(new Paragraph({text:t('video.exportParagraph').replace('{n}',i+1),heading:HeadingLevel.HEADING_2}));
   if(selected.has('source'))body.push(para(t('video.exportSource')+p.source));
   if(selected.has('reference'))body.push(para(t('video.exportReference')+p.translation));
   if(comparison)body.push(para(t('video.exportLearner')+(lastReport.rows[i]?.evidence||t('video.exportNoMatch'))));
  });
  if(comparison){body.push(new Paragraph({text:t('video.exportFullTranscript'),heading:HeadingLevel.HEADING_2}),...transcript.split(/\n+/).map(para))}
  const blob=await Packer.toBlob(new Document({sections:[{children:body}]}));
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Relay-video-consecutive.docx';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);out.textContent=t('video.exportDone');
 }catch(e){out.textContent=e.message}
};

el('loadYoutube').onclick=()=>{
 try{
  const id=videoID(el('youtubeLink').value.trim());
  el('youtubePlayer').src='https://www.youtube-nocookie.com/embed/'+id;
  el('youtubePlayer').hidden=false;
  el('youtubeStatus').textContent=t('video.playerLoaded');
 }catch(e){el('youtubeStatus').textContent=e.message}
};
el('askVideo').onclick=async()=>{
 const question=el('videoQuestion').value.trim(),current=speech;
 if(!current||!question){el('chatStatus').textContent=t('video.chatPrompt');return}
 const button=el('askVideo');button.disabled=true;lock('chat',true);el('chatStatus').textContent=t('video.chatWorking');
 try{
  const result=await withDeepSeek(t('api.chat'),request=>converse(ask,request,current,discussion,question,el('videoModel').value,s=>el('chatStatus').textContent=s));
  if(current!==speech)return;
  if(result.pairs){
   speech.pairs=result.pairs;
   speech.reference=result.pairs.map(p=>p.translation).join('\n\n');
   [...el('pairs').children].forEach((li,i)=>{li.querySelector('p').textContent=result.pairs[i].translation});
  }
  if(result.pairs)result.answer=t('video.chatUpdated').replace('{n}',result.changed)+result.answer;
  discussion.push({question,answer:result.answer});
  const article=document.createElement('article'),heading=document.createElement('h3'),answer=document.createElement('p');
  heading.textContent=question;answer.textContent=result.answer;answer.style.whiteSpace='pre-wrap';article.append(heading,answer);el('videoChat').append(article);
  el('videoQuestion').value='';el('chatStatus').textContent=result.pairs?t('video.chatUpdatedStatus').replace('{n}',result.changed):t('video.chatDone');
   saveDraft();
 }catch(e){el('chatStatus').textContent=e.message}finally{button.disabled=false;lock('chat',false)}
};

el('captionSource').onchange=()=>{el('subtitleImport').hidden=el('captionSource').value!=='file'};
el('subtitleFile').onchange=async()=>{const file=el('subtitleFile').files[0];if(!file)return;try{if(file.size>2*1024*1024)throw Error(t('video.subtitleSize'));const raw=await file.text();const cues=parseSubtitles(raw);if(!cues.length&&!/\.txt$/i.test(file.name))throw Error(t('video.subtitleNoCues'));el('captions').value=raw;el('subtitleStatus').textContent=cues.length?t('video.subtitleImported').replace('{n}',cues.length):t('video.subtitlePlain');}catch(e){el('subtitleStatus').textContent=e.message}finally{el('subtitleFile').value=''}};
el('exportTxt').onclick=()=>{try{const raw=el('captions').value,cues=parseSubtitles(raw),text=cues.length?subtitleText(cues):raw.trim();if(!text)throw Error(t('video.needImport'));const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Relay-source-transcript.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);el('subtitleStatus').textContent=t('video.exportTxtDone');}catch(e){el('subtitleStatus').textContent=e.message}};

for(const id of ['notes','confirmed'])el(id).addEventListener('input',saveDraft);
try{
 const draft=JSON.parse(localStorage.getItem('relay-video-draft-v1')||'null');
 if(draft?.speech?.pairs?.length&&draft.speech.pairs.every(p=>typeof p.source==='string'&&typeof p.translation==='string')){
  speech=draft.speech;discussion=Array.isArray(draft.discussion)?draft.discussion:[];
  for(const id of ['notes','confirmed','captions','youtubeLink'])el(id).value=draft[id]||'';
  el('videoDir').value=speech.dir;el('videoModel').value=speech.model;
  renderPairs();renderDiscussion();el('work').hidden=false;
  el('chatStatus').textContent=t('video.draftRestored');
  el('feedback').textContent=t('video.draftFeedback');
 }
}catch{el('chatStatus').textContent=t('video.draftFailed')}
