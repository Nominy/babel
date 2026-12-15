import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {PROJECT,METRICS,LABELS,blank,sourceSignature,nativeAnswers} from '../src/core.js';
import {DEFAULT_THRESHOLD,validThreshold,reviewDecisions} from '../src/confidence.js';
const snapshot=()=>({projectId:PROJECT,taskId:'a',sessionId:'s',subjectId:'x',preamble:'Контекст',spoken:'Текст.',written:'Текст.',category:'General',questions:METRICS.map((metric,i)=>({id:`q${i}`,metric,label:LABELS[i],yes:'0',no:'1',selected:[]}))});
const reply=(probability=.9,threshold=65)=>({threshold,choices:Object.fromEntries(METRICS.map(m=>[m,'Yes'])),probabilities:Object.fromEntries(METRICS.map(m=>[m,{Yes:probability,No:(1-probability)*.6,__unresolved:(1-probability)*.4}]))});
test('65% default, exact threshold and adjustable threshold use the original three-way probability',()=>{
  assert.equal(DEFAULT_THRESHOLD,65);assert.ok(validThreshold(0)&&validThreshold(100));assert.ok(!validThreshold(NaN)&&!validThreshold(101));
  for(const [p,t,human] of [[.47,65,true],[.649,65,true],[.65,65,false],[.7,80,true],[.7,65,false]]){
    const result=reviewDecisions(snapshot(),reply(p,t));assert.equal(result.needsHuman,human);assert.equal(result.rows[0].confidence,p*100);
  }
});
test('unresolved and missing or malformed confidence always require a human',()=>{
  const cases=[r=>{r.choices[METRICS[0]]='__unresolved';r.probabilities[METRICS[0]]={Yes:.1,No:.1,__unresolved:.8};},r=>delete r.probabilities,r=>r.probabilities[METRICS[0]].Yes=NaN,r=>r.probabilities[METRICS[0]].Yes=1.5,r=>r.choices[METRICS[0]]='No'];
  for(const mutate of cases){const r=reply();mutate(r);const d=reviewDecisions(snapshot(),r);assert.ok(d.needsHuman);assert.ok(!Object.hasOwn(d.choices,METRICS[0]));}
});
const flowCode=await readFile(new URL('../src/d1-flow.js',import.meta.url),'utf8');
async function flow(mode,result,{cancel=false,changed=false}={}){
  const window={};runInNewContext(flowCode,{window});const s=snapshot(),commands=[],phases=[],controller=new AbortController();let alerts=0,rendered;
  const run=window.__babelEvalD1Flow({blank,sourceSignature,nativeAnswers,reviewDecisions,show(){},setPhase:p=>phases.push(p),renderChoices:(_,d)=>{rendered=d;},notifyHuman:()=>{alerts++;},waitPlayback:async()=>{},requestD1:async()=>{if(cancel)controller.abort(Error('Cancelled'));return result;},bridge:async(command,payload)=>{commands.push([command,payload]);if(command==='capture')return{snapshot:s,lease:'lease',audio:{}};if(command==='snapshot'){const view=structuredClone(s);if(changed&&commands.filter(([c])=>c==='snapshot').length>1)view.taskId='b';return{snapshot:view};}return{};}});
  let error;try{await run(mode,controller.signal);}catch(e){error=e;}
  return{commands,phases,alerts,rendered,error};
}
test('47% stays unanswered, sounds once and blocks Auto submit while confident answers can fill',async()=>{
  for(const mode of ['semi','auto']){const r=reply();r.probabilities[METRICS[1]]={Yes:.47,No:.3,__unresolved:.23};const f=await flow(mode,r);assert.ifError(f.error);
    const applied=f.commands.find(([c])=>c==='apply')[1];assert.equal(applied.partial,true);assert.equal(Object.keys(applied.choices).length,3);assert.ok(!Object.hasOwn(applied.choices,METRICS[1]));
    assert.equal(f.alerts,1);assert.equal(f.phases.at(-1),'review');assert.ok(!f.commands.some(([c])=>c==='submit'));assert.equal(f.rendered.rows[1].confidence,47);
  }
});
test('confident Semi-Auto never submits; confident Auto submits once',async()=>{
  for(const mode of ['semi','auto']){const f=await flow(mode,reply());assert.ifError(f.error);assert.equal(f.alerts,0);assert.equal(f.commands.filter(([c])=>c==='submit').length,mode==='auto'?1:0);}
});
test('cancelled or stale result cannot fill, sound or submit',async()=>{
  for(const options of [{cancel:true},{changed:true}]){const f=await flow('auto',reply(.47),options);assert.ok(f.error);assert.equal(f.alerts,0);assert.ok(!f.commands.some(([c])=>c==='apply'||c==='submit'));assert.equal(f.commands.at(-1)[0],'release');}
});
