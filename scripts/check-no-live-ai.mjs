/** Live AI belongs only in the areas named in live-ai-allowed.json, and those areas stay out of ordinary builds.
 *   node scripts/check-no-live-ai.mjs                checks the source
 *   node scripts/check-no-live-ai.mjs --built dist   checks that an ordinary build left every area out */
import fs from 'node:fs';
import path from 'node:path';

const SERVICE=/@google\/genai|@google\/generative-ai|generativelanguage\.googleapis\.com|aiplatform\.googleapis\.com|\bGoogleGenAI\b|\bGoogleGenerativeAI\b|MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API|@anthropic-ai\/|api\.anthropic\.com|['"]openai['"]|@ai-sdk\/|\bapi\.openai\.com|\bapi\.(?:x|mistral)\.ai\b|openrouter\.ai|\.use\(\s*['"`]sample['"`]\s*\)/i;
// A key or its name in shipped code is a leak wherever it is, allowed area or not.
const KEY=/\b(?:GEMINI|ANTHROPIC|OPENAI|OPENROUTER|MISTRAL|XAI)_API_KEY\b|\bsk-(?:ant|proj)-[\w-]{8,}|\bAIza[\w-]{30,}/;
const IMPORT=/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*|\bimport\.meta\.glob\s*(?:<[^>]*>)?\s*\(\s*)['"`]([^'"`]+)['"`]/g;
const inArea=(file,area)=>area.paths.some(p=>file.startsWith(p));

/** @param {Record<string,string>} files repository path -> text */
export function liveAiProblems(files,areas){
  const problems=[];
  for(const [file,text] of Object.entries(files)){
    if(KEY.test(text))problems.push(`${file}: an AI service key, or its name, must never be in the app.`);
    const home=areas.find(a=>inArea(file,a));
    if(home)continue;
    if(SERVICE.test(text))problems.push(`${file}: live AI is allowed only in the areas listed in scripts/live-ai-allowed.json.`);
    text.split('\n').forEach((line,i)=>{
      for(const [,to] of line.matchAll(IMPORT)){
        if(!to.startsWith('.'))continue;
        const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),to)),area=areas.find(a=>inArea(target,a));
        // The flag must choose the import itself: a static one would ship the area with the offline game.
        if(area&&!new RegExp(`import\\.meta\\.env\\.${area.buildFlag}\\s*\\?.*\\bimport\\s*\\(`).test(line))
          problems.push(`${file}:${i+1}: "${area.name}" may be loaded only as import.meta.env.${area.buildFlag} ? import(...) : ...`);
      }
    });
  }
  return problems;
}

if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename)){
  const {areas}=JSON.parse(fs.readFileSync(new URL('./live-ai-allowed.json',import.meta.url),'utf8')),built=process.argv.indexOf('--built');
  if(built>0){
    const root=process.argv[built+1];
    const files=fs.readdirSync(root,{recursive:true}).map(String).filter(f=>f.endsWith('.js'));
    if(!files.length)throw Error('No built files in '+root);
    const leaked=areas.flatMap(a=>files.filter(f=>fs.readFileSync(path.join(root,f),'utf8').includes(a.marker)).map(f=>`${a.name} is in ${f}`));
    if(leaked.length)throw Error('Live AI in an offline build: '+leaked.join('; '));
    console.log('The build contains no live AI area.');
  }else{
    const files={},add=f=>{if(fs.existsSync(f))files[f]=fs.readFileSync(f,'utf8');};
    ['package.json','bun.lock','metadata.json','.env.example','server.ts','vite.config.ts','index.html'].forEach(add);
    const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=dir+'/'+e.name;if(e.isDirectory()){if(e.name!=='assets')walk(f);}else if(/\.(?:[cm]?[jt]sx?|java)$/.test(e.name))add(f);}};
    walk('src');
    if(fs.existsSync('tools/android-live-dm/app/src/main/java'))walk('tools/android-live-dm/app/src/main/java');
    const problems=liveAiProblems(files,areas);
    if(problems.length)throw Error('Live AI rule broken:\n'+problems.join('\n'));
    console.log(`Live AI only in: ${areas.map(a=>a.name).join(', ')}. No service keys in the app.`);
  }
}
