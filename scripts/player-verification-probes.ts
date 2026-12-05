import assert from 'node:assert/strict';
import {lookupCompendiumFeat,lookupCompendiumSpell,listFamiliarAbilities,normalizeRulesName} from '../src/lib/pf2eRulesCompendium';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {resolveSpellEntry} from '../src/lib/compendium/spellRules';
import {resolveSpellSaveOutcome,validateSpellSaveOutcomes} from '../src/lib/rules/integration/spellSaveOutcomes';
import type {ImportedFeat,SpellEntry,SpellSaveOutcome} from '../src/types/pf2e';
import {playerLookupEvidence,type Row} from './player-automation-summary';
const norm=normalizeRulesName;
const familiar=new Map(listFamiliarAbilities().map(f=>[norm(f.n),f]));
const categories:Record<string,ImportedFeat['category']>={class:'Class',ancestry:'Ancestry',skill:'Skill',general:'General',archetype:'Archetype',bonus:'General'};
/** These are actual per-entry production probes, but never whole-RAW tests.
 * Source/digest identity for archive roots is established by the inventory. */
export function probe(row:Row){
 const checks:string[]=[];
 if(row.kind==='feat'){
  const f=lookupCompendiumFeat(row.name);assert.ok(f);checks.push(...playerLookupEvidence(row,f));
  const entry=classifyImportedFeat(f.n,categories[row.category],f.l);
  assert.equal(norm(entry.name),norm(f.n));assert.equal(entry.level,f.l);
  assert.ok(entry.id&&entry.actions&&entry.ruleStatus);
  checks.push('feat-materialization');
 }else if(row.kind==='spell'){
  const s=lookupCompendiumSpell(row.name);assert.ok(s);checks.push(...playerLookupEvidence(row,s));
  const tradition=(s.tr.find(t=>['arcane','divine','occult','primal'].includes(t))??'arcane') as SpellEntry['tradition'];
  for(let rank=Math.max(1,s.r);rank<=3;rank++){
   const level=rank*2-1;
   const entry=resolveSpellEntry(s.n,s.r===0?0:rank,tradition,level,!!s.fo);
   assert.equal(norm(entry.name),norm(s.n));assert.ok(entry.id&&entry.actions&&entry.targetType);
   checks.push('cast-materialization-rank-'+rank);
   if(entry.saveOutcomes){
    assert.equal(validateSpellSaveOutcomes(entry,level),undefined);
    for(const degree of ['criticalSuccess','success','failure','criticalFailure'] as const){
     const expected:SpellSaveOutcome=entry.saveOutcomes[degree];
     const outcome=resolveSpellSaveOutcome(entry,degree,[{type:'force',amount:8}],{casterId:'audit-caster',targetId:'audit-target',casterLevel:level});
     assert.equal(outcome.explicit,true);
     assert.equal(outcome.packets.reduce((sum,p)=>sum+p.amount,0),8*expected.damageMultiplier);
     assert.equal(outcome.conditions.length,expected.conditions.length);
     assert.equal(outcome.persistent.length,expected.persistent?.length??0);
     checks.push('explicit-outcome-rank-'+rank+'-'+degree);
    }
   }
  }
 }else if(row.kind==='familiar'){
  const f=familiar.get(norm(row.name));assert.ok(f);checks.push(...playerLookupEvidence(row,f));
  checks.push('catalog-materialization');
 }else if(row.kind==='archive'){
  assert.ok(row.id.startsWith('archive:')&&row.sourceDigest&&row.archiveSource);
  assert.equal(row.archiveSource.id,row.id.slice('archive:'.length));assert.equal(row.archiveSource.digest,row.sourceDigest);
  checks.push('hash-checked-archive-root');
 }else throw Error('Unknown row kind '+row.kind);
 return checks;
}
