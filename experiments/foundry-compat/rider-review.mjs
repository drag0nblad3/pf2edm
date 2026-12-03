// Find new low-level damage rider sources that fit the existing runtime
// bindings. This is a review queue, never an activation allowlist.
import {readProfile} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {compileDamageDice} from './damage-dice.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const nativeKeys=['unarmed','nonlethal','target:condition:off-guard','item:group:knife','item:damage:type:piercing','item:damage:type:slashing','check:substitution:devise-a-stratagem','item:tag:sneak-attack','pack-attack'];
const options=new Map(nativeKeys.map(s=>[s,s]));
const selectors=new Map([['strike-damage','strike-damage'],['unarmed-damage','strike-damage']]);
const knownFacts=new Set(['@actor.level','@actor.flags.system.sneakAttackDamage.number','@actor.system.skills.medicine.rank']);
const fieldAllow=new Set(['key','selector','diceNumber','dieSize','damageType','category','critical','predicate']);
export function reviewRiderSource(r,existingIds=new Set()){
 if(r.parentId||r.type!=='feat'||r.system?.actionType?.value!=='passive'||!['ORC','OGL'].includes(r.publication?.license)||!Number.isInteger(r.system?.level?.value)||r.system.level.value>6||r.system.level.value<0)return null;
 if(existingIds.has(r.id))return null;
 const rules=r.system.rules;
 if(!Array.isArray(rules)||rules.length!==1||rules[0]?.key!=='DamageDice'||r.items?.length)return null;
 const rule=rules[0];
 if(Object.keys(rule).some(k=>!fieldAllow.has(k))||!['strike-damage','unarmed-damage'].includes(rule.selector)||rule.critical===false||rule.category==='splash'||rule.dieSize==null)return null;
 const c=compileDamageDice(rule,{selectors,selectedSelector:'strike-damage',options});
 if(c.status!=='candidate'||[...c.count.references,...c.die.references].some(k=>!knownFacts.has(k)))return null;
 return {id:r.id,name:r.name,file:r.file,level:r.system.level.value,publication:r.publication,ruleIndex:0,rule};
}
export function readRiderReview(directory,existingIds){
 const rows=[];
 const verified=readProfile(directory,translateRule,r=>{const candidate=reviewRiderSource(r,existingIds);if(candidate)rows.push(candidate);});
 rows.sort((a,b)=>a.level-b.level||a.id.localeCompare(b.id));
 return {schemaVersion:1,revision:verified.revision,scope:'review queue only, no automation claim; check non-rule mechanics and existing native coverage',count:rows.length,rows};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);if(args.length!==3&&args.length!==4)throw Error('Usage: node experiments/foundry-compat/rider-review.mjs <archive-dir> <existing-catalog> <new-report.json> [strategic-source-catalog]');
 const catalog=JSON.parse(readFileSync(args[1],'utf8'));
 const r=readRiderReview(args[0],new Set(catalog.records.map(r=>r.id)));
 if(r.revision!==catalog.revision)throw Error('Review revision mismatch');
 if(args[3]){
   const pinned=JSON.parse(readFileSync(args[3],'utf8'));
   assert.equal(pinned.revision,r.revision);
   const record=pinned.record,reviewed=r.rows.find(row=>row.id===record.id);
   assert.ok(reviewed,'Strategic Strike missing from verified archive review');
   assert.deepEqual({id:record.id,name:record.name,file:record.file,publication:record.publication,rule:record.system.rules[0]},
     {id:reviewed.id,name:reviewed.name,file:reviewed.file,publication:reviewed.publication,rule:reviewed.rule});
 }
 writeFileSync(args[2],JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(r,null,2));
}
