import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {readProfile} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {buildSourceReferenceIndex,resolveSourceReference} from '../../scripts/foundry-source-references.mjs';
const directory=process.argv[2];
if(!directory)throw Error('Expected verified archive directory');
const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
const expected=new Map([['heritages:MTTU2t7x6TjvUDnE',1],['heritages:hOPOyyt7qZXYYCOU',0]]);
const records=[];
const base=readProfile(directory,translateRule,r=>{
 if(expected.has(r.id)||r.pack==='feats'&&(r.name==='Diehard'||r.sourceId==='Diehard'||r.id==='feats:I0BhPWqYf1bbzEYg'))records.push({...r,items:[]});
});
const index=buildSourceReferenceIndex({packs:manifest.packs.map(p=>p.pack),records},Object.fromEntries(manifest.packs.map(p=>[p.pack,p.collection])),{allowSourceNames:true});
for(const [id,i] of expected){
 const r=index.records.get(id),rule=r?.system.rules[i];
 assert.ok(r&&r.type==='heritage'&&rule?.key==='GrantItem');
 assert.deepEqual(Object.keys(rule).sort(),['key','uuid']);
 const resolved=resolveSourceReference(index,rule.uuid);
 assert.equal(resolved.status,'resolved-source');assert.equal(resolved.id,'feats:I0BhPWqYf1bbzEYg');assert.equal(resolved.type,'feat');
}
console.log(JSON.stringify({revision:base.revision,verifiedHeritageGrantEdges:expected.size,targetId:'feats:I0BhPWqYf1bbzEYg'}));
