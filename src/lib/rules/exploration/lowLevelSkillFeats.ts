import {isThaumaturge,selectedImplement} from '../integration/thaumaturge';
import {ownsImplementAdept} from '../integration/implementAdept';
import type {ImportedFeat,SkillKey,CharacterSheet,ExplorationHotspot,Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {isDniFeat} from '../../compendium/contentDni';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import links from '../../../data/compendium/feats-source-links.json';
import {TERRAIN_SPECIALTIES} from './skillTrainingFeats';
import type {RangerTerrain} from '../../../types/pf2e';
import {effectiveExplorationSkillRank,effectiveCombatSkillRank} from '../integration/temporaryMutagenSkills';

type Owner={level:number;feats?:readonly ImportedFeat[];side?:string};
export const lowLevelSkillSources={
 featherStep:'feats:c9fHUSI5lRdXu1Ic',
 slipperyPrey:'feats:5YlHrBCZJmb6Q4Lz',
 nimbleCrawl:'feats:5I97q0FfAeXcUQhs',
 skitter:'feats:wPHZhgKzNw4VcCFt',
 aurochs:'feats:nTHhkHfAItjrO9d9',
 ravening:'feats:d8AjCqU30z7IOpos',
 fresh:'feats:cmuvvPJvt2R16vGe',
 herbalist:'feats:5CRt5Dy9eLv5LpRF',
 keenFollower:'feats:fD9xjrnPfJ8aQxYA',
 quietAllies:'feats:pekKtubQTkG9m1xK',
 tacticalAcumen:'feats:d2opppdcH19LrAgy',
 knowBeat:'feats:9lyFxaoZjF1ZjVN9',
 exhortFaithful:'feats:QvBIYW6aAqoiyim3',
 virtuosicPerformer:'feats:lFwfUvH2708rl6i3',
 intimidatingProwess:'feats:XFJiGllNZp8Xebda',
 zephyrGuard:'feats:UyyrFtPWOo0qvXOv',
 familiarOddities:'feats:5f8gQxVdioUcgsTD',
 wildernessSpotter:'feats:BV5jpSifVJsTwoO7',
 thatsNotNatural:'feats:Jivt1iaqKfT6EcwV',
 curseMaelstrom:'feats:LJzk4Xxxs9IlbWz6',
} as const;
export function ownsLowLevelSource(owner:Owner,source:string,minimumLevel:number,category:ImportedFeat['category']):boolean{
 return owner.side!=='enemy'&&Number.isSafeInteger(owner.level)&&owner.level>=minimumLevel&&owner.level<=20&&!isDniFeat(undefined,source)&&!!owner.feats?.some(f=>
 (f.category===category||category==='Skill'&&f.category==='Archetype'&&([lowLevelSkillSources.knowBeat,lowLevelSkillSources.fresh,lowLevelSkillSources.familiarOddities] as readonly string[]).includes(source))&&f.level>=minimumLevel&&f.level<=owner.level&&
 (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):(f.publishedFeatSourceId??f.id)===source));
}
/** Feather Step is a general feat and grants permission for ordinary difficult
 * terrain, not immunity to greater difficult terrain or other movement gates. */
export function ownsFeatherStep(owner:Owner):boolean{
 const source=lowLevelSkillSources.featherStep;
 if(owner.side==='enemy'||owner.level<1||isDniFeat('Feather Step',source))return false;
 return !!owner.feats?.some(f=>f.category==='General'&&f.level>=1&&f.level<=owner.level&&
  f.name.trim().toLowerCase()==='feather step'&&
  (!f.sourceBook||f.sourceBook==='Pathfinder Player Core')&&
  (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):
   f.publishedFeatSourceId?f.publishedFeatSourceId===source:f.id.startsWith('feats:')?f.id===source:true));
}
type LoreOwner=Owner&{lores?:readonly {name:string;profRank?:number}[]};
const hasLore=(owner:LoreOwner,subject:string)=>!!owner.lores?.some(l=>l.name.trim().toLowerCase().replace(/\s+lore$/,'').replace(/^lore[: ]+/,'')===subject&&(l.profRank??0)>=2);
const circumstance=(source:string,value:number):NumericModifier=>({source,type:'circumstance',value});

/** Current vitality is supplied by the live campaign or combat check owner. */
export function lowHpSkillModifiers(owner:LoreOwner&{currentHp:number;maxHp:number},skill:string):NumericModifier[]{
 const {currentHp,maxHp}=owner;
 if(!['survival','stealth'].includes(skill)||!Number.isFinite(maxHp)||maxHp<=0||!Number.isFinite(currentHp)||currentHp<=0||currentHp*2>=maxHp||
 !ownsLowLevelSource(owner,lowLevelSkillSources.ravening,1,'Skill')||!hasLore(owner,'zevgavizeb'))return [];
 return [circumstance(lowLevelSkillSources.ravening,currentHp*4<maxHp?2:1)];
}
export function freshIngredientsBonus(owner:Owner,wilderness:boolean):number{
 return ownsLowLevelSource(owner,lowLevelSkillSources.fresh,2,'Skill')&&ownsLowLevelSource(owner,lowLevelSkillSources.herbalist,2,'Archetype')?(wilderness?4:2):0;
}
type ExpertLeader=Owner&{ancestry?:string;heritage?:string;playerAncestry?:string;playerHeritage?:string;sourceCharacterId?:string;masterCombatantId?:string}&Partial<Pick<Combatant,'thaumaturgeImplement'|'secondImplement'|'className'>>&{specials?:readonly string[]};
const expertDrillSergeant={feat:'Expert Drill Sergeant',sourceId:'feats:Fj3ufCawOM6fZB24'};
/** A thaumaturge with a regalia leads with training alone, and an adept leads better. It stays in hand while exploring. */
function regaliaLead(leader:ExpertLeader|undefined,rank:number):number{
 const carries=leader&&(leader.thaumaturgeImplement==='regalia'||leader.secondImplement?.kind==='regalia'||!!leader.specials&&selectedImplement(leader.specials)==='regalia');
 if(!carries||!isThaumaturge({...leader,side:'pc'})||![2,4,6,8].includes(rank))return 0;
 return ownsImplementAdept({...leader,side:'pc'} as Partial<Combatant>,'regalia')?Math.min(4,rank/2+1):rank===2?1:0;
}
/** Whether others can Follow the Expert behind this creature. */
export const canLeadExpert=(leader:ExpertLeader,rank:number):boolean=>rank>=4||regaliaLead(leader,rank)>0;
export function followerCircumstance(owner:Owner,rank:number,leader?:ExpertLeader):number{
 const regalia=regaliaLead(leader,rank);
 if(rank!==4&&rank!==6&&rank!==8)return regalia;
 const keen=rank<8&&ownsLowLevelSource(owner,lowLevelSkillSources.keenFollower,3,'General')?rank/2+1:rank/2;
 // The actual leading expert owns this grant, not the follower. Both
 // benefits replace the same circumstance bonus rather than stacking.
 const drilling=leader&&(!leader.side||leader.side==='pc'&&!!leader.sourceCharacterId)&&!leader.masterCombatantId&&
  matchesAncestryFeat(['hobgoblin'],leader.playerAncestry??leader.ancestry??'',leader.playerHeritage??leader.heritage??'')&&
  (ownedFixedAncestrySource(leader.feats??[],leader.level,expertDrillSergeant,links.revision)?.level??0)>=5;
 return Math.max(regalia,keen,drilling&&rank<8?rank/2+1:rank/2);
}
/** Exact authored target/action context, not a global skill bonus. */
export function contextualLowLevelSkillModifiers(owner:CharacterSheet,hotspot:ExplorationHotspot,skill:SkillKey):NumericModifier[]{
 const result:NumericModifier[]=[];
 if(((hotspot.checkAction==='gather-information'||hotspot.checkAction==='gather-information-secret-society')&&skill==='diplomacy'||hotspot.crimeInvestigation===true)&&ownsLowLevelSource(owner,lowLevelSkillSources.knowBeat,3,'Skill')&&ownsLowLevelSource(owner,lowLevelSkillSources.zephyrGuard,2,'Archetype'))
 result.push(circumstance(lowLevelSkillSources.knowBeat,1));
 if(['identify-magic','identify-magic-item','identify-magic-oddity'].includes(hotspot.checkAction??'')&&['arcana','nature','occultism','religion','crafting'].includes(skill)&&
 hotspot.targetTraits?.some(t=>t.trim().toLowerCase()==='curse')&&
 ownsLowLevelSource(owner,lowLevelSkillSources.familiarOddities,2,'Skill')&&ownsLowLevelSource(owner,lowLevelSkillSources.curseMaelstrom,2,'Archetype')&&
 ((effectiveExplorationSkillRank(owner,'occultism')??0)>=2||hasLore(owner,'curse')))
 result.push(circumstance(lowLevelSkillSources.familiarOddities,2));
 const action=hotspot.checkAction;
 if(exhortFaithfulEligible(owner,hotspot)&&((action==='coerce'&&skill==='intimidation')||((action==='request'||action==='request-negotiation')&&skill==='diplomacy')||skill==='religion'))
 result.push(circumstance(lowLevelSkillSources.exhortFaithful,2));
 const performanceRank=effectiveExplorationSkillRank(owner,'performance')??0;
 if(skill==='performance'&&performanceRank>=2&&hotspot.performanceSpecialty&&
 owner.feats.some(f=>ownsLowLevelSource({...owner,feats:[f]},lowLevelSkillSources.virtuosicPerformer,1,'Skill')&&performanceChoice(f)===hotspot.performanceSpecialty))
 result.push(circumstance(lowLevelSkillSources.virtuosicPerformer,performanceRank>=6?2:1));
 const intimidationRank=effectiveExplorationSkillRank(owner,'intimidation')??0;
 if(action==='coerce'&&skill==='intimidation'&&hotspot.physicallyMenacingActorIds?.includes(owner.id)&&owner.attributes.str>=3&&intimidationRank>=4&&
 ownsLowLevelSource(owner,lowLevelSkillSources.intimidatingProwess,2,'Skill'))
 result.push(circumstance(lowLevelSkillSources.intimidatingProwess,owner.attributes.str>=5&&intimidationRank>=6?2:1));
 return result;
}

/** The author establishes shared faith for the particular speaker/target,
 * not a global bonus against everyone with a religious trait. */
export function exhortFaithfulEligible(owner:CharacterSheet,hotspot:ExplorationHotspot):boolean{
 return ['request','request-negotiation','coerce'].includes(hotspot.checkAction??'')&&
 !!hotspot.sameFaithActorIds?.includes(owner.id)&&(effectiveExplorationSkillRank(owner,'religion')??0)>=4&&
 ownsLowLevelSource(owner,lowLevelSkillSources.exhortFaithful,2,'Skill');
}
export const performanceSpecialties=['acting','comedy','dance','keyboards','oratory','percussion','singing','strings','winds'];
export function performanceChoice(feat:Pick<ImportedFeat,'name'|'extra'>):string|undefined{
 const name=feat.name.trim().toLowerCase(),extra=feat.extra?.trim().toLowerCase();
 const embedded=/^virtuosic performer\s*(?:\(([^)]+)\)|:\s*(.+)|-\s*(.+))$/.exec(name);
 const chosen=embedded?(embedded[1]??embedded[2]??embedded[3]).trim():name==='virtuosic performer'?extra:undefined;
 return chosen&&(!extra||extra===chosen)&&performanceSpecialties.includes(chosen)?chosen:undefined;
}

/** Escape remains an attack: only its own MAP changes, not the attack counter. */
export function escapeMapPenalty(owner:Owner&{skillRanks?:Partial<Record<SkillKey,number>>},skill:'athletics'|'acrobatics',attacks:number,ordinary:number):number{
 const rank=owner.skillRanks?.[skill]??0;
 if(rank<2||!ownsLowLevelSource(owner,lowLevelSkillSources.slipperyPrey,2,'Skill'))return ordinary;
 if(rank>=8||attacks<=0)return 0;
 return -Math.min(2,attacks)*(rank>=6?3:4);
}
export function nimbleCrawlRank(owner:Owner&{skillRanks?:Partial<Record<SkillKey,number>>}):number{
 const rank=owner.skillRanks?.acrobatics??0;
 return rank>=4&&ownsLowLevelSource(owner,lowLevelSkillSources.nimbleCrawl,2,'Skill')?rank:0;
}

/** Quiet Allies replaces the detection check only, never initiative. The
 * caller supplies the resolved ordinary Stealth modifiers of the actual
 * Avoid Notice leader and their Follow the Expert participants. */
export function quietAlliesGroupModifier(leader:Owner&{skillRanks?:Partial<Record<SkillKey,number>>},members:readonly {owner:Owner;modifier:number}[],/** Garden Path lends it to the group. */lent=false):number|undefined{
 if(members.length<2||!lent&&((leader.skillRanks?.stealth??0)<4||
    !ownsLowLevelSource(leader,lowLevelSkillSources.quietAllies,2,'Skill'))||
    members.some(m=>!Number.isSafeInteger(m.modifier)))return;
 const lowest=Math.min(...members.map(m=>m.modifier));
 // The leader may instead use the modifier of a Keen Follower.
 return Math.max(lowest,...members.slice(1).filter(m=>ownsLowLevelSource(m.owner,lowLevelSkillSources.keenFollower,3,'General')).map(m=>m.modifier));
}

/** Explicit Lore substitution; never manufacture a Lore entry or grant a rank
 * for a different subject. The actual rolled statistic retains its own name. */
export function loreMatchesSubject(owner:Owner,lore:{name:string;profRank?:number},subject:string):boolean{
 const normalize=(name:string)=>name.trim().toLowerCase().replace(/\s+lore$/,'').replace(/^lore[: ]+/,'');
 const actual=normalize(lore.name),wanted=normalize(subject);
 return actual===wanted||wanted==='warfare'&&actual==='games'&&(lore.profRank??0)>=6&&ownsLowLevelSource(owner,'feats:UhIQ1lgwwtoeHFmf',7,'Skill');
}

/** Tactical Acumen makes actual expert Warfare Lore applicable to troops.
 * The ordinary Lore DC adjustment and check pipeline still own settlement. */
export function tacticalAcumenLore(owner:Owner,lore:{name:string;profRank?:number},traits:readonly string[]|undefined):boolean{
 return loreMatchesSubject(owner,lore,'warfare')&&[4,6,8].includes(lore.profRank??0)&&
    !!traits?.some(t=>t.trim().toLowerCase()==='troop')&&ownsLowLevelSource(owner,lowLevelSkillSources.tacticalAcumen,2,'Skill');
}

/** A selected terrain on the exact acquired feat; never infer a choice from the region. */
export function wildernessSpotterChoice(feat:Pick<ImportedFeat,'name'|'extra'>):RangerTerrain|undefined{
 const name=feat.name.trim().toLowerCase(),extra=feat.extra?.trim().toLowerCase();
 const embedded=/^wilderness spotter\s*(?:\(([^)]+)\)|:\s*(.+)|-\s*(.+))$/.exec(name);
 const chosen=embedded?(embedded[1]??embedded[2]??embedded[3]).trim():name==='wilderness spotter'?extra:undefined;
 return chosen&&(!extra||extra===chosen)?TERRAIN_SPECIALTIES.find(t=>t===chosen):undefined;
}
export function wildernessSpotterInitiative(owner:Pick<CharacterSheet,'level'|'skills'>&Partial<Pick<CharacterSheet,'id'|'attributes'|'persistentConditions'|'ancestry'|'heritage'|'feats'|'daily'>>,region:RangerTerrain|undefined):boolean{
 return region!==undefined&&TERRAIN_SPECIALTIES.includes(region)&&(effectiveExplorationSkillRank(owner,'survival')??0)>=4&&
 !!owner.feats?.some(f=>ownsLowLevelSource({...owner,feats:[f]},lowLevelSkillSources.wildernessSpotter,2,'Skill')&&wildernessSpotterChoice(f)===region);
}
/** Initial initiative candidate only. Actual encounter composition must be established by the caller. */
export function unnaturalWildernessInitiative(owner:CharacterSheet,region:RangerTerrain|undefined,enemyTraits:readonly (readonly string[])[]):NumericModifier[]{
 const rank=effectiveExplorationSkillRank(owner,'survival')??0;
 if(!region||!TERRAIN_SPECIALTIES.includes(region)||rank<4||!ownsLowLevelSource(owner,lowLevelSkillSources.thatsNotNatural,4,'Skill')||
 !enemyTraits.some(unnaturalWildernessCreature))return [];
 return [circumstance(lowLevelSkillSources.thatsNotNatural,rank>=6?2:1)];
}

function unnaturalWildernessCreature(traits:readonly string[]|undefined):boolean{
 return !!traits?.some(t=>['aberration','fey','mutant','undead'].includes(t.trim().toLowerCase()));
}
/** Only an opposing creature's Stealth check receives this DC adjustment.
 * The master improvement in the published feat is initiative-only. */
export function unnaturalWildernessStealthDefense(observer:Combatant,opponent:Combatant):NumericModifier[]{
 if(observer.side!=='pc'||observer.masterCombatantId||observer.defeated||observer.side===opponent.side||!observer.naturalRegion||!TERRAIN_SPECIALTIES.includes(observer.naturalRegion)||
 (effectiveCombatSkillRank(observer,'survival')??0)<4||!ownsLowLevelSource(observer,lowLevelSkillSources.thatsNotNatural,4,'Skill')||!unnaturalWildernessCreature(opponent.traits))return [];
 return [{source:lowLevelSkillSources.thatsNotNatural,type:'untyped',value:1}];
}

// Passive Conceal an Object: explicit authored size evidence, not a global
// Stealth bonus or permission to conceal an arbitrarily bulky object.
const concealSources={legerdemain:'feats:B9cQLRHtXoLlF0iR',smuggler:'feats:t3btih0O5RUwWynt'} as const;
export function concealThieveryAllowed(owner:CharacterSheet,h:ExplorationHotspot):boolean{
 return h.checkAction==='conceal-object-passive'&&h.isSecret===true&&h.concealObject?.lightBulkOrLess===true&&
 (effectiveExplorationSkillRank(owner,'thievery')??0)>=2&&ownsLowLevelSource(owner,concealSources.legerdemain,1,'Skill');
}
export function passiveConcealResult(owner:CharacterSheet,h:ExplorationHotspot,skill:SkillKey|undefined):{minimumDieResult?:number;automaticSuccess?:true}{
 if(h.checkAction!=='conceal-object-passive'||h.isSecret!==true||h.concealObject?.small!==true||skill!=='stealth'||
 !ownsLowLevelSource(owner,concealSources.smuggler,1,'Skill'))return {};
 const rank=effectiveExplorationSkillRank(owner,'stealth');
 return rank===8?{automaticSuccess:true}:rank===6?{minimumDieResult:15}:rank===2||rank===4?{minimumDieResult:10}:{};
}
