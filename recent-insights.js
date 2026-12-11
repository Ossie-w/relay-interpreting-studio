export function recentInsightInput(records){
 const clip=(value,n)=>typeof value==='string'?value.slice(0,n):'';
 return records.filter(r=>!r.fixture&&r.rubricVersion&&Array.isArray(r.rows)&&r.rows.length&&r.assessmentStatus!=='pending')
  .map((r,index)=>({r,index,time:Date.parse(r.date)||0})).sort((a,b)=>b.time-a.time||a.index-b.index).slice(0,6)
  .map(({r})=>({date:clip(r.date,40),dir:r.dir,level:r.difficulty,selfDifficulty:r.selfDifficulty,
   weakness:clip(r.weakness,900),notes:r.rows.filter(x=>x&&(x.coverage<2||x.accuracy<2||x.vocabulary<2)).slice(0,5).map(x=>clip(x.reason,300))}));
}
export function insightError(error,zh){
 const msg=String(error?.message||'');
 if(error?.name==='AbortError')return zh?'已取消分析，可以再次点击。':'Analysis cancelled. You can try again.';
 if(/HTTP 401|HTTP 403/.test(msg))return zh?'API Key 无效或没有访问权限，请检查后重试。':'Check your API key and access permissions.';
 if(/HTTP 402/.test(msg))return zh?'DeepSeek 余额不足，请充值后重试。':'Check your DeepSeek balance before retrying.';
 if(/HTTP 429/.test(msg))return zh?'DeepSeek 请求过于频繁，已重试，请稍后再试。':'DeepSeek is rate limiting requests. Please retry later.';
 if(/timeout/i.test(msg))return zh?'分析请求超时，已重试。请稍后再试，已有结果仍保留。':'Analysis timed out after retrying. Previous results are retained.';
 return zh?'分析暂未完成，网络或返回格式异常。请重试；已有结果仍保留。':'Analysis could not finish due to a connection or response error. Retry; previous results are retained.';
}
export async function analyzeInsights(input,lang,call,status=()=>{},wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 const prompt='Act as an interpreting professor. Refer to the learner in third person. Write in '+(lang==='zh'?'Simplified Chinese':'English')+'. Compare the supplied recent practice summaries; distinguish recurring from isolated issues using dates and interpreting direction. Do not infer a trend from repeated grading of one speech, or compare different difficulty levels as equivalent. Describe improvement only with evidence, otherwise say evidence is insufficient. Give one targeted, measurable exercise, without inventing a numerical baseline. Use 3-4 short paragraphs: recurring issues, occasional issues, evidence of progress, next exercise. Do not reproduce every comment. Return JSON {"feedback":"paragraphs separated by \\n\\n"}.';
 for(let attempt=0;attempt<3;attempt++){
  status(attempt);
  try{const result=await call(prompt,input);if(typeof result?.feedback!=='string'||!result.feedback.trim())throw new SyntaxError('Incomplete insights');return result.feedback.trim();}
  catch(error){if(attempt===2||error?.name==='AbortError'||/HTTP (400|401|402|403|404)/.test(error?.message||''))throw error;await wait(1000*(attempt+1));}
 }
}
