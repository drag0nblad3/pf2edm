import assert from 'node:assert/strict';
import test from 'node:test';
import {liveAiProblems} from '../scripts/check-no-live-ai.mjs';

const areas=[{name:'Live DM',buildFlag:'VITE_LIVE_DM',paths:['src/lib/liveDm/','src/components/LiveDm']}];
const count=files=>liveAiProblems(files,areas).length;
test('live AI is allowed in its own area and nowhere else',()=>{
  const call="const s=await claude.use('sample');";
  assert.equal(count({'src/lib/liveDm/connection.ts':call}),0);
  assert.equal(count({'src/lib/combat.ts':call}),1);
  assert.equal(count({'package.json':'{"dependencies":{"@google/genai":"1"}}'}),1);
  assert.equal(count({'src/a.ts':'fetch("https://api.openai.com/v1")'}),1);
  assert.equal(count({'src/a.ts':'hasOpenAirSoundPath(a,b)'}),0);
});
test('the offline game may reach an area only behind its build flag',()=>{
  assert.equal(count({'src/App.tsx':"const X = import.meta.env.VITE_LIVE_DM ? lazy(() => import('./components/LiveDmHome')) : null;"}),0);
  assert.equal(count({'src/App.tsx':"import {X} from './components/LiveDmHome';"}),1);
  assert.equal(count({'src/App.tsx':"const X = lazy(() => import('./components/LiveDmHome'));"}),1);
  assert.equal(count({'src/lib/rules/a.ts':"export * from '../liveDm/referee';"}),1);
  assert.equal(count({'src/lib/liveDm/a.ts':"import {x} from './b';import {y} from '../rules/c';"}),0);
});
test('keys are refused everywhere',()=>{
  assert.equal(count({'src/lib/liveDm/a.ts':'process.env.ANTHROPIC_API_KEY'}),1);
  assert.equal(count({'server.ts':'process.env.GEMINI_API_KEY'}),1);
});
