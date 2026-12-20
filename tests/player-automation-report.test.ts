import assert from 'node:assert/strict';
import {classify,summarize,type Row,type Evidence} from '../scripts/player-automation-summary';
assert.equal(classify(['import:automated']),'unverified');
assert.equal(classify(['manual-fallback']),'unverified');
assert.equal(classify(['structured-dedication']), 'unverified');
assert.equal(classify(['structured-dedication'],undefined,'partial'),'partial');
assert.equal(classify([],undefined,'engine'),'unverified');
const e:Evidence={kind:'feat',name:'Example',source:'Book',status:'engine',path:'code',marker:'handler',note:'review'};
assert.throws(()=>classify([],e));
assert.equal(classify([],{...e,test:'tests'}),'engine');
const base:Row={id:'a',kind:'feat',name:'a',source:'Book',category:'class',groups:['fighter','fighter','ranger'],signals:['manual-fallback','manual-fallback'],status:'unverified',verification:'unverified'};
const report=summarize([base,{...base,id:'b',kind:'archive',category:'class-features'},{...base,id:'c',status:'partial'}]);
assert.equal(report.byCategory.find(x=>x.group==='All playable')?.total,2);
assert.equal(report.archive.find(x=>x.group==='All archive roots')?.total,1);
assert.equal(report.byGroup.find(x=>x.group==='class/fighter')?.total,2);
assert.equal(report.signals['manual-fallback'],2);
for(const row of [...report.byCategory,...report.byGroup,...report.archive])assert.equal(Object.values(row.counts).reduce((a,b)=>a+b,0),row.total);
console.log('Player automation summary invariants passed');

import {summarizeMechanicalDependencies} from '../scripts/player-automation-summary';
const declared:Row={...base,id:'feat:a',review:{...e,test:'tests',mechanicalRequirements:{rules:['action.ready','action.ready','unknown.rule'],reviewed:false}}};
const priority=summarizeMechanicalDependencies([declared,{...base,id:'feat:b',kind:'feat',level:1}]);
assert.equal(priority.declaredSourceCount,1);
assert.equal(priority.sourceCount,2);
assert.equal(priority.dependencies.find(x=>x.id==='action.ready')?.affectedCount,1);
assert.equal(priority.dependencies.find(x=>x.id==='unknown.rule')?.stage,'unknown');
assert.deepEqual(priority.dependencies.find(x=>x.id==='action.ready')?.provisionalSources,['feat:a']);
assert.equal(declared.status,base.status);


import {exactPlayerSourceFingerprint,playerLookupEvidence,type ArchivedRoot} from '../scripts/player-automation-summary';
const exact:ArchivedRoot={id:'feats:a',pack:'feats',type:'feat',parentId:null,name:'Example',publication:{title:'Book',remaster:true},system:{level:{value:1},rules:[{key:'FlatModifier',value:1}]}};
const compact={sourceId:'feats:a',n:'Example',src:'Book',rm:1,l:1};
const raw=new Map([[exact.id,exact]]);
const before=exactPlayerSourceFingerprint(compact,'feats',raw,'rev1');
const changed=structuredClone(exact) as ArchivedRoot;
changed.system={...changed.system,rules:[{key:'FlatModifier',value:2}]};
const after=exactPlayerSourceFingerprint(compact,'feats',new Map([[exact.id,changed]]),'rev1');
assert.notEqual(before.sourceDigest,after.sourceDigest,'Raw rule edit must directly invalidate a compact-identical item');
assert.equal(before.archiveSource?.id,'feats:a');
assert.notEqual(before.archiveSource?.digest,after.archiveSource?.digest);
assert.equal(before.sourceDigest,exactPlayerSourceFingerprint(compact,'feats',raw,'rev2').sourceDigest,
 'An unrelated archive revision alone is not a direct source edit');
assert.equal(exactPlayerSourceFingerprint({n:'Example'},'feats',raw,'rev1').archiveSource,undefined);
assert.throws(()=>exactPlayerSourceFingerprint({sourceId:'feats:missing'},'feats',raw,'rev1'),/Invalid exact player source/);
assert.throws(()=>exactPlayerSourceFingerprint(compact,'spells',raw,'rev1'),/Invalid exact player source/);
assert.throws(()=>exactPlayerSourceFingerprint(compact,'feats',new Map([[exact.id,{...exact,parentId:'other'}]]),'rev1'),/Invalid exact player source/);

for(const alteration of [{n:'Wrong'},{src:'Other Book'},{rm:0},{l:2}]){
 assert.throws(()=>exactPlayerSourceFingerprint({...compact,...alteration},'feats',raw,'rev1'),/Invalid exact player source metadata/);
}
const cantrip:ArchivedRoot={...exact,id:'spells:c',pack:'spells',type:'spell',system:{level:{value:1},traits:{value:['cantrip']}}};
const cantripView={sourceId:cantrip.id,n:'Example',src:'Book',rm:1,r:0};
const cantripMap=new Map([[cantrip.id,cantrip]]);
assert.equal(exactPlayerSourceFingerprint(cantripView,'spells',cantripMap,'rev1').archiveSource?.id,cantrip.id);
assert.throws(()=>exactPlayerSourceFingerprint({...cantripView,r:1},'spells',cantripMap,'rev1'),/Invalid exact player source metadata/);
const linkedRow:Row={...base,name:'Example',source:'Book',...before};
assert.deepEqual(playerLookupEvidence(linkedRow,compact),['catalog-exact-archive-identity','catalog-projection-fingerprint']);
assert.throws(()=>playerLookupEvidence(linkedRow,{...compact,sourceId:'feats:other'}),/Exact catalog identity mismatch/);
assert.throws(()=>playerLookupEvidence(linkedRow,{...compact,l:2} as typeof compact),/Exact catalog identity mismatch/);
const unlinked={n:'Example',src:'Book'};
const unlinkedRow:Row={...base,name:'Example',source:'Book',...exactPlayerSourceFingerprint(unlinked,'feats',raw,'rev1')};
assert.ok(playerLookupEvidence(unlinkedRow,unlinked).includes('archive-identity-unverified'));
assert.throws(()=>playerLookupEvidence(unlinkedRow,compact),/Unlinked catalog fingerprint mismatch/);

import {summarizeOwnedRuleReadiness} from '../scripts/owned-rule-readiness';
import type {SourceRecord} from '../src/lib/rules/imports/runtimeModifiers';
const ruleSource=(id:string,rules:Record<string,unknown>[],type='feat',actions='passive'):SourceRecord=>({id,name:id,type,file:id+'.json',parentId:null,level:2,publication:{title:'Player Core',license:'ORC',remaster:true},system:{actionType:{value:actions},rules}});
const initiativeRule={key:'FlatModifier',type:'circumstance',selector:'initiative',value:1};
const roots=[ruleSource('feats:ok',[initiativeRule,{key:'IgnoredUnknown',ignored:true}]),
 ruleSource('feats:mixed',[initiativeRule,{key:'GrantItem',uuid:'unknown'}]),
 ruleSource('feats:two-blockers',[{key:'GrantItem'},{key:'ChoiceSet'}]),
 ruleSource('equipment:unbound',[initiativeRule],'equipment')];
const readiness=summarizeOwnedRuleReadiness(roots);
assert.deepEqual(readiness.byStatus,{admissible:1,blocked:3});
assert.equal(readiness.rootCount,4);
assert.equal(readiness.activeRuleCount,6);
assert.equal(readiness.ignoredRuleCount,1);
assert.equal(readiness.byHandler.find(h=>h.key==='FlatModifier')?.admissibleRoots,1);
assert.equal(readiness.byHandler.find(h=>h.key==='GrantItem')?.soleBlockingRoots,1);
assert.equal(readiness.byHandler.find(h=>h.key==='GrantItem')?.registered,true);
assert.equal(readiness.byHandler.find(h=>h.key==='ChoiceSet')?.registered,false);
assert.equal(readiness.priorities.find(b=>b.code==='owned-source-lifecycle')?.key,'source');
assert.deepEqual(summarizeOwnedRuleReadiness([...roots].reverse()),readiness);
assert.throws(()=>summarizeOwnedRuleReadiness([...roots,roots[0]]),/Duplicate/);
console.log('Catalog registry readiness uses actual whole-root preflight, deterministic counts and distinct sole blockers');

import {summarizeAncestryChoiceDepth,deduplicateBindings,summarizeImplementation,directSkillBindings,skillTableBindings} from '../scripts/implementation-coverage';
const boundRow:Row={...base,category:'skill',archiveSource:{id:'feats:a',revision:'rev',digest:'hash'}};
const bind={sourceId:'feats:a',route:'skill:test',stage:'integrated' as const};
const coverage=summarizeImplementation([boundRow,{...boundRow,id:'b',archiveSource:{id:'feats:b',revision:'rev',digest:'hash'}}],[bind,bind,{...bind,stage:'catalogued'},{sourceId:'feats:other',route:'not-a-player-row',stage:'integrated'}]);
assert.equal(deduplicateBindings([bind,bind,{...bind,stage:'catalogued'}]).length,1);
const skillGroup=coverage.groups.find(g=>g.group==='Playable / skill')!;
assert.equal(skillGroup.integrated,1);assert.equal(skillGroup.undiscovered,1);assert.equal(skillGroup.total,2);assert.equal(skillGroup.bindings,1);assert.equal(skillGroup.wholeReviewed,0);
assert.equal(boundRow.status,'unverified','implementation must not promote verification');
const gates=directSkillBindings(n=>n==='natural medicine'?'feats:medicine':undefined);
assert.ok(gates.some(g=>g.sourceId==='feats:medicine'));
assert.ok(gates.some(g=>g.sourceId==='feats:3HChkcD1IRqv4DbA'));
assert.ok(gates.every(g=>g.stage==='code-linked'));
const skillBindings=skillTableBindings();
assert.ok(skillBindings.some(b=>b.sourceId==='feats:bmtf49jRKBCfdC5W'&&b.route.includes('request')&&b.stage==='integrated'));
assert.ok(skillBindings.some(b=>b.sourceId==='feats:4RjDxgvNXNl5GG9d'&&b.route.endsWith(':degree-adjustment')));
assert.ok(skillBindings.some(b=>b.sourceId==='feats:XFJiGllNZp8Xebda'&&b.route.endsWith(':modifier')));
assert.equal(skillBindings.length,deduplicateBindings(skillBindings).length);
console.log('Production implementation discovery counts scoped live declarations without promoting verification');

import {compareImplementationReports} from '../scripts/implementation-pr-delta.mjs';
const implementationReport=(bindings:unknown[])=>({archiveRevision:'rev',sourceCommit:'commit',implementation:{bindings}});
const delta=compareImplementationReports(implementationReport([]),[{label:'one',report:implementationReport([bind])},{label:'stacked',report:implementationReport([bind,{...bind,route:'another'}])}]);
assert.equal(delta.additions.length,2);assert.deepEqual(delta.addedSources,['feats:a']);assert.equal(delta.overlaps.length,1);

import {registeredActionBindings} from '../scripts/implementation-coverage';
import {getBasicCombatRegistry} from '../src/lib/rules/integration/basicCombatRegistry';
import {readRuntimeCatalogBindings,runtimeCatalogNames} from '../scripts/implementation-runtime-catalogs.mjs';
assert.equal(getBasicCombatRegistry(),getBasicCombatRegistry(),"Native action registry is a shared singleton");
const liveDefinitions=getBasicCombatRegistry().actionDefinitions();
const nativeBindings=registeredActionBindings(liveDefinitions,()=>undefined);
assert.ok(nativeBindings.some(b=>b.sourceId==='feats:wYerMk6F1RZb0Fwt'&&b.route==='action:skill:battle-medicine'));
assert.ok(nativeBindings.some(b=>b.sourceId==='feats:0GF2j54roPFIDmXf'));
assert.ok(nativeBindings.every(b=>b.stage==='code-linked'));
const catalogFixture=readRuntimeCatalogBindings((path:string)=>JSON.stringify({records:path.includes('primitive-spell-actions')?[{sourceId:'spells:x',profiles:{1:[],2:[]}}]:[]}));
assert.equal(catalogFixture.runtimeCatalogs.length,runtimeCatalogNames.length);
assert.equal(catalogFixture.bindings.filter(b=>b.sourceId==='spells:x').length,3);
const partialDelta=compareImplementationReports(implementationReport([bind]),[{label:'draft',report:{...implementationReport([{sourceId:'spells:x',route:'catalog:primitive-spell-actions',stage:'catalogued'}]),implementation:{scope:'catalog-only',bindings:[{sourceId:'spells:x',route:'catalog:primitive-spell-actions',stage:'catalogued'}]}}}]);
assert.equal(partialDelta.perBranch[0].missingBaseBindings,null);
assert.equal(partialDelta.baseUniqueSources,1);assert.equal(partialDelta.unionUniqueSources,2);

import {readDniSourceIds,isExcludedBinding} from '../scripts/implementation-runtime-catalogs.mjs';
const excludedIds=readDniSourceIds(()=>JSON.stringify({entries:[{id:'feats:x',status:'DNI'},{id:'creature:parent#child',status:'DNI'},{id:'creature:other',status:'DNI'},{id:'feats:keep',status:'review'}]}));
assert.ok(isExcludedBinding('feats:x',excludedIds));assert.ok(isExcludedBinding('creature:parent/item:child',excludedIds));assert.ok(!isExcludedBinding('creature:parent',excludedIds));assert.ok(isExcludedBinding('creature:other/item:child',excludedIds));assert.ok(!isExcludedBinding('feats:keep',excludedIds));

import {characterImplementationBindings} from '../scripts/implementation-character-bindings';
const characterBindings=characterImplementationBindings([]);
assert.ok(characterBindings.some(b=>b.sourceId==='feats:EMHqmGu7ySkMrSoI'&&b.route==='acquisition:skill-training:diplomacy'));
assert.ok(characterBindings.some(b=>b.sourceId==='class-features:YMKxN56w617BYwu4'&&b.route==='acquisition:class-skill-floor:crafting'));
assert.ok(characterBindings.some(b=>b.sourceId==='feats:WVU0c8rgcpGSRqSi'&&b.route.startsWith('acquisition:dedication:')));
const overlap=summarizeImplementation([{...boundRow,status:'partial'},{...boundRow,id:'b',archiveSource:{id:'feats:b',revision:'rev',digest:'hash'}}],[bind]);
const overlapGroup=overlap.groups.find(g=>g.group==='Playable / skill')!;
assert.equal(overlapGroup.anyEvidence,1);assert.equal(overlapGroup.previouslyCredited,1);assert.equal(overlapGroup.newlyDiscovered,0);
assert.equal(skillGroup.anyEvidence,1);assert.equal(skillGroup.newlyDiscovered,1);

import {combatImplementationBindings} from '../scripts/implementation-combat-bindings';
const familiarRow:Row={...base,id:'familiar:tough',kind:'familiar',category:'familiar',name:'Tough',groups:[]};
const combatBindings=combatImplementationBindings([familiarRow]);
assert.ok(combatBindings.some(b=>b.sourceId==='feats:4jaCuX2JSjTSJ3wp'&&b.route==='combat:class-passive:phalanx'));
assert.ok(combatBindings.some(b=>b.sourceId==='class-features:qbTwR81TKsv4fOHk'));
assert.ok(combatBindings.some(b=>b.sourceId==='familiar:tough'&&b.route==='companion:stat:hp'));
assert.equal(summarizeImplementation([familiarRow],combatBindings).groups.find(g=>g.group==='Playable / familiar')?.integrated,1);
assert.ok(!combatImplementationBindings([]).some(b=>b.sourceId.startsWith('familiar:')));

const depthRow:Row={...boundRow,category:'ancestry',level:1,groups:['samsaran']};
const depth=summarizeAncestryChoiceDepth([depthRow,{...depthRow,id:'duplicate'},{...depthRow,id:'partial',status:'partial',archiveSource:{id:'feats:b',revision:'rev',digest:'hash'}},{...depthRow,id:'reviewed',status:'engine',level:5,archiveSource:{id:'feats:c',revision:'rev',digest:'hash'}}],[bind,bind],['Samsaran','Merfolk']);
const first=depth.find(r=>r.group==='Samsaran'&&r.level===1)!;
assert.equal(first.total,2);assert.equal(first.scopedOptions,2);assert.equal(first.wholeReviewed,0);
assert.equal(first.sourceShortfall,1);assert.equal(first.remainingWhole,3);assert.equal(first.remainingScoped,1);
assert.equal(depth.find(r=>r.group==='Samsaran'&&r.level===5)?.wholeReviewed,1);
assert.equal(depth.find(r=>r.group==='Merfolk'&&r.level===1)?.sourceShortfall,3);

// Discovery of existing reviewed production catalogs is scoped data evidence,
// including exact embedded creature IDs, not whole-creature automation.
const reviewedCatalogs=readRuntimeCatalogBindings((path:string)=>{
 if(path.endsWith('/reviewed-direct-save-admission.json'))return JSON.stringify({records:[{id:'spells:save',ranks:[1,2]}]});
 if(path.endsWith('/reviewed-enemy-strike-riders.json'))return JSON.stringify({records:[{root:'npc:root',item:'npc:root/item:damage'}]});
 if(path.endsWith('/reviewed-enemy-strike-save-riders.json'))return JSON.stringify({records:[{root:'npc:root',item:'npc:root/item:save'}]});
 if(path.endsWith('/reviewed-formula-grants.json'))return JSON.stringify({grants:[{feat:'feats:formula',pools:[{id:'base'}]}]});
 if(path.endsWith('/reviewed-item-spell-activations.json'))return JSON.stringify({records:[{equipmentId:'equipment:activation',spellSourceId:'spells:cast'}]});
 return JSON.stringify({records:[]});
});
assert.equal(reviewedCatalogs.bindings.length,7);
assert.ok(reviewedCatalogs.bindings.every(b=>b.stage==='catalogued'));
assert.ok(!reviewedCatalogs.bindings.some(b=>b.sourceId==='npc:root'||b.sourceId==='spells:cast'));
assert.ok(reviewedCatalogs.bindings.some(b=>b.sourceId==='npc:root/item:damage'));
assert.ok(reviewedCatalogs.bindings.some(b=>b.sourceId==='npc:root/item:save'));
assert.ok(reviewedCatalogs.bindings.some(b=>b.sourceId==='feats:formula'));
assert.ok(reviewedCatalogs.bindings.some(b=>b.sourceId==='equipment:activation'));
assert.ok(reviewedCatalogs.bindings.some(b=>b.sourceId==='spells:save'&&b.route.endsWith(':rank:2')));
