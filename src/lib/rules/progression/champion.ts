import {DOMAIN_INITIAL_SPELLS,DOMAIN_ADVANCED_SPELLS} from './domainSpells';
import {SHIELD_CATALOG} from '../../../data/characterBuilder/equipment';
import {applyCombatConditionGrants} from '../integration/combatConditionGrants';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {validateSpellPoint} from '../integration/spellTargeting';
import type {NumericModifier} from '../resolution/modifiers';
import type { Combatant, ShieldProfile, WeaponAttack, CombatEncounterData, GridTile, ChampionArmamentRune, CharacterSheet } from '../../../types/pf2e';
import { hasScopedEffect,refreshScopedEffect } from '../effects/sourceScopedEffects';
/** Native Champion cause selection. An explicit subclass wins over stale legacy
 * grants; imported labels must identify exactly one cause. No Justice default. */
export const CHAMPION_REACTIONS = {
  justice: 'Retributive Strike',
  redemption: 'Glimpse of Redemption',
  liberation: 'Liberating Step',
  grandeur: 'Flash of Grandeur',
  obedience: 'Iron Command',
  desecration: 'Selfish Shield',
  iniquity: 'Destructive Vengeance',
} as const;
export type ChampionCause = keyof typeof CHAMPION_REACTIONS;
const causes = Object.keys(CHAMPION_REACTIONS) as ChampionCause[];
const normalize = (text: string) => text.trim().toLowerCase().replace(/[’‘]/g, "'");
export function championCauseFromLabel(value: string | undefined): ChampionCause | undefined {
  if (!value) return undefined;
  const text = normalize(value);
  const legacy: Record<string, ChampionCause> = {paladin:'justice', redeemer:'redemption', liberator:'liberation'};
  if (legacy[text]) return legacy[text];
  return causes.find(cause => text === cause || text === cause + ' cause' ||
    text.startsWith(cause + ' cause of ') || text === 'cause of ' + cause ||
    text === normalize(CHAMPION_REACTIONS[cause]) ||
    text === "champion's reaction (" + normalize(CHAMPION_REACTIONS[cause]) + ")");
}
export function resolveChampionCause(subclass: string | undefined, features: readonly string[]): ChampionCause | undefined {
  const explicit = championCauseFromLabel(subclass);
  if (explicit) return explicit;
  const matches = new Set(features.map(championCauseFromLabel).filter((c): c is ChampionCause => c !== undefined));
  return matches.size === 1 ? [...matches][0] : undefined;
}
export function championCauseGrant(subclass: string): string[] {
  const cause = championCauseFromLabel(subclass);
  return cause ? [CHAMPION_REACTIONS[cause]] : [];
}
export const CHAMPION_DEDICATION_ID = 'feats:0YjetnLVIUz9zQt5';
export const CHAMPIONS_REACTION_ARCHETYPE_ID = 'feats:7wk6yVM3OJdc4LEU';
/** Devout Blessing (feats:lix0Utu4g8mQ0ZtI): the Champion archetype's blessing of the devoted at level 6. */
export const DEVOUT_BLESSING_ID = 'feats:lix0Utu4g8mQ0ZtI';
type BlessingOwner = Partial<Pick<CharacterSheet, 'className'>> & Pick<CharacterSheet, 'level'> & {
  feats?: readonly Pick<CharacterSheet['feats'][number], 'level' | 'name' | 'category' | 'publishedFeatSourceId'>[] };
/** Who can hold a blessing: a level 3 champion, or anyone with Devout Blessing. */
export function ownsDevotedBlessing(pc: BlessingOwner): boolean {
  return pc.className === 'Champion' ? pc.level >= 3 : pc.level >= 6 &&
    !!pc.feats?.some((f) => f.publishedFeatSourceId === DEVOUT_BLESSING_ID) && !!pc.feats.some((f) => f.publishedFeatSourceId === CHAMPION_DEDICATION_ID);
}
/** The chosen blessing's own row, from the class feature or from Devout Blessing. */
const blessingRow = (pc: BlessingOwner, name: string, source: string) => ownsDevotedBlessing(pc) && !!pc.feats?.some((f) =>
  f.category === 'Feature' && (pc.className === 'Champion' ? f.level === 3 : f.level >= 6 && f.level <= pc.level) && normalize(f.name) === name &&
  (!f.publishedFeatSourceId || f.publishedFeatSourceId === source));
export function ownsArchetypeChampionsReaction(pc: Pick<CharacterSheet, 'level' | 'feats'>): boolean {
  return pc.level >= 6
    && pc.feats.some((f) => f.publishedFeatSourceId === CHAMPIONS_REACTION_ARCHETYPE_ID || normalize(f.name) === "champion's reaction")
    && pc.feats.some((f) => f.publishedFeatSourceId === CHAMPION_DEDICATION_ID || normalize(f.name) === 'champion dedication');
}
export function archetypeChampionCause(pc: Pick<CharacterSheet, 'feats'>): ChampionCause | undefined {
  const ded = pc.feats.find((f) => f.publishedFeatSourceId === CHAMPION_DEDICATION_ID || normalize(f.name) === 'champion dedication');
  if (!ded?.extra) return undefined;
  return championCauseFromLabel(ded.extra.split('·')[0].trim().replace(/^cause:\s*/i, ''));
}
export function supportedAllyChampionReaction(cause: string | undefined): boolean {
  return cause === 'justice' || cause === 'redemption' || cause === 'liberation' || cause === 'grandeur';
}

// class-features:Q1VfQZp49hkhY0HY (Devotion Spells). Keep a
// devotion spell's statistic independent of unrelated archetype casters.
export function championDevotionStatistic(className: string | undefined, spellName: string,
  isFocus: boolean, level: number, charisma: number | undefined) {
  if (className?.toLowerCase() !== 'champion' || !isFocus ||
      !['lay on hands','shields of the spirit','touch of the void',...[...Object.values(DOMAIN_INITIAL_SPELLS),...Object.values(DOMAIN_ADVANCED_SPELLS)].map(d=>normalize(d.name))].includes(normalize(spellName)) ||
      !Number.isSafeInteger(level) || level < 1 || level > 20 || charisma === undefined || !Number.isFinite(charisma)) return undefined;
  const rank = level >= 17 ? 6 : level >= 9 ? 4 : 2;
  return {ability:'cha' as const, attackBonus:level+rank+charisma, spellDC:10+level+rank+charisma};
}
// actions:EAP98XaChJEbgKcK / tuZnRWHixLArvaIf / IX1VlVCL5sFTptEE
export function championAllyResistance(level: number): number {
  return Number.isSafeInteger(level) && level >= 1 && level <= 20 ? level + 2 : 0;
}
/** The attacker controls Redemption. Mindless enemies cannot repent.
 * Default enemy AI presses on if damage still gets through; otherwise it
 * avoids the condition by repenting. This is a policy, not a RAW requirement. */
export function redemptionDecision(mindless: boolean, damageAfterResistance: number): 'refuse' | 'repent' {
  return mindless || damageAfterResistance > 0 ? 'refuse' : 'repent';
}

/** class-features:0x76o5OxgEmvqIDp. Suppression survives waking up. */
export function championAuraActive(actor:Combatant):boolean {
 return actor.hasChampionsReaction&&!actor.championAuraSuppressed&&!actor.defeated&&!actor.conditions.some(c=>c.name==='Unconscious');
}
export function championHitTargetEligible(actor:Combatant,targetId:string):boolean {
 return championAuraActive(actor)&&(actor.id===targetId?['desecration','obedience','iniquity'].includes(actor.championCause??''):supportedAllyChampionReaction(actor.championCause));
}
/** actions:enQieRrITuEQZxx2. */
export function championSelfishResistance(level:number):number {
 return Number.isSafeInteger(level)&&level>=1&&level<=20?2+Math.floor(level/2):0;
}
const selfSources = {desecration:'actions:enQieRrITuEQZxx2',obedience:'actions:M8RCbthRhB4bxO9t',iniquity:'actions:r5Uth6yvCoE4tr9z'} as const;
function selfScope(actor:Combatant,targetId:string){
 const cause=actor.championCause;
 if(cause!=='desecration'&&cause!=='obedience'&&cause!=='iniquity')return undefined;
 return {ownerId:actor.id,targetId,sourceId:selfSources[cause],option:'champion-spirit-strike'};
}
export function recordChampionSelfReaction(actor:Combatant,targetId:string,ownTurn:boolean):Combatant {
 const scope=selfScope(actor,targetId);
 if(!scope||!actor.hasChampionsReaction||actor.id===targetId)return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],scope,{kind:'turns',actorId:actor.id,boundary:'end',remaining:ownTurn?2:1})};
}
export function recordSelfishShield(actor:Combatant,targetId:string,ownTurn:boolean):Combatant {
 return actor.championCause==='desecration'?recordChampionSelfReaction(actor,targetId,ownTurn):actor;
}
export function championStrikeSpiritDamage(actor:Combatant,targetId:string):number {
 const scope=selfScope(actor,targetId);
 if(!scope||!actor.hasChampionsReaction||!hasScopedEffect(actor.sourceScopedEffects??[],scope))return 0;
 return (actor.level>=16?3:actor.level>=9?2:1)*(actor.championCause==='iniquity'?2:1);
}
const ongoingSelfishness={source:'feats:MRMW0EiuOO20pzG2',name:'Ongoing Selfishness',className:'champion',level:1};
const selfishScope=(actor:Combatant,foeId:string)=>({ownerId:actor.id,targetId:foeId,sourceId:ongoingSelfishness.source,option:'ongoing-selfishness'});
function ownsOngoingSelfishness(actor:Combatant){
 return actor.championCause==='desecration'&&actor.hasChampionsReaction&&ownsReviewedClassFeat(actor,ongoingSelfishness,true);
}
/** The reacting turn owner can differ from the enemy who caused the damage. */
export function recordOngoingSelfishness(actor:Combatant,foeId:string,turnOwnerId:string|undefined):Combatant{
 if(!turnOwnerId||!foeId||actor.id===foeId||!ownsOngoingSelfishness(actor))return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],selfishScope(actor,foeId),{kind:'turns',actorId:turnOwnerId,boundary:'end',remaining:1})};
}
export function ongoingSelfishnessResistance(actor:Combatant,foeId:string|undefined):number{
 return foeId&&ownsOngoingSelfishness(actor)&&hasScopedEffect(actor.sourceScopedEffects??[],selfishScope(actor,foeId))?Math.floor(championSelfishResistance(actor.level)/2):0;
}
/** Iron Command and Destructive Vengeance scale at the same levels. */
export function championReprisalDice(level:number):number{
 return Number.isSafeInteger(level)&&level>=1&&level<=20?1+[5,9,12,16,19].filter(gate=>level>=gate).length:0;
}
/** Vicious Vengeance applies to enemy reprisal damage only. The number of
 * dice stays owned by Destructive Vengeance; no bonus to self or later Strikes. */
export function viciousVengeanceBonus(actor:Pick<Combatant,'side'|'className'|'level'|'feats'|'masterCombatantId'|'championCause'|'hasChampionsReaction'>):number{
 return actor.championCause==='iniquity'&&actor.hasChampionsReaction&&ownsReviewedClassFeat(actor,{source:'feats:KaCpXuYuho3nnDUy',name:'Vicious Vengeance',className:'champion',level:1})?championReprisalDice(actor.level):0;
}
/** Iron Command has mental and emotion traits. Mindless or immune enemies
 * cannot be compelled. AI policy: kneel if already prone or likely to die
 * from refusing, otherwise prefer retaining mobility. */
export function ironCommandEligible(foe:Pick<Combatant,'traits'|'immunities'>):boolean{
 return !(foe.traits??[]).some(t=>t.toLowerCase()==='mindless')&&!(foe.immunities??[]).some(t=>['mental','emotion'].includes(t.toLowerCase()));
}
export function ironCommandDecision(foe:Pick<Combatant,'conditions'|'currentHp'|'tempHp'|'immunities'>,dice:number):'kneel'|'refuse'{
 if((foe.immunities??[]).some(t=>t.toLowerCase()==='prone'))return 'refuse';
 return foe.conditions.some(c=>c.name==='Prone')||foe.currentHp+foe.tempHp<=dice*3.5?'kneel':'refuse';
}

export const REINFORCING_TIERS=['minor','lesser','moderate','greater','major','supreme'] as const;
export type ReinforcingTier=typeof REINFORCING_TIERS[number];
export interface ReinforcingRuneSpec{
 tier:ReinforcingTier;
 sourceId:string;
 name:string;
 itemLevel:number;
 priceGp:number;
 transferCostGp:number;
 addHardness:number;
 maxHardness:number;
 addHp:number;
 maxHp:number;
}
/** Pinned GM Core reinforcing rune tiers shared by shield rune etching and Champion Blessed Shield. */
export const REINFORCING_RUNE_SPECS:Record<ReinforcingTier,ReinforcingRuneSpec>={
 minor:{tier:'minor',sourceId:'equipment:x9SNVpAAnXKJeoqp',name:'Reinforcing Rune (Minor)',itemLevel:4,priceGp:75,transferCostGp:7.5,addHardness:3,maxHardness:8,addHp:44,maxHp:64},
 lesser:{tier:'lesser',sourceId:'equipment:o65PFCSOyMje6fwi',name:'Reinforcing Rune (Lesser)',itemLevel:7,priceGp:300,transferCostGp:30,addHardness:3,maxHardness:10,addHp:52,maxHp:80},
 moderate:{tier:'moderate',sourceId:'equipment:bvROhtzAez0KP7Vt',name:'Reinforcing Rune (Moderate)',itemLevel:10,priceGp:900,transferCostGp:90,addHardness:3,maxHardness:13,addHp:64,maxHp:104},
 greater:{tier:'greater',sourceId:'equipment:vT1LG3uNuCCnZhPq',name:'Reinforcing Rune (Greater)',itemLevel:13,priceGp:2500,transferCostGp:250,addHardness:5,maxHardness:15,addHp:80,maxHp:120},
 major:{tier:'major',sourceId:'equipment:1Nhc0C2gdJvIM7Mv',name:'Reinforcing Rune (Major)',itemLevel:16,priceGp:8000,transferCostGp:800,addHardness:5,maxHardness:17,addHp:84,maxHp:136},
 supreme:{tier:'supreme',sourceId:'equipment:0iPTcAgtbtMj6Lwn',name:'Reinforcing Rune (Supreme)',itemLevel:19,priceGp:32000,transferCostGp:3200,addHardness:7,maxHardness:20,addHp:108,maxHp:160},
};
const sturdyTiers:Record<string,ReinforcingTier>={
 'equipment:f9ygr5Cjrmop8LWV':'minor','equipment:nDZX25OwoN0Imrq6':'lesser',
 'equipment:pNQJ9PTOEHxEZCgp':'moderate','equipment:rrnWORxT2Ch4pUFb':'greater',
 'equipment:BWQzaHbGVqlBuMww':'major','equipment:7Z8XXGiUiyyisKOD':'supreme',
};
export function sturdyShieldTier(shield:Pick<ShieldProfile,'equipmentSourceId'>):ReinforcingTier|undefined{return sturdyTiers[shield.equipmentSourceId??''];}
/** Locate the mundane catalog shield base; rejects specific magic shields such as Sturdy Shield or Glamorous Buckler. */
export function shieldCatalogBase(shield:Pick<ShieldProfile,'name'|'acBonus'|'equipmentSourceId'>){
 if(sturdyShieldTier(shield)||shield.equipmentSourceId==='equipment:IxuDS3POB6EH8TVN')return undefined;
 return SHIELD_CATALOG.find(d=>d.acBonus>0&&d.name===shield.name&&d.acBonus===shield.acBonus&&(!shield.equipmentSourceId||!d.sourceId||d.sourceId===shield.equipmentSourceId));
}
/** Apply or remove a permanent reinforcing rune on a mundane catalog shield without compounding stats. */
export function applyReinforcingRuneToShield(shield:ShieldProfile,tier:ReinforcingTier|undefined):ShieldProfile|undefined{
 const base=shieldCatalogBase(shield);
 if(!base)return undefined;
 const damage=Math.max(0,shield.maxHp-shield.currentHp);
 if(!tier){
  const maxHp=base.maxHp;
  const currentHp=shield.currentHp===0?0:Math.max(0,Math.min(maxHp,maxHp-damage));
  return {...shield,hardness:base.hardness,maxHp,currentHp,brokenThreshold:Math.floor(maxHp/2),reinforcingRuneTier:undefined,blessedShieldBase:undefined};
 }
 const spec=REINFORCING_RUNE_SPECS[tier];
 const hardness=Math.max(base.hardness,Math.min(spec.maxHardness,base.hardness+spec.addHardness));
 const maxHp=Math.max(base.maxHp,Math.min(spec.maxHp,base.maxHp+spec.addHp));
 const currentHp=shield.currentHp===0?0:Math.max(0,Math.min(maxHp,maxHp-damage));
 return {...shield,hardness,maxHp,currentHp,brokenThreshold:Math.floor(maxHp/2),reinforcingRuneTier:tier,blessedShieldBase:undefined};
}
const blessedShieldTier=(level:number):ReinforcingTier=>level>=19?'supreme':level>=16?'major':level>=13?'greater':level>=10?'moderate':level>=7?'lesser':'minor';

/** class-features:QQP0mu0cyWIwNUh9; reinforcing rune values from pinned
 * equipment documents. Apply only to the native unmodified catalog shield. */
export function blessedShieldFromNativeBase(shield:ShieldProfile,level:number):ShieldProfile {
 if(!Number.isSafeInteger(level)||level<3||level>20)return shield;
 const tier=blessedShieldTier(level);
 const permanent=shield.reinforcingRuneTier??sturdyShieldTier(shield);
 if(permanent){
  const index=REINFORCING_TIERS.indexOf(permanent),wanted=REINFORCING_TIERS.indexOf(tier);
  if(index===wanted)return {...shield,hardness:shield.hardness+1};
  if(index>wanted)return shield;
  // A lower permanent rune needs its actual unreinforced base. A verified
  // catalog shield can derive it without compounding two reinforcing runes.
  const catalog=SHIELD_CATALOG.find(d=>d.name===shield.name&&d.acBonus===shield.acBonus);
  if(!catalog)return shield;
  const plain={...shield,hardness:catalog.hardness,maxHp:catalog.maxHp,currentHp:Math.max(0,catalog.maxHp-(shield.maxHp-shield.currentHp)),brokenThreshold:Math.floor(catalog.maxHp/2),reinforcingRuneTier:undefined};
  const projected=blessedShieldFromNativeBase(plain,level);
  return {...projected,reinforcingRuneTier:permanent,currentHp:shield.currentHp===0?0:Math.max(0,projected.maxHp-(shield.maxHp-shield.currentHp))};
 }
 const spec=REINFORCING_RUNE_SPECS[tier];
 const hardness=Math.max(shield.hardness,Math.min(spec.maxHardness,shield.hardness+spec.addHardness));
 const maxHp=Math.max(shield.maxHp,Math.min(spec.maxHp,shield.maxHp+spec.addHp));
 const added=maxHp-shield.maxHp;
 return {...shield,hardness,maxHp,currentHp:Math.min(maxHp,shield.currentHp+added),
  brokenThreshold:(shield.brokenThreshold??Math.floor(shield.maxHp/2))+Math.floor(added/2)};
}
/** Keep the physical shield basis independent from a level-dependent grant.
 * Reprojection is idempotent and preserves damage, including destruction. */
/** The Hit Points left when the same damaged shield has another maximum. */
const keptDamage=(shield:ShieldProfile,maxHp:number):number=>shield.currentHp===0?0:Math.max(0,Math.min(maxHp,maxHp-(shield.maxHp-shield.currentHp)));
export function projectBlessedShield(shield:ShieldProfile,level:number):ShieldProfile{
 if(level<3)return shield;
 const tracked=shield.blessedShieldBase;
 const base=tracked?{...shield,hardness:tracked.hardness,maxHp:tracked.maxHp,brokenThreshold:tracked.brokenThreshold,currentHp:tracked.maxHp,blessedShieldBase:undefined}:shield;
 const result=blessedShieldFromNativeBase(base,level);
 return {...result,currentHp:keptDamage(shield,result.maxHp),blessedShieldBase:{hardness:base.hardness,maxHp:base.maxHp,brokenThreshold:base.brokenThreshold,level}};
}
/** The physical shield under the blessing, with the damage it has taken. */
export function withoutBlessing(shield:ShieldProfile):ShieldProfile{
 const {blessedShieldBase:base,...physical}=shield;
 return base?{...physical,hardness:base.hardness,maxHp:base.maxHp,brokenThreshold:base.brokenThreshold,currentHp:keptDamage(shield,base.maxHp)}:shield;
}
export function ownsBlessedShield(pc:Pick<CharacterSheet,'className'|'level'|'championBlessing'|'feats'>):boolean{
 return pc.championBlessing?.kind==='shield'&&blessingRow(pc,'blessed shield','class-features:QQP0mu0cyWIwNUh9');
}
/** Existing old native shields can be recognized from the exact old projected
 * stats; opaque imported totals are not treated as unreinforced. */
export function advanceBlessedShield(pc:CharacterSheet,nextLevel:number):ShieldProfile|undefined{
 const s=pc.shield;
 if(!s||!ownsBlessedShield(pc)||pc.level===nextLevel)return s;
 if(s.blessedShieldBase)return projectBlessedShield(s,nextLevel);
 if(pc.source!=='builder')return s;
 const d=SHIELD_CATALOG.find(d=>d.name===s.name&&d.acBonus===s.acBonus);
 if(!d)return s;
 const base={...s,hardness:d.hardness,maxHp:d.maxHp,currentHp:d.maxHp,brokenThreshold:Math.floor(d.maxHp/2)};
 const prior=blessedShieldFromNativeBase(base,pc.level);
 if(s.hardness!==prior.hardness||s.maxHp!==prior.maxHp)return s;
 return projectBlessedShield({...s,blessedShieldBase:{hardness:base.hardness,maxHp:base.maxHp,brokenThreshold:base.brokenThreshold,level:pc.level}},nextLevel);
}
/** class-features:EtltLdiy9kNfHU0c. The selected owned weapon receives
 * critical specialization and one of the five listed property runes. */
export const championArmamentRunes:readonly ChampionArmamentRune[]=['Ghost Touch','Fearsome','Returning','Shifting','Vitalizing'];
/** The rune must be one this weapon can hold: Returning goes on thrown
 * weapons, Shifting on melee ones. */
export const championArmamentRunesFor=(weapon:Pick<WeaponAttack,'isRanged'|'traits'>):readonly ChampionArmamentRune[]=>championArmamentRunes.filter(rune=>
 rune==='Returning'?weapon.traits.some(t=>/^thrown\b/i.test(t)):rune!=='Shifting'||!weapon.isRanged);
export function blessedArmamentFromNativeBase(weapon:WeaponAttack,rune:ChampionArmamentRune='Ghost Touch'):WeaponAttack {
 if(!championArmamentRunesFor(weapon).includes(rune)||weapon.propertyRunes.some(r=>normalize(r.name)===normalize(rune)))return weapon;
 return {...weapon,propertyRunes:[...weapon.propertyRunes,{name:rune,grantedBy:'champion-blessing'}]};
}
function ownsChampionBlessingFeature(actor:Combatant,kind:'armament'|'swiftness'):boolean{
 const [name,source]=kind==='armament'?['blessed armament','class-features:EtltLdiy9kNfHU0c']:['blessed swiftness','class-features:Z6E1O8X7CFcyczB1'];
 return actor.side==='pc'&&!actor.masterCombatantId&&
  actor.championBlessing?.kind===kind&&blessingRow(actor,name,source);
}
export function blessedArmamentCritical(actor:Combatant,weaponId:string):boolean{
 return ownsChampionBlessingFeature(actor,'armament')&&actor.championBlessing?.kind==='armament'&&
  actor.championBlessing.weaponId===weaponId&&actor.weapons.filter(w=>w.id===weaponId).length===1;
}
/** class-features:Z6E1O8X7CFcyczB1. The mount receives the speed
 * bonus instead of the mounted champion. */
export function blessedSwiftnessSpeed(actor:Combatant,actors:readonly Combatant[]=[]):number{
 const eligible=(c:Combatant)=>ownsChampionBlessingFeature(c,'swiftness')&&!c.defeated;
 if(eligible(actor)&&!actor.mountedOnId)return 5;
 if(actor.mountedRiderId&&actors.some(c=>c.id===actor.mountedRiderId&&c.mountedOnId===actor.id&&eligible(c)))return 5;
 return 0;
}

/** class-features:Z6E1O8X7CFcyczB1 — the default 15-foot aura grants
 * a status bonus against enemy reactions triggered by an ally's movement.
 * Evaluate at the actual trigger square; never persist a global AC bonus. */
export function blessedSwiftnessReactionDefense(target:Combatant,enemy:Combatant,state:readonly Combatant[],movementReaction:boolean,encounter:CombatEncounterData,tileMap:Map<string,GridTile>):NumericModifier[]{
 if(!movementReaction||enemy.side!=='enemy'||target.side==='enemy'||target.defeated)return [];
 return state.flatMap(champion=>{
  if(champion.id===target.id||!ownsChampionBlessingFeature(champion,'swiftness')||!championAuraActive(champion))return [];
  return validateSpellPoint(champion,target,15,encounter,tileMap).ok?[{source:'class-features:Z6E1O8X7CFcyczB1:'+champion.id,type:'status' as const,value:2}]:[];
 });
}

/** actions:ITWUi1r8Z7EtChkB. Apply the revealing effect directly with
 * the reaction's end-next-turn clock, independently for each champion. */
export function grandeurReveal(target:Combatant,champion:Combatant,ownTurn:boolean):Combatant {
 if(champion.championCause!=='grandeur'||!champion.hasChampionsReaction||target.id===champion.id)return target;
 const dazzleImmune=(target.immunities??[]).some(i=>i.toLowerCase()==='dazzled');
 const revealed:Combatant={...target,conditions:[...target.conditions.filter(c=>!(c.name==='Champion Revealing Light'&&c.sourceId===champion.id)),
  {name:'Champion Revealing Light',value:dazzleImmune?0:1,sourceId:champion.id,durationRounds:ownTurn?2:1,expiresOnId:champion.id,expiresAt:'end'}]};
 return ownsReviewedClassFeat(champion,{source:'feats:BA7fzRbqpmeWrgqg',name:'Brilliant Flash',className:'champion',level:1},true)?
  applyCombatConditionGrants(revealed,[{name:'Off-Guard',sourceId:champion.id,applicationId:'feats:BA7fzRbqpmeWrgqg',durationRounds:1,expiresOnId:champion.id,expiresAt:'start'}]):revealed;
}
