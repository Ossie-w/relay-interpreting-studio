import assert from 'node:assert/strict';import {representation,generateNumber,chooseVoice} from '../dist/number-language.js';
assert.equal(representation(2.5e9,'en').spoken,'two billion, five hundred million');assert.equal(representation(2.5e9,'zh').spoken,'二十五亿');assert.equal(representation(12500.25,'en').spoken,'twelve thousand, five hundred point two five');assert.equal(representation(10001,'zh').spoken,'一万零一');assert.equal(representation(1001,'zh').spoken,'一千零一');
for(let d=4;d<=10;d++)for(let i=0;i<50;i++){const n=generateNumber(String(d),'decimal');assert.equal(String(Math.floor(n)).length,d);assert.ok(!Number.isInteger(n));for(const lang of ['en','zh']){const r=representation(n,lang);assert.ok(r.spoken);assert.ok(lang==='en'?!/[\u4e00-\u9fff]/.test(r.spoken):!/[a-z]/i.test(r.spoken))}}
assert.equal(chooseVoice([{lang:'zh-CN'}],'en'),undefined);assert.equal(chooseVoice([{lang:'en-GB',name:'English'}],'en').name,'English');console.log('Language, decimal generation and digit ranges passed');

assert.equal(representation(16790,'en').spoken,'sixteen thousand, seven hundred ninety');
assert.equal(representation(5374784870000,'en').spoken,'five trillion, three hundred seventy-four billion, seven hundred eighty-four million, eight hundred seventy thousand');
assert.equal(representation(1000001,'en').spoken,'one million, one');
assert.equal(representation(90273000,'en').spoken,'ninety million, two hundred seventy-three thousand');
console.log('Full grouped English examples passed');
