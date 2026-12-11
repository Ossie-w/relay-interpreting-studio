import assert from 'node:assert/strict';
globalThis.window={addEventListener(){},relayT:k=>k};
const {grade}=await import('../dist/assessment.js');
const request=async(_,body)=>{const input=JSON.parse(body.messages[1].content);const data=input.pairs?{checks:[{id:1,missingIds:[],accuracyIds:[],expressionIds:[1],note:'The expression is awkward; a natural rendering is twenty students.'}]}:{rows:[{unit:1,coverage:1,accuracy:2,vocabulary:2,evidence:[1],quote:'twenty pupils',issues:['missing_detail'],reason:'The number is preserved, but the location is omitted.'}],strength:'Number retained',weakness:'Location missing',suggestion:'Retain locations',reference:'Twenty students in the park.',bank:[]};return {json:async()=>({choices:[{message:{content:JSON.stringify(data)}}]})}};
const r=await grade(request,{dir:'zh',selfDifficulty:'moderate',source:'公园里有二十名学生。'},'twenty pupils',['公园里有二十名学生。']);
assert.match(r.rows[0].reason,/location is omitted/);assert.match(r.rows[0].reason,/expression is awkward/);assert.match(r.rows[0].reason,/Audit supplement/);
console.log('PASS initial supported feedback survives audit supplement');
