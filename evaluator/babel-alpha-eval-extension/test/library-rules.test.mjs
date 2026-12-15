import {test} from 'node:test';
import assert from 'node:assert/strict';
import library from '../src/library-data.json' with {type:'json'};
import {LIBRARY_REVISION,REVIEW_FLAGS,QUESTION_RULES,selectStyleExamples,libraryContext} from '../src/library-rules.js';
import {decisionTask,PROJECT,METRICS,LABELS} from '../src/core.js';
const snapshot=(category,written='Текст задания',spoken='Текст задания')=>({projectId:PROJECT,taskId:'task-rules',sessionId:'session-rules',subjectId:'subject-rules',preamble:'Контекст',written,spoken,category,
  questions:METRICS.map((metric,i)=>({id:`q${i}`,label:LABELS[i],metric,yes:'0',no:'1',selected:[]}))});
test('all three Library pages and nine allowed documents are preserved',()=>{
  assert.deepEqual(library.pageSizes,[200,200,172]);assert.equal(library.rows.length,572);
  assert.equal(new Set(library.rows.map(r=>r[2])).size,80);
  assert.equal(library.sources.length,9);assert.equal(new Set(library.sources.map(s=>s.id)).size,9);
  assert.ok(library.sources.every(s=>!s.title.includes('Reboot')));
  assert.ok(library.rows.every(r=>r.length===5&&r.every(v=>typeof v==='string'&&v.length>0)));
});
test('every one of the 80 categories can supply its own examples',()=>{
  for(const category of new Set(library.rows.map(r=>r[2]))){
    const examples=selectStyleExamples(snapshot(category));
    assert.ok(examples.length>0,category);assert.ok(examples.every(e=>e.category===category),category);
  }
});
test('known categories do not import misleading literal matches from another context',()=>{
  const legal=selectStyleExamples(snapshot('Initialisms','организационно-правовая форма ЗАО','З А О'));
  assert.ok(legal.length>0);assert.ok(legal.every(e=>e.category==='Initialisms'));
  const postal=selectStyleExamples(snapshot('Postal addresses','ЗАО г. Москва','З А О города Москва'));
  assert.ok(postal.some(e=>e.written==='ЗАО г. Москва'));
  const names=selectStyleExamples(snapshot('Spelling names','П Е Т Р О В','П Е Т Р О В'));
  assert.deepEqual(names.map(e=>e.row),[394]);
});
test('flagged original rows remain in the archive and never become model examples',()=>{
  for(const key of Object.keys(REVIEW_FLAGS)){
    const id=Number(key),r=library.rows[id-1];assert.ok(r);
    assert.ok(!selectStyleExamples(snapshot(r[2],r[3],r[4]),600,1000000).some(e=>e.row===id));
  }
  assert.equal(library.rows[350][3],'≈ 3.15');assert.match(library.rows[350][4],/четырнадцать/);
});
test('retrieval stays bounded for the largest category and returns faithful source rows',()=>{
  const s=snapshot('Abbreviations'),examples=selectStyleExamples(s);
  assert.ok(examples.length<=10);assert.ok(examples.reduce((n,e)=>n+JSON.stringify(e).length,0)<=2400);
  for(const e of examples){const r=library.rows[e.row-1];assert.deepEqual([e.category,e.written,e.spoken],r.slice(2));}
  assert.ok(selectStyleExamples(s,10,10).length===0);
});
test('the real D1 request includes the revision, selected examples and separate question rubrics',()=>{
  const s=snapshot('Programming / code notation','У тебя validation_rule','У тебя вэлэдэйшн рул'),audio=new Float32Array(1600),task=decisionTask(s,audio);
  assert.equal(task.samples,audio);assert.match(task.title,new RegExp(LIBRARY_REVISION));
  assert.deepEqual(task.state.project_library,libraryContext(s));assert.equal(task.state.project_library.source_count,9);
  assert.ok(task.state.project_library.examples.some(e=>e.written==='SQL'&&e.spoken==='сиквел'));
  task.questions.forEach((q,i)=>QUESTION_RULES[i].forEach(rule=>assert.ok(q.question.instructions.includes(rule))));
  assert.ok(!task.questions[0].question.instructions.includes(QUESTION_RULES[2][4]));
  assert.match(task.questions[3].question.criteria.Yes,/robotic or fake/);
});
