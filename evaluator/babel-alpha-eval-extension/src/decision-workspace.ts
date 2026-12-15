import {Tokenizer} from '@huggingface/tokenizers';
import {sha256} from '@noble/hashes/sha2.js';
import {D1Packer,readD1Choices,type D1Question} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-choices';
import {decisionState,workspaceQuestions} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-questionnaire';
import {runTiledD1,type D1TileSource} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-tiled-decoder';
import {encodeD1Clip} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-clip';
import manifest from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-assets.json';
export interface LocalQuestion {id:string;label:string;question:D1Question;evidence?:unknown}
export interface LocalDecisionTask {title:string;state:unknown;questions:LocalQuestion[];samples?:Float32Array;approval:boolean;findings?:string[]}
export interface LocalDecisionReply {ok:boolean;error?:string;choices?:Record<string,string>;probabilities?:Record<string,Record<string,number>>}

/** Managed files are SHA-verified at install. The decoder stays on disk between tile reads. */
export function mountD1Workspace(wasm:string,managed?:{files(signal:AbortSignal):Promise<ReadonlyMap<string,File>>;inUse(value:boolean):void}){
  const command=document.querySelector<HTMLElement>('#model-command');
  if(command)command.textContent =
    `hf download ${manifest.model} ${manifest.files.map(([name])=>name).join(' ')} --revision ${manifest.revision} --local-dir babel-d1`;
  const status=document.querySelector<HTMLElement>('#status')!,source=document.querySelector<HTMLElement>('#source')!,list=document.querySelector<HTMLOListElement>('#results')!;
  const folder=document.querySelector<HTMLInputElement>('#bundle'),stop=document.querySelector<HTMLButtonElement>('#stop')!,approve=document.querySelector<HTMLButtonElement>('#approve')!;
  const files=new Map<string,File>(),verified=new Set<string>();let packer:D1Packer|undefined,active:AbortController|undefined;
  if(folder)folder.onchange=()=>{packer=undefined;files.clear();verified.clear();
    for(const f of Array.from(folder.files??[]))files.set(f.webkitRelativePath.split('/').slice(1).join('/'),f);
    for(const [name,size] of manifest.files){if(files.get(String(name))?.size!==size){files.clear();status.textContent=`Missing or wrong size: ${name}`;return;}}
    status.textContent='Ready. Run the task in Babel, or open a local snapshot.';
  };
  stop.onclick=()=>active?.abort(new Error('Cancelled; no choices approved.'));
  async function asset(name:string,signal:AbortSignal){const file=files.get(name);if(!file)throw Error(`Missing local file: ${name}`);
    if(!verified.has(name)){const hash=sha256.create(),step=8*1024*1024;for(let i=0;i<file.size;i+=step){signal.throwIfAborted();status.textContent=`Verifying ${name}: ${i} / ${file.size} bytes`;hash.update(new Uint8Array(await file.slice(i,i+step).arrayBuffer()));}
      const digest=Array.from(hash.digest(),b=>b.toString(16).padStart(2,'0')).join('');if(digest!==manifest.files.find(f=>f[0]===name)?.[2])throw Error(`Wrong model revision: ${name}`);verified.add(name);}
    return file;
  }
  return async function run(task:LocalDecisionTask,signal?:AbortSignal):Promise<LocalDecisionReply>{
    if(active)return {ok:false,error:'Another D1 request is in progress.'};
    if(!managed&&!files.size)return {ok:false,error:'Select the verified model folder in the local D1 extension page first.'};
    active=new AbortController();const abort=signal?AbortSignal.any([active.signal,signal]):active.signal;
    if(folder)folder.disabled=true;managed?.inUse(true);stop.disabled=false;list.replaceChildren();source.textContent=task.title;
    try{
      if(managed){status.textContent='Waiting for the verified local model…';const installed=await managed.files(abort);for(const [name,f] of installed){files.set(name,f);verified.add(name);}}
      const json=async(name:string)=>JSON.parse(await (await asset(name,abort)).text());
      packer??=new D1Packer(new Tokenizer(await json('tokenizer.json'),await json('tokenizer_config.json')));
      const calibration=await json('calibration.json'),weights=await asset('onnx/decoder_q4f16.onnx_data',abort);
      async function local(url:string){const r=await fetch(url,{redirect:'error',signal:abort});if(!r.ok)throw Error('Missing packaged graph: '+url);return r;}
      const tileSource:D1TileSource={plan:await (await local('./graphs/plan.json')).json(),graph:async name=>new Uint8Array(await (await local(`./graphs/${name}.onnx`)).arrayBuffer()),weights:async(off,size)=>new Uint8Array(await weights.slice(off,off+size).arrayBuffer())};
      const features=task.samples?await encodeD1Clip(async name=>(await asset(name,abort)).arrayBuffer(),task.samples,wasm):undefined;
      const choices:Record<string,string>=Object.create(null),probabilities:Record<string,Record<string,number>>=Object.create(null);let unresolved=false;
      for(const finding of task.findings??[]){const li=document.createElement('li');li.textContent=`Deterministic finding: ${finding}`;list.append(li);}
      for(let i=0;i<task.questions.length;i+=16){abort.throwIfAborted();
        const batch=task.questions.slice(i,i+16);
        const row=packer.pack(decisionState(task.state,batch),workspaceQuestions(batch),(features?.length??0)/2048);
        const logits=await runTiledD1(tileSource,row,wasm,{signal:abort,progress:(phase,done,total)=>{status.textContent=`Questions ${i+1}–${i+batch.length}/${task.questions.length} · ${row.ids.length} tokens · ${phase} ${done}/${total}`;}},features);
        abort.throwIfAborted();const answers=readD1Choices(row,logits,calibration.default);
        for(const {id,label,question} of batch){const answer=answers[id],choice=answer.choice;if(choice==='__unresolved')unresolved=true;choices[id]=choice;probabilities[id]={...answer.probabilities};
          const detail=question.criteria[choice],probability=(100*answer.probabilities[choice]).toFixed(1);
          const li=document.createElement('li');li.textContent=`${label}: ${choice==='__unresolved'?'Human review required':choice==='none'?'No template proposed':choice} (${probability}% model probability)${detail?' — '+(typeof detail==='string'?detail:JSON.stringify(detail)):''}`;list.append(li);}
      }
      // Return unresolved outcomes to the toolbar for an explicit human handoff.
      // Do not turn them into a binary choice or discard their original probability.
      if(task.approval){status.textContent='Review every choice before approving. No fields have been filled.';approve.hidden=false;
        const ack=Promise.withResolvers<void>();const cancel=()=>ack.reject(abort.reason);abort.addEventListener('abort',cancel,{once:true});approve.onclick=()=>ack.resolve();
        try{abort.throwIfAborted();await ack.promise;}finally{abort.removeEventListener('abort',cancel);}}
      abort.throwIfAborted();status.textContent=unresolved?'Human review required. Choices returned to Babel.':task.approval?'Choices approved.':'D1 completed. Choices returned to Babel.';return {ok:true,choices,probabilities};
    }catch(e){status.textContent=e instanceof Error?e.message:String(e);return {ok:false,error:status.textContent};}
    finally{active=undefined;if(folder)folder.disabled=false;managed?.inUse(false);stop.disabled=true;approve.hidden=true;approve.onclick=null;if(managed){files.clear();verified.clear();}}
  };
}
