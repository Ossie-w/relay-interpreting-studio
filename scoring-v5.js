export const difficultyOptions=[['hard','难','Hard'],['somewhat_hard','偏难','Somewhat hard'],['moderate','适中','Moderate'],['somewhat_easy','偏易','Somewhat easy'],['easy','容易','Easy']];
export function difficultyField(id,lang='en',value=''){
 const zh=lang==='zh';return `<label class="assessmentDifficulty" for="${id}">${zh?'你认为本次内容的难度':'How difficult was this material for you?'}<select id="${id}" required><option value="">${zh?'评分前请选择':'Choose before assessment'}</option>${difficultyOptions.map(([key,cn,en])=>`<option value="${key}" ${key===value?'selected':''}>${zh?cn:en}</option>`).join('')}</select><small>${zh?'仅小幅调节表达评分，数字、否定和核心事实标准不变。':'Small expression adjustment only; numbers, polarity and core facts keep the same standard.'}</small></label>`;
}
export const validDifficulty=value=>difficultyOptions.some(([key])=>key===value);
export const normalizeEvidence=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu,'');
export function aggregate(rows,selfDifficulty='moderate'){
 const weight=r=>Number.isFinite(r.weight)&&r.weight>0?r.weight:1;
 const W=rows.reduce((n,r)=>n+weight(r),0),attempted=rows.filter(r=>r.coverage>0),A=attempted.reduce((n,r)=>n+weight(r),0);
 const ratio=W?A/W:0,gate=Math.sqrt(ratio);
 const quality=(field,max)=>A?Math.round(max*gate*attempted.reduce((n,r)=>n+weight(r)*r[field],0)/(2*A)):0;
 const accuracy=quality('accuracy',40),coverage=W?Math.round(25*rows.reduce((n,r)=>n+weight(r)*r.coverage,0)/(2*W)):0;
 const baseVocabulary=quality('vocabulary',15),baseContentScore=accuracy+coverage+baseVocabulary;
 // Calibrate only demonstrated, intelligible expression errors, never omissions/facts/terms.
 const eligible=attempted.filter(r=>r.vocabulary===1&&r.accuracy===2&&r.issues?.includes('awkward_expression')&&!r.issues?.includes('wrong_term'));
 const factor=({hard:2,somewhat_hard:1,moderate:0,somewhat_easy:-1,easy:-2})[selfDifficulty]||0;
 const budget=eligible.length?Math.min(2,Math.ceil(2*eligible.reduce((n,r)=>n+weight(r),0)/(W||1))):0;
 const adjustment=factor>0?Math.min(factor,budget,15-baseVocabulary):Math.max(factor,-budget,-baseVocabulary);
 const vocabulary=baseVocabulary+adjustment;
 return {accuracy,coverage,vocabulary,baseVocabulary,baseContentScore,difficultyAdjustment:adjustment,contentScore:accuracy+coverage+vocabulary,attemptedRatio:ratio,selfDifficulty};
}
export function rating(value,report){
 const normalized=report.score==null?report.contentScore*1.25:value;
 // A requires broad coverage; selective translation cannot earn the top rating.
 return normalized>=90&&report.coverage>=23?'A':normalized>=75&&report.coverage>=19?'B':normalized>=60?'C':'D';
}
