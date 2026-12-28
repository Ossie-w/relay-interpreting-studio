import {installHistoryMenu} from './history-menu.js';
import {hasFeedbackLanguage,hasBilingualFeedback,translateSavedFeedback,feedbackFailureMessage} from './feedback-language.js';
let viewedReport=null;
window.addEventListener('relay-feedback-progress',event=>{if(viewedReport===event.detail){try{saveMetadata(event.detail)}finally{if(document.getElementById('detail')?.open)showReport(viewedReport)}}});
window.addEventListener('relay-language-change',()=>{if(viewedReport&&document.getElementById('detail')?.open)showReport(viewedReport)});
import {difficultyField,validDifficulty} from './scoring-v5.js';
import {ask as askLearning} from './learning.js';
import {withDeepSeek} from './deepseek-access.js';
import {mountBackup} from './backup.js';
import {setupInsights} from './learning.js';
import {grade,renderAssessment,bindAssessmentReferences} from './assessment-report.js';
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
function busyState(value){busy=value;for(const button of document.querySelectorAll("[data-dir]"))button.disabled=value;for(const id of ["narrator","asrMode","generate","demo","retryGeneration","record","evaluate","saveOnly","retryASR","sourcePlay","finishSession","assessmentDifficulty","regenerate","easier","harder","testMic","uploadRecording","microphone","offlineExercise"])if($(id))$(id).disabled=value;if($("corrected"))$("corrected").disabled=value;if($("sampleAudio"))$("sampleAudio").controls=!value;if($("sourceSeek"))$("sourceSeek").disabled=value;if($("uploadRecording"))$("uploadRecording").disabled=value||!!attempt?.saved;if($("easier"))$("easier").disabled=value||attempt?.difficulty==="Beginner";if($("harder"))$("harder").disabled=value||attempt?.difficulty==="Advanced";}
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
function row(rec){return `<button class="row" data-id="${esc(rec.id)}"><span class="mini" aria-hidden="true">≋</span><span><strong>${esc(rec.title)}</strong><small>${rec.fixture?t('history.fixture'):esc(new Date(rec.date).toLocaleDateString())} · ${["relay-sentence-2","relay-sentence-3","relay-level-4"].includes(rec.rubricVersion)?((rec.score==null?t('history.contentLevel')+" ":t('history.overallLevel')+" ")+grade(rec.score??rec.contentScore*1.25,rec)):Number.isFinite(rec.score)?rec.score+"/100 · "+grade(rec.score,rec):Number.isFinite(rec.contentScore)&&Array.isArray(rec.rows)?t('history.contentScore').replace('{n}',rec.contentScore)+(rec.rubricVersion==='relay-level-5'?' · '+grade(null,rec):''):t('history.awaiting')}</small></span><em>›</em></button>`}
function dashboard(){
 const now=new Date(),seconds=records.filter(r=>localDate(new Date(r.date))===today()).reduce((n,r)=>n+(r.listenSeconds||0)+(r.recordSeconds||0),0);
 $("goal").innerHTML=`<div class="goalnum">${Math.floor(seconds/60)} <span>/ ${plan.minutes} min</span></div><div class="progress"><i style="width:${Math.min(100,seconds/(plan.minutes*60)*100)}%"></i></div><p class="muted">${plan.days.includes(now.getDay())?"Scheduled practice today":"Optional practice day"}</p><div class="week">${[1,2,3,4,5,6,0].map(d=>`<span class="${d===now.getDay()?"today":""}">${weekdays[d][0]}<b title="${weekdays[d]}">${plan.days.includes(d)?"•":"–"}</b></span>`).join("")}</div>`;
 $("recent").innerHTML=(records.length?records.slice(0,2):[example()]).map(row).join("");
}
function planView(){
 $("plan").innerHTML=`<form id="planForm" class="card"><div class="cardheading"><div class="tile">◷</div><div><h2>${t("plan.title")}</h2><p>${t("plan.direction")}</p></div></div><fieldset><legend>${t("plan.direction")}</legend><select name="direction">${["en","zh"].map(d=>`<option value="${d}" ${plan.direction===d?"selected":""}>${directionName(d)}</option>`).join("")}</select></fieldset><fieldset><legend>${t("plan.minutes")}</legend><input type="number" name="minutes" value="${plan.minutes}" min="1" max="240" required aria-label="Daily target in minutes"></fieldset><fieldset><legend>${t("plan.days")}</legend>${weekdays.map((w,i)=>`<label class="choice"><input type="checkbox" name="days" value="${i}" ${plan.days.includes(i)?"checked":""}> ${w}</label>`).join("")}</fieldset><fieldset><legend>${t("plan.topics")}</legend>${topics.map(t=>`<label class="choice"><input type="checkbox" name="topics" value="${t}" ${plan.topics.includes(t)?"checked":""}> ${t}</label>`).join("")}</fieldset><button class="action">${t("plan.save")}</button></form>`;
 $("planForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),days=f.getAll("days").map(Number),themes=f.getAll("topics");if(!days.length||!themes.length)return notice("Choose at least one day and one topic.");const next={days,topics:themes,minutes:Number(f.get("minutes")),direction:f.get("direction")};try{write("plan",next);plan=next;dir=plan.direction;topic=plan.topics[0];controls();dashboard();notice("Daily plan saved.")}catch{notice("Browser storage unavailable. Your plan could not be saved.")}};
}
function historyView(){ $("history").innerHTML=`<article class="card"><h2>${t("history.attempts")}</h2><p class="secondary block">${records.length?t("history.saved"):t("history.empty")}</p>${records.map(row).join("")}</article>`;
 mountBackup($("history"));
 setupInsights(records);
}


const I18N={en:{'nav.studio':'Studio','nav.video':'Video','nav.numbers':'Numbers','nav.plan':'Training plan','nav.history':'History','nav.check':'Device check','studio.setup':'Set up a session','studio.setupDesc':'Choose your speech and interpreting direction.','studio.direction':'Interpreting direction','studio.en2zh':'English → Mandarin','studio.zh2en':'Mandarin → English','studio.topic':'Speech topic','studio.brief':'Instructions for DeepSeek','studio.briefPh':'For example: simulate a university hearing and add two budget figures.','studio.model':'Manuscript model','studio.difficulty':'Difficulty','studio.beginner':'Beginner','studio.intermediate':'Intermediate','studio.advanced':'Advanced','studio.duration':'Target duration','studio.generate':'Generate speech','studio.hint':'DeepSeek · Use your own API key for manuscript generation and natural voice.','studio.demo':'Set up your practice','plan.title':'Training plan','plan.direction':'Default direction','plan.minutes':'Daily target in minutes','plan.days':'Practice days','plan.topics':'Preferred topics','plan.save':'Save plan','history.title':'Practice history','history.attempts':'Your attempts','history.saved':'Saved on this browser.','history.empty':'Your completed practice will appear here.','history.examples':'Prepared examples','history.open':'Open offline practice','history.examplesDesc':'Prepared assessments for the same speech. Choose a direction to compare outcomes.','numbers.title':'Number drill','numbers.dir':'Direction','numbers.range':'Range','numbers.difficulty':'Difficulty','numbers.rate':'Speed','numbers.listen':'Listen again','numbers.reveal':'Show the number','numbers.check':'Check answer','numbers.next':'Next','numbers.review':'Retry missed numbers','numbers.hint':'Use the device voice, no API key required.','video.title':'Video consecutive','video.source':'Transcript or subtitles','video.direction':'Translation direction','video.model':'Translation model','video.paste':'Paste transcript or subtitles','video.import':'Import subtitles or TXT','video.translate':'Segment and translate','video.notes':'Notes','video.chat':'Discuss with DeepSeek','video.export':'Export Word document','video.vocab':'Vocabulary and topic expansion','backup.title':'Backup & migration','backup.desc':'Package practice, scores, manuscripts, notes, chat and saved recordings into a ZIP and import it in another browser. API keys and unsaved recordings are excluded. Keep this file safe.','backup.export':'Export backup ZIP','backup.import':'Import backup','backup.rules':'Identical records are skipped; same-ID but different records are kept as imported copies. Existing settings and video drafts are not overwritten.','backup.processing':'Processing, keep this page open…','backup.done':'Backup created.','backup.missingAudio':'recordings could not be read from this browser; their text is still backed up.','insights.title':'Personal practice feedback','insights.analyze':'Analyze recent records with DeepSeek','insights.ready':'Send the date, direction, difficulty and feedback summary of your last {n} scores to DeepSeek to find recurring problems.','insights.empty':'Complete at least two AI scores to see cross-practice feedback.','insights.working':'Comparing recent practice…','insights.prompt':'Write a concise coaching note in English. Distinguish repeated versus one-off weaknesses with dates and direction as evidence. Describe improvement only if evidence supports it. Give one measurable exercise. Return {"feedback":"..."}','insights.noResult':'No complete feedback was returned. Please retry.'},zh:{'nav.studio':'练习室','nav.video':'视频长交传','nav.numbers':'数字练习','nav.plan':'训练计划','nav.history':'历史记录','nav.check':'设备检查','studio.setup':'设置练习','studio.setupDesc':'选择你的演讲方向和口译方向。','studio.direction':'口译方向','studio.en2zh':'英语 → 中文','studio.zh2en':'中文 → 英语','studio.topic':'演讲主题','studio.brief':'给 DeepSeek 的练习要求','studio.briefPh':'例如：模拟大学听证会，加入两组预算数字。','studio.model':'文稿模型','studio.difficulty':'难度','studio.beginner':'初级','studio.intermediate':'进阶','studio.advanced':'高级','studio.duration':'目标时长','studio.generate':'生成演讲稿','studio.hint':'DeepSeek · 使用你自己的 API Key 生成文稿和自然语音。','studio.demo':'设置你的练习','plan.title':'训练计划','plan.direction':'默认方向','plan.minutes':'每日目标分钟数','plan.days':'练习日','plan.topics':'偏好主题','plan.save':'保存计划','history.title':'练习历史','history.attempts':'你的练习','history.saved':'已保存在当前浏览器。','history.empty':'你完成的练习会显示在这里。','history.examples':'准备示例','history.open':'打开离线练习','history.examplesDesc':'同一篇演讲的准备评分，选择方向进行对照。','numbers.title':'数字练习','numbers.dir':'方向','numbers.range':'范围','numbers.difficulty':'难度','numbers.rate':'朗读速度','numbers.listen':'听数字 / 重听','numbers.reveal':'显示题目','numbers.check':'核对答案','numbers.next':'下一题','numbers.review':'重练本轮错题','numbers.hint':'使用设备系统语音，无需 API Key。','video.title':'视频长交传','video.source':'原文稿或字幕','video.direction':'翻译方向','video.model':'翻译模型','video.paste':'直接粘贴文稿 / 字幕','video.import':'导入字幕或 TXT','video.translate':'智能断句并翻译','video.notes':'口译笔记','video.chat':'与 DeepSeek 讨论文稿','video.export':'导出 Word 文档','video.vocab':'词汇与话题拓展','backup.title':'备份与迁移','backup.desc':'将练习、评分、文稿、笔记、对话及已保存录音打包到 ZIP，在另一浏览器导入。不包含 API Key 或尚未保存的录音。请妥善保管。','backup.export':'导出备份 ZIP','backup.import':'导入备份','backup.rules':'相同记录跳过；同编号但内容不同的记录保留为导入副本。当前已有设置和视频草稿不覆盖。','backup.processing':'正在处理，请保持页面打开…','backup.done':'备份已生成。','backup.missingAudio':'条记录的录音已无法从本浏览器读取，其文字仍已备份。','insights.title':'个人练习反馈','insights.analyze':'用 DeepSeek 分析近期记录','insights.ready':'将最近 {n} 次评分的日期、方向、难度和反馈摘要发送给 DeepSeek，分析反复出现的问题。','insights.empty':'完成至少两次 AI 评分后可查看跨练习反馈。','insights.working':'正在比较近期练习…','insights.prompt':'用简体中文写一份简明的教练式反馈。以日期和方向为证据，区分反复出现的问题与偶发问题。仅在证据支持时描述进步。给出一个可衡量的练习。返回 {"feedback":"..."}','insights.noResult':'没有收到完整建议，请重试。'}};

const I18N_EXTRA={
 en:{
  'title.home':'What to practise today','title.studio':'Practice studio','title.video':'YouTube video consecutive','title.numbers':'Number listening and conversion','title.plan':'Training plan','title.history':'Practice history','home.today':'Today','home.start':'Start','home.goal':'Daily goal','home.video':'Video consecutive','home.numbers':'Number drill','home.plan':'Training plan','home.history':'Practice history',
  'history.fixture':'Classroom example','history.contentLevel':'Content','history.overallLevel':'Overall','history.contentScore':'Content {n}/80','history.awaiting':'Saved · awaiting assessment',
  'session.easier':'− Easier','session.harder':'+ Harder','session.followup':'Ask DeepSeek for a revision','session.followupPh':'For example: keep the topic and rewrite paragraph two as dialogue.','session.sendRevision':'Send and rewrite','session.asrCloud':'DeepSeek · Send this recording to the cloud','session.asrEnhanced':'Enhanced','session.asrLightweight':'Lightweight','session.videoPairs':'Sentence-by-sentence reference translation','session.narratorLabel':'Natural voice','session.voiceStella':'Stella · Female','session.voiceTide':'Tide · Male','session.recordSettings':'Microphone, recording upload and transcription',
  'api.segmentTranslate':'Segment and translate subtitles','api.insights':'Analyze recent practice','api.vocab':'Generate vocabulary and topic expansion','api.chat':'Discuss and rewrite transcript','api.score':'Score with DeepSeek Pro',
  'video.youtubeLink':'Enter a YouTube video link.','video.youtubeId':'Enter a YouTube link that contains a video ID.','video.translateMissing':'Translation numbering is incomplete. Please retry this segment.','video.needSource':'Paste a transcript or import subtitles first.','video.noSpeech':'No speech detected.','video.tooLong':'Choose a passage under 100,000 characters.','video.segmenting':'Segmenting and translating · Part {current} / {total}','video.segmentError':'Part {n}: {msg} Completed parts stay on this page.','video.opened':'Video practice opened.','video.subtitleTime':'Subtitle time ','video.storageFull':'Browser storage is full. Current changes were not auto-saved. Export the transcript first.','video.discardConfirm':'Open a new talk and clear current notes and recording?','video.needRecording':'Select your interpretation recording first.','video.noSpeechRecording':'No speech detected in the recording.','video.transcribed':'Transcribed. Review it before scoring.','video.needTranscript':'Review the interpretation transcript first.','video.savedHistory':'Saved. View it in history.','video.vocabTerms':'Key terms from the source','video.vocabPhrases':'Common phrases and collocations','video.vocabPatterns':'Reusable sentence frames','video.vocabExtension':'Topic expansion','video.vocabIncomplete':'Vocabulary categories are incomplete. Please retry.','video.entryIncomplete':'A vocabulary entry is incomplete. Please retry.','video.exportChoose':'Choose at least one document.','video.exportNeedTranscript':'Transcribe and review your recording first.','video.exportNeedScore':'Score the current transcript first to get sentence-by-sentence matching.','video.exportParagraph':'Paragraph {n}','video.exportSource':'Source　','video.exportReference':'Reference translation　','video.exportLearner':'My interpretation　','video.exportNoMatch':'No matching translation found','video.exportFullTranscript':'Full interpretation transcript','video.exportDone':'Word document generated.','video.playerLoaded':'Player loaded. If the video blocks embedding, watch it on YouTube.','video.chatPrompt':'Generate a bilingual transcript and enter a question first.','video.chatWorking':'Answering from the transcript…','video.chatUpdated':'Updated {n} segments as requested. Review the bilingual view above.\n','video.chatDone':'Answer complete.','video.chatUpdatedStatus':'Updated {n} segments; the bilingual view and Word export use the new version.','video.subtitleSize':'Choose a subtitle or transcript under 2MB.','video.subtitleNoCues':'No valid subtitle timecodes found.','video.subtitleImported':'Imported {n} cues; timecodes will be used for AI segmentation.','video.subtitlePlain':'Imported plain transcript.','video.exportTxtDone':'TXT exported; original subtitles and timecodes remain in the input.','video.needImport':'Import or paste a transcript first.','video.draftRestored':'Restored last transcript and chat. You can continue making changes.','video.draftFeedback':'To rescore, select your recording again; saved practice opens from history.','video.draftFailed':'Could not restore the local draft. Import a transcript again.','video.chatIncomplete':'The conversation response is incomplete; the original translation is kept.','video.reviseScope':'Invalid revision scope; the original translation is kept.','video.rewriteFailed':'The new translation was not fully returned; the original translation is kept. Please retry.','video.rewriteNumbering':'The new translation numbering is incomplete; the original translation is kept.','video.rewriting':'Rewriting translation · {i} / {n}','video.subtitleEndOrder':'Subtitle end time must be later than start time.','video.subtitleUnreadable':'Could not read subtitle timecodes. Upload a valid SRT or VTT.','video.subtitleOrder':'Subtitle time order is unexpected. Check the source file first.','video.subtitleGrouping':'Subtitle grouping numbering is incomplete. Please retry.','video.subtitleOmitted':'Some subtitles were omitted, so this segmentation was not applied. Please retry.',
  'numbers.intro':'Read complete numbers in three-digit groups and practise converting thousand, million, billion and trillion with Chinese 万 and 亿. Say the number aloud first, then type the complete reading. This drill does not judge pronunciation.','numbers.dirEn':'English → Mandarin','numbers.dirZh':'Mandarin → English','numbers.range3':'3 digits (hundreds)','numbers.range4':'4 digits (thousands)','numbers.range5':'5 digits (ten-thousands)','numbers.range6':'6 digits (hundred-thousands)','numbers.range7':'7 digits (millions)','numbers.range8':'8 digits (ten-millions)','numbers.range9':'9 digits (hundred-millions)','numbers.range10':'10 digits (billions)','numbers.range11':'11 digits (ten-billions)','numbers.range12':'12 digits (hundred-billions)','numbers.range13':'13 digits (trillions)','numbers.rangeMixed':'3–13 digits mixed','numbers.typeEasy':'Easy · round hundreds and thousands','numbers.typeMedium':'Medium · 2–3 significant digits','numbers.typeHard':'Hard · exact to the tens','numbers.typeExpert':'Challenge · exact to the units','numbers.typeDecimal':'Extra · with decimals','numbers.levelHint':'Easy: numbers like 500, 50,000 or 5 billion to build magnitude sense. The higher the level, the more trailing digits you must retain.','numbers.start':'Tap “Listen to the number” to begin','numbers.answerLabelZh':'Your Mandarin reading','numbers.answerLabelEn':'Your English reading','numbers.answerPhZh':'For example: 一万六千七百九十','numbers.answerPhEn':'For example: sixteen thousand, seven hundred and ninety','numbers.rules':'English may include and, hyphens and commas; Mandarin accepts 两/二 and traditional numerals. Checked against the complete standard reading; pronunciation is not judged.','numbers.stats0':'0 answered this round','numbers.stats':'This round {c} / {t} correct · {w} to retry','numbers.correct':'Correct!','numbers.mismatch':'Does not match the complete standard reading. Check below for a missed or misread group.','numbers.fullNumber':'Full number:','numbers.enGroups':'English groups:','numbers.enReading':'English reading:','numbers.zhReading':'Mandarin reading:','numbers.noReview':'No missed numbers to retry this round.','numbers.noSpeech':'This browser does not support system speech. Show the number and practise conversion instead.','numbers.loadingVoice':'Loading {lang} voice…','numbers.voiceLangEn':'English','numbers.voiceLangZh':'Mandarin','numbers.noVoice':'No {lang} voice found. This is not a wrong answer: the browser has no voice for that language. Retry in standalone Edge or Chrome, or install a system voice pack; you can also tap “Show the number” for conversion practice.','numbers.systemUnavailable':'System speech is unavailable. Show the number, or install a voice for that language in system settings.','numbers.unitsTitle':'Unit reference','numbers.units2':'English groups every three digits: thousand → million → billion → trillion. hundred (百) works inside each three-digit group, not as a separate group. Mandarin groups every four digits: 万 → 亿. Judge the magnitude first, then move the decimal point.',
  'backup.loadFailed':'Could not load the backup tool','backup.invalidFormat':'The practice records in the backup have an invalid format.','backup.size':'Choose a backup smaller than 250MB.','backup.notRelay':'This is not a Relay backup file.','backup.tooLarge':'The extracted backup is too large.','backup.unsupported':'The backup version or structure is unsupported.','backup.badAudioIndex':'The backup recording index is invalid.','backup.missingAudioFile':'The backup is missing a recording file.','backup.importFailed':'Import was not completed; your previous records are kept. Check browser storage space.','backup.importDone':'Imported {added} records, skipped {skipped} identical records, kept {conflicts} conflicting copies. Save any in-progress practice on other pages before refreshing.','backup.refresh':'Refresh and read imported content','backup.importCopy':' (imported copy)',
  'report.gradeA':'A · Fluent','report.gradeB':'B · Stable','report.gradeC':'C · Developing','report.gradeD':'D · Needs work','report.contentGrade':'Content grade {grade}','report.overallGrade':'Overall grade {grade}','report.contentScore':'Content {n}/80','report.rhythmNote':'· estimated from at least two-second internal pauses; reflects rhythm only','report.kicker':'AI estimated · DeepSeek Pro','report.accuracy':'Accuracy','report.coverage':'Coverage','report.vocabulary':'Vocabulary & expression','report.levelThresholds':'A grade thresholds for Beginner, Intermediate and Advanced are 96, 94 and 92; B starts at 75, C at 60.','report.performance':'This attempt','report.nextPractice':'Next exercise','report.delivery':'Delivery fluency','report.breakdown':'Itemized evidence','report.sentenceIntro':'Sentence-by-sentence comparison of source and confirmed transcript. Omitted sentences earn no content score.','report.pointsIntro':'Each item is scored 0–2. Accuracy and vocabulary are calculated over the information groups attempted.','report.cannotLocate':'Check the confirmed transcript; the short quotation could not be located.','report.notConveyed':'Not conveyed','report.reference':'Reference translation','report.sourceAndTranscript':'Source and transcript','report.source':'Source manuscript','report.original':'Original transcription','report.confirmed':'Confirmed transcript','report.wordbank':'Word bank',
  'audit.incomplete':'AI did not finish checking item(s) {items}; automatic recheck did not return valid evidence. Practice and recording are saved; retry scoring later.','audit.sep':', ','assessment.batching':'Scoring segment {i} / {n}',
  'recovery.restored':'Restored the scoring segments completed on this page','recovery.retry':'This segment is temporarily unavailable, auto-retrying {n}/2; completed segments are kept.',
  'studio.checkLink':'Check this device','studio.includedLink':'Included practice','studio.heroLabel':'TODAY’S PRACTICE','studio.heroTitle':'Your next interpreting practice','studio.heroDesc':'Choose your direction, topic, difficulty and duration below. AI starts only when you select Generate speech.','studio.firstVisit':'Choose Generate speech to prepare a fresh practice. Use your own DeepSeek key to generate a manuscript. You can check your device or try an included exercise first.','studio.retryGeneration':'Retry generation','studio.briefPlaceholder':'For example: simulate a university hearing and add two budget figures. You can keep refining after generation.','studio.oneMinute':'1 minute','studio.fiveMinutes':'5 minutes','aside.goal':'Daily goal','aside.edit':'Edit','aside.recent':'Recent practice','aside.viewHistory':'View history →','video.youtubeLabel':'YouTube video link','video.openVideo':'Open video','video.playerTitle':'YouTube talk player','video.embedNote':'Playback depends on the network and the author’s embedding settings. Q&A uses the text you provide; to check actual audio, provide the corresponding recording.','video.dirEn':'English → Mandarin','video.dirZh':'Mandarin → English','video.pasteOption':'Paste transcript / subtitles','video.fileOption':'Import subtitles or TXT (Voice-Pro etc.)','video.subtitleFileLabel':'Choose an SRT, VTT or TXT file','video.voiceProNote':'Voice-Pro is an optional local tool; subtitles exported from other tools also work without installing Voice-Pro.','video.exportTxtBtn':'Export transcript TXT','video.captionsLabel':'Source transcript or subtitles (editable)','video.captionsPlaceholder':'Paste the source text; keep paragraphs and leading timecodes if present.','video.pairsSummary':'Bilingual transcript','video.notesLabel':'Interpreting notes','video.chatDesc':'Say something like “the translation sounds stiff, make it more natural” and DeepSeek will generate a new version and update the bilingual view above. You can also target one paragraph or keep asking. The transcript and chat auto-save in this browser and restore after refresh; API keys are never saved.','video.questionLabel':'Your question or request','video.questionPlaceholder':'For example: the translation sounds stiff, please make the whole text more natural; or: retranslate paragraph 3 and keep the technical terms.','video.send':'Send','video.uploadTitle':'Upload my interpretation','video.takeLabel':'Choose a recording to send to DeepSeek for transcription','video.recognizeBtn':'Transcribe recording','video.confirmLabel':'Review transcript','video.evaluateBtn':'Save and grade','video.vocabBtn':'Generate vocabulary and collocations','video.exportLegend':'Choose document content','video.exportSourceOpt':'Paragraph source','video.exportReferenceOpt':'AI reference translation','video.exportLearnerOpt':'My transcript','video.downloadDocx':'Download .docx',
 },
 zh:{
  'title.home':'今天练什么','title.studio':'练习室','title.video':'YouTube 视频长交传','title.numbers':'数字听辨与换算','title.plan':'训练计划','title.history':'练习历史','home.today':'今天','home.start':'开始','home.goal':'每日目标','home.video':'视频长交传','home.numbers':'数字练习','home.plan':'训练计划','home.history':'练习历史',
  'history.fixture':'课堂示例','history.contentLevel':'内容','history.overallLevel':'综合','history.contentScore':'内容 {n}/80','history.awaiting':'已保存 · 待评分',
  'session.easier':'− 简单一点','session.harder':'+ 难一点','session.followup':'向 DeepSeek 提出修改','session.followupPh':'例如：保留主题，把第二段改成对话。','session.sendRevision':'发送并改写','session.asrCloud':'DeepSeek · 发送本次录音至云端','session.asrEnhanced':'增强','session.asrLightweight':'轻量','session.videoPairs':'视频逐句参考译文','session.narratorLabel':'自然语音','session.voiceStella':'海星 · 女声','session.voiceTide':'暗潮 · 男声','session.recordSettings':'麦克风、录音上传与转写设置',
  'api.segmentTranslate':'整理字幕并翻译','api.insights':'分析近期练习','api.vocab':'生成词汇与话题拓展','api.chat':'文稿对话与改写','api.score':'DeepSeek Pro 评分',
  'video.youtubeLink':'请输入 YouTube 视频链接。','video.youtubeId':'请输入包含视频编号的 YouTube 链接。','video.translateMissing':'译文编号不完整，请重试当前段。','video.needSource':'请先粘贴文稿或导入字幕。','video.noSpeech':'未检测到语音。','video.tooLong':'请选取十万字符以内的一段演讲。','video.segmenting':'正在断句翻译 · 第 {current} / {total} 段','video.segmentError':'第 {n} 段：{msg} 已完成的段落保留在此页。','video.opened':'视频练习已打开。','video.subtitleTime':'字幕时间 ','video.storageFull':'浏览器存储空间不足，当前修改尚未自动保存，请先导出文稿。','video.discardConfirm':'打开新的演讲并清空当前笔记和录音？','video.needRecording':'请先选择你的口译录音。','video.noSpeechRecording':'录音中未识别到讲话。','video.transcribed':'转写完成，请核对后评级。','video.needTranscript':'请先核对口译转写。','video.savedHistory':'已保存，可在历史记录中查看。','video.vocabTerms':'原稿重点词汇','video.vocabPhrases':'常用短语与搭配','video.vocabPatterns':'可复用句型','video.vocabExtension':'话题拓展表达','video.vocabIncomplete':'词汇分类不完整，请重试。','video.entryIncomplete':'词条内容不完整，请重试。','video.exportChoose':'请选择至少一种文稿。','video.exportNeedTranscript':'请先转写并核对自己的录音。','video.exportNeedScore':'请先为当前转写评级，取得逐句对应关系。','video.exportParagraph':'第 {n} 段','video.exportSource':'原文　','video.exportReference':'参考译文　','video.exportLearner':'我的口译　','video.exportNoMatch':'未找到对应译文','video.exportFullTranscript':'完整口译转写','video.exportDone':'Word 文档已生成。','video.playerLoaded':'播放器已载入。若视频限制嵌入，请在 YouTube 打开观看。','video.chatPrompt':'请先生成对照文稿并输入问题。','video.chatWorking':'正在结合文稿回答…','video.chatUpdated':'已按你的要求更新 {n} 段译文，请查看上方双语对照。\n','video.chatDone':'回答完成。','video.chatUpdatedStatus':'已更新 {n} 段译文；双语对照和 Word 导出已使用新版。','video.subtitleSize':'请选择 2MB 以内的字幕或文稿。','video.subtitleNoCues':'未找到有效字幕时间码。','video.subtitleImported':'已导入 {n} 条字幕；时间戳将用于 AI 分段。','video.subtitlePlain':'已导入纯文稿。','video.exportTxtDone':'TXT 已导出；原字幕及时间戳仍保留在输入框中。','video.needImport':'请先导入或粘贴文稿。','video.draftRestored':'已恢复上次文稿与对话，可继续提出修改要求。','video.draftFeedback':'如需重新评级录音，请重新选择录音文件；已保存的练习可在历史记录打开。','video.draftFailed':'未能恢复本地草稿，请重新导入文稿。','video.chatIncomplete':'对话响应不完整，原译文已保留。','video.reviseScope':'修改范围无效，原译文已保留。','video.rewriteFailed':'新版译文未完整返回，原译文已保留，请重试。','video.rewriteNumbering':'新版译文编号不完整，原译文已保留。','video.rewriting':'正在改写译文 · {i} / {n}','video.subtitleEndOrder':'字幕结束时间必须晚于开始时间。','video.subtitleUnreadable':'无法读取字幕时间码，请上传有效的 SRT 或 VTT。','video.subtitleOrder':'字幕时间顺序异常，请先检查原文件。','video.subtitleGrouping':'字幕分段编号不完整，请重试。','video.subtitleOmitted':'字幕有遗漏，未采用本次分段。请重试。',
  'numbers.intro':'完整数字按三位分组朗读，练习 thousand、million、billion、trillion 与中文万、亿的转换。先口头译出，再输入译出的完整读法。此练习不评价发音。','numbers.dirEn':'英语 → 中文','numbers.dirZh':'中文 → 英语','numbers.range3':'3 位数（百级）','numbers.range4':'4 位数（千级）','numbers.range5':'5 位数（万级）','numbers.range6':'6 位数（十万级）','numbers.range7':'7 位数（百万级）','numbers.range8':'8 位数（千万级）','numbers.range9':'9 位数（亿级）','numbers.range10':'10 位数（十亿级）','numbers.range11':'11 位数（百亿级）','numbers.range12':'12 位数（千亿级）','numbers.range13':'13 位数（万亿级）','numbers.rangeMixed':'3–13 位混合','numbers.typeEasy':'初级 · 整百整千','numbers.typeMedium':'中级 · 2–3 位有效数字','numbers.typeHard':'高级 · 精确到十位','numbers.typeExpert':'挑战 · 精确到个位','numbers.typeDecimal':'加练 · 含小数','numbers.levelHint':'初级：如 500、50,000、5 billion，先熟悉数量级。难度越高，尾部需要记住的数字越多。','numbers.start':'点击“听数字”开始','numbers.answerLabelZh':'你的中文读法','numbers.answerLabelEn':'你的英文读法','numbers.answerPhZh':'例如：一万六千七百九十','numbers.answerPhEn':'例如：sixteen thousand, seven hundred and ninety','numbers.rules':'英文可带 and、连字符和逗号；中文接受“两／二”和繁体数字。按完整标准读法核对，不评价发音。','numbers.stats0':'本轮已答 0 题','numbers.stats':'本轮 {c} / {t} 正确 · 待重练 {w} 题','numbers.correct':'正确！','numbers.mismatch':'与标准完整读法不匹配，请对照下方检查是否漏读或读错。','numbers.fullNumber':'完整数字：','numbers.enGroups':'英文分组：','numbers.enReading':'英文读法：','numbers.zhReading':'中文读法：','numbers.noReview':'本轮暂时没有待重练的错题。','numbers.noSpeech':'此浏览器不支持系统朗读，请显示题目练习。','numbers.loadingVoice':'正在加载{lang}朗读声音…','numbers.voiceLangEn':'英文','numbers.voiceLangZh':'中文','numbers.noVoice':'尚未找到{lang}朗读声音。这不是答题错误：当前浏览器未提供该语言语音。可在独立 Edge/Chrome 重试，或安装系统语音包；现在也可点“显示题目”做换算练习。','numbers.systemUnavailable':'系统语音暂不可用，请显示题目，或在系统设置安装相应语言声音。','numbers.unitsTitle':'单位速查','numbers.units2':'英文每三位一组：thousand → million → billion → trillion。hundred（百）用于每组三位数内部，不是独立的三位分组。中文每四位一组：万 → 亿。先判断数量级，再移动小数点。',
  'backup.loadFailed':'无法加载备份工具','backup.invalidFormat':'备份中的练习记录格式无效。','backup.size':'请选择小于 250MB 的备份。','backup.notRelay':'这不是 Relay 备份文件。','backup.tooLarge':'解压后的备份过大。','backup.unsupported':'备份版本或结构不受支持。','backup.badAudioIndex':'备份录音索引无效。','backup.missingAudioFile':'备份缺少录音文件。','backup.importFailed':'导入未完成，原有记录已保留。请检查浏览器存储空间。','backup.importDone':'已导入 {added} 条，跳过 {skipped} 条相同记录，保留 {conflicts} 个冲突副本。刷新前请先保存其他页面正在进行的练习。','backup.refresh':'刷新并读取导入内容','backup.importCopy':'（导入副本）',
  'report.gradeA':'A · 熟练','report.gradeB':'B · 稳定','report.gradeC':'C · 发展中','report.gradeD':'D · 需要加强','report.contentGrade':'内容等级 {grade}','report.overallGrade':'综合等级 {grade}','report.contentScore':'内容 {n}/80','report.rhythmNote':'· 按录音内部至少两秒的停顿估算，仅反映节奏。','report.kicker':'AI 估算 · DeepSeek Pro','report.accuracy':'准确性','report.coverage':'完整性','report.vocabulary':'词汇与表达','report.levelThresholds':'A 级门槛按初级、进阶、高级分别为 96、94、92；B 级从 75 起，C 级从 60 起。','report.performance':'本次表现','report.nextPractice':'下一次练习','report.delivery':'表达连贯性','report.breakdown':'逐项依据','report.sentenceIntro':'逐句对照原文和确认稿。遗漏的句子没有内容得分。','report.pointsIntro':'各项按 0–2 分记录。准确性和词汇按已尝试的信息群计算。','report.cannotLocate':'请核对确认稿，未能定位简短引文。','report.notConveyed':'未传达','report.reference':'参考译文','report.sourceAndTranscript':'原文与转写','report.source':'原文','report.original':'原始转写','report.confirmed':'确认稿','report.wordbank':'词汇库',
  'audit.incomplete':'AI 未完成第 {items} 项细节核查，自动补查后仍未返回有效依据。练习与录音已保存，请稍后重试评分。','audit.sep':'、','assessment.batching':'分段评级 · {i} / {n}',
  'recovery.restored':'已恢复本页完成的评分分段','recovery.retry':'本段响应暂不可用，自动重试 {n}/2；已完成分段会保留',
  'studio.checkLink':'设备与连接检查','studio.includedLink':'内置练习','studio.heroLabel':'今日练习','studio.heroTitle':'你的下一次口译练习','studio.heroDesc':'在下方选择方向、主题、难度和时长。只有点击“生成演讲”时才会启动 AI。','studio.firstVisit':'点击“生成演讲”准备新练习。使用你自己的 DeepSeek Key 生成文稿。你可以先检查设备，或尝试内置练习。','studio.retryGeneration':'重新生成','studio.briefPlaceholder':'例如：模拟大学听证会，加入两组预算数字。生成后可继续提出修改。','studio.oneMinute':'1 分钟','studio.fiveMinutes':'5 分钟','aside.goal':'每日目标','aside.edit':'编辑','aside.recent':'最近练习','aside.viewHistory':'查看历史 →','video.youtubeLabel':'YouTube 视频链接','video.openVideo':'打开视频','video.playerTitle':'YouTube 演讲播放器','video.embedNote':'视频能否播放取决于网络和作者的嵌入设置。文稿问答依据你提供的文字；如需核对实际声音，请提供相应音频。','video.dirEn':'英语 → 中文','video.dirZh':'中文 → 英语','video.pasteOption':'直接粘贴文稿 / 字幕','video.fileOption':'导入字幕或 TXT（Voice-Pro 等工具）','video.subtitleFileLabel':'选择 SRT、VTT 或 TXT 文件','video.voiceProNote':'Voice-Pro 是可选的本机工具；其他工具导出的字幕也可以使用，无需安装 Voice-Pro。','video.exportTxtBtn':'导出纯文稿 TXT','video.captionsLabel':'原文稿或字幕（可编辑）','video.captionsPlaceholder':'粘贴原文，可保留分段和行首时间戳','video.pairsSummary':'分段对照文稿','video.notesLabel':'口译笔记','video.chatDesc':'直接说“翻译有点生硬，改得更口语化”，DeepSeek 会生成新版并更新上方双语对照。也可以指定某一段或继续追问。文稿与对话自动保存在当前浏览器，刷新后恢复；不会保存 API Key。','video.questionLabel':'你的问题或要求','video.questionPlaceholder':'例如：翻译有点生硬，请整篇改得更自然；或：重译第 3 段，保留专业术语。','video.send':'发送','video.uploadTitle':'上传我的口译','video.takeLabel':'选择录音，发送给 DeepSeek 转写','video.recognizeBtn':'转写录音','video.confirmLabel':'核对转写','video.evaluateBtn':'保存并评级','video.vocabBtn':'生成词汇与搭配','video.exportLegend':'选择文稿内容','video.exportSourceOpt':'分段原文','video.exportReferenceOpt':'AI 参考译文','video.exportLearnerOpt':'我的转写','video.downloadDocx':'下载 .docx',
 }
};
Object.assign(I18N.en,I18N_EXTRA.en);Object.assign(I18N.zh,I18N_EXTRA.zh);
Object.assign(I18N.en,{'video.exportVocabOpt':'Vocabulary and topic expansion','video.exportNeedVocab':'Generate vocabulary before exporting it.'});
Object.assign(I18N.zh,{'video.exportVocabOpt':'扩展词汇与短语','video.exportNeedVocab':'请先生成词汇与话题拓展，再导出。'});
Object.assign(I18N.en,{'video.refreshPairs':'Refresh comparison','video.sourceHeading':'Source','video.translationHeading':'Translation','video.pairsRefreshed':'Latest comparison displayed.'});
Object.assign(I18N.zh,{'video.refreshPairs':'刷新对照稿','video.sourceHeading':'原文','video.translationHeading':'译文','video.pairsRefreshed':'已显示最新双语对照稿。'});
Object.assign(I18N.en,{'video.evaluateBtn':'Score, rate and save'});
Object.assign(I18N.zh,{'video.evaluateBtn':'评分、评级并保存'});
Object.assign(I18N.en,{'video.markErrors':'AI bold error spans (uses DeepSeek; assessment required)','video.markWorking':'Locating assessed error spans…'});
Object.assign(I18N.zh,{'video.markErrors':'AI 加粗评分失误（使用 DeepSeek，需先评分）','video.markWorking':'正在定位评分中的失误片段…'});
let uiLang=(localStorage.getItem('relay-lang')||'en')==='zh'?'zh':'en';
function t(k){return I18N[uiLang][k]||I18N.en[k]||k}
function applyLang(){document.querySelectorAll('[data-i18n]').forEach(el=>{if(el.childElementCount===0){el.textContent=t(el.dataset.i18n)}else{const tn=[...el.childNodes].find(n=>n.nodeType===3);if(tn)tn.nodeValue=t(el.dataset.i18n)}});document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{el.placeholder=t(el.dataset.i18nPlaceholder)});document.querySelectorAll('[data-i18n-label]').forEach(el=>{el.setAttribute('aria-label',t(el.dataset.i18nLabel))});document.querySelectorAll('[data-i18n-title]').forEach(el=>{el.setAttribute('title',t(el.dataset.i18nTitle))});if(window.relayAfterLang)window.relayAfterLang();}
function setLang(l){uiLang=l;try{localStorage.setItem('relay-lang',l)}catch{};[$('langSwitch'),$('langSwitchTop')].forEach(sw=>{if(sw)sw.classList.toggle('zh',l==='zh')});applyLang();window.dispatchEvent(new Event("relay-language-change"))}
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
window.relayRecording=()=>!!recorder&&recorder.state!=="inactive";
function route(){
 const route=["studio","plan","history","video","numbers","lex"].includes(location.hash.slice(1))?location.hash.slice(1):"studio";
 for(const name of ["studio","plan","history","video","numbers","lex"])$(name).hidden=name!==route;
 document.querySelectorAll("nav a").forEach(a=>{a.classList.toggle("active",a.hash==="#"+route);if(a.classList.contains("active"))a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
 $("title").textContent=route==="lex"?(uiLang==="zh"?"生词本":"Vocabulary"):t("title."+route);
 records=read("history",[]);if(route==="plan")planView();if(route==="history")historyView();if(route==="numbers"&&window.renderNumbers)window.renderNumbers();if(route==="video"&&window.renderVideo)window.renderVideo();dashboard();updateGarden();
}
window.addEventListener("hashchange",()=>{if(recorder && recorder.state!=="inactive")finishRecording();stopSpeech();route()});
function showReport(r){viewedReport=r;if(r.rubricVersion&&Array.isArray(r.rows)){const report=$("report");report.innerHTML=renderAssessment(r);bindAssessmentReferences(report,r,()=>saveMetadata(r));
 if(!hasFeedbackLanguage(r,uiLang)){
  const hint=report.querySelector('.feedbackStatus');
  translateSavedFeedback(r).then(()=>{let storageFailed=false;try{saveMetadata(r)}catch{storageFailed=true}if(viewedReport===r&&$("detail").open){showReport(r);if(storageFailed){const warning=document.createElement('p');warning.className='note';warning.textContent=uiLang==='zh'?'评语已完成，但浏览器无法保存。':'Feedback is ready but could not be saved.';report.prepend(warning)}}}).catch(()=>{if(!hint.isConnected||viewedReport!==r)return;const message=feedbackFailureMessage(r,uiLang);if(!message){hint.remove();return}hint.textContent=message;const retry=document.createElement('button');retry.textContent=uiLang==='zh'?'重试':'Retry';retry.onclick=()=>showReport(r);hint.append(retry)});
 }
 const refresh=document.createElement('button');refresh.textContent=uiLang==='zh'?'更新生词与话题词汇':'Refresh vocabulary';report.querySelector('ul')?.before(refresh);refresh.onclick=async()=>{refresh.disabled=true;try{const result=await withDeepSeek('Update vocabulary',request=>askLearning(request,'Select 5-8 challenging words, technical terms or collocations, plus related-topic expressions. No full sentences or source sentence translations. Each entry source is 1-6 English words or 2-12 Chinese characters, target is its concise translation in the other language. Return {bank:[{source,target}]}.',{source:r.source,direction:r.dir}));if(!Array.isArray(result.bank)||!result.bank.length||!result.bank.every(x=>typeof x.source==='string'&&typeof x.target==='string'))throw Error('Incomplete vocabulary');r.bank=result.bank;saveMetadata(r);showReport(r)}catch(e){refresh.textContent=e.message;refresh.disabled=false}};if(!$("detail").open)$("detail").showModal();return}if(!Array.isArray(r.rows))return showPending(r);$("report").innerHTML=`<small class="kicker">${r.fixture?"PREPARED CLASSROOM EXAMPLE":"SAVED PRACTICE"}</small><h2>${esc(r.title)}</h2><p class="meta">${esc(directionName(r.dir))} · ${esc(r.topic)}${r.difficulty?" · "+esc(r.difficulty):""}${r.date?" · "+esc(new Date(r.date).toLocaleString()):""}</p><div class="block"><div class="score">${r.score}%</div><b>${r.fixture?"Prepared meaning-accuracy example":"AI-estimated meaning accuracy"}</b><p>Accurate = 1 · Partial = ½ · Omitted or contradicted = 0</p></div><h3>Idea breakdown</h3>${r.rows.map((item,i)=>`<div class="verdict"><b>Idea ${i+1} · ${item.points}/1</b><p>${esc(item.source)}</p><p class="strong">${item.evidence?"“"+esc(item.evidence)+"”":"No matching passage"}</p><p>${esc(item.reason)}</p></div>`).join("")}<h3>Next exercise</h3><p>${esc(r.suggestion)}</p><details><summary>Manuscript and transcripts</summary><h3>Source manuscript</h3><p>${esc(r.source)}</p><h3>Original transcription</h3><p>${esc(r.original)||"Manually entered attempt"}</p><h3>Reviewed transcript</h3><p>${esc(r.transcript)}</p></details><p class="note">Target ${clock(r.target)} · Speech ${r.speechSeconds==null?"unmeasured":clock(r.speechSeconds)} · Recording ${r.recordSeconds==null?"—":clock(r.recordSeconds)}</p>`;if(!$("detail").open)$("detail").showModal();}
document.addEventListener("click",e=>{const id=e.target.closest("[data-id]")?.dataset.id;if(!id)return;const r=records.find(x=>x.id===id);if(r)showReport(r);else if(id.startsWith("example-")){const [,d,v]=id.split("-");showReport(example(d,v))}});
document.querySelector(".close").onclick=()=>$("detail").close();
function updateSpeedLabel(){const slider=$("playbackSpeed"),text=Number(slider.value).toFixed(2)+"×";$("playbackSpeedValue").textContent=text;slider.setAttribute("aria-valuetext",text)}
function connectAudio(audio,session){
 let start=null;const finish=()=>{if(start!==null){session.listenSeconds+=Math.max(0,(performance.now()-start)/1000);start=null}};
 audio.onratechange=()=>{
  const slider=$("playbackSpeed");
  slider.min=String(Math.min(0.5,audio.playbackRate));slider.max=String(Math.max(2,audio.playbackRate));slider.value=String(audio.playbackRate);updateSpeedLabel();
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
 $("session").hidden=false;$("session").innerHTML=`<small class="kicker">${esc(speech.mode.toUpperCase())}</small><h2>${esc(speech.title)}</h2><div class="wrap"><button id="regenerate" class="regenerate">↻ Regenerate</button><button id="easier" class="regenerate" ${speech.difficulty==="Beginner"?"disabled":""}>${t('session.easier')}</button><button id="harder" class="regenerate" ${speech.difficulty==="Advanced"?"disabled":""}>${t('session.harder')}</button></div><p class="meta">${esc(speech.topic)}${speech.difficulty?" · "+esc(speech.difficulty):""} · ${directionName(speech.dir)} · Target ${clock(speech.target)}${speech.estimatedSeconds?" · Estimated "+clock(speech.estimatedSeconds)+" at 1×":""}</p><div class="block"><h3>1. Listen to the source</h3>${speech.mode==="Classroom demo"?`<audio id="sampleAudio" controls preload="metadata" src="./commute-${speech.dir}.wav"></audio>`:`<button class="action" id="naturalVoice">Prepare natural voice</button> <button id="sourcePlay">▶ Listen now</button>`}<div class="speedControl"><label for="playbackSpeed">${uiLang==="zh"?"播放速度":"Playback speed"}</label><input id="playbackSpeed" type="range" min="0.5" max="2" step="0.01" value="1" aria-valuetext="1.00×"><output id="playbackSpeedValue" for="playbackSpeed">1.00×</output><button id="resetPlaybackSpeed" type="button">1× ↺</button></div>${speech.mode==="Classroom demo"?"":`<input type="range" id="sourceSeek" class="sourceSeek" aria-label="Source playback position" min="0" value="0" step="1">`}<p class="note" id="playtime"></p>${speech.mode==="Classroom demo"?"":`<p class="note" id="voiceStatus" role="status">Listen now uses your device voice immediately, without waiting for natural-voice synthesis. Prepare natural voice verifies actual audio against your target at 1×. Short or long manuscripts are rewritten; system playback is an untimed preview. Your browser sends the source manuscript to DeepSeek for narration.</p>`}<details><summary>Reveal manuscript</summary><p id="manuscript">${esc(speech.source)}</p><label>${t('session.followup')} <textarea id="followup" rows="2" maxlength="1600" placeholder="${t('session.followupPh')}"></textarea></label><button type="button" id="sendRevision">${t('session.sendRevision')}</button></details></div><div class="block sectionrule"><h3>2. Record your interpretation</h3><p class="note">Interpret into ${speech.dir==="en"?"Mandarin":"English"}. You can also enter your interpretation below.</p><details id="recordSettings"><summary>${t('session.recordSettings')}</summary><label class="micChoice">Microphone <select id="microphone" aria-label="Microphone"><option value="">System default microphone</option></select></label><button id="testMic">Test microphone · 5s</button><div class="micMonitor"><meter id="micLevel" min="0" max="1" value="0" aria-label="Microphone input level"></meter><p id="micStatus" class="note" role="status">Speak after starting: the input bar should move.</p></div><div id="micTestResult" hidden><p class="note">Your five-second microphone test · replay to check your voice</p><audio id="micTestReplay" controls aria-label="Microphone test recording"></audio></div><details id="micHelp"><summary>Microphone connection &amp; help</summary><p id="micDiagnostics" class="note">Permission and input status appear after a test.</p><p class="note">In an embedded Codex / ChatGPT window, test this same link in standalone Edge or Chrome if no input arrives. Allow microphone access in both the browser and Windows Settings → Privacy &amp; security → Microphone, including desktop apps.</p><button id="copySiteLink">Copy link for Edge / Chrome</button></details><label class="micChoice">Or upload a recording <input id="uploadRecording" type="file" accept="audio/*"></label></details><div class="wrap block"><button id="record">● &nbsp; Start recording</button><button id="finishRecording" hidden>■ Finish recording</button><span id="rectime" class="note"></span></div><audio hidden id="replay" controls></audio><button id="retryASR" hidden>Retry transcription</button></div><div class="block sectionrule"><h3>3. Review and assess</h3><label for="corrected" class="field">Your reviewed transcript</label><p id="transcriptStatus" class="note" role="status">Finish a recording to transcribe it automatically.</p><textarea id="corrected" rows="5" placeholder="Your transcript appears here. You can correct recognition errors before assessment."></textarea><details id="originalBox" hidden><summary>Original transcription</summary><p id="originalText"></p></details><button id="saveOnly">Save practice without assessment</button> ${difficultyField("assessmentDifficulty",uiLang,speech.selfDifficulty||"")}<button class="action" id="evaluate">Assess and save attempt</button><small>Scoring sends the source and reviewed transcript to DeepSeek Pro using your balance. Cloud transcription sends audio only when selected.</small></div><div role="status" class="sessionstatus" id="sessionstatus"></div>`;
 $("uploadRecording").parentElement.insertAdjacentHTML('beforebegin',`<label class="micChoice">Transcription <select id="asrMode" aria-describedby="asrHelp"><option value="cloud">${t('session.asrCloud')}</option><option value="enhanced">${t('session.asrEnhanced')}</option><option value="lightweight">${t('session.asrLightweight')}</option></select></label><p id="asrHelp" class="note">Enhanced uses Whisper small with GPU acceleration (first download ≈586 MB, saved for reuse). Without a supported GPU, it uses lightweight Whisper tiny. Whisper runs locally. Select DeepSeek to send your recording directly to DeepSeek for paid transcription. Lightweight uses a smaller download but may miss more detail.</p>`);
 if(speech.videoId&&/^[A-Za-z0-9_-]{11}$/.test(speech.videoId)){
  const player=document.createElement('iframe');player.title='YouTube practice video';player.src='https://www.youtube-nocookie.com/embed/'+speech.videoId;player.style.cssText='width:100%;aspect-ratio:16/9;border:0';player.allowFullscreen=true;
  $('playbackSpeed').closest('.block').prepend(player);
  const details=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('p');
  summary.textContent=t('session.videoPairs');body.textContent=speech.pairs.map(p=>p.source+'\n'+p.translation).join('\n\n');details.append(summary,body);$('manuscript').parentElement.after(details);
 }
 $("sendRevision").onclick=()=>{const message=$("followup").value.trim();if(!message)return;$("briefMessage").value=message;generateSession({dir:speech.dir,topic:speech.topic,target:speech.target,difficulty:speech.difficulty})};
 const recordingButtons=$("record").parentElement;
 const playback=$("playbackSpeed").closest(".block");
 playback.insertBefore(recordingButtons,playback.querySelector("#playtime"));
 $("asrMode").value=read("asr-mode","enhanced")==="lightweight"?"lightweight":"enhanced";
 setTranscriptionMode($("asrMode").value);
 $("asrMode").onchange=()=>{setTranscriptionMode($("asrMode").value);write("asr-mode",$("asrMode").value==="cloud"?"enhanced":$("asrMode").value);$("transcriptStatus").textContent="Transcription mode changed. Record, upload, or retry your saved recording.";if(attempt.blob&&!attempt.saved)$("retryASR").hidden=false};
 $("playbackSpeed").oninput=()=>{
 updateSpeedLabel();
  const audio=$("sampleAudio");
  if(audio)audio.playbackRate=Number($("playbackSpeed").value);
  else speechRun?.changeRate();
 };
 $("resetPlaybackSpeed").onclick=()=>{$("playbackSpeed").value="1";$("playbackSpeed").oninput()};
 if($("sampleAudio")){
 connectAudio($("sampleAudio"),attempt);
 }else if(speech.videoId){
  for(const id of ["sourcePlay","naturalVoice","sourceSeek","voiceStatus","playbackSpeed","regenerate","easier","harder","followup","sendRevision"]){const control=$(id);if(control)(control.closest(".speedControl, label")||control).hidden=true}
 }else{
  const session=attempt;
  session.voice=read("deepseek-voice","stella")==="tide"?"tide":"stella";
  $("naturalVoice").insertAdjacentHTML("beforebegin",'<label class="speedControl">'+t('session.narratorLabel')+' <select id="narrator"><option value="stella">'+t('session.voiceStella')+'</option><option value="tide">'+t('session.voiceTide')+'</option></select></label> ');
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
 if(read('deleted-records',[]).includes(rec.id))return;
 const updated=[rec,...read("history",[]).filter(r=>r.id!==rec.id)];
 write("history",updated);records=updated;dashboard();if(location.hash==="#history")historyView();
}
function showPending(r){
 $("report").innerHTML='<small class="kicker">SAVED PRACTICE · NOT SCORED</small><h2>'+esc(r.title)+'</h2><p>Your practice is saved. No accuracy score has been assigned.</p><h3>Source manuscript</h3><p>'+esc(r.source)+'</p><h3>Reviewed transcript</h3><p>'+esc(r.transcript)+'</p><details><summary>Original transcription</summary><p>'+esc(r.original)+'</p></details><p>Recording '+clock(r.recordSeconds||0)+'</p>'+difficultyField('retryDifficulty',uiLang,r.selfDifficulty||'')+'<button id="retryAssessment">Retry assessment</button><p id="reportStatus" role="status"></p>';
 if(r.audioSaved){const link=document.createElement("a");loadAttemptAudio(r.id).then(blob=>{if(!blob||!$("reportStatus")?.isConnected||!$("detail").open)return;const url=URL.createObjectURL(blob);link.href=url;link.download="interpretation-"+r.id+".wav";link.textContent="Download saved recording";$("report").append(link);$("detail").addEventListener("close",()=>URL.revokeObjectURL(url),{once:true})}).catch(()=>{})}
 $("retryAssessment").onclick=async()=>{
  if(busy)return;
  if(!r.transcript?.trim()){$("reportStatus").textContent="This saved attempt has audio only. Download the recording and upload it to a practice session to transcribe it.";return}
  r.selfDifficulty=$("retryDifficulty").value;
  if(!validDifficulty(r.selfDifficulty)){$("reportStatus").textContent=uiLang==='zh'?'请先选择本次内容难度。':'Choose material difficulty first.';return}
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
 const selfDifficulty=$("assessmentDifficulty").value;
 if(!saveOnly&&!validDifficulty(selfDifficulty)){status(uiLang==='zh'?'请先选择本次内容难度。':'Choose the material difficulty first.');$("assessmentDifficulty").focus();return}
 const difficultyChanged=attempt.selfDifficulty!==selfDifficulty;
 attempt.selfDifficulty=selfDifficulty;
 if(!difficultyChanged&&attempt.saved&&attempt.transcript===transcript&&Array.isArray(attempt.rows))return showReport(attempt);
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
 else{$("heroDescription").textContent=t("studio.firstVisit")}
}


installHistoryMenu(id=>{records=read("history",[]);if(attempt?.id===id){attempt.id=crypto.randomUUID();attempt.saved=false;}if(viewedReport?.id===id){$("detail").close();viewedReport=null;}dashboard();if(location.hash==="#history")historyView();window.dispatchEvent(new CustomEvent("relay-history-deleted",{detail:id}));});
