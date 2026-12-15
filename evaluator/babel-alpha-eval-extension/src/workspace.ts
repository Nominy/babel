import {DEFAULT_THRESHOLD,THRESHOLD_KEY,validThreshold} from './confidence.js';
import {createSerialRunner} from './serial-runner.js';
import {mountD1Workspace} from './decision-workspace';
import {createD1Installer} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-installer';
import {listenD1} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-channel.mjs';
import {BASE, validateSnapshot, decodePCM, decisionTask} from './core.js';
import {LIBRARY_SUMMARY} from './library-rules.js';
document.querySelector('#rules')!.textContent = `Правила Library подключены: ${LIBRARY_SUMMARY.sources} документов, ${LIBRARY_SUMMARY.examples} примера. ${LIBRARY_SUMMARY.revision}.`;
const thresholdInput=document.querySelector<HTMLInputElement>('#confidence-threshold')!;
function readThreshold(){const value=localStorage.getItem(THRESHOLD_KEY);const number=value===null?DEFAULT_THRESHOLD:Number(value);return validThreshold(number)?number:DEFAULT_THRESHOLD;}
thresholdInput.value=String(readThreshold());
thresholdInput.onchange=()=>{const value=thresholdInput.value.trim()?Number(thresholdInput.value):NaN;if(!validThreshold(value)){thresholdInput.value=String(readThreshold());return;}localStorage.setItem(THRESHOLD_KEY,String(value));};
const installer = createD1Installer();
const run = createSerialRunner(mountD1Workspace('../vendor/ort-lfm3/', installer));
const install = document.querySelector<HTMLButtonElement>('#install')!;
install.onclick = () => { localStorage.setItem('alpha-model-enabled', '1'); installer.setEnabled(true); };
if (localStorage.getItem('alpha-model-enabled') === '1') installer.setEnabled(true);
void listenD1(
  sender => !!sender.tab && typeof sender.url === 'string' && sender.url.startsWith(BASE) && new URL(sender.url).pathname.endsWith('/work'),
  async (input: any, signal: AbortSignal) => {
    if (document.querySelector<HTMLElement>('#install-progress')!.dataset.phase !== 'ready') throw Error('В окне D1 нажми «Скачать модель» и дождись Local D1 model ready.');
    if (input?.kind === 'check') return {ok:true,modelReady:true};
    if (input?.kind !== 'alpha-eval') throw Error('Unsupported request.');
    validateSnapshot(input.snapshot);
    const reply=await run(decisionTask(input.snapshot, decodePCM(input.audio)), signal);
    return {...reply,threshold:readThreshold()};
  },
  () => { document.querySelector('#connection')!.textContent = 'Окно готово к подключению Babel. Оставь его открытым.'; }
).catch((e:Error) => {document.querySelector('#connection')!.textContent=e.message;});
