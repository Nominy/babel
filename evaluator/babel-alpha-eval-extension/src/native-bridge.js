import {PROJECT, BASE, LABELS, METRICS, MAX_SECONDS, validateSnapshot, blank, sourceSignature, answersSignature, nativeAnswers, partialNativeAnswers, taskKey, encodePCM} from './core.js';

const REQUEST = 'babel-alpha-d1-request-v1', REPLY = 'babel-alpha-d1-reply-v1';
const leases = new Map(), captures = new Map(), submitted = new Set();
const error = message => { throw Error(message); };
function reactProps(element) {
  const key = Object.keys(element).find(k => k.startsWith('__reactProps$'));
  return key ? element[key] : undefined;
}
// Read the committed root, not an arbitrary Fiber alternate or a guessed hook setter.
function nativeForm() {
  if (!location.href.startsWith(BASE) || !/\/work\/?$/.test(location.pathname)) return null;
  const heading = Array.from(document.querySelectorAll('p')).find(p => p.textContent.trim() === LABELS[0]);
  if (!heading) return null;
  const key = Object.keys(heading).find(k => k.startsWith('__reactFiber$'));
  let fiber = key && heading[key];
  if (!fiber) error('Native React form is unavailable.');
  while (fiber.return) fiber = fiber.return;
  const root = fiber.stateNode?.current;
  if (!root) error('Cannot identify the committed Babel form.');
  const found = [], stack = [root]; let visited = 0;
  while (stack.length) {
    if (++visited > 30000) error('Babel component tree changed.');
    const node = stack.pop(), p = node.memoizedProps;
    if (typeof node.type === 'function' && p && Object.hasOwn(p, 'section') && p.task && p.session && typeof p.onSubmit === 'function') found.push(p);
    if (node.child) stack.push(node.child);
    if (node.sibling) stack.push(node.sibling);
  }
  if (found.length !== 1) error('Expected one native evaluation form.');
  return found[0];
}
function read() {
  const p = nativeForm(); if (!p) return null;
  const t = p.task;
  if (p.projectId !== PROJECT || t.formDisplayName !== 'EN-Alpha-Eval' || !Array.isArray(t.subjects) || t.subjects.length !== 1 || !Array.isArray(t.questions) || t.questions.length !== 4) error('This is not the supported Alpha Eval form.');
  const subject = t.subjects[0], refs = subject.references;
  if (!Array.isArray(refs) || subject.artifactType !== 'processed_recording' || typeof subject.mediaUrl !== 'string' || !subject.mediaUrl.startsWith('https://')) error('Native audio/reference source changed.');
  const reference = label => {const rows = refs.filter(r => r.label?.toLowerCase() === label); if (rows.length !== 1) error('Missing native reference: ' + label); return rows[0].text;};
  const questions = [...t.questions].sort((a,b) => a.sequenceNumber-b.sequenceNumber).map(q => {
    if (q.type !== 'mcq' || q.answerShape !== 'per_subject' || q.valueKind !== 'category' || JSON.stringify(q.values) !== '["0","1"]' || JSON.stringify(q.valueLabels) !== '["Yes","No"]') error('Native answer schema changed.');
    const card = document.getElementById(`question-${q.id}`);
    const inputs = card ? [...card.querySelectorAll('input[type="radio"]')] : [];
    if (inputs.length !== 2) error('Native answer controls are unavailable.');
    const selected = [];
    for (const input of inputs) {
      const rp = reactProps(input);
      if (!rp || typeof rp.onChange !== 'function' || !q.values.includes(rp.value) || typeof rp.checked !== 'boolean') error('Native radio handler changed.');
      if (rp.checked) selected.push(rp.value);
    }
    return {id:q.id, metric:q.metadata?.metricKey, label:q.label, yes:q.values[0], no:q.values[1], selected};
  });
  const s = validateSnapshot({projectId:p.projectId, taskId:t.taskId, sessionId:p.session.sessionId,
    subjectId:subject.id, preamble:subject.preamble ?? '', spoken:reference('spoken form'), written:reference('written form'), category:subject.badge?.value ?? '', questions});
  const first = document.getElementById(`question-${questions[0].id}`), fieldset = first?.closest('fieldset'), section = first?.closest('section');
  const submit = section && [...section.querySelectorAll('button')].find(b => b.textContent.trim() === 'Submit');
  if (!fieldset || !submit || !questions.every(q => document.getElementById(`question-${q.id}`)?.closest('fieldset') === fieldset)) error('Native form controls changed.');
  return {s, media:subject.mediaUrl, fieldset, section, submit, busy:!!p.isSubmitting || !!p.isAdvancing};
}
function leased(id, expectedAnswers) {
  const lease = leases.get(id), current = read();
  if (!lease || !current || current.busy || lease.source !== sourceSignature(current.s) || lease.media !== current.media || (expectedAnswers ?? lease.answers) !== answersSignature(current.s)) error('Task or answers changed. Run D1 again.');
  return {lease, current};
}
function snapshot() {
  const current = read(); if (!current) return {snapshot:null};
  return {snapshot:current.s, unlocked:!current.fieldset.disabled, busy:current.busy};
}
async function capture(signal) {
  const current = read(); if (!current || current.busy || !blank(current.s)) error('Open an unanswered Alpha Eval task first.');
  const id = crypto.randomUUID();
  const lease = {source:sourceSignature(current.s), answers:answersSignature(current.s), media:current.media, applied:null};
  leases.clear(); leases.set(id, lease);
  const response = await fetch(current.media, {credentials:'omit', referrerPolicy:'no-referrer', signal});
  if (!response.ok || !response.body) error('Cannot download the native task audio.');
  const maxBytes = 20 * 1024 * 1024;
  if (Number(response.headers.get('content-length')) > maxBytes) error('Audio exceeds the 20 MB limit.');
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try {
    for (;;) {signal.throwIfAborted(); const part = await reader.read(); if (part.done) break; size += part.value.length;
      if (size > maxBytes) error('Audio exceeds the 20 MB limit.'); chunks.push(part.value);}
  } finally {await reader.cancel().catch(() => {}); reader.releaseLock();}
  const bytes = new Uint8Array(size); let offset=0;
  for (const chunk of chunks) {bytes.set(chunk,offset); offset+=chunk.length;}
  const context = new OfflineAudioContext(1, 1, 16000), decoded = await context.decodeAudioData(bytes.buffer);
  signal.throwIfAborted(); leased(id);
  if (decoded.duration > MAX_SECONDS || decoded.duration < .1 || decoded.sampleRate !== 16000) error('D1 supports recordings from 0.1 to 60 seconds in this companion.');
  const samples = new Float32Array(decoded.length);
  for (let channel=0;channel<decoded.numberOfChannels;channel++) {
    const data=decoded.getChannelData(channel);for(let i=0;i<samples.length;i++)samples[i]+=data[i]/decoded.numberOfChannels;
  }
  return {snapshot:current.s, lease:id, audio:encodePCM(samples)};
}
function play(id) {
  const {current} = leased(id);
  if (!current.fieldset.disabled) return {playing:false,unlocked:true};
  const quiz = document.querySelector('#babel-eval-panel .bha-toggle[aria-pressed="true"], #babel-half-auto .bha-toggle[aria-pressed="true"]');
  if (quiz) error('Останови Quiz Mode перед запуском D1.');
  const players = [...document.querySelectorAll('button[aria-label="Play Audio"], button[aria-label="Pause Audio"]')];
  if (players.length !== 1 || players[0].disabled) error('Native audio player is not ready.');
  if (players[0].getAttribute('aria-label') === 'Play Audio') players[0].click();
  return {playing:true};
}
async function apply(id, choices, partial = false) {
  const {lease,current} = leased(id);
  if (!blank(current.s) || current.fieldset.disabled) error('Complete native playback before applying D1 answers.');
  const values = partial ? partialNativeAnswers(current.s, choices) : nativeAnswers(current.s, choices);
  const inputs = current.s.questions.filter(q => values[q.id].length).map(q => {
    const input=[...document.getElementById(`question-${q.id}`).querySelectorAll('input[type="radio"]')].find(i => reactProps(i)?.value === values[q.id][0]);
    if (!input || input.matches(':disabled') || typeof reactProps(input)?.onChange !== 'function') error('Native answer is disabled.');
    return input;
  });
  // The committed native radio onChange is () => onChange([option.value]).
  // No DOM checked/value assignment, Fiber hook setter, or direct submit API.
  for (const input of inputs) reactProps(input).onChange();
  const expected = JSON.stringify(current.s.questions.map(q => values[q.id]));
  await new Promise((resolve,reject) => {
    const observer = new MutationObserver(check), timer=setTimeout(()=>finish(Error('Native answers did not commit. Nothing was submitted.')),3000);
    function finish(e) {clearTimeout(timer);observer.disconnect();e?reject(e):resolve();}
    function check(){try{const next=read();if (!next || sourceSignature(next.s)!==lease.source) return finish(Error('Task changed during answer update.'));
      if (answersSignature(next.s)===expected) finish();}catch(e){finish(e);}}
    observer.observe(current.section,{subtree:true,childList:true,attributes:true});check();
  });
  leased(id, expected); lease.applied = expected; lease.complete = current.s.questions.every(q => values[q.id].length === 1);
  return {snapshot:read().s};
}
function submit(id) {
  const lease=leases.get(id);if (!lease?.applied || !lease.complete) error('No complete verified D1 answers to submit.');
  const {current}=leased(id,lease.applied), key=taskKey(current.s), storedKey=`babel-alpha-d1-submitted:${key}`;
  if (submitted.has(key) || sessionStorage.getItem(storedKey) || sessionStorage.getItem(`babel-eval-submitted-task:${current.s.taskId}`)) error('This task has already been submitted by Auto D1.');
  if (current.fieldset.disabled || current.submit.disabled) error('Native Submit is disabled. Review the task manually.');
  submitted.add(key);sessionStorage.setItem(`babel-eval-submitted-task:${current.s.taskId}`,'1');sessionStorage.setItem(storedKey,'1');leases.delete(id);
  current.submit.click();return {submitted:true};
}
// A human answer invalidates every outstanding recommendation, including edit-and-undo.
document.addEventListener('change', e => {if(e.isTrusted && e.target instanceof HTMLInputElement && e.target.type==='radio' && e.target.closest('[id^="question-"]'))leases.clear();},true);
window.addEventListener('message', async event => {
  const m=event.data;
  if(event.source!==window || event.origin!==location.origin || m?.type!==REQUEST || typeof m.id!=='string' || m.id.length>100)return;
  const send = payload => window.postMessage({type:REPLY,id:m.id,...payload},location.origin);
  if(m.command==='cancel'){captures.get(m.target)?.abort();return;}
  let control;
  try {
    let result;
    if(m.command==='snapshot') result=snapshot();
    else if(m.command==='capture') {if(captures.size)error('Audio capture is already in progress.');control=new AbortController();captures.set(m.id,control);result=await capture(AbortSignal.any([control.signal,AbortSignal.timeout(60000)]));}
    else if(m.command==='play')result=play(m.lease);
    else if(m.command==='apply')result=await apply(m.lease,m.choices,m.partial === true);
    else if(m.command==='submit')result=submit(m.lease);
    else if(m.command==='release'){leases.delete(m.lease);result={released:true};}
    else error('Unsupported bridge command.');
    send({ok:true,result});
  }catch(e){send({ok:false,error:e instanceof Error?e.message:String(e)});}
  finally{if(control)captures.delete(m.id);}
});
