import type {CharacterSheet,Combatant} from '../../../types/pf2e';
import {acquiredClassFeat,type ClassFeatActor} from '../../playerClassFeatOwnership';
import {championAuraActive} from '../progression/champion';
import {DOMAIN_ADVANCED_SPELLS,DOMAIN_INITIAL_SPELLS} from '../progression/domainSpells';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';
import {creatureDistanceFt} from './gridGeometry';

/** Champion oath feats (level 2). Two are sworn each day against a kind of
 * creature; two are invoked against a creature the champion sees harm an ally. */
export const OATH_OF_THE_DEFENDER={feat:'Oath of the Defender',sourceId:'feats:imBsp1Tg7KMut4Lf'} as const;
export const OATH_OF_THE_SLAYER={feat:'Oath of the Slayer',sourceId:'feats:vUBMjoOiZiMzdc18'} as const;
export const DAILY_OATHS=[OATH_OF_THE_DEFENDER,OATH_OF_THE_SLAYER] as const;
const OATH_KINDS=['aberration','celestial','dragon','fiend','undead'] as const;
type DailyOath=typeof DAILY_OATHS[number];
const ownsOath=(actor:ClassFeatActor,oath:{feat:string})=>acquiredClassFeat(actor,'champion',oath.feat.toLowerCase(),2);
/** A holy champion cannot swear against celestials, nor an unholy one against fiends. */
export const oathKinds=(sanctification:CharacterSheet['sanctification'])=>OATH_KINDS.filter(kind=>
 !(kind==='celestial'&&sanctification==='Holy')&&!(kind==='fiend'&&sanctification==='Unholy'));
const isKind=(creature:Pick<Combatant,'traits'>,kind:string|undefined)=>!!kind&&(creature.traits??[]).some(t=>t.toLowerCase()===kind);
/** Whether this champion swore today's oath against that creature's kind. */
export function swornAgainst(champion:Combatant,oath:DailyOath,creature:Pick<Combatant,'traits'>):boolean{
 return ownsOath(champion,oath)&&isKind(creature,champion.daily?.ancestryPreparationChoices?.[oath.sourceId]);
}

/** Oath of the Defender: allies in the aura, not the champion, resist damage dealt by the sworn kind. */
export function oathOfTheDefenderResistance(state:readonly Combatant[],ally:Combatant,source:Combatant|undefined):number{
 if(!source||ally.side==='enemy'||source.id===ally.id)return 0;
 return Math.max(0,...state.filter(c=>c.id!==ally.id&&c.side===ally.side&&championAuraActive(c)&&swornAgainst(c,OATH_OF_THE_DEFENDER,source)&&creatureDistanceFt(c,ally)<=15)
  .map(c=>c.level>=17?5:c.level>=12?4:c.level>=7?3:2));
}
/** What the same oath adds to the resistance of a champion's reaction the sworn kind triggers. */
export const oathReactionResistance=(champion:Combatant,trigger:Pick<Combatant,'traits'>):number=>swornAgainst(champion,OATH_OF_THE_DEFENDER,trigger)?5:0;

const provoked=(champion:Combatant,targetId:string)=>({ownerId:champion.id,targetId,sourceId:OATH_OF_THE_SLAYER.sourceId,option:'oath-provoked'});
/** Oath of the Slayer: the sworn kind triggering the champion's reaction doubles the damage through the champion's next turn. */
export function recordOathReaction(champion:Combatant,trigger:Combatant,ownTurn:boolean):Combatant{
 return swornAgainst(champion,OATH_OF_THE_SLAYER,trigger)?{...champion,sourceScopedEffects:refreshScopedEffect(champion.sourceScopedEffects??[],provoked(champion,trigger.id),
  {kind:'turns',actorId:champion.id,boundary:'end',remaining:ownTurn?2:1})}:champion;
}
/** Spirit damage the oath adds to a Strike against the sworn kind. */
export function oathOfTheSlayerDamage(champion:Combatant,target:Combatant):number{
 if(!swornAgainst(champion,OATH_OF_THE_SLAYER,target))return 0;
 return (champion.level>=14?3:champion.level>=7?2:1)*(hasScopedEffect(champion.sourceScopedEffects??[],provoked(champion,target.id))?2:1);
}
const LAY_ON_HANDS='spells:zNN9212H2FGfM7VS',SHIELDS_OF_THE_SPIRIT='spells:ZL97DcoJ8us6EwAF';
const devotionSpells=new Set([LAY_ON_HANDS,'spells:jFmWSIpJGGebim6y',SHIELDS_OF_THE_SPIRIT,
 ...[DOMAIN_INITIAL_SPELLS,DOMAIN_ADVANCED_SPELLS].flatMap(table=>Object.values(table).map(s=>s.sourceId))]);
/** The same damage, when a damaging devotion spell deals it. */
export const oathOfTheSlayerSpellDamage=(champion:Combatant|undefined,target:Combatant,spellSourceId:string|undefined):number=>
 champion&&spellSourceId&&devotionSpells.has(spellSourceId)?oathOfTheSlayerDamage(champion,target):0;

/** Oaths invoked in play. Lay on Hands can harm the creature as if it were
 * undead, as spirit damage. Vengeful Oath also makes that casting holy. */
const VENGEANCE_OATHS=[
 {feat:'Oath of the Avenger',sourceId:'feats:483yvMrNZFV3fiSo',adds:['spirit'],drops:['vitality']},
 {feat:'Vengeful Oath',sourceId:'feats:Fs9ZMHZNCBo7B5Zc',adds:['spirit','holy'],drops:['vitality']},
] as const;
const invoked=(champion:Combatant,sourceId:string,targetId:string)=>({ownerId:champion.id,targetId,sourceId,option:'oath-invoked'});
/** Every champion who sees an enemy harm someone else on their side invokes the oath: it costs nothing and lasts until the fight ends. */
export function invokeVengeanceOaths(state:Combatant[],harmed:Combatant,source:Combatant|undefined):Combatant[]{
 if(!source||source.side!=='enemy'||harmed.side==='enemy')return state;
 return state.map(c=>{
  if(c.id===harmed.id||c.side==='enemy'||c.defeated||c.currentHp<=0||c.conditions.some(k=>k.name==='Unconscious'||k.name==='Blinded'))return c;
  const oaths=VENGEANCE_OATHS.filter(o=>ownsOath(c,o)&&!hasScopedEffect(c.sourceScopedEffects??[],invoked(c,o.sourceId,source.id)));
  return oaths.length?{...c,sourceScopedEffects:oaths.reduce((effects,o)=>refreshScopedEffect(effects,invoked(c,o.sourceId,source.id),{kind:'until-removed'}),c.sourceScopedEffects??[])}:c;
 });
}
/** The oath that lets this champion's Lay on Hands harm the creature. */
export function vengeanceOath(champion:Combatant|undefined,targetId:string|undefined,spellSourceId:string|undefined){
 if(!champion||!targetId||spellSourceId!==LAY_ON_HANDS)return;
 return VENGEANCE_OATHS.find(o=>ownsOath(champion,o)&&hasScopedEffect(champion.sourceScopedEffects??[],invoked(champion,o.sourceId,targetId)));
}
