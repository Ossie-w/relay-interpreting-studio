import {hasFeedbackLanguage,hasBilingualFeedback,translateSavedFeedback,feedbackFailureMessage} from './feedback-language.js';
import {locateErrors,highlightParts} from './export-highlights.js';
import {paragraphEvidence} from './assessment-units.js';
import {difficultyField,validDifficulty} from './scoring-v5.js';
import {converse} from './video-conversation.js';
import {parseSubtitles,subtitleText} from './subtitles.js';
import {setupVideo,ask,videoID} from './learning.js?v=subtitles-20261127';
import {withDeepSeek} from './deepseek-access.js';
import {transcribeRecording} from './transcription.js?v=20261113c';
import {assess} from './assessment.js';
import {renderAssessment,bindAssessmentReferences} from './assessment-report.js';
import {storeAttemptAudio} from './attempt-audio.js';

const t=k=>window.relayT?window.relayT(k):k;
const el=id=>document.getElementById(id);
let speech,take,lastReport;
let discussion=[];
function renderVideoAssessment(){
 if(!lastReport||el('results').hidden)return;
 const current=lastReport;el('results').innerHTML=renderAssessment(current);bindAssessmentReferences(el('results'),current,()=>save(current));
 if(!hasFeedbackLanguage(current,localStorage.getItem('relay-lang')||'en')){
  const hint=el('results').querySelector('.feedbackStatus');
  translateSavedFeedback(current).then(()=>{let storageFailed=false;try{save(current)}catch{storageFailed=true}if(current===lastReport){renderVideoAssessment();if(storageFailed){const warning=document.createElement('p');warning.className='note';warning.textContent=localStorage.getItem('relay-lang')==='zh'?'评语已完成，但浏览器存储已满，刷新后可能需要重新生成。':'Feedback is ready but could not be saved in this browser.';el('results').prepend(warning)}}}).catch(()=>{if(!hint.isConnected||current!==lastReport)return;const message=feedbackFailureMessage(current,localStorage.getItem('relay-lang')||'en');if(!message){hint.remove();return}hint.textContent=message;const retry=document.createElement('button');retry.textContent=localStorage.getItem('relay-lang')==='zh'?'重试':'Retry';retry.onclick=renderVideoAssessment;hint.append(retry)});
 }
}
window.addEventListener('relay-language-change',renderVideoAssessment);
window.addEventListener('relay-feedback-progress',event=>{if(lastReport===event.detail){try{save(lastReport)}finally{renderVideoAssessment()}}});
function mountDifficulty(){el('videoDifficultyField').innerHTML=difficultyField('videoDifficulty',localStorage.getItem('relay-lang')||'en',speech?.selfDifficulty||'');el('videoDifficulty').onchange=()=>{if(speech){speech.selfDifficulty=el('videoDifficulty').value;saveDraft()}};}
mountDifficulty();
window.addEventListener('relay-language-change',mountDifficulty);
function renderPairs(){
 el('pairs').replaceChildren(...speech.pairs.map(pair=>{const li=document.createElement('li'),p=document.createElement('p');const source=document.createElement('div');source.className='pairSource';source.textContent=pair.source;if(Number.isFinite(pair.start)){const time=document.createElement('small');time.textContent=t('video.subtitleTime')+new Date(pair.start*1000).toISOString().slice(11,19)+' – '+new Date(pair.end*1000).toISOString().slice(11,19);source.append(document.createElement('br'),time)}p.textContent=pair.translation;li.append(source,p);return li}));
}
el('refreshPairs').onclick=()=>{if(!speech)return;renderPairs();el('pairsStatus').textContent=t('video.pairsRefreshed');};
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
 for(const id of ['videoModel','videoDir','take','recognize','evaluateVideo','confirmed','startVideo','refreshPairs','videoDifficulty','askVideo'])el(id).disabled=flags.size>0;
}
setupVideo(()=>({dir:el('videoDir').value,model:el('videoModel').value}),async material=>{
 if(speech&&(take||el('notes').value)&&!confirm(t('video.discardConfirm')))return false;
 speech={...material,id:crypto.randomUUID()};mountDifficulty();take=null;el('take').value='';el('notes').value='';el('confirmed').value='';el('feedback').textContent='';el('results').hidden=true;
 discussion=[];el('videoChat').replaceChildren();el('chatStatus').textContent='';
 el('pairsStatus').textContent='';lastReport=null;el('vocabText').textContent='';el('wordStatus').textContent='';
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
function save(rec){if(JSON.parse(localStorage.getItem('relay-deleted-records')||'[]').includes(rec.id))return;const records=JSON.parse(localStorage.getItem('relay-history')||'[]');localStorage.setItem('relay-history',JSON.stringify([rec,...records.filter(x=>x.id!==rec.id)]))}
el('evaluateVideo').onclick=async()=>{
 const transcript=el('confirmed').value.trim();
 if(!transcript){el('feedback').textContent=t('video.needTranscript');return}
 if(!validDifficulty(el('videoDifficulty').value)){el('feedback').textContent=localStorage.getItem('relay-lang')==='zh'?'请先选择本次内容难度。':'Choose the material difficulty first.';el('videoDifficulty').focus();return}
 speech.selfDifficulty=el('videoDifficulty').value;saveDraft();
 lock('score',true);
 try{
  const rec={...speech,transcript,notes:el('notes').value,date:new Date().toISOString(),assessmentStatus:'pending'};
  if(take){await storeAttemptAudio(rec.id,take);rec.audioSaved=true}
  save(rec);const report=await assess({...rec,blob:take},transcript,s=>el('feedback').textContent=s);
  Object.assign(rec,report,{reference:rec.pairs.map(p=>p.translation).join('\n\n'),assessmentStatus:'complete'});save(rec);lastReport=rec;
  el('results').hidden=false;renderVideoAssessment();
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
  if(speech===current){speech.vocabulary=r;el('vocabText').replaceChildren(fragment);saveDraft();}
 }catch(e){el('vocabText').textContent=e.message}finally{button.disabled=false}
};
el('exportWord').onclick=async()=>{
 const selected=new Set([...el('wordOptions').querySelectorAll('input:checked')].map(x=>x.value));
 const transcript=el('confirmed').value.trim(),out=el('wordStatus');
 try{
  if(!selected.size)throw Error(t('video.exportChoose'));
  if(selected.has('learner')&&!transcript)throw Error(t('video.exportNeedTranscript'));
  const comparison=selected.has('learner')&&(selected.has('source')||selected.has('reference'));
  if(selected.has('vocabulary')&&!speech.vocabulary)throw Error(t('video.exportNeedVocab'));
  if(comparison&&(!lastReport||lastReport.transcript!==transcript||lastReport.id!==speech.id))throw Error(t('video.exportNeedScore'));
  const marking=selected.has('learner')&&el('markExportErrors').checked;
  if(marking&&(!lastReport||lastReport.transcript!==transcript||lastReport.id!==speech.id))throw Error(t('video.exportNeedScore'));
  el('exportWord').disabled=true;lock('export',true);
  let marks=[];
  if(marking){out.textContent=t('video.markWorking');marks=lastReport.exportMarks||await withDeepSeek(t('video.markWorking'),request=>locateErrors(ask,request,lastReport));if(!marks.unresolvedIds?.length)lastReport.exportMarks=marks;else delete lastReport.exportMarks;save(lastReport);}
  const {Document,Packer,Paragraph,HeadingLevel,TextRun}=await import('./vendor/docx.js');
  const para=text=>new Paragraph({children:[new TextRun({text})],spacing:{after:90}});
  const markedPara=(text,quotes=[],learner=false)=>new Paragraph({children:highlightParts(text,quotes).map(part=>new TextRun({...part,...(learner?{color:'6B3FA0'}:{})})),spacing:{after:90}});
  const learnerQuotes=marks.flatMap(m=>m.learnerQuotes.map(quote=>({quote,context:m.evidence})));
  const learnerPara=text=>markedPara(text,learnerQuotes,true);
  const body=[new Paragraph({text:speech.title,heading:HeadingLevel.TITLE})];
  if(!comparison&&selected.has('learner'))body.push(...transcript.split(/\n+/).map(learnerPara));
  if(selected.has('source')||selected.has('reference'))speech.pairs.forEach((p,i)=>{
   body.push(new Paragraph({text:t('video.exportParagraph').replace('{n}',i+1),heading:HeadingLevel.HEADING_2}));
   if(selected.has('source'))body.push(markedPara(t('video.exportSource')+p.source,marks.filter(m=>Number.isInteger(m.paragraphIndex)?m.paragraphIndex===i:p.source.includes(m.source)).flatMap(m=>m.sourceQuotes.map(quote=>({quote,context:m.source})))));
   if(selected.has('reference'))body.push(para(t('video.exportReference')+p.translation));
   if(comparison)body.push(markedPara(t('video.exportLearner')+(paragraphEvidence(lastReport,i)||t('video.exportNoMatch')),marks.filter(m=>Number.isInteger(m.paragraphIndex)?m.paragraphIndex===i:p.source.includes(m.source)).flatMap(m=>m.learnerQuotes.map(quote=>({quote,context:m.evidence}))),true));
  });
  if(comparison){body.push(new Paragraph({text:t('video.exportFullTranscript'),heading:HeadingLevel.HEADING_2}),...transcript.split(/\n+/).map(learnerPara))}
  if(selected.has('vocabulary'))for(const [key,title] of Object.entries({terms:t('video.vocabTerms'),phrases:t('video.vocabPhrases'),patterns:t('video.vocabPatterns'),extension:t('video.vocabExtension')})){
   body.push(new Paragraph({text:title,heading:HeadingLevel.HEADING_2}),...speech.vocabulary[key].map(x=>para(x.en+' — '+x.zh)));
  }
  const blob=await Packer.toBlob(new Document({sections:[{children:body}]}));
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Relay-video-consecutive.docx';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);out.textContent=t('video.exportDone');if(marks.unresolvedIds?.length){const n=marks.unresolvedIds.length;out.textContent+=localStorage.getItem('relay-lang')==='zh'?' 已标注可确认的失误；另有 '+n+' 条未能完整定位，已跳过不确定位置。再次下载可重试。':' Verified errors are marked; '+n+' items could not be fully located. Uncertain spans were skipped. Download again to retry.';}
 }catch(e){out.textContent=e.message}finally{el('exportWord').disabled=false;lock('export',false)}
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
   speech.ideas=result.pairs.map(p=>p.source);speech.source=speech.ideas.join('\n\n');
   lastReport=null;el('results').hidden=true;renderPairs();el('pairsStatus').textContent=t('video.pairsRefreshed');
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
  speech=draft.speech;mountDifficulty();discussion=Array.isArray(draft.discussion)?draft.discussion:[];
  for(const id of ['notes','confirmed','captions','youtubeLink'])el(id).value=draft[id]||'';
  const saved=JSON.parse(localStorage.getItem('relay-history')||'[]').find(r=>r.id===speech.id&&r.transcript===el('confirmed').value.trim()&&r.source===speech.source&&JSON.stringify(r.pairs)===JSON.stringify(speech.pairs)&&Array.isArray(r.rows));if(saved){lastReport=saved;el('results').hidden=false;renderVideoAssessment();}
  el('videoDir').value=speech.dir;el('videoModel').value=speech.model;
  if(speech.vocabulary){const fragment=document.createDocumentFragment();for(const [key,title] of Object.entries({terms:t('video.vocabTerms'),phrases:t('video.vocabPhrases'),patterns:t('video.vocabPatterns'),extension:t('video.vocabExtension')})){const h=document.createElement('h3'),list=document.createElement('ul');h.textContent=title;for(const x of speech.vocabulary[key]||[]){const li=document.createElement('li');li.textContent=x.en+'　'+x.zh;list.append(li)}fragment.append(h,list)}el('vocabText').replaceChildren(fragment);}
  renderPairs();renderDiscussion();el('work').hidden=false;
  el('chatStatus').textContent=t('video.draftRestored');
  el('feedback').textContent=t('video.draftFeedback');
 }
}catch{el('chatStatus').textContent=t('video.draftFailed')}

window.addEventListener('relay-history-deleted',e=>{if(lastReport?.id===e.detail){lastReport=null;el('results').hidden=true}if(speech?.id===e.detail){speech.id=crypto.randomUUID();saveDraft()}});
