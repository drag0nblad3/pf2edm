// Exact published NPC weapon -> existing combat dispatcher -> receipt and replay.
 // Diagnostic fixture, not production registration or full creature automation.
import {createReadStream,writeFileSync} from 'node:fs';
import readline from 'node:readline';
import {lookupCreature,instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {bindReviewedFormula} from '../src/lib/rules/integration/reviewedPrimitiveValues';
import type {CombatEncounterData,WeaponAttack} from '../src/types/pf2e';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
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
export async function sweepStrikes(input:string,output:string){
 const rows:any[]=[],stages:Record<string,number>={},batches=new Map<string,{count:number,examples:string[]}>();
 const add=(row:any,stage:string,reason?:string,evidence?:unknown)=>{
  stages[stage]=(stages[stage]??0)+1;rows.push({id:row.id,parentId:row.parentId,name:row.name,level:row.priorityLevel,sourceFingerprint:row.sourceFingerprint,stage,reason,evidence});
  if(reason){const key=stage+':'+reason,b=batches.get(key)??{count:0,examples:[]};b.count++;if(b.examples.length<5)b.examples.push(row.id);batches.set(key,b);}
 };
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Sweep target',attachCompanion:false});
 for await(const line of readline.createInterface({input:createReadStream(input),crlfDelay:Infinity})){
  if(!line.trim())continue;
  const row=JSON.parse(line);if(row.type!=='melee'||!row.strikeSource)continue;
  if(!Number.isSafeInteger(row.priorityLevel)||row.priorityLevel>6){add(row,'outside-priority-scope');continue;}
  if(!normalizedStrikePackets(row.strikeSource)){add(row,'source-packet','unsupported source packet');continue;}
  const creature=lookupCreature(row.parentId);
  if(!creature){add(row,'source-identity','exact published parent absent');continue;}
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
   const target={...t,x:attacker.x+footprintWidth(attacker),y:attacker.y,reactionAvailable:false};
   const state=[attacker,target],snapshot=initialCombatantSnapshot(state);
   const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id}};
   const request=strikeRequest('strike:'+row.id,attacker.id,target.id,weapon.id);
   const preview=previewBasicAction(snapshot,request,geometry);
   if(preview.route!=='resolver'||!preview.result.allowed){add(row,'route',preview.route==='resolver'?preview.result.issues[0]?.message??'preview rejected':preview.route);continue;}
   const trials=[];let failure:string|undefined;
   for(const natural of [1,10,20]){
    const tx={...request,id:request.id+':'+natural},before=JSON.stringify(snapshot);let draws=0;
    const result=dispatchCombatAction(snapshot,tx,0,geometry,{next:()=>{if(++draws>2000)throw Error('Dice budget exceeded');return (natural-.5)/20;}});
    if(JSON.stringify(snapshot)!==before){failure='source snapshot mutated';break;}
    if(result.route.route!=='resolver'||result.route.result.status!=='completed'){failure=result.route.route==='resolver'?'transaction '+result.route.result.status:result.route.route;break;}
    const actor=result.snapshot.state.find(c=>c.id===attacker.id),receipt=result.snapshot.receipts[0];
    if(!actor||actor.actionsRemaining!==2||actor.attacksThisTurn!==1||!receipt||!receipt.events.some(e=>e.type==='check.degree')){failure='action, MAP or check receipt invariant';break;}
    const replay=dispatchCombatAction(result.snapshot,tx,0,geometry,{next:()=>{throw Error('Replay consumed RNG');}});
    if(!same(result.snapshot,replay.snapshot)){failure='replay invariant';break;}
    trials.push({natural,draws,degree:receipt.events.find(e=>e.type==='check.degree')?.data.degree,damageEvents:receipt.events.filter(e=>e.type==='damage.after').length});
   }
   if(failure){add(row,'execution',failure,{trials});continue;}
   // Unreviewed raw rules, sibling riders and prose remain distinct work even
   // when an ordinary Strike transaction completes successfully.
   add(row,'gateway-executed',undefined,{weaponId:weapon.id,trials,sourceRiders:row.strikeSource.effects??[],structuredRules:row.structuredRuleReview?.length??0});
  }catch(e){add(row,'exception',String(e instanceof Error?e.message:e).replace(/\s+/g,' ').slice(0,180));}
 }
 const result={schemaVersion:1,scope:'All translated melee rows enumerated; exact published parent/weapon execution attempted for creature level <=6. Fixture ordinary Strike only, no production admission or RAW rider certification.',total:rows.length,stages,batches:[...batches].map(([key,b])=>({key,...b})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key)),rows};
 if(!rows.length)throw Error('No translated Strike sources');
 writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log('STRIKE_GAMEPLAY_SWEEP '+JSON.stringify({...result,rows:undefined,batches:result.batches.slice(0,25)}));
}
if(import.meta.main){const [,,input,output]=process.argv;if(!input||!output)throw Error('Expected content.jsonl output.json');await sweepStrikes(input,output);}
