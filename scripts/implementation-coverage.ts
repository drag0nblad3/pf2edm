import {ARCHIVE_ANCESTRIES,ARCHIVE_HERITAGES} from '../src/data/characterBuilder/ancestryArchive';
/** Implementation discovery is independent of whole-entry RAW review and test passes.
 * All route keys describe scoped production contributions, not reviewed clause counts.
 * Never use this diagnostic to authorize gameplay or promote campaign automation. */
import type {Row} from './player-automation-summary';
import {characterImplementationBindings} from './implementation-character-bindings';
import {combatImplementationBindings} from './implementation-combat-bindings';
import {normalizeRulesName} from '../src/lib/pf2eRulesCompendium';
import {actionRequirements,authoredSkillSources,authoredExistingSkillSources} from '../src/lib/rules/exploration/authoredSkillActions';
import {skillOutcomeRuleBindings} from '../src/lib/rules/exploration/skillOutcomeRules';
import {skillActionRuleBindings,movementAllowanceRules,outcomeMovementRules,combatSkillSubstitutions,freeSkillActions} from '../src/lib/rules/combat/skillActionContributions';
import {skillActivityTimeBindings,rankedSkillActivityTimeBindings,explorationTimeSources} from '../src/lib/campaigns/explorationTime';
import {repairTimeBinding,repairSourceBindings} from '../src/lib/rules/exploration/repairFeats';
import {assuranceResult,medicineSourceBindings,medicineFeatNames} from '../src/lib/rules/exploration/medicineFeats';
import {skillTrainingFeatNames,fixedAdditionalLoreGrants} from '../src/lib/rules/exploration/skillTrainingFeats';
import {trainedActionPermissionSources} from '../src/lib/rules/exploration/skillActionAccess';
import {getBasicCombatRegistry} from '../src/lib/rules/integration/basicCombatRegistry';
import type {ActionDefinition} from '../src/lib/rules/core/contracts';
import {readRuntimeCatalogBindings,readDniSourceIds,isExcludedBinding} from './implementation-runtime-catalogs.mjs';

export type BindingStage='catalogued'|'code-linked'|'integrated';
export type ImplementationBinding={sourceId:string;route:string;stage:BindingStage};
const stages:readonly BindingStage[]=['catalogued','code-linked','integrated'];
const stageRank=(s:BindingStage)=>stages.indexOf(s);
const identity=(b:ImplementationBinding)=>JSON.stringify([b.sourceId,b.route]);
export function deduplicateBindings(bindings:readonly ImplementationBinding[]):ImplementationBinding[]{
 const unique=new Map<string,ImplementationBinding>();
 for(const b of bindings){
  if(!b.sourceId||!b.route||stageRank(b.stage)<0)throw Error('Invalid implementation binding');
  const key=identity(b),prior=unique.get(key);
  if(!prior||stageRank(b.stage)>stageRank(prior.stage))unique.set(key,b);
 }
 return [...unique.values()].sort((a,b)=>identity(a).localeCompare(identity(b),'en'));
}

/** Familiar abilities lack archive links in the current playable census; use
 * its existing normalized row identity, never a fabricated Foundry ID. */
export function implementationRowIdentity(row:Row){return row.archiveSource?.id??(row.kind==='familiar'?'familiar:'+normalizeRulesName(row.name):'');}

export function summarizeImplementation(rows:readonly Row[],input:readonly ImplementationBinding[]){
 const bindings=deduplicateBindings(input);
 const bySource=new Map<string,ImplementationBinding[]>();
 for(const b of bindings){const found=bySource.get(b.sourceId)??[];found.push(b);bySource.set(b.sourceId,found);}
 const groups=new Map<string,{group:string;total:number;integrated:number;codeLinked:number;catalogued:number;undiscovered:number;wholeReviewed:number;previouslyCredited:number;anyEvidence:number;newlyDiscovered:number;bindings:number}>();
 for(const row of rows){
  const archived=row.kind==='archive',section=archived?'Archive':'Playable';
  const labels=[...new Set([section+' / All',section+' / '+row.category,section+' / '+row.category+' / level '+(row.level??'unlevelled'),...row.groups.map(g=>section+' / '+row.category+' / group '+g)])];
  const sourceBindings=bySource.get(implementationRowIdentity(row))??[];
  const stage=sourceBindings.reduce<BindingStage|undefined>((best,b)=>!best||stageRank(b.stage)>stageRank(best)?b.stage:best,undefined);
  for(const group of labels){
   const g=groups.get(group)??{group,total:0,integrated:0,codeLinked:0,catalogued:0,undiscovered:0,wholeReviewed:0,previouslyCredited:0,anyEvidence:0,newlyDiscovered:0,bindings:0};
   g.total++;g.bindings+=sourceBindings.length;
   if(row.status==='engine'||row.status==='legacy')g.wholeReviewed++;
   const prior=['engine','legacy','partial'].includes(row.status);
   if(prior)g.previouslyCredited++;
   if(prior||stage)g.anyEvidence++;
   if(!prior&&stage)g.newlyDiscovered++;
   if(stage==='integrated')g.integrated++;else if(stage==='code-linked')g.codeLinked++;else if(stage==='catalogued')g.catalogued++;else g.undiscovered++;
   groups.set(group,g);
  }
 }
 return {bindings,groups:[...groups.values()].sort((a,b)=>a.group.localeCompare(b.group,'en',{numeric:true}))};
}

/** The same data declarations are consumed by ordinary actions. No feat-name
 * allowlist or per-entry review is needed to count an added table row. */
export function skillTableBindings():ImplementationBinding[]{
 const out:ImplementationBinding[]=[];
 const add=(sourceId:string|undefined,route:string)=>{if(sourceId)out.push({sourceId,route,stage:'integrated'});};
 for(const [action,r] of Object.entries(actionRequirements)){
  add(r.requiresSource,'exploration:'+action+':permission');
  add(r.loreSubstitution?.source,'exploration:'+action+':lore-substitution');
  if(r.loreSubstitution?.bonusRankSkill)add(r.loreSubstitution.source,'exploration:'+action+':lore-bonus');
  for(const s of r.substitutions??[])add(s.source,'exploration:'+action+':statistic-substitution:'+s.skill);
 }
 for(const r of skillOutcomeRuleBindings){
  if(r.degreeAdjustments?.length)add(r.source,'skill:'+r.action+':degree-adjustment');
  if(r.extraCriticalFacts)add(r.source,'skill:'+r.action+':critical-facts');
 }
 for(const r of skillActionRuleBindings)for(const action of r.actions){
  if(r.circumstance!==undefined)add(r.source,'combat:'+action+':modifier');
  if(r.ignoreLanguagePenalty)add(r.source,'combat:'+action+':language-penalty');
  if(r.condition)add(r.source,'combat:'+action+':condition');
 }
 for(const r of movementAllowanceRules)add(r.source,'combat:'+r.action+':movement-budget');
 for(const r of outcomeMovementRules)add(r.source,'combat:'+r.action+':outcome-movement');
 for(const r of combatSkillSubstitutions)add(r.source,'combat:'+r.action+':statistic-substitution');
 for(const r of freeSkillActions)add(r.source,'combat:'+r.action+':free-action');
 for(const r of skillActivityTimeBindings)add(r.source,'exploration:'+r.action+':duration');
 for(const r of rankedSkillActivityTimeBindings)for(const action of r.actions)add(r.source,'exploration:'+action+':duration');
 add(repairTimeBinding.source,'skill:repair:duration');
 for(const source of trainedActionPermissionSources)add(source,'skill:trained-action-permission');
 for(const grant of fixedAdditionalLoreGrants)for(const lore of grant.lores)add(grant.sourceId,'acquisition:additional-lore:'+lore);
 return deduplicateBindings(out);
}

/** Scoped code-linked routes use constants consumed by production checks.
 * This is deliberately separate from table-driven integrated slices. */
export function directSkillBindings(resolveName:(name:string)=>string|undefined):ImplementationBinding[]{
 const out:ImplementationBinding[]=[];
 const add=(sourceId:string|undefined,route:string)=>{if(sourceId)out.push({sourceId,route,stage:'code-linked'});};
 for(const [family,entries] of Object.entries({authoredSkillSources,authoredExistingSkillSources,medicineSourceBindings,repairSourceBindings,explorationTimeSources}))
  for(const [route,sourceId] of Object.entries(entries))add(sourceId,'source-gate:'+family+':'+route);
 for(const [family,entries] of Object.entries({medicineFeatNames,skillTrainingFeatNames}))
  for(const [route,name] of Object.entries(entries))add(resolveName(name),'name-gate:'+family+':'+route);
 return deduplicateBindings(out);
}

/** A registered action is an implementation binding, not proof of successful
 * admission/settlement for all targets. Only published IDs or unambiguous
 * legacy feat names qualify. Manual definitions are not implementation. */
export function registeredActionBindings(definitions:readonly ActionDefinition[],resolveName:(name:string)=>string|undefined):ImplementationBinding[]{
 const out:ImplementationBinding[]=[];
 for(const d of definitions){
  if(d.automation==='manual'||!d.effects.length)continue;
  const exact=/^(feats|class-features|ancestry-features|heritages|spells|equipment|actions|hazards):[A-Za-z0-9]+$/.test(d.source.id)||/^[a-z0-9-]+:[A-Za-z0-9]+\/item:[A-Za-z0-9]+$/.test(d.source.id);
  const id=exact?d.source.id:d.source.kind==='feat'&&d.source.id.startsWith('feat:')?resolveName(d.source.name):undefined;
  if(!id)continue;
  out.push({sourceId:id,route:'action:'+d.id,stage:'code-linked'});
  for(const e of d.effects)out.push({sourceId:id,route:'action:'+d.id+':effect:'+e.type,stage:'code-linked'});
 }
 return deduplicateBindings(out);
}


/** Planning only: exact source IDs and distinct feat options at each printed
 * feat tier, not acquisition count, catalog presence or character-specific
 * legal eligibility. Whole review remains independent of scoped evidence. */
export function summarizeAncestryChoiceDepth(rows:readonly Row[],bindings:readonly ImplementationBinding[],groups:readonly string[],levels:readonly number[]=[1,5]){
 const key=(name:string)=>normalizeRulesName(name).replace(/[-_]+/g,' ');
 const implemented=new Set(bindings.filter(b=>b.stage!=='catalogued').map(b=>b.sourceId));
 const goal=3;
 return [...new Set(groups)].flatMap(group=>levels.map(level=>{
  const eligible=rows.filter(r=>r.kind==='feat'&&r.category==='ancestry'&&r.level===level&&r.groups.some(g=>key(g)===key(group)));
  const exact=new Map(eligible.flatMap(r=>r.archiveSource?[[r.archiveSource.id,r] as const]:[]));
  const options=[...exact.values()];
  const whole=options.filter(r=>r.status==='engine'||r.status==='legacy');
  const scoped=options.filter(r=>whole.includes(r)||r.status==='partial'||implemented.has(r.archiveSource!.id));
  return {group,level,goal,total:options.length,unlinked:eligible.filter(r=>!r.archiveSource).length,
   wholeReviewed:whole.length,scopedOptions:scoped.length,
   sourceShortfall:Math.max(0,goal-options.length),
   remainingWhole:Math.max(0,goal-whole.length),remainingScoped:Math.max(0,goal-scoped.length),
   candidates:options.filter(r=>!whole.includes(r)).map(r=>({sourceId:r.archiveSource!.id,name:r.name,scoped:scoped.includes(r)})).sort((a,b)=>a.name.localeCompare(b.name,'en'))};
 })).sort((a,b)=>a.level-b.level||b.remainingScoped-a.remainingScoped||a.group.localeCompare(b.group,'en'));
}

export function buildImplementationCoverage(rows:readonly Row[],read:(path:string)=>string){
 const names=new Map<string,Set<string>>();
 for(const r of rows)if(r.kind==='feat'&&r.archiveSource){
  const k=r.name.trim().toLowerCase(),ids=names.get(k)??new Set<string>();ids.add(r.archiveSource.id);names.set(k,ids);
 }
 const resolveName=(name:string)=>{const ids=names.get(name.trim().toLowerCase());return ids?.size===1?[...ids][0]:undefined;};
 const bindings=skillTableBindings();
 bindings.push(...directSkillBindings(resolveName),...registeredActionBindings(getBasicCombatRegistry().actionDefinitions(),resolveName),...characterImplementationBindings(rows),...combatImplementationBindings(rows));
 // This name-based legacy helper accepts parameterized Assurance. Measure an
 // actual result rather than inferring mechanics from the feat name.
 const assurance=resolveName('Assurance');
 if(assurance&&assuranceResult({feats:[{name:'Assurance',extra:'medicine'}]},'medicine',1,2)===13&&
    assuranceResult({feats:[]},'medicine',1,2)===undefined)
  bindings.push({sourceId:assurance,route:'skill:assurance:fixed-check',stage:'code-linked'});
 const {bindings:catalogBindings,runtimeCatalogs}=readRuntimeCatalogBindings(read);
 bindings.push(...catalogBindings);
 const concepts=JSON.parse(read('src/lib/rules/diagnostics/mechanicalConcepts.json')) as {stage:string}[];
 const primitiveStages=Object.fromEntries(['defined','implemented','integrated','exclusive','verified'].map(stage=>[stage,concepts.filter(c=>c.stage===stage).length]));
 const excluded=readDniSourceIds(read);
 const eligibleRows=rows.filter(r=>!r.archiveSource||!isExcludedBinding(r.archiveSource.id,excluded));
 const eligibleBindings=bindings.filter(b=>!isExcludedBinding(b.sourceId,excluded));
 const dni={excludedSourceIds:excluded.size,excludedRows:rows.length-eligibleRows.length,excludedBindings:deduplicateBindings(bindings.filter(b=>isExcludedBinding(b.sourceId,excluded))).length};
 const ancestryChoiceDepth=summarizeAncestryChoiceDepth(eligibleRows,eligibleBindings,[...ARCHIVE_ANCESTRIES.map(a=>a.name),...ARCHIVE_HERITAGES.filter(h=>h.ancestry===null).map(h=>h.name)]);
 return {...summarizeImplementation(eligibleRows,eligibleBindings),runtimeCatalogs,primitiveStages,dni,ancestryChoiceDepth,
  note:'Scoped source/route bindings, not complete mechanical clauses or verification. Catalog membership is not runtime execution. Undiscovered is not unimplemented.'};
}
