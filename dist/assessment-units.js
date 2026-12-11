// Assessment uses short units independently of the practice paragraph layout.
export function assessmentUnits(speech){
 const lang=speech.dir==='zh'?'zh':'en',segmenter=new Intl.Segmenter(lang,{granularity:'sentence'});
 const paragraphs=speech.pairs?.length?speech.pairs.map(p=>p.source):[speech.source];
 const size=s=>lang==='zh'?Array.from(s).length:s.trim().split(/\s+/).length;
 const limit=lang==='zh'?80:45;
 return paragraphs.flatMap((paragraph,paragraphIndex)=>{
  const sentences=Array.from(segmenter.segment(paragraph.replace(/\s*\n\s*/g,lang==='zh'?'':' ')),x=>x.segment.trim()).filter(Boolean);
  return sentences.flatMap(sentence=>{
   if(size(sentence)<=limit)return [{source:sentence,paragraphIndex}];
   const clauses=[];let start=0;
   for(const edge of sentence.matchAll(/[,;]\s+|[，；]/gu)){const end=edge.index+edge[0].length;clauses.push(sentence.slice(start,end));start=end;}
   if(start<sentence.length)clauses.push(sentence.slice(start));
   const units=[];let current='';
   for(const clause of clauses){if(current&&size(current+clause)>limit){units.push({source:current.trim(),paragraphIndex});current=''}current+=clause;}
   if(current.trim())units.push({source:current.trim(),paragraphIndex});return units;
  });
 });
}
export function paragraphEvidence(report,index){
 if(!report.rows.some(r=>Number.isInteger(r.paragraphIndex)))return report.rows[index]?.evidence||'';
 return [...new Set(report.rows.filter(r=>r.paragraphIndex===index&&r.coverage>0&&r.evidence).map(r=>r.evidence))].join('\n');
}
