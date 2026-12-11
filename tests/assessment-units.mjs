import assert from 'node:assert/strict';
import {assessmentUnits,paragraphEvidence} from '../dist/assessment-units.js';
const speech={dir:'en',pairs:[{source:'A year ago, I went swimming. It was a hot day. We were laughing the whole time.'},{source:'The next week, he called me.'}]};
const units=assessmentUnits(speech);assert.equal(units.length,4);assert.deepEqual(units.map(u=>u.paragraphIndex),[0,0,0,1]);assert.equal(units.map(u=>u.source).join(' '),speech.pairs.map(p=>p.source).join(' '));
const zh=assessmentUnits({dir:'zh',source:'那天天气很热。我们一直在笑。'});assert.equal(zh.length,2);
const clauses=('word '.repeat(30)+', '+'other '.repeat(30)+'.').trim();assert.equal(assessmentUnits({dir:'en',source:clauses}).length,2);
assert.equal(paragraphEvidence({rows:[{paragraphIndex:0,coverage:2,evidence:'第一句'},{paragraphIndex:0,coverage:0,evidence:''},{paragraphIndex:0,coverage:1,evidence:'第三句'},{paragraphIndex:1,coverage:2,evidence:'下一段'}]},0),'第一句\n第三句');
assert.equal(paragraphEvidence({rows:[{evidence:'旧报告'}]},0),'旧报告');
console.log('PASS short EN/ZH units, source preservation, long clause split, paragraph export alignment and legacy fallback');
