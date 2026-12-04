import type {CharacterSheet,CompanionProfile} from '../../../types/pf2e';
import {EIDOLON_PRESETS} from '../../pf2eCompanions';
import {explicitRuneTier,replaceIncludedItemBonus} from './equipmentProvenance';

/** Encounter-only projection. The native profile remains the unprojected
 * baseline. A missing, contradictory or manually changed base is not decomposed.
 * Does not establish independent acquisition authority or infer invested items. */
export function projectEidolonArmor(owner:CharacterSheet,comp:CompanionProfile):number {
 const linked=owner.companions?.filter(c=>c.kind==='eidolon')??[];
 if(owner.className.trim().toLowerCase()!=='summoner'||comp.kind!=='eidolon'||
    linked.length!==1||linked[0]!==comp||!comp.id) return comp.ac;
 const stamp=comp.eidolonArmorBase;
 const included=explicitRuneTier(stamp?.includedPotency),owned=explicitRuneTier(owner.armorPotency);
 if(stamp?.version!=='native-eidolon-ac-v1'||included===undefined||owned===undefined||
    !Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)return comp.ac;
 const preset=EIDOLON_PRESETS.find(p=>p.subtype===comp.subtype);
 const expectedPotency=owner.level>=10?2:owner.level>=2?1:0;
 const expectedBase=preset?preset.acBase+owner.level+(owner.level>=11?4:2)+expectedPotency:undefined;
 if(included!==expectedPotency||comp.ac!==expectedBase)return comp.ac;
 return replaceIncludedItemBonus(comp.ac,included,owned);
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
