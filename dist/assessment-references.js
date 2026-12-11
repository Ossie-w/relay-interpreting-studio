import {ask} from './learning.js';
import {withDeepSeek} from './deepseek-access.js';
const pending=new WeakMap();
const ready=row=>typeof row.reference==='string'&&row.reference.trim();
export async function prepareUnitReferences(report,request){
 const missing=report.rows.map((row,id)=>({id,source:row.source})).filter(x=>!ready(report.rows[x.id]));
 for(let start=0;start<missing.length;start+=4){
  const items=missing.slice(start,start+4);
  const result=await ask(request,'Provide a faithful, natural reference interpretation for each numbered source unit. Use the existing full reference only as context, never copy an entire paragraph into a short unit. Preserve every substantive detail of this unit; do not summarize, critique or use learner errors. Translate English source into Mandarin and Mandarin source into English. Keep input IDs exactly and return {items:[{id,translation}]}.', {items,reference:report.reference},report.assessmentModel||'deepseek-v4-pro');
  for(const item of items){const matches=Array.isArray(result.items)?result.items.filter(x=>x.id===item.id):[];if(matches.length===1&&typeof matches[0].translation==='string'&&matches[0].translation.trim())report.rows[item.id].reference=matches[0].translation.trim();}
  if(items.some(x=>!ready(report.rows[x.id])))throw Error('Incomplete reference translations');
 }
 return report;
}
export function bindAssessmentReferences(host,report,save){
 const checkbox=host.querySelector('.showUnitReferences'),status=host.querySelector('.referenceStatus');
 if(!checkbox)return;
 const zh=localStorage.getItem('relay-lang')==='zh';
 const active=()=>host.querySelector('.showUnitReferences')===checkbox;
 const paint=()=>{if(!active())return;host.querySelectorAll('.unitReference').forEach((node,i)=>{node.hidden=!checkbox.checked;const value=report.rows[i].reference;if(value)node.querySelector('.unitReferenceText').textContent=value;});};
 const persist=()=>{try{save()}catch{if(active())status.textContent=zh?'内容已更新，但浏览器未能保存。':'Updated, but could not save in this browser.';}};
 async function update(){
  report.showReferences=checkbox.checked;paint();persist();status.replaceChildren();
  if(!checkbox.checked||report.rows.every(ready))return;
  status.textContent=zh?'正在生成逐项参考译文…':'Preparing reference translations…';
  try{
   if(!pending.has(report)){const task=Promise.resolve().then(()=>withDeepSeek(zh?'生成逐项参考译文':'Generate reference translations',request=>prepareUnitReferences(report,request)));pending.set(report,task);task.finally(()=>pending.delete(report)).catch(()=>{});}
   await pending.get(report);
   if(active()){paint();status.textContent=checkbox.checked?(zh?'参考译文已就绪。':'Reference translations ready.'):'';}
  }catch(error){if(active()&&checkbox.checked){paint();status.textContent=zh?'参考译文未完成，已保留完成的部分。':'Reference translations incomplete; completed items are retained. ';const retry=document.createElement('button');retry.type='button';retry.textContent=zh?'重试':'Retry';retry.onclick=update;status.append(retry);}}
  finally{persist();}
 }
 checkbox.onchange=update;
 if(checkbox.checked)update();
}
