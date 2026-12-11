import assert from 'node:assert/strict';
globalThis.window={addEventListener(){}};
const {prepareBilingualFeedback,hasFeedbackLanguage,feedbackFor}=await import('../dist/feedback-language.js');
const r={strength:'The meaning is preserved.',weakness:'A detail is missing.',suggestion:'Repeat the detail.',rows:Array.from({length:18},(_,i)=>({reason:'The learner omitted detail '+i+'.'}))};
let calls=[],fail=true;
const request=async(_,body)=>{const input=JSON.parse(body.messages[1].content);calls.push(input.items.map(x=>x.id));const items=input.items.filter(x=>!fail||x.id!=='row-7').map(x=>({id:x.id,text:'这条评语指出需要补充原文细节。'}));return {json:async()=>({choices:[{message:{content:JSON.stringify({items})}}]})}};
await assert.rejects(prepareBilingualFeedback(r,request,['zh']));assert.ok(feedbackFor(r,'zh').reasons[17]);assert.equal(feedbackFor(r,'zh').reasons[7],undefined);
fail=false;calls=[];await prepareBilingualFeedback(r,request,['zh']);assert.ok(hasFeedbackLanguage(r,'zh'));assert.deepEqual(calls,[['row-7']]);calls=[];await prepareBilingualFeedback(r,request,['en']);assert.ok(hasFeedbackLanguage(r,'en'));assert.equal(calls.length,0);
console.log('PASS long report saves successful items despite one failure, retry requests only missing item, existing English reused without API');
