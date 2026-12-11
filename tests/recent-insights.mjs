import assert from 'node:assert/strict';
import {recentInsightInput,analyzeInsights,insightError} from '../dist/recent-insights.js';
const records=Array.from({length:10},(_,i)=>({date:`2026-12-${String(i+1).padStart(2,'0')}`,rubricVersion:'v5',weakness:'x'.repeat(4000),rows:[{coverage:1,reason:'y'.repeat(5000)}]}));
const input=recentInsightInput(records);assert.equal(input.length,6);assert.equal(input[0].date,'2026-12-10');assert.equal(input[0].weakness.length,900);assert.equal(input[0].notes[0].length,300);assert.deepEqual(recentInsightInput([{rubricVersion:'v5',rows:'bad'},null].filter(Boolean)),[]);
let calls=0;const progress=[];const feedback=await analyzeInsights(input,'zh',async()=>{calls++;if(calls===1)throw TypeError('Failed to fetch');if(calls===2)return {};return {feedback:'已完成分析。'}},n=>progress.push(n),async()=>{});
assert.equal(feedback,'已完成分析。');assert.deepEqual(progress,[0,1,2]);
for(const error of [Error('DeepSeek HTTP 401'),Error('DeepSeek HTTP 402'),new DOMException('cancel','AbortError')]){let count=0;await assert.rejects(analyzeInsights(input,'zh',async()=>{count++;throw error},()=>{},async()=>{}));assert.equal(count,1)}
let count=0;await assert.rejects(analyzeInsights(input,'zh',async()=>{count++;throw Error('Insights timeout')},()=>{},async()=>{}));assert.equal(count,3);assert.match(insightError(Error('DeepSeek HTTP 402'),true),/余额/);
console.log('PASS bounded inputs, newest records, network/schema retries, auth/cancel stop, bounded timeout');
