import {clearDebrisChoices,clearDebrisRequest} from './clearDebris';
import type {Combatant,CombatEncounterData,EnemyAbility} from '../../../types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot} from './basicCombatActions';
import {dockhandSwigRequest,ownsSwig} from './dockhandSwig';
import {chooseHeftCrate,heftCrateRequest,planHeftCrate} from './dockhandHeftCrate';
import {projectBattlefieldTiles,CRATE_TERRAIN_CHANGE} from './battlefieldObjects';
import {buildTileMap,getPf2eDistanceFt,getTileElevationFt,tileKey} from '../combat/gridGeometry';
import {dockhandSwigModifiers} from './combatConditionModifiers';
import {combatConditionOptions} from './combatConditionProjection';
import {resolveEffectiveSave} from '../combat/statistics';
import {npcStockKey} from './npcCombatInventory';
import {monsterAbilityRuleKey} from '../../monsterRules';

const random={next:()=>0.5};
const err=(e:unknown)=>e instanceof Error?e.message:String(e);
const sameAbility=(actor:Combatant,ability:EnemyAbility)=>actor.abilities?.filter(a=>a.name===ability.name&&a.description===ability.description&&a.actions===ability.actions&&a.ruleSlug===ability.ruleSlug).length===1;
const fresh=(actor:Combatant)=>({...actor,actionsRemaining:3,attacksThisTurn:0,conditions:[],abilityResources:undefined,heroPoints:0,reactionAvailable:false});
const geometry=(encounter:CombatEncounterData,actor:Combatant)=>{
 const tileMap=buildTileMap(encounter.terrainTiles??[]);
 return {encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
};

/** Execute the ordinary, carried-stock branch on the exact projected actor.
 * Unattended alcohol remains outside the carried-stock branch. */
function swigIssues(actor:Combatant,encounter:CombatEncounterData):string[]{
 const a=fresh(actor);
 if(!ownsSwig(a))return ['Exact carried Swig source unavailable'];
 const g=geometry(encounter,a);
 try{
  const start=initialCombatantSnapshot([a]);
  const result=dispatchCombatAction(start,dockhandSwigRequest('census-swig',a.id),start.revision,g,random);
  if(result.route.route!=='resolver'||result.route.result.status!=='completed')return ['Ordinary carried Swig did not settle natively'];
  const after=result.snapshot.state.find(c=>c.id===a.id)!;
  const effect=after.conditions.find(c=>c.name==='Dockhand Swig');
  const stock=after.abilityResources?.entries.find(r=>r.key===npcStockKey('whiskey'));
  if(after.actionsRemaining!==1||after.attacksThisTurn!==0||stock?.uses.length!==1||effect?.durationRounds!==10)
   return ['Swig action, carried whiskey debit or duration mismatch'];
  const fear=(c:Combatant)=>resolveEffectiveSave(c,'will',[],['fear']).total;
  const ordinary=(c:Combatant)=>resolveEffectiveSave(c,'will',[],[]).total;
  if(fear(after)-fear(a)!==2||ordinary(after)!==ordinary(a)||!combatConditionOptions(after).includes('self:condition:off-guard')||
    !dockhandSwigModifiers(after,'melee-damage').some(m=>m.type==='item'&&m.value===2))
   return ['Swig ordinary effect not projected into native statistics'];
  return ['Basic carried Swig executed; unattended alcohol pickup remains unsupported; reaction sequence covered by integration regression'];
 }catch(e){return ['Swig native execution: '+err(e)];}
}

/** Use only actual authored crate tiles. A synthetic opponent stands on
 * legal ground to exercise targeting; no new crate or weapon is fabricated. */
function crateIssues(actor:Combatant,encounter:CombatEncounterData):string[]{
 const base=fresh(actor),g=geometry(encounter,base),tiles=g.tileMap;
 const crates=[...tiles.values()].filter(t=>t.objectKind==='crate');
 if(!crates.length)return ['Placement has no authored liftable crate'];
 const legal=(x:number,y:number)=>x>=0&&y>=0&&x<encounter.gridWidth&&y<encounter.gridHeight&&
   getTileElevationFt(x,y,tiles)===0&&!tiles.get(tileKey(x,y))?.objectKind&&
   ['open','difficult'].includes(tiles.get(tileKey(x,y))?.terrain??'open');
 try{
  for(const crate of crates)for(let ay=crate.y-1;ay<=crate.y+1;ay++)for(let ax=crate.x-1;ax<=crate.x+1;ax++){
   if(!legal(ax,ay)||getPf2eDistanceFt(ax,ay,crate.x,crate.y)!==5)continue;
   const a={...base,x:ax,y:ay,zFt:0};
   const geo=geometry(encounter,a);
   for(let y=ay-3;y<=ay+3;y++)for(let x=ax-3;x<=ax+3;x++){
    if(!legal(x,y)||getPf2eDistanceFt(ax,ay,x,y)<10||getPf2eDistanceFt(ax,ay,x,y)>15)continue;
    const t={id:'crate-census-target',name:'Crate probe',side:'pc',size:'Medium',x,y,zFt:0,level:a.level,
     currentHp:100,maxHp:100,tempHp:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],weapons:[],reactionAvailable:false,
     defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:0,reflex:-20,will:0},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
    const state=[a,t],choice=chooseHeftCrate(a,state,encounter,tiles);
    if(!choice)continue;
    const plan=planHeftCrate(a,state,encounter,tiles,choice);
    if(!plan||!plan.targets.some(c=>c.id===t.id)||plan.targets.some(c=>c.id===a.id))continue;
    const start=initialCombatantSnapshot(state);
    const run=dispatchCombatAction(start,heftCrateRequest('census-crate',a.id,choice),start.revision,geo,random);
    if(run.route.route!=='resolver'||run.route.result.status!=='completed')return ['Ordinary authored crate did not settle natively'];
    const receipt=run.snapshot.receipts.at(-1),after=run.snapshot.state.find(c=>c.id===a.id)!,recipient=run.snapshot.state.find(c=>c.id===t.id)!;
    const damage=receipt?.events.find(e=>e.type==='damage.after'&&e.targetIds[0]===t.id);
    const terrain=projectBattlefieldTiles(encounter,run.snapshot.receipts,run.snapshot.state,tiles);
    const expected=2*(8+plan.delta);
    if(after.actionsRemaining!==1||recipient.currentHp!==100-expected||damage?.data.amount!==expected||
      receipt?.changes.filter(c=>c.type===CRATE_TERRAIN_CHANGE).length!==1||
      terrain.get(tileKey(choice.crateX,choice.crateY))?.objectKind||
      !plan.cells.every(k=>terrain.get(k)?.terrain==='difficult'))
     return ['Heft Crate damage, action debit or terrain settlement mismatch'];
    const clearGeo={...geo,tileMap:terrain,strike:{...geo.strike,tileMap:terrain,turnOwnerId:recipient.id}};
    const square=clearDebrisChoices(recipient,run.snapshot.state,clearGeo)[0];
    if(!square)return ['No reachable debris clearing square'];
    const cleared=dispatchCombatAction(run.snapshot,clearDebrisRequest('census-clear-debris',recipient.id,square.x,square.y),run.snapshot.revision,clearGeo,random);
    if(cleared.route.route!=='resolver'||cleared.route.result.status!=='completed'||cleared.snapshot.state.find(c=>c.id===recipient.id)?.actionsRemaining!==recipient.actionsRemaining-1||projectBattlefieldTiles(encounter,cleared.snapshot.receipts,cleared.snapshot.state).get(tileKey(square.x,square.y))?.clearableDebris)return ['Native debris clearing did not settle'];
    return [];
   }
  }
  return ['No legal authored crate and ordinary hostile landing combination'];
 }catch(e){return ['Heft Crate native execution: '+err(e)];}
}

export function dockhandActionGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(actor.side!=='enemy'||!sameAbility(actor,ability))return ['Exact dockhand ability occurrence unavailable'];
 return monsterAbilityRuleKey(ability)==='swig'?swigIssues(actor,encounter):crateIssues(actor,encounter);
}
