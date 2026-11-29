export const scales={个:1,units:1,万:1e4,亿:1e8,thousand:1e3,million:1e6,billion:1e9,trillion:1e12};
const en=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
function english(n){if(n<20)return en[n];if(n<100)return ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'][Math.floor(n/10)]+(n%10?'-'+en[n%10]:'');return en[Math.floor(n/100)]+' hundred'+(n%100?' '+english(n%100):'')}
function chinese(n){if(!n)return '零';let out='',zero=false;for(let i=3;i>=0;i--){const digit=Math.floor(n/10**i)%10;if(digit){if(zero)out+='零';out+='零一二三四五六七八九'[digit]+['','十','百','千'][i];zero=false}else if(out&&n%10**i)zero=true}return out.replace(/^一十/,'十')}
export function numberGroups(value){
 const chunks=String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g,',').split(',');
 const names=['units','thousand','million','billion','trillion'];
 return chunks.map((digits,i)=>({digits,unit:names[chunks.length-i-1],value:Number(digits)}));
}
export function representation(value,lang){
 const [whole,fraction]=String(value).split('.');let spoken;
 if(lang==='en') spoken=numberGroups(value).filter(g=>g.value).map(g=>english(g.value)+(g.unit==='units'?'':' '+g.unit)).join(', ')||'zero';
 else {
  const n=Number(whole),groups=[Math.floor(n/1e8),Math.floor(n%1e8/1e4),n%1e4];
  // Up to 13 digits: the 亿 group may itself include 万.
  const section=x=>x>=1e4?chinese(Math.floor(x/1e4))+'万'+(x%1e4?(x%1e4<1000?'零':'')+chinese(x%1e4):''):chinese(x);
  spoken='';let gap=false;
  groups.forEach((g,i)=>{if(!g){if(spoken)gap=true;return}if(spoken&&(gap||g<1000))spoken+='零';spoken+=(spoken&&g>=10&&g<20?'一':'')+section(g)+['亿','万',''][i];gap=false});spoken=spoken||'零';
 }
 if(fraction)spoken+=lang==='en'?' point '+[...fraction].map(x=>en[+x]).join(' '):'点'+[...fraction].map(x=>'零一二三四五六七八九'[+x]).join('');
 return {unit:lang==='en'?'units':'个',amount:value,text:value.toLocaleString('en-US',{maximumFractionDigits:2}),spoken};
}
export function generateNumber(digits,mode,random=Math.random){
 const d=digits==='mixed'?3+Math.floor(random()*11):Number(digits),min=10**(d-1),max=10**d-1;
 if(['easy','medium','hard','expert'].includes(mode)){
  const significant=mode==='easy'?1:mode==='medium'?Math.min(3,d):mode==='hard'?Math.max(2,d-1):d;
  const base=10**(significant-1),step=10**(d-significant);
  let coefficient=base+Math.floor(random()*9*base);
  if(mode==='expert'&&coefficient%10===0)coefficient++;
  return coefficient*step;
 }
 const integer=min+Math.floor(random()*(max-min+1));
 const decimal=mode==='decimal'||mode==='mixed'&&random()<.5;
 return decimal?integer+(1+Math.floor(random()*99))/100:integer;
}
export function chooseVoice(voices,lang){return voices.find(v=>v.lang.toLowerCase().replace('_','-')===(lang==='en'?'en-us':'zh-cn'))||voices.find(v=>v.lang.toLowerCase().startsWith(lang))}
export async function waitForVoice(synth,lang,timeout=3000){
 const immediate=chooseVoice(synth.getVoices(),lang);if(immediate)return immediate;
 return new Promise(resolve=>{let timer;const finish=()=>{clearTimeout(timer);synth.removeEventListener('voiceschanged',changed);resolve(chooseVoice(synth.getVoices(),lang))};const changed=()=>{if(chooseVoice(synth.getVoices(),lang))finish()};synth.addEventListener('voiceschanged',changed);timer=setTimeout(finish,timeout);changed()});
}
