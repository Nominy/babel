import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile,copyFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url)), repo=path.resolve(root,'../..');
const inference=path.join(repo,'shared/babel-inference');
const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
const {build}=await import(path.join(inference,'node_modules/esbuild/lib/main.js'));
const {ortLfm3BuildPlugin}=await import(path.join(inference,'packages/babel-lfm3/src/ort-transforms.mjs'));
const archive=path.join(repo,'reviewer/review-interceptor-extension/offline/store-d1.tgz');
const expected='4ba4eb7a0f2e26d2854aa565c0217fc9fead084568ebfb5b16c49014ba7ab380';
if(createHash('sha256').update(await readFile(archive)).digest('hex')!==expected)throw Error('Pinned D1 runtime archive changed.');
const output=path.join(root,'build');await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
execFileSync('tar',['-xzf',archive,'-C',output,'dist/d1/graphs','dist/d1/notices','dist/vendor']);
const audioAlias={name:'alpha-audio-assets',setup(b){b.onResolve({filter:/^\.\/d1-text-install$/},()=>({path:path.join(root,'src/audio-install.ts')}));}};
const common={bundle:true,platform:'browser',target:'chrome130',logLevel:'info',nodePaths:[path.join(inference,'node_modules')],define:{__BABEL_LOCAL_D1__:'true'}};
await build({...common,entryPoints:['native-bridge','content','background'].map(n=>path.join(root,`src/${n}.js`)),outdir:path.join(output,'dist'),format:'iife'});
await build({...common,entryPoints:[path.join(root,'src/workspace.ts')],outfile:path.join(output,'dist/d1/d1-page.js'),format:'esm',conditions:['onnxruntime-web-use-extern-wasm'],plugins:[audioAlias,ortLfm3BuildPlugin()]});
await build({...common,entryPoints:[path.join(root,'src/model-install-worker.ts')],outfile:path.join(output,'dist/d1/model-install-worker.js'),format:'esm',plugins:[audioAlias]});
await copyFile(path.join(root,'src/workspace.html'),path.join(output,'dist/d1/index.html'));
for(const name of ['modes','d1-flow','quiz'])await copyFile(path.join(root,`src/${name}.js`),path.join(output,`dist/${name}.js`));
await copyFile(path.join(root,'src/layout.css'),path.join(output,'layout.css'));
await copyFile(path.join(root,'README.md'),path.join(output,'README.md'));
await copyFile(path.join(root,'LIBRARY-RULES.md'),path.join(output,'LIBRARY-RULES.md'));
await copyFile(path.join(root,'src/library-data.json'),path.join(output,'dist/d1/library-data.json'));
await writeFile(path.join(output,'manifest.json'),JSON.stringify({
  manifest_version:3,name:'Babel Eval — Quiz & D1',version:pkg.version,minimum_chrome_version:'130',
  description:'Две колонки, Quiz Mode, Semi-Auto и Auto с локальной D1 и ручной проверкой уверенности.',
  permissions:['unlimitedStorage'],host_permissions:['https://huggingface.co/*','https://*.hf.co/*'],
  action:{default_title:'Настройки Babel Eval'},background:{service_worker:'dist/background.js'},
  content_scripts:[
    {matches:[`https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce/*`],js:['dist/native-bridge.js'],world:'MAIN',run_at:'document_idle'},
    {matches:[`https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce/*`],js:['dist/modes.js','dist/d1-flow.js','dist/quiz.js','dist/content.js'],css:['layout.css'],run_at:'document_idle'}
  ],content_security_policy:{extension_pages:"script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; connect-src 'self' https://huggingface.co https://*.hf.co"}
},null,2)+'\n');
console.log(`Unpacked extension: ${output}`);
