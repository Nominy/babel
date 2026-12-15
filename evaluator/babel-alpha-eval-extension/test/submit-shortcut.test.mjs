import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
import {PROJECT,METRICS,LABELS} from '../src/core.js';
const code=await readFile(new URL('../build/dist/content.js',import.meta.url),'utf8');
function fixture({wrapped=false}={}){
  const handlers={},windowHandlers={},buttons=new Map();let clicks=0,editable=false,focused=true;
  const snapshot={projectId:PROJECT,taskId:'a',sessionId:'s',subjectId:'x',preamble:'Контекст',spoken:'Текст.',written:'Текст.',category:'General',questions:METRICS.map((metric,i)=>({id:`q${i}`,metric,label:LABELS[i],yes:'0',no:'1',selected:['0']}))};
  const view={snapshot,unlocked:true,busy:false};
  const button={disabled:false,isConnected:true,getAttribute:()=>null,click:()=>clicks++,matches:s=>s==='button'};
  const action=wrapped?{matches:()=>false,querySelector:s=>s==='button'?button:null,click:()=>{throw Error('Wrapper is not the native Submit button.');}}:button;
  class Element{closest(){return editable?{}:null;}}
  const root={querySelector:s=>{if(!buttons.has(s))buttons.set(s,{setAttribute(){}});return buttons.get(s);}};
  const modes={current:'off',register(){},onChange(){}};
  const location={href:`https://dashboard.babel.audio/projects/${PROJECT}/work`,pathname:`/projects/${PROJECT}/work`,origin:'https://dashboard.babel.audio'};
  const window={__babelEvalQuiz:{root},__babelEvalModes:modes,__babelEvalD1Flow:()=>()=>{},addEventListener:(type,fn)=>windowHandlers[type]=fn,postMessage:m=>queueMicrotask(()=>windowHandlers.message({source:window,origin:location.origin,data:{type:'babel-alpha-d1-reply-v1',id:m.id,ok:true,result:view}}))};
  const document={addEventListener:(type,fn)=>handlers[type]=fn,hasFocus:()=>focused,querySelector:()=>action};
  runInNewContext(code,{window,document,location,Element,crypto:webcrypto,setTimeout,clearTimeout,AbortController,chrome:{runtime:{}}});
  const key=(extra={})=>handlers.keydown({key:'9',code:'Digit9',target:new Element(),preventDefault(){},...extra});
  const release=()=>handlers.keyup({key:'9',code:'Digit9'});
  return {key,release,button,view,modes,clicks:()=>clicks,editable:v=>editable=v,focus:v=>focused=v};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('9 and Numpad9 click native Submit once per press',async()=>{
  const f=fixture();f.key();f.key({repeat:true});f.key();await settle();assert.equal(f.clicks(),1);
  f.release();f.key({code:'Numpad9'});await settle();assert.equal(f.clicks(),2);
});
test('9 finds the real native button inside the marked action wrapper',async()=>{
  const f=fixture({wrapped:true});f.key();await settle();assert.equal(f.clicks(),1);
  f.release();f.button.disabled=true;f.key();await settle();assert.equal(f.clicks(),1);
});
test('9 does not submit incomplete, locked, disabled or busy native forms',async()=>{
  for(const mutate of [f=>f.button.disabled=true,f=>f.view.unlocked=false,f=>f.view.busy=true,f=>f.view.snapshot.questions[2].selected=[]]){
    const f=fixture();mutate(f);f.key();await settle();assert.equal(f.clicks(),0);
  }
});
test('9 ignores text editing, modifiers, background pages and active Quiz',async()=>{
  for(const mutate of [f=>f.editable(true),f=>f.focus(false),f=>f.modes.current='quiz']){const f=fixture();mutate(f);f.key();await settle();assert.equal(f.clicks(),0);}
  const f=fixture();for(const modifier of ['ctrlKey','metaKey','altKey','shiftKey','isComposing']){f.key({[modifier]:true});await settle();assert.equal(f.clicks(),0);}
});
