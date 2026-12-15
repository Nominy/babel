import {reviewDecisions} from './confidence.js';
import {requestD1} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-channel.mjs';
import {BASE, blank, taskKey, sourceSignature, nativeAnswers} from './core.js';
  // evaluator/babel-alpha-eval-extension/src/content.js
  var REQUEST = "babel-alpha-d1-request-v1";
  var REPLY = "babel-alpha-d1-reply-v1";
  var pending = /* @__PURE__ */ new Map();
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== REPLY) return;
    const p = pending.get(e.data.id);
    if (!p) return;
    e.data.ok ? p.resolve(e.data.result) : p.reject(Error(e.data.error || "Babel bridge failed."));
  });
  function bridge(command, payload = {}, signal) {
    signal?.throwIfAborted();
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(Error("Babel bridge timed out. Reload the page.")), 65e3);
      const abort = () => {
        window.postMessage({ type: REQUEST, id: crypto.randomUUID(), command: "cancel", target: id }, location.origin);
        finish(signal.reason);
      };
      function finish(error, result) {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        pending.delete(id);
        error ? reject(error) : resolve(result);
      }
      pending.set(id, { resolve: (r) => finish(null, r), reject: (e) => finish(e) });
      signal?.addEventListener("abort", abort, { once: true });
      window.postMessage({ type: REQUEST, id, command, ...payload }, location.origin);
    });
  }
  const quiz=window.__babelEvalQuiz, modes=window.__babelEvalModes;
  if (!quiz?.root || !modes) throw Error('Unified mode toolbar did not initialize.');
  const root=quiz.root;
  const ui={semi:root.querySelector('.bha-semi'),auto:root.querySelector('.bha-auto'),settings:root.querySelector('.bha-settings'),panel:root.querySelector('.bed-d1'),status:root.querySelector('.bed-status'),choices:root.querySelector('.bed-choices')};
  let control, phase='off', review, soundContext;
  const warnedTasks=new Set();
  function clearConfidence() {
    review=null;document.querySelectorAll('.be-confidence').forEach(el=>el.remove());
    document.querySelectorAll('[data-be-human]').forEach(el=>el.removeAttribute('data-be-human'));
  }
  function primeSound() {
    try {soundContext??=new AudioContext();void soundContext.resume().catch(()=>{});} catch {}
  }
  async function notifyHuman(s) {
    const key=taskKey(s);if(warnedTasks.has(key))return;warnedTasks.add(key);
    primeSound();
    try {
      await soundContext.resume();
      for(let i=0;i<3;i++){const oscillator=soundContext.createOscillator(),gain=soundContext.createGain(),t=soundContext.currentTime+i*.24;
        oscillator.frequency.value=i===1?880:660;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.22,t+.015);gain.gain.exponentialRampToValueAtTime(.001,t+.18);
        oscillator.connect(gain);gain.connect(soundContext.destination);oscillator.start(t);oscillator.stop(t+.2);}
    } catch {show(ui.status.textContent+' Звук недоступен: проверь разрешение звука в Chrome.');}
  }
  function show(message) {ui.status.textContent=message;ui.panel.hidden=false;}
  function stop(message='Остановлено.') {control?.abort(Error(message));phase='off';show(message);}
  for (const mode of ['semi','auto']) modes.register(mode,()=>stop());
  modes.onChange(mode=>{
    ui.semi.setAttribute('aria-pressed',String(mode==='semi'));
    ui.auto.setAttribute('aria-pressed',String(mode==='auto'));
    if (mode==='quiz') ui.panel.hidden=true;
    if (!['semi','auto'].includes(mode)) clearConfidence();
  });
  ui.settings.onclick=()=>chrome.runtime.sendMessage({type:'open-workspace'});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && ['semi','auto'].includes(modes.current)) {const mode=modes.current;stop();modes.finish(mode);}
  },true);
  document.addEventListener('change',e=>{
    if(['semi','auto'].includes(modes.current) && phase!=='review' && e.isTrusted && e.target instanceof HTMLInputElement && e.target.type==='radio' && e.target.closest('[id^="question-"]')) {
      const mode=modes.current;stop('Ответ изменён вручную. Расчёт остановлен.');modes.finish(mode);
    }
  },true);
  function renderChoices(s, decision) {
    clearConfidence();review={signature:sourceSignature(s),snapshot:s,decision};
    ui.choices.replaceChildren();ui.choices.hidden=true;
    for(const q of decision.rows){
      const card=document.getElementById(`question-${q.id}`);if(!card)continue;
      const label=[...card.querySelectorAll('p')].find(p=>p.textContent.trim()===q.label);
      if(!label)continue;
      const badge=document.createElement('span');badge.className='be-confidence';
      badge.textContent=(q.confidence===null?'D1: % недоступен':`D1: ${q.confidence.toFixed(1)}%`)+(q.human?' · Ответь вручную':'');
      badge.title=`Оценка модели. Порог: ${decision.threshold}%. Это не измеренная точность.`;
      badge.dataset.human=String(q.human);label.after(badge);
      if(q.human)card.setAttribute('data-be-human','true');
    }
  }
  function waitChange(check, signal, milliseconds, message, attributes=false) {
    return new Promise((resolve,reject)=>{
      let checking=false,again=false,done=false;
      const observer=new MutationObserver(tick),timer=milliseconds===null?null:setTimeout(()=>finish(Error(message)),milliseconds);
      function finish(e,result) {if(done)return;done=true;if(timer!==null)clearTimeout(timer);observer.disconnect();signal.removeEventListener('abort',abort);e?reject(e):resolve(result);}
      const abort=()=>finish(signal.reason);
      async function tick() {
        if(done)return;if(checking){again=true;return;}checking=true;
        try{signal.throwIfAborted();const result=await check();if(result)finish(null,result);}catch(e){finish(e);}
        finally{checking=false;if(again&&!done){again=false;void tick();}}
      }
      signal.addEventListener('abort',abort,{once:true});
      observer.observe(document.body,{childList:true,subtree:true,...(attributes?{attributes:true,attributeFilter:['disabled']}:{})});
      void tick();
    });
  }
  async function waitPlayback(s,signal) {
    if(!document.getElementById(`question-${s.questions[0].id}`)?.closest('fieldset'))throw Error('Native audio gate is unavailable.');
    show('Жду завершения обязательного прослушивания…');
    await waitChange(async()=>{
      const view=await bridge('snapshot',{},signal);
      if(!view.snapshot||sourceSignature(view.snapshot)!==sourceSignature(s)||!blank(view.snapshot))throw Error('Задание или ответы изменились во время прослушивания.');
      return view.unlocked&&!view.busy;
    },signal,120000,'Аудио не завершилось. Проверь плеер и запусти режим снова.',true);
  }
  const one=window.__babelEvalD1Flow({bridge,requestD1,blank,sourceSignature,nativeAnswers,waitPlayback,show,renderChoices,reviewDecisions,notifyHuman,setPhase:value=>{phase=value;}});
  async function start(mode) {
    if(!location.href.startsWith(BASE)||!/\/work\/?$/.test(location.pathname)){show('Открой страницу задания Alpha Eval.');return;}
    if(document.getElementById('babel-half-auto')){show('Отключи отдельное расширение Babel Eval — Two Columns: теперь оно входит в эту сборку.');return;}
    if(!modes.select(mode))return;
    primeSound();clearConfidence();control=new AbortController();const signal=control.signal;
    ui.choices.hidden=true;phase='checking';
    try{
      show('Проверяю локальную D1. Окно настроек должно оставаться открытым…');
      await requestD1({kind:'check'},signal);
      while(modes.current===mode&&!signal.aborted){
        clearConfidence();ui.choices.hidden=true;const previous=await one(mode,signal);
        if(mode==='auto'&&phase!=='review'){phase='waiting';show('Задание отправлено. Ожидаю следующее…');}
        const manualReview=phase==='review';
        // Semi-Auto intentionally has no deadline while the user reviews and submits.
        await waitChange(async()=>{
          const view=await bridge('snapshot',{},signal);
          return view.snapshot&&taskKey(view.snapshot)!==taskKey(previous)&&!view.busy?view:null;
        },signal,manualReview?null:90000,'Следующее задание не появилось. Проверь результат Submit.',true);
      }
    }catch(e){if(!signal.aborted)show(e instanceof Error?e.message:String(e));}
    finally{if(control?.signal===signal){phase='off';modes.finish(mode);}}
  }
  let submitKeyHeld=false, shortcutPending=false;
  document.addEventListener('keydown',e=>{
    const isNine=e.code==='Digit9'||e.code==='Numpad9'||e.key==='9';
    if(!isNine||e.repeat||submitKeyHeld||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing||!document.hasFocus())return;
    if(e.target instanceof Element&&e.target.closest('textarea,select,[contenteditable=""],[contenteditable="true"],input:not([type="radio"]):not([type="range"]):not([type="button"])'))return;
    if(modes.current==='quiz'||(['semi','auto'].includes(modes.current)&&phase!=='review'))return;
    const action=document.querySelector('[data-be-action="submit"]');
    // The order marker belongs to the action's outer wrapper, not always its button.
    const button=action?.matches('button')?action:action?.querySelector('button');
    if(!button||button.disabled||button.getAttribute('aria-disabled')==='true'||shortcutPending)return;
    e.preventDefault();submitKeyHeld=true;shortcutPending=true;
    void bridge('snapshot').then(view=>{
      if(!document.hasFocus()||view.busy||!view.unlocked||!view.snapshot||!view.snapshot.questions.every(q=>q.selected.length===1))return;
      if(review&&sourceSignature(view.snapshot)!==review.signature)return;
      if(!button.isConnected||button.disabled||button.getAttribute('aria-disabled')==='true')return;
      button.click();
    }).catch(()=>{}).finally(()=>{shortcutPending=false;});
  },true);
  document.addEventListener('keyup',e=>{if(e.code==='Digit9'||e.code==='Numpad9'||e.key==='9')submitKeyHeld=false;},true);
  window.addEventListener('blur',()=>{submitKeyHeld=false;});
  ui.semi.onclick=()=>{void start('semi');};ui.auto.onclick=()=>{void start('auto');};
  window.addEventListener('pagehide',()=>{if(control){const mode=modes.current;stop('Страница закрыта.');modes.finish(mode);}});
