export {bindAssessmentReferences} from './assessment-references.js';
import {feedbackFor,matchesFeedbackLanguage,feedbackProgress} from './feedback-language.js';
import {rating,difficultyOptions} from './scoring-v5.js';
import {escapeHTML as esc,clock} from './practice.js';
const t=k=>window.relayT?window.relayT(k):k;
export const grade=(value,record)=>record?.rubricVersion==='relay-level-5'?t('report.grade'+rating(value,record)):value>=(record?.rubricVersion==="relay-level-4"?({Beginner:96,Intermediate:94,Advanced:92}[record.difficulty]||94):90)?t('report.gradeA'):value>=75?t('report.gradeB'):value>=60?t('report.gradeC'):t('report.gradeD');
function excerpt(value,zh){
 const text=String(value||'');if(text.length<=240)return esc(text);
 const cut=Math.max(160,text.lastIndexOf(' ',230));
 return esc(text.slice(0,cut))+'…<details class="evidenceFull"><summary>'+(zh?'展开完整片段':'Show full passage')+'</summary><p>'+esc(text)+'</p></details>';
}
export function learnerAddress(value,zh){
 if(!zh)return value;
 // Preserve verbatim quoted source and example translations.
 return String(value||'').split(/(“[^”]*”|「[^」]*」|"[^"\n]*")/g).map((part,i)=>i%2?part:part.replace(/你们|您们|你|您/g,'学习者')).join('');
}
export function summaryBlock(value,zh,label){
 const text=String(value||'').trim(),limit=zh?160:360;
 const sentences=Array.from(new Intl.Segmenter(zh?'zh':'en',{granularity:'sentence'}).segment(text),x=>x.segment);
 const paragraphs=[];let current='';
 for(const sentence of sentences){if(current&&current.length+sentence.length>limit){paragraphs.push(current.trim());current=''}
  if(sentence.length>limit*2){if(current){paragraphs.push(current.trim());current=''}let rest=sentence;while(rest.length>limit){let cut=Math.max(rest.lastIndexOf('，',limit),rest.lastIndexOf('、',limit),rest.lastIndexOf(' ',limit));if(cut<limit/2)cut=limit;else cut++;paragraphs.push(rest.slice(0,cut).trim());rest=rest.slice(cut)}current=rest;}else current+=sentence;
 }
 if(current.trim())paragraphs.push(current.trim());
 const para=p=>'<p>'+esc(p)+'</p>';
 return '<section class="performanceSummary"><h4>'+esc(label)+'</h4>'+paragraphs.map(para).join('')+'</section>';
}
export function renderAssessment(r){
 const level4=['relay-sentence-2','relay-sentence-3','relay-level-4'].includes(r.rubricVersion);
 const v5=r.rubricVersion==='relay-level-5',zh=(()=>{try{return localStorage.getItem('relay-lang')==='zh'}catch{return false}})();
 const lang=zh?'zh':'en',translated=feedbackFor(r,lang),pending=zh?'中文评语尚未就绪，正在准备；若失败，请使用报告顶部的重试按钮。':'English feedback is not ready yet. Use Retry at the top of this report if preparation fails.';
 const progressText=feedbackProgress(r,lang);
 const display=value=>matchesFeedbackLanguage(value,lang)?learnerAddress(value,zh):pending;
 r={...r,strength:display(translated?.strength||r.strength),weakness:display(translated?.weakness||r.weakness),suggestion:display(translated?.suggestion||r.suggestion),delivery:{...r.delivery,reason:matchesFeedbackLanguage(translated?.deliveryReason,lang)?translated.deliveryReason:(zh?'暂无可用的声学说明。':'Acoustic explanation unavailable.')},rows:r.rows.map((x,i)=>({...x,reason:display(translated?.reasons?.[i]||x.reason)}))};
 const total=v5?((r.score==null?r.contentScore+'/80':r.score+'/100')+' · '+grade(r.score,r)+(r.score==null?(zh?'（仅内容）':' (content only)'):'')):level4?(r.score==null?t('report.contentGrade').replace('{grade}',grade(r.contentScore*1.25,r)):t('report.overallGrade').replace('{grade}',grade(r.score,r))):r.score==null?t('report.contentScore').replace('{n}',r.contentScore):r.score+'/100';
 const rhythm=r.delivery.points==null?esc(r.delivery.reason):r.delivery.points+'/20 '+t('report.rhythmNote');
 return `<p class="note feedbackStatus" role="status" aria-live="polite">${esc(progressText)}</p><small class="kicker">${t('report.kicker')}</small><h2>${esc(r.title)}</h2><div class="score">${total}</div>
 ${v5?'<p>'+ (zh?'自评难度：':'Perceived difficulty: ')+(difficultyOptions.find(x=>x[0]===r.selfDifficulty)?.[zh?1:2]||r.selfDifficulty)+' · '+(zh?'基础内容分 ':'Base content ')+r.baseContentScore+'/80 · '+(zh?'难度调节 ':'Adjustment ')+(r.difficultyAdjustment>=0?'+':'')+r.difficultyAdjustment+'</p><p class="note">'+(zh?'A ≥90，B ≥75，C ≥60，D <60；A/B 另需完整性至少 23/25、19/25。无录音时只按内容分折算等级。声学分仅估计停顿流畅度。':'A ≥90, B ≥75, C ≥60, D <60; A/B require coverage ≥23/25 and ≥19/25. Without audio, only content is rated. Acoustic points estimate pause fluency only.')+'</p>':''}
 <p>${t('report.accuracy')} ${r.accuracy}/40 · ${t('report.coverage')} ${r.coverage}/25 · ${t('report.vocabulary')} ${r.vocabulary}/15</p>
 ${level4?'<p>'+t('report.levelThresholds')+'</p>':''}<h3>${t('report.performance')}</h3>${summaryBlock(r.strength,zh,zh?'做得好的地方':'Strengths')}${summaryBlock(r.weakness,zh,zh?'优先改进':'Priorities')}<h3>${t('report.nextPractice')}</h3><p>${esc(r.suggestion)}</p>
 <h3>${t('report.delivery')}</h3><p>${rhythm}</p>
 <div class="breakdownHeading"><h3>${t('report.breakdown')}</h3><label class="referenceToggle"><input type="checkbox" class="showUnitReferences" ${r.showReferences?"checked":""}><span>${zh?"查看参考译文":"Show reference translations"}</span></label></div><p class="referenceStatus note" role="status" aria-live="polite"></p><p>${r.assessmentRevision?.startsWith('v5-short-units')?(zh?'按短句或意义单元逐项对照；每条展示对应转写与遗漏说明。':'Short source units are compared with matching transcript excerpts and feedback.'):level4?t('report.sentenceIntro'):t('report.pointsIntro')}</p>${r.rows.map((x,i)=>`<div class="verdict"><div class="unitHeading">${zh?"原文":"Source"} ${i+1}${x.coverage<2?`<span class="coverageFlag">${x.coverage===0?(zh?"未译出":"Omitted"):(zh?"部分缺失":"Partial coverage")}</span>`:""}</div><div class="unitSource">${excerpt(x.source,zh)}</div><p>${x.coverage?t('report.accuracy')+' '+x.accuracy+'/2 · '+t('report.vocabulary')+' '+x.vocabulary+'/2 · ':''}${t('report.coverage')} ${x.coverage}/2</p><div class="unitReference" ${r.showReferences?"":"hidden"}><div class="evidenceLabel">${zh?"参考译文":"Reference translation"}</div><p class="unitReferenceText">${esc(x.reference|| (zh?"尚未生成参考译文":"Reference translation not generated yet"))}</p></div><div class="evidenceLabel">${zh?'对应转写':'Matched transcript'}</div><blockquote>${excerpt(x.evidence,zh)||(x.coverage?t('report.cannotLocate'):t('report.notConveyed'))}</blockquote><p class="assessmentComment"><span>${zh?"评语":"Feedback"}</span>${esc(x.reason)}</p></div>`).join('')}
 <h3>${t('report.wordbank')}</h3><ul>${r.bank.map(x=>`<li>${esc(x.source)} → ${esc(x.target)}</li>`).join('')}</ul>
 <h3>${t('report.reference')}</h3><p>${esc(r.reference)}</p><details><summary>${t('report.sourceAndTranscript')}</summary><p>${esc(r.source)}</p><h4>${t('report.original')}</h4><p>${esc(r.original)}</p><h4>${t('report.confirmed')}</h4><p>${esc(r.transcript)}</p></details>`;
}
