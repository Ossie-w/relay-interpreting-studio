// Match only formatting differences; never approximate words or meaning.
function indexed(text){
 let value='',positions=[];
 for(let at=0;at<text.length;){const char=String.fromCodePoint(text.codePointAt(at)),end=at+char.length;
  for(const c of char.normalize('NFKC').replace(/[‘’]/g,"'").replace(/[“”]/g,'"')){if(!/\s/u.test(c)){value+=c;for(let i=0;i<c.length;i++)positions.push({start:at,end});}}at=end;
 }return {value,positions};
}
export function quoteRange(text,quote){
 if(typeof quote!=='string'||!quote.trim())return null;
 const exact=text.indexOf(quote);if(exact>=0&&text.indexOf(quote,exact+1)<0)return {start:exact,end:exact+quote.length};
 const hay=indexed(text),needle=indexed(quote).value;if(!needle)return null;
 const at=hay.value.indexOf(needle);if(at<0||hay.value.indexOf(needle,at+1)>=0)return null;
 return {start:hay.positions[at].start,end:hay.positions[at+needle.length-1].end};
}
export async function locateErrors(ask,request,report){
 const candidates=report.rows.map((row,id)=>({...row,id})).filter(r=>r.coverage<2||r.accuracy<2||r.vocabulary<2);
 const key=JSON.stringify(candidates.map(r=>[r.id,r.source,r.evidence,r.reason,r.coverage,r.accuracy,r.vocabulary]));
 const cache=report.exportLocationCache?.key===key?report.exportLocationCache:{key,marks:{}};report.exportLocationCache=cache;
 const unresolved=new Set();
 const instruction='Locate only errors already established in the supplied assessment. Return {marks:[{id,sourceQuotes:[],learnerQuotes:[]}]}, exactly one record per input. Copy short exact contiguous substrings of the corresponding source or evidence including their original spelling. Use learnerQuotes for incorrect words or phrases, sourceQuotes for omitted source details. For a wholly omitted unit use its source text and no learnerQuotes. Do not mark correct wording, uncertain ASR artifacts or entire paragraphs. Never invent an error, rewrite text or return explanations. Empty arrays are allowed when no precise span is supported.';
 async function locate(rows){
  const result=await ask(request,instruction,{rows:rows.map(r=>({id:r.id,source:r.source,evidence:r.evidence,coverage:r.coverage,accuracy:r.accuracy,vocabulary:r.vocabulary,reason:r.reason}))},report.assessmentModel||'deepseek-v4-pro');
  const failed=[];
  for(const row of rows){
   const found=Array.isArray(result?.marks)?result.marks.filter(m=>m.id===row.id):[];
   const previous=cache.marks[row.id];const mark=previous||{id:row.id,sourceQuotes:[],learnerQuotes:[],paragraphIndex:row.paragraphIndex,source:row.source,evidence:row.evidence,complete:false};
   let valid=found.length===1;const item=found[0];
   for(const [field,text] of [['sourceQuotes',row.source],['learnerQuotes',row.evidence||'']]){
    if(!valid&&!item)continue;
    if(!Array.isArray(item?.[field])){valid=false;continue;}
    for(const quote of item[field]){const range=quoteRange(text,quote);if(!range||(field==='learnerQuotes'&&row.coverage===0)){valid=false;continue;}const original=text.slice(range.start,range.end);if(!mark[field].includes(original))mark[field].push(original);}
   }
   mark.complete=valid;cache.marks[row.id]=mark;if(!valid)failed.push(row);
  }return failed;
 }
 const missing=candidates.filter(r=>!cache.marks[r.id]?.complete);
 for(let start=0;start<missing.length;start+=6){
  const failed=await locate(missing.slice(start,start+6));
  for(const row of failed){if((await locate([row])).length)unresolved.add(row.id);}
 }
 const marks=candidates.map(r=>cache.marks[r.id]).filter(Boolean);marks.unresolvedIds=[...unresolved];return marks;
}
export function highlightParts(text,quotes=[]){
 const ranges=quotes.map(q=>{const quote=typeof q==='string'?q:q.quote,context=typeof q==='string'?null:q.context;const outer=context?quoteRange(text,context):{start:0,end:text.length};const inner=outer?quoteRange(text.slice(outer.start,outer.end),quote):null;return inner?{start:outer.start+inner.start,end:outer.start+inner.end}:{start:-1,end:-1}}).filter(r=>r.start>=0).sort((a,b)=>a.start-b.start);
 const merged=[];for(const r of ranges){const last=merged.at(-1);if(last&&r.start<=last.end)last.end=Math.max(last.end,r.end);else merged.push({...r})}
 const parts=[];let cursor=0;for(const r of merged){if(r.start>cursor)parts.push({text:text.slice(cursor,r.start),bold:false});parts.push({text:text.slice(r.start,r.end),bold:true});cursor=r.end}if(cursor<text.length)parts.push({text:text.slice(cursor),bold:false});return parts;
}
