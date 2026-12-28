import {strikeProgramEntries} from '../imports/compiledEntries';
import {hasCondition,unseenStateFor} from './conditionState';
import {checkCreatureLine} from './visibility';
import type {Combatant,GridTile} from '../../../types/pf2e';

/** Kept with the other per-turn notes: dealt damage to an enemy with a Strike or spell this turn, and to whom. */
const DEALT_DAMAGE='turn:dealt-damage';
const to=(id:string)=>DEALT_DAMAGE+':'+id;
/** Whether they hurt an enemy this turn, or this very creature. */
export const dealtDamageThisTurn=(a:Pick<Combatant,'turnSourceUses'>,targetId?:string):boolean=>a.turnSourceUses?.includes(targetId===undefined?DEALT_DAMAGE:to(targetId))===true;
/** Notes on the creature whose turn it is whom its Strike or spell damaged. */
export function noteDealtDamage(state:Combatant[],sourceId:string,target:Combatant,turnOwnerId:string|undefined):Combatant[]{
 if(sourceId!==turnOwnerId||sourceId===target.id)return state;
 return state.map(c=>{
  if(c.id!==sourceId)return c;
  const uses=c.turnSourceUses??[],notes=[...((c.side==='enemy')===(target.side==='enemy')?[]:[DEALT_DAMAGE]),to(target.id)].filter(n=>!uses.includes(n));
  return notes.length?{...c,turnSourceUses:[...uses,...notes]}:c;
 });
}
/** Feats whose Strike answers an enemy seen hurting an ally. */
const witnesses=strikeProgramEntries.filter(e=>(e.actions[0].effects[0].data.requires as string[]|undefined)?.includes('saw-it-harm-an-ally')).map(e=>({id:e.sourceId,name:e.actions[0].source.name.toLowerCase()}));
/** Notes on every such feat's owner that sees it which enemy's Strike or spell hurt an ally of theirs, until their own turn ends. */
export function noteWitnessedHarm(state:Combatant[],source:Combatant,target:Combatant,tiles?:Map<string,GridTile>):Combatant[]{
 return state.map(c=>c.id!==target.id&&c.side===target.side&&c.side!==source.side&&!c.defeated&&!c.witnessedHarmBy?.includes(source.id)&&c.feats?.some(f=>witnesses.some(w=>f.publishedFeatSourceId?f.publishedFeatSourceId===w.id:f.name.toLowerCase()===w.name))&&
  !hasCondition(c,'Blinded')&&!hasCondition(c,'Unconscious')&&unseenStateFor(source,c)===null&&!(tiles&&checkCreatureLine(c,source,tiles).blocked)?{...c,witnessedHarmBy:[...c.witnessedHarmBy??[],source.id]}:c);
}
