// The archive entries both compiled-content tests play, compiled once per file.
import {readFileSync} from 'node:fs';
import {archiveGlossary,compileDocs,type SourceDoc} from '../scripts/compile-entries';
import overrides from '../src/data/compendium/ir-overrides.json';
import runtimeFile from '../src/data/compendium/compiled-entries.json';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';

export const runtime=runtimeFile as unknown as CompiledEntry[];
const wanted=new Set(Object.keys(overrides.entries).concat('equipment:hnbbqvzYDyhDiJnf','equipment:hg3IogR8ue2IWwgS','equipment:oVrVzML63VFvVfKk','equipment:KnZL0xPWDzQx9vWQ','feats:PlhPpdwIV0rIAJ8K','pathfinder-monster-core:6mdq7UV9gFXAEOpJ'));
// Drinks that name a spell are held to that spell's own text, and frozen lava to its fireball.
const spells=new Set(['fireball'].concat(runtime.flatMap(e=>e.actions.flatMap(a=>a.effects.flatMap(f=>((f.data as {grants?:{spell?:string}[]}).grants??[]).flatMap(g=>g.spell??[]))))));
export const docs:SourceDoc[]=[];
for(const file of ['actions-001','feats-001','feats-002','feats-003','equipment-001','equipment-002','equipment-003','equipment-effects-001','spells-001','spell-effects-001','pathfinder-monster-core-001','pathfinder-monster-core-002','pathfinder-monster-core-003','pathfinder-monster-core-2-001','pathfinder-monster-core-2-002','pathfinder-monster-core-2-003','pathfinder-npc-core-001','pathfinder-npc-core-002'])
 for(const line of readFileSync(new URL('../data/pf2e-source/'+file+'.jsonl',import.meta.url),'utf8').split('\n'))
  if(line){const d=JSON.parse(line) as SourceDoc;if(d.pack==='equipment-effects'||d.pack==='spell-effects'||d.type==='spell'&&spells.has(d.name.toLowerCase().replace(/ /g,'-'))||wanted.has(d.id)||runtime.some(e=>e.sourceId.split('/item:')[0]===d.id))docs.push(d);}
export const reviewed=Object.fromEntries(Object.entries(overrides.entries).filter(([id])=>docs.some(d=>d.id===id.split('/item:')[0])));
export const entries=compileDocs(docs,reviewed,archiveGlossary('data/pf2e-source'),overrides.glossary),entry=(id:string)=>entries.find(e=>e.sourceId===id)!;
export const rng=()=>new SeededRandom(3);
