/** Narrow, explicit heritage effects; metadata is not a general Foundry interpreter. */
import type { Combatant, DegreeOfSuccess, GridTile } from '../types/pf2e';
import { ancestryKey } from './ancestryRules';
import { sourceAncestry, sourceHeritage } from './ancestrySource';
import { hasAncestryFeat } from './ancestryFeats';
import { calculateFallingDamage } from './pf2eRules';

type TerrainFeature=NonNullable<GridTile['terrainFeatures']>[number];
/** Compatibility for a small set of verified labels in the bundled campaign maps.
 * An explicit feature list always wins; custom/imported terrain never gets guessed from substrings.
 */
const stoneLabels=new Set(['Collapsed Rubble','Mossy Siege Rubble','Fallen Masonry','Quake Rubble','Collapsed Courtyard Rubble','Collapsed Masonry Rubble']);
export function ancestryTerrainFeatures(tile:GridTile|undefined):readonly TerrainFeature[]{
 if(!tile)return [];
 if(tile.terrainFeatures)return tile.terrainFeatures;
 if(tile.terrain==='difficult'&&stoneLabels.has(tile.label??''))return ['stone','uneven'];
 return [];
}
export function ancestryIgnoresTerrain(actor:Pick<Combatant,'heritage'|'feats'>,tile:GridTile|undefined){
 if(tile?.terrain!=='difficult')return false;
 const tags=ancestryTerrainFeatures(tile);
 if(ancestryKey(actor.heritage??'')==='wildwood halfling'&&(tags.includes('plants')||tags.includes('fungi')))return true;
 return hasAncestryFeat(actor.feats,'Rock Runner')&&(tags.includes('stone')||(tags.includes('earth')&&tags.includes('uneven')));
}
export function woodlandForestCover(actor:Pick<Combatant,'heritage'>,tile:GridTile|undefined){
 return ancestryKey(actor.heritage??'')==='woodland elf'&&ancestryTerrainFeatures(tile).includes('forest');
}
export function sizeLarger(candidate:Combatant['size'],actor:Combatant['size']){
 const sizes=['Tiny','Small','Medium','Large','Huge','Gargantuan'];return !!candidate&&!!actor&&sizes.indexOf(candidate)>sizes.indexOf(actor)&&sizes.indexOf(actor)>=0;
}
export function ancestryFallDamage(dropFt:number,heritage?:string,hasCatFall=false,acrobaticsRank=0){
 const h=ancestryKey(heritage??'');
 if(h==='leaf leshy'||dropFt<=5)return 0;
 const damage=calculateFallingDamage(dropFt,hasCatFall,acrobaticsRank);
 return h==='unbreakable goblin'?Math.floor(damage/2):damage;
}
export function ancestryForcedSquares(heritage:string|undefined,squares:number){
 const count=Math.max(0,Math.floor(squares));
 return ancestryKey(heritage??'')==='rock dwarf'&&count>=2?Math.floor(count/2):count;
}
export function ancestryManeuverDCBonus(heritage:string|undefined,action:string){
 return ['rock dwarf','root leshy'].includes(ancestryKey(heritage??''))&&['trip','shove','reposition'].includes(action)?2:0;
}
export function ancestryClimbBonus(heritage?:string){
 return ancestryKey(heritage??'')==='rainfall orc'?2:0;
}
export function ancestryClimbDegree(heritage:string|undefined,degree:DegreeOfSuccess):DegreeOfSuccess{
 return ancestryKey(heritage??'')==='vine leshy'&&degree==='success'?'criticalSuccess':degree;
}
export function hasVoidHealing(ancestry:string,heritage:string){
 return ancestryKey(heritage)==='dhampir'||ancestryKey(ancestry)==='skeleton';
}
export function voidDamageImmune(target:Pick<Combatant,'voidHealing'>,damageType:string){
 return !!target.voidHealing&&['void','negative'].includes(damageType.toLowerCase());
}
/** A source-backed size, not a guess from an ancestry name or portrait. */
export function ancestryCombatSize(ancestry:string):Combatant['size']{
 const size=sourceAncestry(ancestryKey(ancestry))?.system.size;
 return size==='tiny'?'Tiny':size==='sm'?'Small':size==='med'?'Medium':size==='lg'?'Large':undefined;
}
export function ancestryMovement(ancestry:string,heritage:string){
 const result:{landAdjustment:number;swim?:number;climb?:number;fly?:number;burrow?:number}={landAdjustment:0};
 for(const rule of [...(sourceAncestry(ancestry)?.system.rules??[]),...(sourceHeritage(ancestry,heritage)?.system.rules??[])]){
  if(rule.predicate?.length||typeof rule.value!=='number'||!Number.isFinite(rule.value))continue;
  if(rule.key==='BaseSpeed'&&(rule.selector==='swim'||rule.selector==='climb'||rule.selector==='fly'||rule.selector==='burrow')&&rule.value>0)
   result[rule.selector]=Math.max(result[rule.selector]??0,rule.value);
  if(rule.key==='FlatModifier'&&rule.selector==='land-speed')result.landAdjustment+=rule.value;
 }
 return result;
}
export interface AncestrySense {type:string;acuity:'precise'|'imprecise'|'vague';rangeFt:number}
export function ancestrySpecialSenses(ancestry:string,heritage:string):AncestrySense[]{
 const result:AncestrySense[]=[];
 for(const rule of [...(sourceAncestry(ancestry)?.system.rules??[]),...(sourceHeritage(ancestry,heritage)?.system.rules??[])]){
  if(rule.key!=='Sense'||rule.predicate?.length||typeof rule.selector!=='string'||typeof rule.range!=='number'||rule.range<=0)continue;
  const acuity=rule.acuity;
  if(acuity!=='precise'&&acuity!=='imprecise'&&acuity!=='vague')continue;
  result.push({type:rule.selector,acuity,rangeFt:rule.range});
 }
 return result;
}
export function canUseWhisperHearing(observer:Pick<Combatant,'heritage'|'conditions'>,target:Pick<Combatant,'conditions'>){
 return ancestryKey(observer.heritage??'')==='whisper elf'&&!observer.conditions.some(c=>c.name==='Deafened')&&!target.conditions.some(c=>['silenced','silence'].includes(c.name.toLowerCase()));
}
export function ancestryVisibilityDC(observer:Pick<Combatant,'heritage'|'conditions'>,target:Pick<Combatant,'conditions'>,dc:0|5|11):0|3|5|9|11{
 return canUseWhisperHearing(observer,target)?dc===5?3:dc===11?9:0:dc;
}
export function ancestrySeekBonus(observer:Pick<Combatant,'heritage'|'conditions'|'specialSenses'>,target:Pick<Combatant,'conditions'>,distanceFt:number,unseen:'hidden'|'undetected'){
 if(canUseWhisperHearing(observer,target)&&distanceFt<=30)return 2;
 if(ancestryKey(observer.heritage??'')==='sensate gnome'&&unseen==='undetected'&&observer.specialSenses?.some(s=>s.type==='scent'&&distanceFt<=s.rangeFt))return 2;
 return 0;
}
