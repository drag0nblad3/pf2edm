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
