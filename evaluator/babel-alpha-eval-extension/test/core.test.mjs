import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PROJECT,METRICS,LABELS,validateSnapshot,sourceSignature,answersSignature,blank,nativeAnswers,decisionTask,encodePCM,decodePCM} from '../src/core.js';
export const fixture = () => ({projectId:PROJECT,taskId:'task-A',sessionId:'session-A',subjectId:'subject-A',
  preamble:'Сверим название.',spoken:'Переменная вэлэдэйшн рул.',written:'Переменная validation_rule.',category:'Programming / code notation',
  questions:METRICS.map((metric,i)=>({id:`question-${i}`,metric,label:LABELS[i],yes:'0',no:'1',selected:[]}))});
test('four independent decisions preserve the inverted naturalness meaning',()=>{
  const s=fixture(),task=decisionTask(s,new Float32Array(1600));
  assert.equal(task.questions.length,4);assert.match(task.questions[3].question.criteria.Yes,/robotic or fake/);
  const values=nativeAnswers(s,{spoken_form_accuracy:'Yes',spoken_form_representation:'No',sentence_quality:'Yes',naturalness_alpha:'Yes'});
  assert.deepEqual(Object.values(values),[['0'],['1'],['0'],['0']]);
  assert.equal(task.samples.length,1600);assert.equal(task.approval,false);
});
test('unresolved, partial and extra decisions cannot become native answers',()=>{
  const choices=Object.fromEntries(METRICS.map(m=>[m,'Yes']));
  for(const bad of [{...choices,naturalness_alpha:'__unresolved'},{...choices,extra:'No'},Object.fromEntries(Object.entries(choices).slice(1))])assert.throws(()=>nativeAnswers(fixture(),bad));
});
test('changed native schema or a different project is rejected',()=>{
  const cases=[s=>s.projectId='other',s=>s.questions[0].yes='1',s=>s.questions.reverse(),s=>s.questions[3].id=s.questions[0].id,s=>s.questions[0].selected=['2'],s=>s.questions[3].label='Opposite naturalness question'];
  for(const change of cases){const s=fixture();change(s);assert.throws(()=>validateSnapshot(s));}
});
test('source identity and human selections have independent stale signatures',()=>{
  const s=fixture(),source=sourceSignature(s),answers=answersSignature(s);assert.ok(blank(s));
  s.questions[0].selected=['0'];assert.ok(!blank(s));assert.equal(sourceSignature(s),source);assert.notEqual(answersSignature(s),answers);
  for(const field of ['taskId','subjectId','sessionId','preamble','spoken','written','category']){const next=fixture();next[field]+=' changed';assert.notEqual(sourceSignature(next),source);}
});
test('PCM transport survives Chrome JSON serialization with signed clipping and silence',()=>{
  const input=new Float32Array(1600);input.set([-2,-1,-.5,0,.5,1,2]);
  const decoded=decodePCM(JSON.parse(JSON.stringify(encodePCM(input))));
  assert.equal(decoded.length,input.length);assert.equal(decoded[0],-1);assert.equal(decoded[1],-1);assert.equal(decoded[2],-.5);assert.equal(decoded[3],0);
  assert.ok(Math.abs(decoded[4]-.5)<1/32768);assert.equal(decoded[5],32767/32768);assert.equal(decoded[6],32767/32768);assert.equal(decoded[1599],0);
});
test('malformed, incomplete and oversized PCM never reaches inference',()=>{
  const good=encodePCM(new Float32Array(1600));
  for(const audio of [{...good,sampleRate:48000},{...good,pcm16:good.pcm16.slice(4)},{...good,frames:960001},{...good,frames:1},{...good,pcm16:'!'.repeat(good.pcm16.length)}])assert.throws(()=>decodePCM(audio));
});
