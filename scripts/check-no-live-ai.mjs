import fs from 'node:fs';
import path from 'node:path';
const bad = /@google\/genai|@google\/generative-ai|generativelanguage\.googleapis\.com|aiplatform\.googleapis\.com|\bGEMINI_API_KEY\b|\bGoogleGenAI\b|\bGoogleGenerativeAI\b|MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API/i;
const files = ['package.json','bun.lock','metadata.json','.env.example','server.ts','vite.config.ts'];
function walk(dir) {
  for (const ent of fs.readdirSync(dir, {withFileTypes:true})) {
    if (ent.name === 'assets' || ent.name === 'data') continue;
    const file = path.join(dir,ent.name);
    if (ent.isDirectory()) walk(file);
    else if (/\.[cm]?[jt]sx?$/.test(file)) files.push(file);
  }
}
walk('src');
const violations = files.filter(file => bad.test(fs.readFileSync(file,'utf8')));
if (violations.length) throw Error('Live AI integration forbidden: '+violations.join(', '));
console.log('No live Google AI SDK, endpoint, credential or capability in checked app files.');
