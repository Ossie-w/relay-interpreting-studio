import {representation} from './number-language.js';
// Compare full spoken forms, not formatting. Never discard number-bearing words.
export function normalizeReading(input,lang){
 const s=input.normalize('NFKC').trim().toLowerCase();
 if(lang==='en')return s.replace(/[-‐‑–—,.;:!?]/g,' ').split(/\s+/).filter(w=>w&&w!=='and').join(' ');
 return s.replace(/[\s，。！？、；：,.!?;:]/g,'').replace(/[兩两]/g,'二').replace(/萬/g,'万').replace(/億/g,'亿').replace(/點/g,'点').replace(/〇/g,'零').replace(/^一十/,'十');
}
export function checkReading(input,value,lang){
 if(/\d/.test(input))return {valid:false,message:'请填写数字的完整读法，不填写阿拉伯数字。'};
 if(lang==='en'?!/^[a-z\s,.;:!?‐‑–—-]+$/i.test(input):!input.trim()||/[^零〇一二三四五六七八九十百千万亿两兩萬億點点\s，。！？、；：,.!?;:]/.test(input))return {valid:false,message:lang==='en'?'请填写完整英文数字读法。':'请填写完整中文数字读法。'};
 const reference=representation(value,lang).spoken;
 return {valid:true,correct:normalizeReading(input,lang)===normalizeReading(reference,lang),reference};
}
