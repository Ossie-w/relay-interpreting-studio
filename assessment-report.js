import {escapeHTML as esc,clock} from './practice.js';
const t=k=>window.relayT?window.relayT(k):k;
export const grade=(value,record)=>value>=(record?.rubricVersion==="relay-level-4"?({Beginner:96,Intermediate:94,Advanced:92}[record.difficulty]||94):90)?t('report.gradeA'):value>=75?t('report.gradeB'):value>=60?t('report.gradeC'):t('report.gradeD');
export function renderAssessment(r){
 const level4=['relay-sentence-2','relay-sentence-3','relay-level-4'].includes(r.rubricVersion);
 const total=level4?(r.score==null?t('report.contentGrade').replace('{grade}',grade(r.contentScore*1.25,r)):t('report.overallGrade').replace('{grade}',grade(r.score,r))):r.score==null?t('report.contentScore').replace('{n}',r.contentScore):r.score+'/100';
 const rhythm=r.delivery.points==null?esc(r.delivery.reason):r.delivery.points+'/20 '+t('report.rhythmNote');
 return `<small class="kicker">${t('report.kicker')}</small><h2>${esc(r.title)}</h2><div class="score">${total}</div>
 <p>${t('report.accuracy')} ${r.accuracy}/40 · ${t('report.coverage')} ${r.coverage}/25 · ${t('report.vocabulary')} ${r.vocabulary}/15</p>
 ${level4?'<p>'+t('report.levelThresholds')+'</p>':''}<h3>${t('report.performance')}</h3><p>${esc(r.strength)}</p><p>${esc(r.weakness)}</p><h3>${t('report.nextPractice')}</h3><p>${esc(r.suggestion)}</p>
 <h3>${t('report.delivery')}</h3><p>${rhythm}</p>
 <h3>${t('report.breakdown')}</h3><p>${level4?t('report.sentenceIntro'):t('report.pointsIntro')}</p>${r.rows.map((x,i)=>`<div class="verdict"><b>${i+1}. ${esc(x.source)}</b><p>${x.coverage?t('report.accuracy')+' '+x.accuracy+'/2 · '+t('report.vocabulary')+' '+x.vocabulary+'/2 · ':''}${t('report.coverage')} ${x.coverage}/2</p><blockquote>${esc(x.evidence)||(x.coverage?t('report.cannotLocate'):t('report.notConveyed'))}</blockquote><p>${esc(x.reason)}</p></div>`).join('')}
 <h3>${t('report.wordbank')}</h3><ul>${r.bank.map(x=>`<li>${esc(x.source)} → ${esc(x.target)}</li>`).join('')}</ul>
 <h3>${t('report.reference')}</h3><p>${esc(r.reference)}</p><details><summary>${t('report.sourceAndTranscript')}</summary><p>${esc(r.source)}</p><h4>${t('report.original')}</h4><p>${esc(r.original)}</p><h4>${t('report.confirmed')}</h4><p>${esc(r.transcript)}</p></details>`;
}
