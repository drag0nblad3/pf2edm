import {DRAGON_EIDOLON,DRAGON_BREATH,validDragonBreathChoice,dragonEidolonTradition,EIDOLON_BREATH_FREQUENCY,type DragonBreathChoice} from '../integration/eidolonBreathChoice';
import type {CharacterSheet,CompanionProfile,Combatant} from '../../../types/pf2e';
import {EIDOLON_PRESETS,NATIVE_EIDOLON_SOURCE_IDS,resolveNativeEidolonSubtype} from '../../pf2eCompanions';
import {CONSTRUCT_HEART,HALLOWED_STRIKES} from '../integration/eidolonFeatures';
import {explicitRuneTier,replaceIncludedItemBonus} from './equipmentProvenance';

export interface EidolonArmorAuthority {
 readonly characterId:string;
 readonly companionId:string;
 readonly baseAc:number;
 readonly includedPotency:0|1|2|3;
 readonly ownedPotency:0|1|2|3;
 readonly ac:number;
 readonly featureSourceId?:string;
 readonly dragonBreathChoice?:DragonBreathChoice;
}
/** Derive only from a known native, unmodified profile and explicit owner rune. */
function deriveEidolonArmor(owner:CharacterSheet,comp:CompanionProfile):EidolonArmorAuthority|undefined {
 const linked=owner.companions?.filter(c=>c.kind==='eidolon')??[];
 if(owner.className.trim().toLowerCase()!=='summoner'||comp.kind!=='eidolon'||
    linked.length!==1||linked[0]!==comp||!comp.id) return undefined;
 const stamp=comp.eidolonArmorBase;
 const included=explicitRuneTier(stamp?.includedPotency),owned=explicitRuneTier(owner.armorPotency);
 if(stamp?.version!=='native-eidolon-ac-v1'||included===undefined||owned===undefined||
    !Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)return undefined;
 const preset=EIDOLON_PRESETS.find(p=>p.subtype===comp.subtype);
 const expectedPotency=owner.level>=10?2:owner.level>=2?1:0;
 const expectedBase=preset?preset.acBase+owner.level+(owner.level>=11?4:2)+expectedPotency:undefined;
 if(included!==expectedPotency||comp.ac!==expectedBase)return undefined;
 // Native Beast and Devotion Phantom use the same trusted subtype projection.
 // Dragon still requires its explicit breath choice before granting authority.
 const featureSourceId=owner.source==='builder'&&resolveNativeEidolonSubtype(owner.subclass??'')===comp.subtype?(comp.subtype==='Construct Eidolon'?CONSTRUCT_HEART:comp.subtype==='Angel Eidolon'?HALLOWED_STRIKES:comp.subtype==='Dragon Eidolon'?(validDragonBreathChoice(comp.dragonBreathChoice)&&owner.spellcasters.filter(s=>s.castingSource==='class'&&s.tradition===dragonEidolonTradition(comp.dragonBreathChoice)&&s.castingType==='spontaneous').length===1?DRAGON_EIDOLON:undefined):NATIVE_EIDOLON_SOURCE_IDS[comp.subtype]):undefined;
 return {characterId:owner.id,companionId:comp.id,baseAc:comp.ac,includedPotency:included,ownedPotency:owned,ac:replaceIncludedItemBonus(comp.ac,included,owned),...(featureSourceId?{featureSourceId}:{}),...(featureSourceId===DRAGON_EIDOLON?{dragonBreathChoice:{...comp.dragonBreathChoice!}}:{})};
}

/** Legacy single-profile projection. Encounter initialization uses the
 * party-wide authority map below, so duplicate identities cannot mint AC. */
export function projectEidolonArmor(owner:CharacterSheet,comp:CompanionProfile):number {
 return deriveEidolonArmor(owner,comp)?.ac??comp.ac;
}

export function expectedEidolonArmor(party:readonly CharacterSheet[]):ReadonlyMap<string,EidolonArmorAuthority>{
 const result=new Map<string,EidolonArmorAuthority>(),owners=new Map<string,number>(),companions=new Map<string,number>();
 for(const pc of party){
  owners.set(pc.id,(owners.get(pc.id)??0)+1);
  for(const c of pc.companions??[])companions.set(c.id,(companions.get(c.id)??0)+1);
 }
 for(const pc of party){
  if(!pc.id||owners.get(pc.id)!==1)continue;
  for(const comp of pc.companions??[]){
   if(!comp.id||companions.get(comp.id)!==1)continue;
   const proof=deriveEidolonArmor(pc,comp);
   if(proof)result.set('comb-comp-'+comp.id,proof);
  }
 }
 return result;
}

/** The external party, not the saved actor, supplies the expected inventory.
 * No new checkpoint stamp is required: compatible old saves with the correct
 * base AC remain valid. Conditions/cover/shields are resolved separately. */
export function eidolonArmorAuthorityIssue(state:readonly Pick<Combatant,'id'|'side'|'masterCombatantId'|'sourceCharacterId'|'companionKind'|'ac'|'eidolonFeatureSourceId'|'dragonBreathChoice'|'abilityResources'>[],expected:ReadonlyMap<string,EidolonArmorAuthority>):string|undefined{
 for(const actor of state){
  const proof=expected.get(actor.id);
  if(actor.eidolonFeatureSourceId!==undefined&&proof?.featureSourceId!==actor.eidolonFeatureSourceId)return 'Unowned eidolon feature';
  if(actor.dragonBreathChoice!==undefined&&(!validDragonBreathChoice(actor.dragonBreathChoice)||actor.eidolonFeatureSourceId!==DRAGON_EIDOLON||proof?.dragonBreathChoice?.shape!==actor.dragonBreathChoice.shape||proof?.dragonBreathChoice?.damageType!==actor.dragonBreathChoice.damageType||dragonEidolonTradition(proof?.dragonBreathChoice)!==dragonEidolonTradition(actor.dragonBreathChoice)))return 'Unowned Dragon Breath choice';
  const recharge=Array.isArray(actor.abilityResources?.entries)?actor.abilityResources!.entries.find(e=>e?.key===DRAGON_BREATH):undefined;
  if(recharge&&(!actor.dragonBreathChoice||proof?.featureSourceId!==DRAGON_EIDOLON||JSON.stringify(recharge.policy)!==JSON.stringify(EIDOLON_BREATH_FREQUENCY)))return 'Unowned Dragon Breath recharge';
 }
 for(const [id,proof] of expected){
  const actor=state.find(c=>c.id===id);
  if(!actor||actor.side!=='pc'||actor.companionKind!=='eidolon'||actor.masterCombatantId!=='comb-pc-'+proof.characterId)
   return 'Missing or invalid expected linked armor recipient';
  const master=state.find(c=>c.id===actor.masterCombatantId&&c.side==='pc'&&c.sourceCharacterId===proof.characterId&&!c.masterCombatantId);
  if(!master)return 'Missing or invalid linked armor master';
  if(actor.ac!==proof.ac)return 'Linked armor AC differs from character sheet';
 }
}


/** Only a known native, unmodified save baseline can receive the owner's
 * explicitly recorded resilient rune. Other worn save items are not shared. */
export function sharedEidolonResilient(owner:CharacterSheet,comp:CompanionProfile){
 const linked=owner.companions?.filter(c=>c.kind==='eidolon')??[];
 if(owner.className.trim().toLowerCase()!=='summoner'||linked.length!==1||
    linked[0]!==comp||!comp.id||comp.eidolonArmorBase?.version!=='native-eidolon-ac-v1'||
    !Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20||
    owner.passiveSaveBase!=='pathbuilder-resilient-v1')return undefined;
 const tier=explicitRuneTier(owner.armorResilient);
 const preset=EIDOLON_PRESETS.find(p=>p.subtype===comp.subtype);
 if(tier===undefined||!preset)return undefined;
 const def=owner.level+(owner.level>=11?4:2);
 if(comp.saves.fortitude!==preset.conMod+def||comp.saves.reflex!==preset.dexMod+def||
    comp.saves.will!==preset.wisMod+def)return undefined;
 return tier;
}
