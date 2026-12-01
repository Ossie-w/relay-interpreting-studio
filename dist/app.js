import {mountBackup} from './backup.js';
import {setupInsights} from './learning.js';
import {grade,renderAssessment} from './assessment-report.js';
import {storeAttemptAudio,loadAttemptAudio} from "./attempt-audio.js";
import {prepareTranscription,setTranscriptionMode,transcriptSegments,transcriptionEngine} from "./transcription.js?v=20261113c";
import {topics,weekdays,defaultPlan,directionName,clock,localDate,score,escapeHTML as esc,demoSpeech,example} from "./practice.js";
import {generateSpeech,reviseSpeechDuration,assess,transcribe} from "./trial-ai.js?v=score1";
import {sourcePlayer} from "./playback.js?v=20261112";
import {openMicrophone,microphoneProblem} from "./microphone.js";
import {cachedTimedNarration,prepareTimedSpeech} from "./timed-narration.js?v=20261118byok";
import {playableRecording} from "./recording.js";
import {cancelNarration} from "./trial-narration.js";
let narrationURL="",voiceJob=null,micTestURL="";
const $=id=>document.getElementById(id);
function read(key,fallback){try{return JSON.parse(localStorage.getItem("relay-"+key))??fallback}catch{return fallback}}
function write(key,value){localStorage.setItem("relay-"+key,JSON.stringify(value))}
let plan=read("plan",defaultPlan),records=read("history",[]),dir=plan.direction,topic=plan.topics[0],attempt=null,recorder=null,takeURL="",busy=false,speechRun=null,recordTimer=null,noticeTimer;
const today=()=>localDate(new Date());
let failedSettings=null;
dir=read("direction",plan.direction)==="zh"?"zh":"en";
function saveDaily(speech){
 const legacy=read("daily",null);
 if(legacy?.date===today()&&legacy.speech?.source&&["en","zh"].includes(legacy.speech.dir)&&!read("daily-"+legacy.speech.dir,null))write("daily-"+legacy.speech.dir,legacy);
 write("daily-"+speech.dir,{date:today(),speech});write("daily",{date:today(),speech});
}
function savedDaily(direction){
 const saved=read("daily-"+direction,null),legacy=read("daily",null);
 return [saved,legacy].find(item=>item?.date===today()&&item.speech?.dir===direction&&item.speech?.source)?.speech;
}
function clearGenerationError(){failedSettings=null;$("generationError").hidden=true;$("generationMessage").textContent=""}
function emptyDirection(){
 $("session").hidden=true;$("session").replaceChildren();
 $("heroTitle").textContent=t("studio.setup");
 $("heroDescription").textContent=directionName(dir)+" · "+t("studio.setupDesc");
 $("demo").textContent=t("studio.demo");
}
function notice(msg){$("notice").textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("notice").textContent="",6500)}
function status(s){const node=$("sessionstatus");if(node) node.textContent=s}
function busyState(value){busy=value;for(const button of document.querySelectorAll("[data-dir]"))button.disabled=value;for(const id of ["narrator","asrMode","generate","demo","retryGeneration","record","evaluate","saveOnly","retryASR","sourcePlay","finishSession","regenerate","easier","harder","testMic","uploadRecording","microphone","offlineExercise"])if($(id))$(id).disabled=value;if($("corrected"))$("corrected").disabled=value;if($("sampleAudio"))$("sampleAudio").controls=!value;if($("sourceSeek"))$("sourceSeek").disabled=value;if($("uploadRecording"))$("uploadRecording").disabled=value||!!attempt?.saved;if($("easier"))$("easier").disabled=value||attempt?.difficulty==="Beginner";if($("harder"))$("harder").disabled=value||attempt?.difficulty==="Advanced";}
function activeTimer(){
 let elapsed=0, since=null;
 return {
  start(){if(since===null)since=performance.now()},
  pause(){if(since!==null){elapsed+=performance.now()-since;since=null}},
  seconds(){return (elapsed+(since===null?0:performance.now()-since))/1000}
 };
}
function pauseSource(){
 $("sampleAudio")?.pause();
 speechRun?.pause();
}
function stopSpeech(){
 speechRun?.stop();$("sampleAudio")?.pause();$("replay")?.pause();$("micTestReplay")?.pause();
}
function discard(){if(recorder||busy||voiceJob){notice("Finish the current operation first.");return false}
 if(attempt&&!attempt.saved&&(attempt.blob||$("corrected")?.value.trim())&&!confirm("Start a new session and discard the unsaved attempt?"))return false;
 stopSpeech();voiceJob=null;cancelNarration();
 if(narrationURL)URL.revokeObjectURL(narrationURL);narrationURL="";
 if(micTestURL)URL.revokeObjectURL(micTestURL);micTestURL="";
 if(takeURL)URL.revokeObjectURL(takeURL);takeURL="";attempt=null;speechRun=null;return true;}
const svg=document.querySelector(".waves"),ns="http://www.w3.org/2000/svg";
for(let i=0;i<73;i++){const path=document.createElementNS(ns,"path");let d="";
 for(let x=0;x<=720;x+=5){const t=x/720,p=i/72,fade=Math.min(1,t*3);const y=158+42*Math.sin(t*7-.4)+Math.sin(t*10+p*2.5)*35+(p-.5)*(38+140*t)+fade*30*Math.sin(t*13-p*3.8);d+=(x?" L":"M")+x+" "+y.toFixed(2)}
 path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",i<28?"#bb9cf4":i<50?"#9f92ee":"#95d9c1");path.setAttribute("stroke-width",".95");path.setAttribute("opacity",String(.52+.3*i/72));svg.append(path)}
function controls(){for(const b of document.querySelectorAll("[data-dir]"))b.setAttribute("aria-pressed",b.dataset.dir===dir);$("topics").innerHTML=topics.map(t=>`<button type="button" data-topic="${esc(t)}" aria-pressed="${t===topic}">${esc(t)}</button>`).join("")}
$("directions").onclick=e=>{
 const next=e.target.closest("[data-dir]")?.dataset.dir;
 if(!next||next===dir)return;
 if(!discard())return;
 dir=next;try{write("direction",dir)}catch{}
 clearGenerationError();controls();
 const saved=savedDaily(dir);
 if(saved)newSession(saved,false);else emptyDirection();
};
$("topics").onclick=e=>{if(e.target.dataset.topic){topic=e.target.dataset.topic;controls()}};
$("duration").oninput=()=>$("target").textContent=clock(Number($("duration").value));
function row(rec){return `<button class="row" data-id="${esc(rec.id)}"><span class="mini" aria-hidden="true">≋</span><span><strong>${esc(rec.title)}</strong><small>${rec.fixture?"Classroom example":esc(new Date(rec.date).toLocaleDateString())} · ${["relay-sentence-2","relay-sentence-3","relay-level-4"].includes(rec.rubricVersion)?((rec.score==null?"内容 ":"综合 ")+grade(rec.score??rec.contentScore*1.25,rec)):Number.isFinite(rec.score)?rec.score+"%":Number.isFinite(rec.contentScore)&&Array.isArray(rec.rows)?"Content "+rec.contentScore+"/80":"Saved · awaiting assessment"}</small></span><em>›</em></button>`}
function dashboard(){
 const now=new Date(),seconds=records.filter(r=>localDate(new Date(r.date))===today()).reduce((n,r)=>n+(r.listenSeconds||0)+(r.recordSeconds||0),0);
 $("goal").innerHTML=`<div class="goalnum">${Math.floor(seconds/60)} <span>/ ${plan.minutes} min</span></div><div class="progress"><i style="width:${Math.min(100,seconds/(plan.minutes*60)*100)}%"></i></div><p class="muted">${plan.days.includes(now.getDay())?"Scheduled practice today":"Optional practice day"}</p><div class="week">${[1,2,3,4,5,6,0].map(d=>`<span class="${d===now.getDay()?"today":""}">${weekdays[d][0]}<b title="${weekdays[d]}">${plan.days.includes(d)?"•":"–"}</b></span>`).join("")}</div>`;
 $("recent").innerHTML=(records.length?records.slice(0,2):[example()]).map(row).join("");
}
function planView(){
 $("plan").innerHTML=`<form id="planForm" class="card"><div class="cardheading"><div class="tile">◷</div><div><h2>${t("plan.title")}</h2><p>${t("plan.direction")}</p></div></div><fieldset><legend>${t("plan.direction")}</legend><select name="direction">${["en","zh"].map(d=>`<option value="${d}" ${plan.direction===d?"selected":""}>${directionName(d)}</option>`).join("")}</select></fieldset><fieldset><legend>${t("plan.minutes")}</legend><input type="number" name="minutes" value="${plan.minutes}" min="1" max="240" required aria-label="Daily target in minutes"></fieldset><fieldset><legend>${t("plan.days")}</legend>${weekdays.map((w,i)=>`<label class="choice"><input type="checkbox" name="days" value="${i}" ${plan.days.includes(i)?"checked":""}> ${w}</label>`).join("")}</fieldset><fieldset><legend>${t("plan.topics")}</legend>${topics.map(t=>`<label class="choice"><input type="checkbox" name="topics" value="${t}" ${plan.topics.includes(t)?"checked":""}> ${t}</label>`).join("")}</fieldset><button class="action">${t("plan.save")}</button></form>`;
 $("planForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),days=f.getAll("days").map(Number),themes=f.getAll("topics");if(!days.length||!themes.length)return notice("Choose at least one day and one topic.");const next={days,topics:themes,minutes:Number(f.get("minutes")),direction:f.get("direction")};try{write("plan",next);plan=next;dir=plan.direction;topic=plan.topics[0];controls();dashboard();notice("Daily plan saved.")}catch{notice("Browser storage unavailable. Your plan could not be saved.")}};
}
function historyView(){ $("history").innerHTML=`<article class="card"><h2>${t("history.attempts")}</h2><p class="secondary block">${records.length?t("history.saved"):t("history.empty")}</p>${records.map(row).join("")}</article><article class="card"><h2>${t("history.examples")}</h2><button id="offlineExercise" class="block">${t("history.open")}</button><p class="secondary block">${t("history.examplesDesc")}</p><select id="examplesDir" aria-label="Example direction"><option value="en">English → Mandarin</option><option value="zh">Mandarin → English</option></select><div id="samples"></div></article>`;
 mountBackup($("history"));
 setupInsights(records);
 $("offlineExercise").onclick=()=>{if(discard()){location.hash="#studio";newSession(demoSpeech($("examplesDir").value))}};
 const draw=()=>$("samples").innerHTML=["faithful","number","omission"].map((v,i)=>{const r=example($("examplesDir").value,v);return row({...r,title:["Faithful paraphrase","Changed number","Omitted idea"][i]})}).join("");$("examplesDir").onchange=draw;draw()}

const I18N={en:{'nav.studio':'Studio','nav.video':'Video','nav.numbers':'Numbers','nav.plan':'Training plan','nav.history':'History','nav.check':'Device check','studio.setup':'Set up a session','studio.setupDesc':'Choose your speech and interpreting direction.','studio.direction':'Interpreting direction','studio.en2zh':'English → Mandarin','studio.zh2en':'Mandarin → English','studio.topic':'Speech topic','studio.brief':'Instructions for DeepSeek','studio.briefPh':'For example: simulate a university hearing and add two budget figures.','studio.model':'Manuscript model','studio.difficulty':'Difficulty','studio.beginner':'Beginner','studio.intermediate':'Intermediate','studio.advanced':'Advanced','studio.duration':'Target duration','studio.generate':'Generate speech','studio.hint':'DeepSeek · Use your own API key for manuscript generation and natural voice.','studio.demo':'Set up your practice','plan.title':'Training plan','plan.direction':'Default direction','plan.minutes':'Daily target in minutes','plan.days':'Practice days','plan.topics':'Preferred topics','plan.save':'Save plan','history.title':'Practice history','history.attempts':'Your attempts','history.saved':'Saved on this browser.','history.empty':'Your completed practice will appear here.','history.examples':'Prepared examples','history.open':'Open offline practice','history.examplesDesc':'Prepared assessments for the same speech. Choose a direction to compare outcomes.','numbers.title':'Number drill','numbers.dir':'Direction','numbers.range':'Range','numbers.difficulty':'Difficulty','numbers.rate':'Speed','numbers.listen':'Listen again','numbers.reveal':'Show the number','numbers.check':'Check answer','numbers.next':'Next','numbers.review':'Retry missed numbers','numbers.hint':'Use the device voice, no API key required.','video.title':'Video consecutive','video.source':'Transcript or subtitles','video.direction':'Translation direction','video.model':'Translation model','video.paste':'Paste transcript or subtitles','video.import':'Import subtitles or TXT','video.translate':'Segment and translate','video.notes':'Notes','video.chat':'Discuss with DeepSeek','video.export':'Export Word document','video.vocab':'Vocabulary and topic expansion','backup.title':'Backup & migration','backup.desc':'Package practice, scores, manuscripts, notes, chat and saved recordings into a ZIP and import it in another browser. API keys and unsaved recordings are excluded. Keep this file safe.','backup.export':'Export backup ZIP','backup.import':'Import backup','backup.rules':'Identical records are skipped; same-ID but different records are kept as imported copies. Existing settings and video drafts are not overwritten.','backup.processing':'Processing, keep this page open…','backup.done':'Backup created.','backup.missingAudio':'recordings could not be read from this browser; their text is still backed up.','insights.title':'Personal practice feedback','insights.analyze':'Analyze recent records with DeepSeek','insights.ready':'Send the date, direction, difficulty and feedback summary of your last {n} scores to DeepSeek to find recurring problems.','insights.empty':'Complete at least two AI scores to see cross-practice feedback.','insights.working':'Comparing recent practice…'},zh:{'nav.studio':'练习室','nav.video':'视频长交传','nav.numbers':'数字练习','nav.plan':'训练计划','nav.history':'历史记录','nav.check':'设备检查','studio.setup':'设置练习','studio.setupDesc':'选择你的演讲方向和口译方向。','studio.direction':'口译方向','studio.en2zh':'英语 → 中文','studio.zh2en':'中文 → 英语','studio.topic':'演讲主题','studio.brief':'给 DeepSeek 的练习要求','studio.briefPh':'例如：模拟大学听证会，加入两组预算数字。','studio.model':'文稿模型','studio.difficulty':'难度','studio.beginner':'初级','studio.intermediate':'进阶','studio.advanced':'高级','studio.duration':'目标时长','studio.generate':'生成演讲稿','studio.hint':'DeepSeek · 使用你自己的 API Key 生成文稿和自然语音。','studio.demo':'设置你的练习','plan.title':'训练计划','plan.direction':'默认方向','plan.minutes':'每日目标分钟数','plan.days':'练习日','plan.topics':'偏好主题','plan.save':'保存计划','history.title':'练习历史','history.attempts':'你的练习','history.saved':'已保存在当前浏览器。','history.empty':'你完成的练习会显示在这里。','history.examples':'准备示例','history.open':'打开离线练习','history.examplesDesc':'同一篇演讲的准备评分，选择方向进行对照。','numbers.title':'数字练习','numbers.dir':'方向','numbers.range':'范围','numbers.difficulty':'难度','numbers.rate':'朗读速度','numbers.listen':'听数字 / 重听','numbers.reveal':'显示题目','numbers.check':'核对答案','numbers.next':'下一题','numbers.review':'重练本轮错题','numbers.hint':'使用设备系统语音，无需 API Key。','video.title':'视频长交传','video.source':'原文稿或字幕','video.direction':'翻译方向','video.model':'翻译模型','video.paste':'直接粘贴文稿 / 字幕','video.import':'导入字幕或 TXT','video.translate':'智能断句并翻译','video.notes':'口译笔记','video.chat':'与 DeepSeek 讨论文稿','video.export':'导出 Word 文档','video.vocab':'词汇与话题拓展','backup.title':'备份与迁移','backup.desc':'将练习、评分、文稿、笔记、对话及已保存录音打包到 ZIP，在另一浏览器导入。不包含 API Key 或尚未保存的录音。请妥善保管。','backup.export':'导出备份 ZIP','backup.import':'导入备份','backup.rules':'相同记录跳过；同编号但内容不同的记录保留为导入副本。当前已有设置和视频草稿不覆盖。','backup.processing':'正在处理，请保持页面打开…','backup.done':'备份已生成。','backup.missingAudio':'条记录的录音已无法从本浏览器读取，其文字仍已备份。','insights.title':'个人练习反馈','insights.analyze':'用 DeepSeek 分析近期记录','insights.ready':'将最近 {n} 次评分的日期、方向、难度和反馈摘要发送给 DeepSeek，分析反复出现的问题。','insights.empty':'完成至少两次 AI 评分后可查看跨练习反馈。','insights.working':'正在比较近期练习…'}};
let uiLang=(localStorage.getItem('relay-lang')||'en')==='zh'?'zh':'en';
function t(k){return I18N[uiLang][k]||I18N.en[k]||k}
function applyLang(){document.querySelectorAll('[data-i18n]').forEach(el=>{if(el.childElementCount===0){el.textContent=t(el.dataset.i18n)}else{const tn=[...el.childNodes].find(n=>n.nodeType===3);if(tn)tn.nodeValue=t(el.dataset.i18n)}});document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{el.placeholder=t(el.dataset.i18nPlaceholder)});document.querySelectorAll('[data-i18n-label]').forEach(el=>{el.setAttribute('aria-label',t(el.dataset.i18nLabel))});if(window.relayAfterLang)window.relayAfterLang();}
function setLang(l){uiLang=l;try{localStorage.setItem('relay-lang',l)}catch{};[$('langSwitch'),$('langSwitchTop')].forEach(sw=>{if(sw)sw.classList.toggle('zh',l==='zh')});applyLang()}
function ic(d){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'}
function homeView(){
 const root=$('homeBento');if(!root)return;
 const saved=savedDaily(dir);
 const seconds=records.filter(r=>localDate(new Date(r.date))===today()).reduce((n,r)=>n+(r.listenSeconds||0)+(r.recordSeconds||0),0);
 const pct=Math.min(100,seconds/(Math.max(1,plan.minutes)*60)*100);
 root.innerHTML=''
  +'<a class="bento-card bento-primary" href="#studio"><span class="bento-kicker">'+esc(t('home.today'))+'</span><strong id="homeTodayTitle">'+esc(saved?.title||(uiLang==='zh'?'还没有今天的练习':'No practice yet'))+'</strong><p id="homeTodayMeta">'+esc(saved?directionName(saved.dir)+' · '+clock(saved.target):(uiLang==='zh'?'进入练习室开始':'Start in the studio'))+'</p><span class="bento-cta">'+esc(t('home.start'))+'</span></a>'
  +'<a class="bento-card" href="#video">'+ic('M4 6h12v12H4zM16 10l5-3v10l-5-3z')+'<strong>'+esc(t('nav.video'))+'</strong><p>'+esc(t('home.video'))+'</p></a>'
  +'<a class="bento-card" href="#numbers">'+ic('M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z')+'<strong>'+esc(t('nav.numbers'))+'</strong><p>'+esc(t('home.numbers'))+'</p></a>'
  +'<a class="bento-card" href="#plan">'+ic('M5 4h14v16H5zM8 8h8M8 12h8M8 16h5')+'<strong>'+esc(t('nav.plan'))+'</strong><p>'+esc(t('home.plan'))+'</p></a>'
  +'<a class="bento-card" href="#history">'+ic('M12 7v5l3 2M5 3h14v18H5z')+'<strong>'+esc(t('nav.history'))+'</strong><p>'+esc(t('home.history'))+'</p></a>'
  +'<div class="bento-card bento-goal"><span class="bento-kicker">'+esc(t('home.goal'))+'</span><div class="goalnum">'+Math.floor(seconds/60)+' <span>/ '+plan.minutes+' min</span></div><div class="progress"><i style="width:'+pct+'%"></i></div><p class="muted">'+esc(records.length?(uiLang==='zh'?'今天已记录':'Recorded today'):(uiLang==='zh'?'还没有记录':'No records yet'))+'</p></div>';
}
const drawer=$('drawer'),toggle=$('drawerToggle'),overlay=$('drawerOverlay'),hamburger=$('hamburger');
function closeMobileDrawer(){document.body.classList.remove('mobile-drawer-open');if(overlay)overlay.hidden=true;if(hamburger)hamburger.setAttribute('aria-expanded','false')}
function setDrawerOpen(open){document.body.classList.toggle('drawer-open',open);if(toggle)toggle.setAttribute('aria-expanded',String(open))}
let drawerOpen=localStorage.getItem('relay-drawer-open')==='1';
setDrawerOpen(drawerOpen);
if(toggle)toggle.onclick=()=>{drawerOpen=!drawerOpen;setDrawerOpen(drawerOpen);try{localStorage.setItem('relay-drawer-open',drawerOpen?'1':'0')}catch{}};
if(hamburger)hamburger.onclick=()=>{document.body.classList.add('mobile-drawer-open');if(overlay)overlay.hidden=false;hamburger.setAttribute('aria-expanded','true')};
if(overlay)overlay.onclick=closeMobileDrawer;
[$('langSwitch'),$('langSwitchTop')].forEach(sw=>{if(sw)sw.onclick=()=>setLang(uiLang==='zh'?'en':'zh')});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.body.classList.contains('mobile-drawer-open'))closeMobileDrawer();if($('detail').open)$('detail').close()}});
setLang(uiLang);

const modeSwitch=$('modeSwitch'),modeSwitchTop=$('modeSwitchTop');
function applyTheme(){const day=localStorage.getItem('relay-theme')==='day';document.body.classList.toggle('day',day);[$('modeSwitch'),$('modeSwitchTop')].forEach(el=>{if(el)el.setAttribute('aria-pressed',String(!day))});}
[$('modeSwitch'),$('modeSwitchTop')].forEach(el=>{if(el)el.onclick=()=>{const day=!document.body.classList.contains('day');localStorage.setItem('relay-theme',day?'day':'night');applyTheme()}});
function updateGarden(){const g=$('garden'),p=$('gardenPoints');if(!g)return;g.hidden=(location.hash.slice(1)||'home')!=='home';if(p){const pts=Math.floor(records.reduce((n,r)=>n+(r.listenSeconds||0)+(r.recordSeconds||0),0));p.textContent=pts+' pts';}}
applyTheme();
function route(){
 const route=["studio","plan","history","video","numbers"].includes(location.hash.slice(1))?location.hash.slice(1):"studio";
 for(const name of ["studio","plan","history","video","numbers"])$(name).hidden=name!==route;
 document.querySelectorAll("nav a").forEach(a=>{a.classList.toggle("active",a.hash==="#"+route);if(a.classList.contains("active"))a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
 $("title").textContent={home:"What to practise today",numbers:"数字听辨与换算",studio:"Practice studio",video:"YouTube 视频长交传",plan:"Training plan",history:"Practice history"}[route];
 records=read("history",[]);if(route==="plan")planView();if(route==="history")historyView();dashboard();updateGarden();
}
window.addEventListener("hashchange",()=>{if(recorder && recorder.state!=="inactive")finishRecording();stopSpeech();route()});
function showReport(r){if(r.rubricVersion&&Array.isArray(r.rows)){const report=$("report");report.innerHTML=renderAssessment(r);if(!$("detail").open)$("detail").showModal();return}if(!Array.isArray(r.rows))return showPending(r);$("report").innerHTML=`<small class="kicker">${r.fixture?"PREPARED CLASSROOM EXAMPLE":"SAVED PRACTICE"}</small><h2>${esc(r.title)}</h2><p class="meta">${esc(directionName(r.dir))} · ${esc(r.topic)}${r.difficulty?" · "+esc(r.difficulty):""}${r.date?" · "+esc(new Date(r.date).toLocaleString()):""}</p><div class="block"><div class="score">${r.score}%</div><b>${r.fixture?"Prepared meaning-accuracy example":"AI-estimated meaning accuracy"}</b><p>Accurate = 1 · Partial = ½ · Omitted or contradicted = 0</p></div><h3>Idea breakdown</h3>${r.rows.map((item,i)=>`<div class="verdict"><b>Idea ${i+1} · ${item.points}/1</b><p>${esc(item.source)}</p><p class="strong">${item.evidence?"“"+esc(item.evidence)+"”":"No matching passage"}</p><p>${esc(item.reason)}</p></div>`).join("")}<h3>Next exercise</h3><p>${esc(r.suggestion)}</p><details><summary>Manuscript and transcripts</summary><h3>Source manuscript</h3><p>${esc(r.source)}</p><h3>Original transcription</h3><p>${esc(r.original)||"Manually entered attempt"}</p><h3>Reviewed transcript</h3><p>${esc(r.transcript)}</p></details><p class="note">Target ${clock(r.target)} · Speech ${r.speechSeconds==null?"unmeasured":clock(r.speechSeconds)} · Recording ${r.recordSeconds==null?"—":clock(r.recordSeconds)}</p>`;if(!$("detail").open)$("detail").showModal();}
document.addEventListener("click",e=>{const id=e.target.closest("[data-id]")?.dataset.id;if(!id)return;const r=records.find(x=>x.id===id);if(r)showReport(r);else if(id.startsWith("example-")){const [,d,v]=id.split("-");showReport(example(d,v))}});
document.querySelector(".close").onclick=()=>$("detail").close();
function connectAudio(audio,session){
 let start=null;const finish=()=>{if(start!==null){session.listenSeconds+=Math.max(0,(performance.now()-start)/1000);start=null}};
 audio.onratechange=()=>{
  const select=$("playbackSpeed");
  if(!Array.from(select.options).some(option=>Number(option.value)===audio.playbackRate))
   select.add(new Option(audio.playbackRate+"×",audio.playbackRate));
  select.value=String(audio.playbackRate);
 };
 audio.onloadedmetadata=()=>{if(Number.isFinite(audio.duration)){session.speechSeconds=audio.duration;$("playtime").textContent="Source duration · "+clock(audio.duration)}};
 audio.onplaying=()=>{if(start===null)start=performance.now()};audio.onpause=finish;audio.onended=finish;
 audio.addEventListener("play",()=>$("replay").pause());
}
function mountNarration(session,blob,message){
 if(attempt!==session||!($("sourcePlay")||$("sampleAudio")))return;
 speechRun?.stop();speechRun=null;
 const audio=document.createElement("audio");audio.id="sampleAudio";
 audio.controls=!busy||recorder?.state==="paused";
 ($("sourcePlay")||$("sampleAudio")).replaceWith(audio);$("sourceSeek")?.remove();$("naturalVoice").hidden=true;
 connectAudio(audio,session);
 if(narrationURL)URL.revokeObjectURL(narrationURL);
 narrationURL=URL.createObjectURL(blob);audio.src=narrationURL;
 audio.preservesPitch=true;audio.playbackRate=Number($("playbackSpeed").value);
 $("voiceStatus").textContent=message;
}
async function prepareNarration(session){
 if(!voiceJob&&(busy||session.blob||$("corrected").value.trim())){notice("Prepare the timed source audio before recording or entering your interpretation.");return}
 const button=$("naturalVoice"),message=$("voiceStatus");
 if(voiceJob){
  voiceJob=null;cancelNarration();button.textContent="Prepare natural voice";
  message.textContent="Preparation cancelled. Saved model files are kept.";busyState(false);return;
 }
 const job={};voiceJob=job;busyState(true);button.textContent="Cancel preparation";
 try{
  const result=await prepareTimedSpeech(session,text=>{
   if(voiceJob===job&&attempt===session)message.textContent=text;
  },reviseSpeechDuration,()=>voiceJob===job&&attempt===session);
  if(voiceJob!==job||attempt!==session)return;
  Object.assign(session,result.speech);
  $("session").querySelector("h2").textContent=session.title;
  $("manuscript").textContent=session.source;
  $("session").querySelector(".meta").textContent=session.topic+" · "+session.difficulty+" · "+directionName(session.dir)+" · Target "+clock(session.target)+" · Verified at 1×";
  hero(session);
  try{saveDaily(result.speech)}catch{}
  mountNarration(session,result.blob,(result.reused?"Saved natural voice restored. Ready to play.":
   result.saved?"Natural voice ready and saved in this browser.":"Natural voice ready. Browser storage is unavailable; this track lasts for this session.")+(result.warning?" "+result.warning:""));
 }catch(error){
  if(voiceJob===job&&attempt===session){
   button.textContent="Prepare natural voice";
   message.textContent="Timed natural voice unavailable. You can use the untimed system preview. "+error.message;
  }
 }finally{if(voiceJob===job){voiceJob=null;busyState(false)}}
}
function hero(speech){
 $("heroLabel").textContent=speech.mode==="Classroom demo"?"OFFLINE PRACTICE":"TODAY’S PRACTICE";
 $("heroTitle").textContent=speech.title;
 $("heroDescription").textContent=speech.topic+" · "+(speech.difficulty||"Beginner")+" · "+directionName(speech.dir)+" · "+clock(speech.target);
 $("demo").textContent="▶ Start this practice";
}
function newSession(speech,scroll=true){
 dir=speech.dir;topic=speech.topic;controls();
 $("duration").value=speech.target;$("target").textContent=clock(speech.target);$("difficulty").value=speech.difficulty||"Beginner";
 try{write("direction",dir)}catch{}
 attempt={...speech,id:crypto.randomUUID(),original:"",recordSeconds:0,listenSeconds:0,speechSeconds:null,blob:null,saved:false};
 hero(speech);
 $("session").hidden=false;$("session").innerHTML=`<small class="kicker">${esc(speech.mode.toUpperCase())}</small><h2>${esc(speech.title)}</h2><div class="wrap"><button id="regenerate" class="regenerate">↻ Regenerate</button><button id="easier" class="regenerate" ${speech.difficulty==="Beginner"?"disabled":""}>− 简单一点</button><button id="harder" class="regenerate" ${speech.difficulty==="Advanced"?"disabled":""}>+ 难一点</button></div><p class="meta">${esc(speech.topic)}${speech.difficulty?" · "+esc(speech.difficulty):""} · ${directionName(speech.dir)} · Target ${clock(speech.target)}${speech.estimatedSeconds?" · Estimated "+clock(speech.estimatedSeconds)+" at 1×":""}</p><div class="block"><h3>1. Listen to the source</h3>${speech.mode==="Classroom demo"?`<audio id="sampleAudio" controls preload="metadata" src="./commute-${speech.dir}.wav"></audio>`:`<button class="action" id="naturalVoice">Prepare natural voice</button> <button id="sourcePlay">▶ Listen now</button>`}<label class="speedControl">Playback speed <select id="playbackSpeed">${[0.75,0.8,0.85,0.9,1,1.25,1.5,2].map(rate=>`<option value="${rate}" ${rate===1?"selected":""}>${rate}×</option>`).join("")}</select></label>${speech.mode==="Classroom demo"?"":`<input type="range" id="sourceSeek" class="sourceSeek" aria-label="Source playback position" min="0" value="0" step="1">`}<p class="note" id="playtime"></p>${speech.mode==="Classroom demo"?"":`<p class="note" id="voiceStatus" role="status">Listen now uses your device voice immediately, without waiting for natural-voice synthesis. Prepare natural voice verifies actual audio against your target at 1×. Short or long manuscripts are rewritten; system playback is an untimed preview. Your browser sends the source manuscript to DeepSeek for narration.</p>`}<details><summary>Reveal manuscript</summary><p id="manuscript">${esc(speech.source)}</p><label>向 DeepSeek 提出修改 <textarea id="followup" rows="2" maxlength="1600" placeholder="例如：保留主题，把第二段改成对话。"></textarea></label><button type="button" id="sendRevision">发送并改写</button></details></div><div class="block sectionrule"><h3>2. Record your interpretation</h3><p class="note">Interpret into ${speech.dir==="en"?"Mandarin":"English"}. You can also enter your interpretation below.</p><details id="recordSettings"><summary>麦克风、录音上传与转写设置</summary><label class="micChoice">Microphone <select id="microphone" aria-label="Microphone"><option value="">System default microphone</option></select></label><button id="testMic">Test microphone · 5s</button><div class="micMonitor"><meter id="micLevel" min="0" max="1" value="0" aria-label="Microphone input level"></meter><p id="micStatus" class="note" role="status">Speak after starting: the input bar should move.</p></div><div id="micTestResult" hidden><p class="note">Your five-second microphone test · replay to check your voice</p><audio id="micTestReplay" controls aria-label="Microphone test recording"></audio></div><details id="micHelp"><summary>Microphone connection &amp; help</summary><p id="micDiagnostics" class="note">Permission and input status appear after a test.</p><p class="note">In an embedded Codex / ChatGPT window, test this same link in standalone Edge or Chrome if no input arrives. Allow microphone access in both the browser and Windows Settings → Privacy &amp; security → Microphone, including desktop apps.</p><button id="copySiteLink">Copy link for Edge / Chrome</button></details><label class="micChoice">Or upload a recording <input id="uploadRecording" type="file" accept="audio/*"></label></details><div class="wrap block"><button id="record">● &nbsp; Start recording</button><button id="finishRecording" hidden>■ Finish recording</button><span id="rectime" class="note"></span></div><audio hidden id="replay" controls></audio><button id="retryASR" hidden>Retry transcription</button></div><div class="block sectionrule"><h3>3. Review and assess</h3><label for="corrected" class="field">Your reviewed transcript</label><p id="transcriptStatus" class="note" role="status">Finish a recording to transcribe it automatically.</p><textarea id="corrected" rows="5" placeholder="Your transcript appears here. You can correct recognition errors before assessment."></textarea><details id="originalBox" hidden><summary>Original transcription</summary><p id="originalText"></p></details><button id="saveOnly">Save practice without assessment</button> <button class="action" id="evaluate">Assess and save attempt</button><small>Scoring sends the source and reviewed transcript to DeepSeek Pro using your balance. Cloud transcription sends audio only when selected.</small></div><div role="status" class="sessionstatus" id="sessionstatus"></div>`;
 $("uploadRecording").parentElement.insertAdjacentHTML('beforebegin',`<label class="micChoice">Transcription <select id="asrMode" aria-describedby="asrHelp"><option value="cloud">DeepSeek · 发送本次录音至云端</option><option value="enhanced">增强 · Enhanced</option><option value="lightweight">轻量 · Lightweight</option></select></label><p id="asrHelp" class="note">Enhanced uses Whisper small with GPU acceleration (first download ≈586 MB, saved for reuse). Without a supported GPU, it uses lightweight Whisper tiny. Whisper runs locally. Select DeepSeek to send your recording directly to DeepSeek for paid transcription. Lightweight uses a smaller download but may miss more detail.</p>`);
 if(speech.videoId&&/^[A-Za-z0-9_-]{11}$/.test(speech.videoId)){
  const player=document.createElement('iframe');player.title='YouTube practice video';player.src='https://www.youtube-nocookie.com/embed/'+speech.videoId;player.style.cssText='width:100%;aspect-ratio:16/9;border:0';player.allowFullscreen=true;
  $('playbackSpeed').closest('.block').prepend(player);
  const details=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('p');
  summary.textContent='视频逐句参考译文';body.textContent=speech.pairs.map(p=>p.source+'\n'+p.translation).join('\n\n');details.append(summary,body);$('manuscript').parentElement.after(details);
 }
 $("sendRevision").onclick=()=>{const message=$("followup").value.trim();if(!message)return;$("briefMessage").value=message;generateSession({dir:speech.dir,topic:speech.topic,target:speech.target,difficulty:speech.difficulty})};
 const recordingButtons=$("record").parentElement;
 const playback=$("playbackSpeed").closest(".block");
 playback.insertBefore(recordingButtons,playback.querySelector("#playtime"));
 $("asrMode").value=read("asr-mode","enhanced")==="lightweight"?"lightweight":"enhanced";
 setTranscriptionMode($("asrMode").value);
 $("asrMode").onchange=()=>{setTranscriptionMode($("asrMode").value);write("asr-mode",$("asrMode").value==="cloud"?"enhanced":$("asrMode").value);$("transcriptStatus").textContent="Transcription mode changed. Record, upload, or retry your saved recording.";if(attempt.blob&&!attempt.saved)$("retryASR").hidden=false};
 $("playbackSpeed").onchange=()=>{
  const audio=$("sampleAudio");
  if(audio)audio.playbackRate=Number($("playbackSpeed").value);
  else speechRun?.changeRate();
 };
 if($("sampleAudio")){
 connectAudio($("sampleAudio"),attempt);
 }else if(speech.videoId){
  for(const id of ["sourcePlay","naturalVoice","sourceSeek","voiceStatus","playbackSpeed","regenerate","easier","harder","followup","sendRevision"]){const control=$(id);if(control)(control.closest("label")||control).hidden=true}
 }else{
  const session=attempt;
  session.voice=read("deepseek-voice","stella")==="tide"?"tide":"stella";
  $("naturalVoice").insertAdjacentHTML("beforebegin",'<label class="speedControl">自然语音 <select id="narrator"><option value="stella">海星 · 女声</option><option value="tide">暗潮 · 男声</option></select></label> ');
  $("narrator").value=session.voice;
  $("narrator").onchange=()=>{
   if(session.blob||$("corrected").value.trim()){ $("narrator").value=session.voice;notice("Choose the narrator before recording.");return }
   session.voice=$("narrator").value;try{write("deepseek-voice",session.voice)}catch{}
   if($("sampleAudio")){$("sampleAudio").pause();$("sampleAudio").hidden=true}
   $("naturalVoice").hidden=false;$("naturalVoice").textContent="Prepare natural voice";
   $("voiceStatus").textContent="Prepare the selected voice to listen.";
  };
  const initialVoice=session.voice;
  $("naturalVoice").onclick=()=>prepareNarration(session);
  cachedTimedNarration(session).then(blob=>{
   if(blob&&attempt===session&&session.voice===initialVoice&&!voiceJob)mountNarration(session,blob,"Saved natural voice restored. Ready to play.");
  });
  window.speechSynthesis?.getVoices();
  speechRun=sourcePlayer(attempt,$("sourcePlay"),$("sourceSeek"),$("playtime"),$("playbackSpeed"),status);
 }
 $("replay").onplay=pauseSource;
 $("sourcePlay")?.addEventListener("click",()=>$("replay").pause());

 if(speech.mode==="Classroom demo"){
 const panel=document.createElement("details");
 panel.innerHTML='<summary>Rehearse with a prepared assessment</summary><p class="note">Choose an instructor example to review its transcript and feedback offline.</p><div class="chips"><button data-prepared="faithful">Faithful paraphrase</button><button data-prepared="number">Changed number</button><button data-prepared="omission">Omitted idea</button></div>';
 panel.onclick=e=>{const variant=e.target.dataset.prepared;if(variant)showReport(example(speech.dir,variant))};
 $("session").append(panel);
 }
 refreshMicrophones();
 $("microphone").onchange=()=>{try{write("microphone",$("microphone").value)}catch{}};
 const regenerate=delta=>{
  const levels=["Beginner","Intermediate","Advanced"],level=Math.max(0,levels.indexOf(attempt.difficulty));
  generateSession({dir:attempt.dir,topic:attempt.topic,target:attempt.target,difficulty:levels[Math.max(0,Math.min(2,level+delta))]});
 };
 $("regenerate").onclick=()=>regenerate(0);$("easier").onclick=()=>regenerate(-1);$("harder").onclick=()=>regenerate(1);
 $("testMic").onclick=testMicrophone;
 $("uploadRecording").onchange=uploadRecording;
 $("copySiteLink").onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+"/");notice("Link copied. Paste it into standalone Edge or Chrome.")}catch{notice("Copy the address from your browser’s address bar.")}};
 $("finishRecording").onclick=finishRecording;$("record").onclick=record;$("retryASR").onclick=()=>recognizeTake();$("evaluate").onclick=()=>evaluate();$("saveOnly").onclick=()=>evaluate(true);$("corrected").oninput=()=>{attempt.saved=false;$("evaluate").textContent="Assess and save attempt"};
 if(scroll)$("session").scrollIntoView({behavior:"smooth",block:"start"});
}
async function generateSession(settings,isDaily=false){
 // Keep the current exercise until its replacement succeeds.
 if(recorder||busy||voiceJob)return notice("Finish the current operation first.");
 if(attempt&&!attempt.saved&&(attempt.blob||$("corrected")?.value.trim())&&!confirm("Generate a new exercise and discard the unsaved attempt?"))return;
 clearGenerationError();stopSpeech();busyState(true);
 const report=text=>{status(text);$("heroDescription").textContent=text};
 $("demo").textContent="Preparing practice…";
 if(!attempt){$("session").hidden=false;$("session").innerHTML='<h2>Preparing today’s practice</h2><p class="sessionstatus" role="status" id="sessionstatus"></p>'}
 try{
  const speech=await generateSpeech(settings.dir,settings.topic,settings.target,report,settings.difficulty,null,null,$("manuscriptModel").value,{instruction:$("briefMessage").value.trim(),previous:attempt?.dir===settings.dir && attempt?.topic===settings.topic && $("briefMessage").value.trim()?attempt.source:undefined});
  busyState(false);
  // Confirmation has already been given; do not prompt a second time.
  if(attempt)attempt.saved=true;
  discard();newSession(speech,!isDaily);
  try{saveDaily(speech)}catch{notice("This browser could not save today’s recommendation.")}
 }catch(error){
  if(attempt)hero(attempt);
  else{$("heroTitle").textContent="Your daily interpreting practice";$("demo").textContent="Set up your practice"}
  failedSettings={...settings};
  const message="Generation unavailable for "+directionName(settings.dir)+". "+error.message;
  $("generationMessage").textContent=message;$("generationError").hidden=false;status(message);
 }finally{busyState(false)}
}
function dailySettings(){
 const choices=plan.topics.length?plan.topics:topics;
 return {dir,topic:choices[crypto.getRandomValues(new Uint32Array(1))[0]%choices.length],target:60,difficulty:"Intermediate"};
}
function openDaily(){
 if(attempt){location.hash="#studio";$("session").scrollIntoView({behavior:"smooth"});return}
 if(failedSettings)return generateSession(failedSettings,true);
 const saved=savedDaily(dir);
 if(saved){newSession(saved,false);return}
 return generateSession(dailySettings(),true);
}
$("demo").onclick=()=>{if(attempt)return openDaily();$("setup").scrollIntoView({behavior:"smooth",block:"start"});$("directions").querySelector('[aria-pressed="true"]').focus({preventScroll:true})};
$("retryGeneration").onclick=()=>{if(failedSettings)generateSession(failedSettings,true)};
$("setup").onsubmit=e=>{
 e.preventDefault();
 generateSession({dir,topic,target:Number($("duration").value),difficulty:$("difficulty").value});
};
async function refreshMicrophones(selected=read("microphone","")){
 const select=$("microphone");if(!select)return;
 try{
  const devices=await navigator.mediaDevices.enumerateDevices();
  if(select!==$("microphone"))return;
  select.replaceChildren(new Option("System default microphone",""));
  for(const [i,device] of devices.filter(d=>d.kind==="audioinput"&&d.deviceId).entries())
   select.add(new Option(device.label||"Microphone "+(i+1),device.deviceId));
  select.value=Array.from(select.options).some(o=>o.value===selected)?selected:"";
 }catch{}
}
function micDiagnostics(data){
 if(!data)return;
 $("micDiagnostics").textContent="Last input check · Permission: "+data.permission+" · Input track: "+data.track+
  (data.muted?" (muted)":"")+" · Audio engine: "+data.context+" · Native recorder: "+data.native+
  " · Captured frames: "+data.frames;
}
async function testMicrophone(){
 if(busy||voiceJob||recorder)return;
 pauseSource();$("replay").pause();$("micTestReplay").pause();busyState(true);
 $("micTestResult").hidden=true;
 $("micHelp").open=true;$("micStatus").textContent="Allow microphone permission, then speak for five seconds.";
 let test;
 try{
  test=await openMicrophone($("microphone").value,(level,seconds,details)=>{
   $("micLevel").value=Math.min(1,level*8);micDiagnostics(details);
   $("micStatus").textContent="Speak now · "+Math.max(0,5-Math.floor(seconds))+"s remaining";
  },()=>{});
  await refreshMicrophones(test.deviceId);
  await new Promise(resolve=>setTimeout(resolve,5000));
  const capture=await test.stop();
  if(micTestURL)URL.revokeObjectURL(micTestURL);
  micTestURL=URL.createObjectURL(capture.blob);
  const playback=$("micTestReplay");playback.src=micTestURL;playback.muted=false;playback.volume=1;playback.load();
  $("micTestResult").hidden=false;
  $("micDiagnostics").textContent+=" · Captured peak: "+capture.peak.toFixed(6)+" · RMS: "+capture.rms.toFixed(6)+
   " · Selected capture: "+(capture.compatibility?"native recorder":"audio worklet");
  $("micStatus").textContent=capture.quiet?
   "Test failed: a device opened, but the captured audio contains no usable sound. Check Windows Settings → System → Sound → Input: select the microphone, check its input volume and mute switch, and test it with Windows Sound Recorder. If Sound Recorder works, compare this website’s selected microphone and permission. You can upload that recording below.":
   "Microphone test passed: audio was captured"+(capture.compatibility?" through the compatibility recorder.":".")+" Replay the test below to confirm you can hear your voice, then start your interpretation.";
 }catch(error){$("micStatus").textContent=microphoneProblem(error)}
 finally{$("micLevel").value=0;busyState(false)}
}
async function uploadRecording(event){
 const file=event.target.files[0];if(!file||busy||recorder||voiceJob||attempt.saved)return;
 if((attempt.blob||$("corrected").value.trim())&&!confirm("Replace this recording and its transcript?")){event.target.value="";return}
 busyState(true);pauseSource();
 try{
  const decoded=await playableRecording(file);
  if(decoded.quiet)throw Error("The uploaded file contains no usable sound.");
  const context=new AudioContext();let audio;
  try{audio=await context.decodeAudioData(await decoded.blob.arrayBuffer())}finally{await context.close()}
  attempt.segments=[];attempt.pauseBoundaries=[];attempt.blob=decoded.blob;attempt.recordSeconds=audio.duration;attempt.original="";
  $("corrected").value="";$("originalBox").hidden=true;
  if(takeURL)URL.revokeObjectURL(takeURL);takeURL=URL.createObjectURL(attempt.blob);
  $("replay").src=takeURL;$("replay").hidden=false;$("replay").load();
  $("rectime").textContent=clock(audio.duration);$("micStatus").textContent="Uploaded recording ready.";
  await recognizeTake();
 }catch(error){$("micStatus").textContent="Could not import audio: "+error.message}
 finally{event.target.value="";busyState(false)}
}
function recordingControls(){
 const paused=recorder.state==="paused";
 $("record").disabled=false;
 $("record").textContent=paused?"● Resume recording":"Ⅱ Pause recording";
 $("finishRecording").hidden=false;
 if($("sourcePlay"))$("sourcePlay").disabled=!paused;
 if($("sampleAudio"))$("sampleAudio").controls=paused;
 if($("sourceSeek"))$("sourceSeek").disabled=!paused;
 status(paused?"Recording paused. Listen to the next passage, then resume recording.":"Recording your interpretation…");
}
async function finishRecording(){
 if(!recorder||recorder.state==="inactive")return;
 const take=recorder,session=attempt;
 recordTimer.pause();pauseSource();
 $("record").disabled=true;$("finishRecording").hidden=true;
 $("micStatus").textContent="Saving microphone audio…";
 try{
  const captured=await take.stop();recorder=null;recordTimer=null;
  session.recordSeconds=captured.seconds;session.blob=captured.blob;
  session.original="";$("corrected").value="";$("originalBox").hidden=true;
  if(takeURL)URL.revokeObjectURL(takeURL);
  takeURL=URL.createObjectURL(captured.blob);
  const replay=$("replay");replay.src=takeURL;replay.muted=false;replay.volume=1;replay.load();replay.hidden=false;
  $("record").textContent="● Record again";$("rectime").textContent=clock(session.recordSeconds);
  $("micLevel").value=0;
  if(captured.quiet){
   busyState(false);$("micHelp").open=true;
   const message="No usable microphone signal was captured. Run Test microphone and check the same input in Windows Sound Recorder. A listed device does not prove that sound is reaching the browser. You can also upload a recording.";
   $("micStatus").textContent=message;$("transcriptStatus").textContent="No speech signal to transcribe.";status(message);
   return;
  }
  $("micStatus").textContent="Recording ready to replay."+(captured.gain>1.05?" Quiet audio has been amplified.":"");
  await recognizeTake();
 }catch(error){
  recorder=null;recordTimer=null;busyState(false);$("record").textContent="● Start recording";
  $("micStatus").textContent=error.message;status(error.message);
 }
}
async function record(){
 if(recorder?.state==="recording"){recorder.pause();recordTimer.pause();(attempt.pauseBoundaries??=[]).push(recordTimer.seconds());recordingControls();return}
 if(recorder?.state==="paused"){
  pauseSource();
  try{await recorder.resume();recordTimer.start();recordingControls()}
  catch(error){notice("Could not resume microphone: "+error.message);await finishRecording()}
  return;
 }
 if(busy||attempt.saved)return;
 if(attempt.blob&&!confirm("Replace this recording and its transcript?"))return;
 pauseSource();$("replay").pause();$("micTestReplay").pause();busyState(true);$("retryASR").hidden=true;
 $("micStatus").textContent="Opening microphone…";$("replay").hidden=true;
 $("transcriptStatus").textContent="Finish recording to create the automatic transcript.";
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error("Recording requires a microphone and a browser on HTTPS or localhost.");
  const session=attempt,timer=activeTimer();
  let lastSignal=performance.now();
  recorder=await openMicrophone($("microphone").value,(level,seconds,diagnostics)=>{
   if(attempt!==session)return;
   $("micLevel").value=Math.min(1,level*8);
   micDiagnostics(diagnostics);
   $("rectime").textContent=clock(seconds);
   if(level>0.001)lastSignal=performance.now();
   $("micStatus").textContent=recorder?.state==="paused"?"Recording paused.":
    diagnostics?.muted?"The browser has muted the microphone track. Check the host app’s microphone permission.":
    diagnostics?.context!=="running"?"Audio processing is suspended. Finish and retry from standalone Edge or Chrome.":
    performance.now()-lastSignal>3500?"Microphone opened, but no sound is arriving. Finish and run Test microphone; if using an embedded window, try standalone Edge or Chrome.":
    "Microphone: "+(recorder?.label||"connecting")+" · "+(level>0.001?"Sound detected":"Speak to check the input bar");
  },()=>{notice("Microphone disconnected. Finishing the audio captured so far.");finishRecording()});
  session.segments=[];session.pauseBoundaries=[];recordTimer=timer;timer.start();recordingControls();
  prepareTranscription(text=>{if(attempt===session&&recorder)$("transcriptStatus").textContent=text});
  refreshMicrophones(recorder.deviceId);
 }catch(error){
  recorder=null;busyState(false);
  const message=microphoneProblem(error)+" You can type your interpretation below.";
  $("micHelp").open=true;$("replay").hidden=!takeURL;
  $("micStatus").textContent=message;status(message);
 }
}
async function recognizeTake(){
 const session=attempt;busyState(true);$("retryASR").hidden=true;
 const report=text=>{if(attempt===session){$("transcriptStatus").textContent=text;status(text)}};
 try{
  const text=await transcribe(session.blob,session.dir,report);
  if(!text)throw Error("No speech detected.");
  session.saved=false;session.original=text;$("corrected").value=text;$("originalText").textContent=text;$("originalBox").hidden=false;
  session.asrEngine=transcriptionEngine();session.segments=transcriptSegments();
  report("Automatic transcript ready · "+session.asrEngine+". Correct any recognition errors before assessment.");
 }catch(error){
  $("retryASR").hidden=false;report("Transcription unavailable. "+error.message+" Your audio is kept; retry or enter the transcript manually.");
 }finally{busyState(false)}
}
function saveMetadata(rec){
 const updated=[rec,...read("history",[]).filter(r=>r.id!==rec.id)];
 write("history",updated);records=updated;dashboard();if(location.hash==="#history")historyView();
}
function showPending(r){
 $("report").innerHTML='<small class="kicker">SAVED PRACTICE · NOT SCORED</small><h2>'+esc(r.title)+'</h2><p>Your practice is saved. No accuracy score has been assigned.</p><h3>Source manuscript</h3><p>'+esc(r.source)+'</p><h3>Reviewed transcript</h3><p>'+esc(r.transcript)+'</p><details><summary>Original transcription</summary><p>'+esc(r.original)+'</p></details><p>Recording '+clock(r.recordSeconds||0)+'</p><button id="retryAssessment">Retry assessment</button><p id="reportStatus" role="status"></p>';
 if(r.audioSaved){const link=document.createElement("a");loadAttemptAudio(r.id).then(blob=>{if(!blob||!$("reportStatus")?.isConnected||!$("detail").open)return;const url=URL.createObjectURL(blob);link.href=url;link.download="interpretation-"+r.id+".wav";link.textContent="Download saved recording";$("report").append(link);$("detail").addEventListener("close",()=>URL.revokeObjectURL(url),{once:true})}).catch(()=>{})}
 $("retryAssessment").onclick=async()=>{
  if(busy)return;
  if(!r.transcript?.trim()){$("reportStatus").textContent="This saved attempt has audio only. Download the recording and upload it to a practice session to transcribe it.";return}
  const button=$("retryAssessment"),out=$("reportStatus");button.disabled=true;busyState(true);
  try{const result=await assess(r,r.transcript,text=>out.textContent=text);const checked={...r,...result,assessmentStatus:"complete"};saveMetadata(checked);if(attempt?.id===r.id)Object.assign(attempt,checked);showReport(checked)}
  catch(e){out.textContent="Practice remains saved; assessment unavailable. "+e.message}
  finally{busyState(false);button.disabled=false}
 };
 if(!$("detail").open)$("detail").showModal();
}
async function evaluate(saveOnly=false){
 if(busy)return;
 const transcript=$("corrected").value.trim();
 if(!transcript&&!attempt.blob){status("Enter or record an interpretation first.");return}
 if(attempt.saved&&attempt.transcript===transcript&&Array.isArray(attempt.rows))return showReport(attempt);
 stopSpeech();busyState(true);const session=attempt;
 const {blob,rows,score,suggestion,rubricVersion,delivery,contentScore,bank,reference,accuracy,coverage,vocabulary,weakness,strength,...data}=session;
 let rec={...data,date:session.date||new Date().toISOString(),transcript,saved:true,assessmentStatus:"pending"};
 try{saveMetadata(rec)}catch(e){status("Browser storage could not save this practice. Your recording and transcript are still on this page. "+e.message);busyState(false);return}
 Object.assign(session,rec);delete session.rows;delete session.score;delete session.suggestion;
 let audioWarning="";
 try{if(blob){await storeAttemptAudio(rec.id,blob);rec.audioSaved=true;saveMetadata(rec)}}
 catch{audioWarning=" Recording storage failed; keep this page open and download your recording from the player."}
 try{
  status("Practice saved to history."+audioWarning);
  if(saveOnly||!transcript){showReport(rec);return}
  const result=await assess(session,transcript,text=>status("Practice already saved. "+text));
  const checked={...rec,...result,assessmentStatus:"complete"};saveMetadata(checked);rec=checked;Object.assign(session,rec);
  status("Practice and assessment saved."+audioWarning);showReport(rec);
 }catch(e){status("Practice saved to history. Assessment unavailable: "+e.message+" You can retry from History."+audioWarning)}
 finally{busyState(false);$("evaluate").textContent=Array.isArray(rec.rows)?"View saved feedback":"Retry assessment (practice saved)"}
}
$("date").textContent=new Intl.DateTimeFormat("en",{weekday:"short",month:"short",day:"numeric"}).format(new Date());
window.relayT=t;window.relayAfterLang=()=>{const route=location.hash.slice(1)||"studio";if(route==="plan")planView();if(route==="history")historyView();if(route==="numbers"&&window.renderNumbers)window.renderNumbers();if(route==="video"&&window.renderVideo)window.renderVideo();};window.addEventListener("storage",e=>{if(e.key==="relay-history"){records=read("history",[]);route()}});
controls();route();

// Opening the site must not start a multi-gigabyte download or lock the UI.
if(location.hash==="#studio"){
 const saved=savedDaily(dir);
 if(saved)newSession(saved,false);
 else{$("heroDescription").textContent="Choose Generate speech to prepare a fresh practice. Use your own DeepSeek key to generate a manuscript. You can check your device or try an included exercise first."}
}

