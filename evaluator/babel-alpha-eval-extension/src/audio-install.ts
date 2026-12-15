import inventory from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-assets.json';
// Reuse the installer's protocol, but isolate this audio-capable cache from text-only Review.
export type {InstallerMessage, InstallPhase, InstallProgress} from '../../../shared/babel-inference/packages/babel-lfm3/src/d1-text-install';
const required = ['tokenizer.json', 'tokenizer_config.json', 'calibration.json', 'onnx/decoder_q4f16.onnx_data', 'onnx/audio_encoder.onnx', 'onnx/audio_encoder.onnx_data'];
export const textAssets = inventory.files.filter(([name]) => required.includes(String(name))).map(([name,size,digest]) => ({name:String(name),size:Number(size),digest:String(digest)}));
export const textBytes = textAssets.reduce((sum, f) => sum + f.size, 0);
export const cacheName = `babel-d1-alpha-audio-${inventory.revision}`;
export const downloadBase = `https://huggingface.co/${inventory.model}/resolve/${inventory.revision}/`;
