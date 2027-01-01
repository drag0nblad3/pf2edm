// Exact published NPC weapon -> existing combat dispatcher -> receipt and replay.
 // Diagnostic fixture, not production registration or full creature automation.
import {createReadStream,readFileSync,writeFileSync} from 'node:fs';
import readline from 'node:readline';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs as bestiaryPacks,revision as bestiaryRevision,convert} from './build-pf2e-bestiary.mjs';
import {lookupCreature,instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {footprintWidth,normalizeCreatureSize,creatureDistanceFt} from '../src/lib/rules/combat/gridGeometry';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {bindReviewedFormula} from '../src/lib/rules/integration/reviewedPrimitiveValues';
import {strikeWeaponNativeIssues} from '../src/lib/rules/integration/strikeWeaponCapability';
import {embeddedEntries} from '../src/lib/rules/imports/compiledEntries';
import {isDniMonsterAbility} from '../src/lib/monsterSpells';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Diagnostic placement only: a Tiny creature with zero melee reach must
 * share a target square. Use native reach/footprint projections; never alter
 * the published attacker or extend a weapon's range to pass the fixture. */
export function strikeFixtureTargetPosition(actor:Combatant,weapon:WeaponAttack){
 const shared=!weapon.isRanged&&normalizeCreatureSize(actor.size)==='Tiny'&&meleeReachFt(actor,weapon)===0;
 return {x:actor.x+(shared?0:footprintWidth(actor)),y:actor.y};
}
export function normalizedStrikePackets(s:any){
 if(!s||!Array.isArray(s.packets)||!s.packets.length||s.packets.some((p:any)=>p.status!=='literal-candidate'||!bindReviewedFormula(p.formula)||typeof p.type!=='string'))return;
 return s.packets.map((p:any)=>({formula:p.formula,type:p.type,category:p.category??null}));
}
export function exactStrikeWeapon(row:any,weapons:readonly WeaponAttack[]){
 const prefix=row.parentId+'/item:';
 if(!row.id.startsWith(prefix)||row.id.slice(prefix.length).includes('/'))return;
 const id=row.id.slice(prefix.length),packet=normalizedStrikePackets(row.strikeSource);
 if(!packet)return;
 const matches=weapons.filter(w=>w.id===id&&w.name===row.name&&w.attackBonus===row.strikeSource.attack.bonus&&same(w.damageComponents?.map(p=>({formula:p.formula,type:p.type,category:p.category??null})),packet));
 return matches.length===1?matches[0]:undefined;
}
/** Read the ordinary native Strike's own event and change, not save events
 * or a subordinate reaction. Every failed assertion is reported separately. */
export function verifyStrikeReceipt(before:Parameters<typeof dispatchCombatAction>[0],after:Parameters<typeof dispatchCombatAction>[0],request:Parameters<typeof dispatchCombatAction>[1]){
 const failures:string[]=[];
 const initial=before.state.find(c=>c.id===request.actorId),actor=after.state.find(c=>c.id===request.actorId);
 const receipt=after.receipts.find(r=>r.request.id===request.id);
 const attacks=receipt?.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===request.actorId&&e.actionId===request.actionId&&e.transactionId===request.id&&e.targetIds.length===1&&e.targetIds[0]===request.targetIds[0]&&e.data.weaponId===request.choices?.weaponId)??[];
 const checks=receipt?.changes.filter(c=>c.type==='strike.check'&&c.entityId===request.actorId&&c.data.targetId===request.targetIds[0]&&c.data.weaponId===request.choices?.weaponId)??[];
 const debits=receipt?.changes.filter(c=>c.type==='strike.debit'&&c.entityId===request.actorId)??[];
 const pools=receipt?.changes.filter(c=>c.type==='actions.set'&&c.entityId===request.actorId)??[];
 const spends=receipt?.changes.filter(c=>c.type==='action.spent'&&c.entityId===request.actorId)??[];
 const expectedDegree=attacks[0]?.data.degree;
 if(!initial||!actor)failures.push('actor-identity');
 if(!initial||!actor||actor.actionsRemaining!==initial.actionsRemaining-1)failures.push('action-payment');
 if(!initial||!actor||actor.attacksThisTurn!==initial.attacksThisTurn+1)failures.push('map-increment');
 if(!receipt||receipt.status!=='completed'||after.revision!==before.revision+1||receipt.revision!==after.revision||after.receipts.length!==before.receipts.length+1||!same(receipt.request,request))failures.push('receipt-identity');
 // The resolver owns payment separately from the MAP increment; asserting
 // a combined cost=1 strike.debit would itself be a false failure.
 if(!initial||pools.length!==1||pools[0].data.remaining!==initial.actionsRemaining-1||spends.length!==1||spends[0].data.quickened!==false||spends[0].data.tandem!==false)failures.push('payment-receipt');
 if(debits.length!==1||debits[0].data.cost!==0||debits[0].data.map!==1)failures.push('map-receipt');
 if(attacks.length!==1||!['criticalFailure','failure','success','criticalSuccess'].includes(String(expectedDegree)))failures.push('attack-event');
 if(checks.length!==1||checks[0].data.degree!==expectedDegree||checks[0].data.nat!==attacks[0]?.data.natural||checks[0].data.total!==attacks[0]?.data.total)failures.push('attack-change');
 return {failures,observed:{actionsBefore:initial?.actionsRemaining,actionsAfter:actor?.actionsRemaining,mapBefore:initial?.attacksThisTurn,mapAfter:actor?.attacksThisTurn,revisionBefore:before.revision,revisionAfter:after.revision,debits:debits.map(c=>c.data),pools:pools.map(c=>c.data),spends:spends.map(c=>c.data),checks:checks.map(c=>c.data),attackEvents:attacks.map(e=>e.data),eventTypes:receipt?.events.map(e=>e.type)??[]},degree:expectedDegree,damageEvents:receipt?.events.filter(e=>e.type==='damage.after').length??0};
}
export function classifyMissingParent(parentId:string){
 const pack=String(parentId).split(':')[0];
 return {pack,reason:bestiaryPacks.includes(pack)?'selected-pack-parent-missing':'outside-runtime-bestiary-pack-selection'};
}
// Reuse the actual importer and its pinned archive reader for the missing
// parent census. An eligible candidate outside the three supported packs is
// not an authorization to expand the shipped bestiary.
const toImportDocument=(r:any):any=>({_id:r.sourceId,name:r.name,type:r.type,system:r.system,items:r.items?.map(toImportDocument)});
export function classifyArchiveParent(row:any){
 if(!row)return {reason:'archive-parent-missing',candidateStrikes:0};
 if(row.type!=='npc')return {reason:'non-npc-source',candidateStrikes:0};
 if(row.license!=='ORC')return {reason:'outside-current-import-license-policy',candidateStrikes:0};
 const candidate=convert(toImportDocument(row),row.pack);
 if(!candidate)return {reason:'existing-importer-rejects-source',candidateStrikes:0};
 if(!candidate.strikes.length)return {reason:'importer-no-supported-strikes',candidateStrikes:0};
 return {reason:bestiaryPacks.includes(row.pack)?'selected-pack-importable-parent-missing':'outside-pack-importable-candidate',candidateStrikes:candidate.strikes.length};
}
function auditMissingParents(rows:readonly any[]){
 const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const manifest=JSON.parse(readFileSync(join(archive,'manifest.json'),'utf8'));
 if(manifest.revision!==bestiaryRevision)throw Error('Bestiary importer/archive revision mismatch');
 const wanted=new Map<string,Map<string,number>>();
 for(const row of rows.filter(r=>r.stage==='source-identity'&&['selected-pack-parent-missing','outside-runtime-bestiary-pack-selection'].includes(r.reason))){
  const pack=String(row.parentId).split(':')[0],ids=wanted.get(pack)??new Map<string,number>();
  ids.set(row.parentId,(ids.get(row.parentId)??0)+1);wanted.set(pack,ids);
 }
 const details:any[]=[],groups=new Map<string,{pack:string;reason:string;parents:number;strikes:number}>();
 for(const [pack,ids] of wanted){
  // Only one archive pack is resident at once; the existing reader verifies
  // the archive bytes and complete root inventory against its manifest.
  const roots=manifest.packs.some((p:any)=>p.pack===pack)?readSourcePacks(archive,manifest,[pack]):[];
  const byId=new Map(roots.filter((r:any)=>ids.has(r.id)).map((r:any)=>[r.id,r]));
  for(const [id,strikes] of ids){
   const raw=byId.get(id),r=classifyArchiveParent(raw),key=pack+':'+r.reason;
   const g=groups.get(key)??{pack,reason:r.reason,parents:0,strikes:0};
   g.parents++;g.strikes+=strikes;groups.set(key,g);
   details.push({id,pack,license:raw?.license??null,type:raw?.type??null,level:raw?.system?.details?.level?.value??null,strikes,...r});
  }
 }
 return {groups:[...groups.values()].sort((a,b)=>b.strikes-a.strikes||a.pack.localeCompare(b.pack)||a.reason.localeCompare(b.reason)),details};
}
export async function sweepStrikes(input:string,output:string){
 const rows:any[]=[],stages:Record<string,number>={},batches=new Map<string,{count:number,examples:string[]}>();
 const add=(row:any,stage:string,reason?:string,evidence?:unknown)=>{
  stages[stage]=(stages[stage]??0)+1;rows.push({id:row.id,parentId:row.parentId,name:row.name,level:row.priorityLevel,sourceFingerprint:row.sourceFingerprint,stage,reason,evidence});
  if(reason){const key=stage+':'+reason,b=batches.get(key)??{count:0,examples:[]};b.count++;if(b.examples.length<5)b.examples.push(row.id);batches.set(key,b);}
 };
 const missingPacks=new Map<string,{pack:string;reason:string;strikes:number;parents:Set<string>}>();
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Sweep target',attachCompanion:false});
 for await(const line of readline.createInterface({input:createReadStream(input),crlfDelay:Infinity})){
  if(!line.trim())continue;
  const row=JSON.parse(line);if(row.type!=='melee'||!row.strikeSource)continue;
  if(!Number.isSafeInteger(row.priorityLevel)||row.priorityLevel>6){add(row,'outside-priority-scope');continue;}
  if(!normalizedStrikePackets(row.strikeSource)){add(row,'source-packet','unsupported source packet');continue;}
  const creature=lookupCreature(row.parentId);
  if(!creature){
   const {pack,reason}=classifyMissingParent(row.parentId),entry=missingPacks.get(pack)??{pack,reason,strikes:0,parents:new Set<string>()};
   entry.strikes++;entry.parents.add(row.parentId);missingPacks.set(pack,entry);
   add(row,'source-identity',reason,{pack});continue;
  }
  try{
   const enemy=instantiateCreature({compendiumId:creature.id,id:'sweep-attacker',spawnX:1,spawnY:1});
   const w=exactStrikeWeapon(row,enemy.weapons);
   if(!w){add(row,'source-identity','exact weapon id, bonus or packet mismatch');continue;}
   const encounter:CombatEncounterData={id:'strike-sweep:'+row.id,title:'Strike sweep',subtitle:'Diagnostic',description:'Published attacker, fixture defender',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:8,y:1}],ambientLight:'bright',enemies:[enemy]};
   const actors=initializeCombatants([sheet],encounter,[]);
   const a=actors.find(c=>c.sourceEnemyId==='sweep-attacker'),t=actors.find(c=>c.side==='pc');
   if(!a||!t){add(row,'acquisition','missing combatant');continue;}
   const weapon=exactStrikeWeapon(row,a.weapons);
   if(!weapon){add(row,'acquisition','materialized weapon differs from source');continue;}
   // Explicit fixture target: no defensive reactions or special effects; use
   // actual source attacker, unmodified weapon and native geometry.
   const attacker={...a,actionsRemaining:3,attacksThisTurn:0};
   const target={...t,...strikeFixtureTargetPosition(attacker,weapon),reactionAvailable:false};
   const fixture={attackerSize:attacker.size,targetSize:target.size,distanceFt:creatureDistanceFt(attacker,target),meleeReachFt:weapon.isRanged?null:meleeReachFt(attacker,weapon)};
   const state=[attacker,target],snapshot=initialCombatantSnapshot(state);
   const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,nowSeconds:0,turnOwnerId:attacker.id}};
   const request=strikeRequest('strike:'+row.id,attacker.id,target.id,weapon.id);
   const preview=previewBasicAction(snapshot,request,geometry);
   if(preview.route!=='resolver'||!preview.result.allowed){add(row,'route',preview.route==='resolver'?preview.result.issues[0]?.message??'preview rejected':preview.route,{weaponTraits:weapon.traits,attackEffects:weapon.attackEffects??[],isRanged:weapon.isRanged,fixture});continue;}
   const trials=[];let failure:string|undefined;let failureEvidence:unknown;
   for(const natural of [1,10,20]){
    const tx={...request,id:request.id+':'+natural},before=JSON.stringify(snapshot);let draws=0;
    const result=dispatchCombatAction(snapshot,tx,0,geometry,{next:()=>{if(++draws>2000)throw Error('Dice budget exceeded');return (natural-.5)/20;}});
    if(JSON.stringify(snapshot)!==before){failure='source snapshot mutated';break;}
    if(result.route.route!=='resolver'||result.route.result.status!=='completed'){failure=result.route.route==='resolver'?'transaction '+result.route.result.status:result.route.route;break;}
    const verified=verifyStrikeReceipt(snapshot,result.snapshot,tx);
    if(verified.failures.length){failure=verified.failures.join('+');failureEvidence=verified.observed;break;}
    const replay=dispatchCombatAction(result.snapshot,tx,0,geometry,{next:()=>{throw Error('Replay consumed RNG');}});
    if(!same(result.snapshot,replay.snapshot)){failure='replay invariant';break;}
    trials.push({natural,draws,degree:verified.degree,damageEvents:verified.damageEvents});
   }
   if(failure){add(row,'execution',failure,{trials,failureEvidence});continue;}
   // Unreviewed raw rules, sibling riders and prose remain distinct work even
   // when an ordinary Strike transaction completes successfully.
   add(row,'gateway-executed',undefined,{weaponId:weapon.id,trials,fixture,sourceRiders:row.strikeSource.effects??[],structuredRules:row.structuredRuleReview?.length??0});
  }catch(e){add(row,'exception',String(e instanceof Error?e.message:e).replace(/\s+/g,' ').slice(0,180));}
 }
 const sourceAudit=auditMissingParents(rows);
 const riderGroups=new Map<string,{effects:string[];strikes:number;examples:string[]}>();
 for(const row of rows.filter(r=>r.stage==='route'&&r.reason==='On-hit or critical specialization not migrated')){
  const effects=[...new Set(row.evidence?.attackEffects??[])].sort() as string[],key=JSON.stringify(effects),group=riderGroups.get(key)??{effects,strikes:0,examples:[]};
  group.strikes++;if(group.examples.length<5)group.examples.push(row.id);riderGroups.set(key,group);
 }
 const traitGroups=new Map<string,{traits:string[];strikes:number;examples:string[]}>();
 for(const row of rows.filter(r=>r.stage==='route'&&r.reason==='Unsupported weapon trait')){
  const traits=[...new Set(row.evidence?.weaponTraits??[])].sort() as string[],key=JSON.stringify(traits),group=traitGroups.get(key)??{traits,strikes:0,examples:[]};
  group.strikes++;if(group.examples.length<5)group.examples.push(row.id);traitGroups.set(key,group);
 }
 const result={schemaVersion:4,fixturePolicy:'Native footprint adjacency; Tiny zero-reach melee uses legal shared square. Defender remains the original Fighter fixture.',unboundRiderGroups:[...riderGroups.values()].sort((a,b)=>b.strikes-a.strikes),unsupportedTraitGroups:[...traitGroups.values()].sort((a,b)=>b.strikes-a.strikes),sourceAudit,missingParentPacks:[...missingPacks.values()].map(p=>({...p,parents:p.parents.size})).sort((a,b)=>b.strikes-a.strikes||a.pack.localeCompare(b.pack)),scope:'All translated melee rows enumerated; exact published parent/weapon execution attempted for creature level <=6. Fixture ordinary Strike only, no production admission or RAW rider certification.',total:rows.length,stages,batches:[...batches].map(([key,b])=>({key,...b})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key)),rows};
 if(!rows.length)throw Error('No translated Strike sources');
 writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log('STRIKE_GAMEPLAY_SWEEP '+JSON.stringify({...result,sourceAudit:{groups:sourceAudit.groups.slice(0,30),parents:sourceAudit.details.length},rows:undefined,batches:result.batches.slice(0,25)}));
}
/** Every shipped compact root, regardless of level. This deliberately
 * reports static capability and compiled-name evidence, not gameplay
 * certification. Each grouped issue retains the exact source weapon IDs. */
export function catalogStrikeAdmission(output:string){
 const rows=[];
 const groups=new Map<string,{issue:string;mechanism:string;strikes:string[]}>();
 for(const root of searchCreatures({limit:100000})){
  try{
   const e=instantiateCreature({compendiumId:root.id,id:'audit',spawnX:5,spawnY:5});
   const encounter={id:'catalog-audit',title:'Audit',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:32,gridHeight:32,ambientLight:'bright',terrainTiles:[],pcSpawns:[],enemies:[e]} as CombatEncounterData;
   const a=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy');
   if(!a)throw Error('No instantiated combatant');
   const compiled=embeddedEntries.get(root.id)??[];
   const strikes=a.weapons.map(w=>({id:w.id,name:w.name,traits:w.traits,effects:w.attackEffects??[],ranged:w.isRanged,issues:strikeWeaponNativeIssues(a,w,encounter)}));
   for(const w of strikes)for(const issue of w.issues){
    const mechanisms=issue.includes('effect')&&w.effects.length?w.effects:issue==='Unsupported weapon trait'?w.traits:['(other)'];
    for(const mechanism of new Set(mechanisms)){
     const key=JSON.stringify([issue,mechanism]),g=groups.get(key)??{issue,mechanism,strikes:[]};
     g.strikes.push(root.id+'/item:'+w.id);groups.set(key,g);
    }
   }
   rows.push({id:root.id,name:root.name,level:root.level,strikes,abilities:e.abilities.map(v=>({name:v.name,slug:v.ruleSlug,dni:isDniMonsterAbility(root.id,v),compiledNameMatch:compiled.some(e=>e.actions.some(x=>x.source.name===v.name)||e.rules.some(r=>r.source.name===v.name))}))});
  }catch(err){rows.push({id:root.id,name:root.name,level:root.level,error:String(err)});}
 }
 const strikes=rows.flatMap(r=>r.strikes??[]),abilities=rows.flatMap(r=>r.abilities??[]);
 const summary={roots:rows.length,instantiated:rows.filter(r=>!r.error).length,strikes:strikes.length,blockedStrikes:strikes.filter(w=>w.issues.length).length,abilityOccurrences:abilities.length,compiledNameMatches:abilities.filter(a=>a.compiledNameMatch).length,dni:abilities.filter(a=>a.dni).length};
 const result={schemaVersion:1,scope:'Static weapon gates only; grouped co-occurring traits are leads, not proven causes. Compiled name match is not runtime evidence.',summary,groups:[...groups.values()].sort((a,b)=>b.strikes.length-a.strikes.length||a.issue.localeCompare(b.issue)||a.mechanism.localeCompare(b.mechanism)),rows};
 writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log('CATALOG_ADMISSION '+JSON.stringify(summary));
}
if(import.meta.main){const [,,input,output]=process.argv;if(!input||!output)throw Error('Expected content.jsonl output.json or --catalog-admission output.json');if(input==='--catalog-admission')catalogStrikeAdmission(output);else await sweepStrikes(input,output);}
