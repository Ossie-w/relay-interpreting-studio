import assert from 'node:assert/strict';
globalThis.window={addEventListener(){}};
const {feedbackProgress,feedbackKey}=await import('../dist/feedback-language.js');
const r={strength:'Good',weakness:'Missing',suggestion:'Repeat',rows:[{reason:'Original'}]};
assert.match(feedbackProgress(r,'zh'),/0\/4/);r.feedbackLanguages={key:feedbackKey(r),zh:{strength:'优点明确',weakness:'缺失细节',suggestion:'继续练习',reasons:[]}};
assert.match(feedbackProgress(r,'zh'),/3\/4/);r.feedbackLanguages.zh.reasons=['遗漏了一处细节。'];assert.equal(feedbackProgress(r,'zh'),'中文评语已就绪');
const {teacherOverviewInstruction}=await import('../dist/teacher-feedback.js');assert.match(teacherOverviewInstruction,/professor/);assert.match(teacherOverviewInstruction,/representative example/);assert.match(teacherOverviewInstruction,/checkable success criterion/);
console.log('PASS actual per-language progress, completed state, teacher overview requirements');
