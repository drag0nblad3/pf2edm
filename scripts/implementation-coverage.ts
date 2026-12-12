/** Implementation discovery is independent of whole-entry RAW review and test passes.
 * All route keys describe scoped production contributions, not reviewed clause counts.
 * Never use this diagnostic to authorize gameplay or promote campaign automation. */
import * as ts from 'typescript';
import type {Row} from './player-automation-summary';
import {actionRequirements} from '../src/lib/rules/exploration/authoredSkillActions';
import {skillOutcomeRuleBindings} from '../src/lib/rules/exploration/skillOutcomeRules';
import {skillActionRuleBindings,movementAllowanceRules,outcomeMovementRules,combatSkillSubstitutions,freeSkillActions} from '../src/lib/rules/combat/skillActionContributions';
import {skillActivityTimeBindings,rankedSkillActivityTimeBindings} from '../src/lib/campaigns/explorationTime';
import {repairTimeBinding} from '../src/lib/rules/exploration/repairFeats';
import {assuranceResult} from '../src/lib/rules/exploration/medicineFeats';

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

export function summarizeImplementation(rows:readonly Row[],input:readonly ImplementationBinding[]){
 const bindings=deduplicateBindings(input);
 const bySource=new Map<string,ImplementationBinding[]>();
 for(const b of bindings){const found=bySource.get(b.sourceId)??[];found.push(b);bySource.set(b.sourceId,found);}
 const groups=new Map<string,{group:string;total:number;integrated:number;codeLinked:number;catalogued:number;undiscovered:number;wholeReviewed:number;bindings:number}>();
 for(const row of rows){
  const archived=row.kind==='archive',section=archived?'Archive':'Playable';
  const labels=[section+' / All',section+' / '+row.category,section+' / '+row.category+' / level '+(row.level??'unlevelled')];
  const sourceBindings=bySource.get(row.archiveSource?.id??'')??[];
  const stage=sourceBindings.reduce<BindingStage|undefined>((best,b)=>!best||stageRank(b.stage)>stageRank(best)?b.stage:best,undefined);
  for(const group of labels){
   const g=groups.get(group)??{group,total:0,integrated:0,codeLinked:0,catalogued:0,undiscovered:0,wholeReviewed:0,bindings:0};
   g.total++;g.bindings+=sourceBindings.length;
   if(row.status==='engine'||row.status==='legacy')g.wholeReviewed++;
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
 return deduplicateBindings(out);
}

/** Discover existing non-table source gates in a bounded set of actual
 * rules modules. AST calls, not text mentions, comments, imports or tests.
 * A gate alone is code-linked, never integrated or a whole-rule pass. */
export function discoverSkillGates(path:string,source:string,resolveName:(name:string)=>string|undefined):ImplementationBinding[]{
 const ast=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true);
 const constants=new Map<string,string>();
 for(const stmt of ast.statements)if(ts.isVariableStatement(stmt)&&(stmt.declarationList.flags&ts.NodeFlags.Const))
  for(const d of stmt.declarationList.declarations)if(ts.isIdentifier(d.name)&&d.initializer&&ts.isStringLiteralLike(d.initializer))constants.set(d.name.text,d.initializer.text);
 const out:ImplementationBinding[]=[];
 const visit=(node:ts.Node,owner:string|undefined)=>{
  const fn=ts.isFunctionDeclaration(node)&&node.name?node.name.text:owner;
  if(fn&&ts.isCallExpression(node)&&ts.isIdentifier(node.expression)){
   const call=node.expression.text;
   const arg=node.arguments[call==='lookupCompendiumFeat'?0:1];
   const value=arg&&(ts.isStringLiteralLike(arg)?arg.text:ts.isIdentifier(arg)?constants.get(arg.text):undefined);
   const id=call==='ownsActionSource'&&value?.startsWith('feats:')?value:
    call==='ownsMedicineFeat'&&value?resolveName(value):
    call==='lookupCompendiumFeat'&&fn==='builderAdditionalLores'&&value?resolveName(value):undefined;
   if(id)out.push({sourceId:id,route:'source-gate:'+path+':'+fn,stage:'code-linked'});
  }
  ts.forEachChild(node,n=>visit(n,fn));
 };
 visit(ast,undefined);
 return deduplicateBindings(out);
}

const gatePaths=[
 'src/lib/rules/exploration/authoredSkillActions.ts','src/lib/rules/exploration/medicineFeats.ts',
 'src/lib/rules/exploration/repairFeats.ts','src/lib/rules/exploration/skillTrainingFeats.ts',
 'src/lib/campaigns/explorationTime.ts',
];
const catalogs=['primitive-spell-actions','runtime-worn-item-rules','runtime-worn-save-rules','runtime-creature-action-rules',
 'runtime-monster-save-abilities','runtime-monster-save-rules','runtime-monster-maneuvers','runtime-monster-physical-modes',
 'runtime-monster-reload','runtime-monster-standalone-thrown','runtime-feat-rules','runtime-check-feat-rules',
 'runtime-contextual-feat-rules','runtime-resistance-feat-rules','runtime-strike-feat-rules','runtime-strike-rider-rules',
 'runtime-owned-statistic-rules','runtime-spell-save-rules'];
type CatalogRecord={id?:string;sourceId?:string;profiles?:Record<string,unknown>};
export function buildImplementationCoverage(rows:readonly Row[],read:(path:string)=>string){
 const names=new Map<string,Set<string>>();
 for(const r of rows)if(r.kind==='feat'&&r.archiveSource){
  const k=r.name.trim().toLowerCase(),ids=names.get(k)??new Set<string>();ids.add(r.archiveSource.id);names.set(k,ids);
 }
 const resolveName=(name:string)=>{const ids=names.get(name.trim().toLowerCase());return ids?.size===1?[...ids][0]:undefined;};
 const bindings=skillTableBindings();
 for(const path of gatePaths)bindings.push(...discoverSkillGates(path,read(path),resolveName));
 // This name-based legacy helper accepts parameterized Assurance. Measure an
 // actual result rather than inferring mechanics from the feat name.
 const assurance=resolveName('Assurance');
 if(assurance&&assuranceResult({feats:[{name:'Assurance',extra:'medicine'}]},'medicine',1,2)===13&&
    assuranceResult({feats:[]},'medicine',1,2)===undefined)
  bindings.push({sourceId:assurance,route:'skill:assurance:fixed-check',stage:'code-linked'});
 const runtimeCatalogs=catalogs.map(name=>{
  const path='src/data/compendium/'+name+'.json';
  const raw=JSON.parse(read(path)) as {records?:CatalogRecord[]};
  const records=raw.records??[];
  const ids=new Set<string>();
  let profiles=0;
  for(const r of records){
   const id=r.sourceId??r.id;
   if(typeof id!=='string'||!id.includes(':'))continue;
   ids.add(id);profiles+=Object.keys(r.profiles??{}).length;
   bindings.push({sourceId:id,route:'catalog:'+name,stage:'catalogued'});
  }
  return {name,records:records.length,sourceIds:ids.size,rankProfiles:profiles};
 });
 return {...summarizeImplementation(rows,bindings),runtimeCatalogs,
  note:'Scoped source/route bindings, not complete mechanical clauses or verification. Catalog membership is not runtime execution. Undiscovered is not unimplemented.'};
}
