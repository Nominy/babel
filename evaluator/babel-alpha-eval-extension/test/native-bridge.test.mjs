import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
import {PROJECT,METRICS,LABELS} from '../src/core.js';
const code=await readFile(new URL('../build/dist/native-bridge.js',import.meta.url),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
function nativeFixture(){
  const observers=new Set(),handlers={},responses=new Map(),storage=new Map();
  const changed=()=>queueMicrotask(()=>{for(const observer of observers)observer.fn();});
  let submitCount=0,playCount=0;
  const questions=METRICS.map((metric,i)=>({id:`q-${i}`,metadata:{metricKey:metric},label:LABELS[i],sequenceNumber:i,type:'mcq',answerShape:'per_subject',valueKind:'category',values:['0','1'],valueLabels:['Yes','No']}));
  const props={section:undefined,projectId:PROJECT,isSubmitting:false,isAdvancing:false,onSubmit(){},session:{sessionId:'session-A'},task:{taskId:'task-A',formDisplayName:'EN-Alpha-Eval',subjects:[{id:'subject-A',artifactType:'processed_recording',mediaUrl:'https://audio.example/task-A.wav',preamble:'Преамбула',references:[{label:'Spoken form',text:'Название.'},{label:'Written form',text:'Название.'}],badge:{value:'Programming'}}],questions}};
  const fieldset={disabled:true},submit={disabled:true,textContent:'Submit',click(){submitCount++;props.isSubmitting=true;}},section={querySelectorAll:()=>[submit]};
  const inputs=questions.map(q=>q.values.map(value=>{
    const input={type:'radio',matches:()=>fieldset.disabled,closest:selector=>selector==='fieldset'?fieldset:selector==='section'?section:{}};
    input.__reactProps$fixture={value,checked:false,onChange(){for(const sibling of inputs[questions.indexOf(q)])sibling.__reactProps$fixture.checked=sibling===input;submit.disabled=!inputs.every(row=>row.some(i=>i.__reactProps$fixture.checked));changed();}};
    return input;
  }));
  const cards=questions.map((q,i)=>({querySelectorAll:()=>inputs[i],closest:selector=>selector==='fieldset'?fieldset:section}));
  // The DOM Fiber can point to an older alternate. Only stateNode.current is valid.
  const current={type:()=>{},memoizedProps:props,child:null,sibling:null};
  const heading={textContent:LABELS[0],__reactFiber$fixture:{return:{return:null,stateNode:{current}}}};
  const player={disabled:false,getAttribute:()=> 'Play Audio',click(){playCount++;}};
  const document={
    addEventListener:(type,fn)=>{handlers[type]=fn;},querySelector:()=>null,
    querySelectorAll:selector=>selector==='p'?[heading]:selector.includes('aria-label')?[player]:[],
    getElementById:id=>cards[questions.findIndex(q=>id===`question-${q.id}`)]
  };
  const location={href:`https://dashboard.babel.audio/projects/${PROJECT}/work`,pathname:`/projects/${PROJECT}/work`,origin:'https://dashboard.babel.audio'};
  const window={addEventListener:(type,fn)=>{handlers[type]=fn;},postMessage:reply=>responses.get(reply.id)?.(reply)};
  class MutationObserver{constructor(fn){this.fn=fn;}observe(){observers.add(this);}disconnect(){observers.delete(this);}}
  class OfflineAudioContext{async decodeAudioData(){return {duration:.1,sampleRate:16000,length:1600,numberOfChannels:1,getChannelData:()=>new Float32Array(1600)};}}
  runInNewContext(code,{document,window,location,crypto:webcrypto,MutationObserver,OfflineAudioContext,Float32Array,Uint8Array,DataView,AbortSignal,AbortController,HTMLInputElement:Object,
    setTimeout,clearTimeout,btoa,fetch:async()=>new Response(new Uint8Array([0,1,2])),sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  async function send(command,payload={}){
    const id=webcrypto.randomUUID();return new Promise(resolve=>{responses.set(id,resolve);handlers.message({source:window,origin:location.origin,data:{type:'babel-alpha-d1-request-v1',id,command,...payload}});}).then(reply=>{responses.delete(id);return plain(reply);});
  }
  const choices=Object.fromEntries(METRICS.map((m,i)=>[m,i===1?'No':'Yes']));
  return {send,props,fieldset,inputs,handlers,choices,counts:()=>({submitCount,playCount}),unlock(){fieldset.disabled=false;changed();}};
}
test('native form capture uses current React props and preserves mandatory playback',async()=>{
  const f=nativeFixture(),view=await f.send('snapshot');assert.equal(view.ok,true);assert.equal(view.result.snapshot.taskId,'task-A');assert.equal(view.result.unlocked,false);
  const captured=await f.send('capture');assert.equal(captured.ok,true);assert.equal(captured.result.audio.frames,1600);
  const lease=captured.result.lease;
  assert.equal((await f.send('apply',{lease,choices:f.choices})).ok,false);
  assert.equal((await f.send('play',{lease})).ok,true);assert.equal(f.counts().playCount,1);
  f.unlock();const applied=await f.send('apply',{lease,choices:f.choices});assert.equal(applied.ok,true,applied.error);
  assert.deepEqual(applied.result.snapshot.questions.map(q=>q.selected),[['0'],['1'],['0'],['0']]);
  assert.equal((await f.send('submit',{lease})).ok,true);assert.equal(f.counts().submitCount,1);
  assert.equal((await f.send('submit',{lease})).ok,false);assert.equal(f.counts().submitCount,1);
});
test('changed task, media, schema and manual answer cannot receive captured decisions',async()=>{
  for(const mutate of [f=>f.props.task.taskId='task-B',f=>f.props.task.subjects[0].mediaUrl+='?changed',f=>f.props.task.questions[0].metadata.metricKey='changed',f=>f.inputs[0][0].__reactProps$fixture.checked=true]){
    const f=nativeFixture(),capture=await f.send('capture');assert.equal(capture.ok,true);f.unlock();mutate(f);
    const result=await f.send('apply',{lease:capture.result.lease,choices:f.choices});assert.equal(result.ok,false);assert.equal(f.counts().submitCount,0);
  }
});
test('trusted human edit invalidates even an otherwise unchanged lease',async()=>{
  const f=nativeFixture(),capture=await f.send('capture');f.unlock();f.handlers.change({isTrusted:true,target:f.inputs[0][0]});
  assert.equal((await f.send('apply',{lease:capture.result.lease,choices:f.choices})).ok,false);
});
test('a later human edit blocks Submit after recommendations were applied',async()=>{
  const f=nativeFixture(),capture=await f.send('capture'),lease=capture.result.lease;f.unlock();assert.equal((await f.send('apply',{lease,choices:f.choices})).ok,true);
  f.inputs[3][0].__reactProps$fixture.checked=false;f.inputs[3][1].__reactProps$fixture.checked=true;
  assert.equal((await f.send('submit',{lease})).ok,false);assert.equal(f.counts().submitCount,0);
});
test('partial recommendations leave uncertain native questions blank and cannot auto-submit',async()=>{
  const f=nativeFixture(),capture=await f.send('capture'),lease=capture.result.lease;f.unlock();
  const choices={...f.choices};delete choices[METRICS[1]];
  const applied=await f.send('apply',{lease,choices,partial:true});assert.equal(applied.ok,true,applied.error);
  assert.deepEqual(applied.result.snapshot.questions.map(q=>q.selected),[['0'],[],['0'],['0']]);
  assert.equal((await f.send('submit',{lease})).ok,false);assert.equal(f.counts().submitCount,0);
  f.inputs[1][1].__reactProps$fixture.onChange();
  assert.equal((await f.send('snapshot')).result.snapshot.questions[1].selected[0],'1');
});
test('all uncertain answers can remain blank without an apply timeout',async()=>{
  const f=nativeFixture(),capture=await f.send('capture');f.unlock();
  const applied=await f.send('apply',{lease:capture.result.lease,choices:{},partial:true});assert.equal(applied.ok,true,applied.error);
  assert.ok(applied.result.snapshot.questions.every(q=>q.selected.length===0));
  assert.equal((await f.send('submit',{lease:capture.result.lease})).ok,false);
});
