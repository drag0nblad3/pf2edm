import type {AttributeKey} from '../../../../types/pf2e';
/** Explicit legal boost allocations reproducing the audited published totals.
 * The sheet did not identify every boost step; these are deterministic
 * equivalent legal choices, not additional boosts. No totals are assigned
 * directly to a native sheet. Talia's original campaign build was corrected to nine boosts. */
type Boosts={ancestry:AttributeKey[];background:[AttributeKey,AttributeKey];free:AttributeKey[];alternate?:boolean};
export const PRESET_BOOSTS:Readonly<Record<string,Boosts>>={
 valeros:{ancestry:['str','dex'],background:['con','str'],free:['str','dex','con','int']},
 kyra:{ancestry:['str','wis'],background:['wis','cha'],free:['str','dex','wis','cha']},
 ezren:{ancestry:['dex','int'],background:['int','con'],free:['dex','con','int','wis']},
 merisiel:{alternate:true,ancestry:['str','dex'],background:['dex','wis'],free:['dex','con','wis','cha']},
 harsk:{ancestry:['str'],background:['dex','str'],free:['str','dex','con','wis']},
 amiri:{ancestry:['str','con'],background:['dex','str'],free:['str','dex','con','cha']},
 seelah:{ancestry:['str','cha'],background:['con','cha'],free:['str','dex','con','cha']},
 lem:{ancestry:['cha'],background:['dex','cha'],free:['dex','con','int','cha']},
 lini:{ancestry:['wis'],background:['wis','dex'],free:['dex','con','wis','cha']},
 seoni:{ancestry:['dex','cha'],background:['con','cha'],free:['dex','int','wis','cha']},
 sajan:{ancestry:['str','dex'],background:['dex','wis'],free:['str','dex','con','wis']},
 fumbus:{ancestry:['int'],background:['dex','int'],free:['dex','con','int','wis']},
 talia:{ancestry:['cha','dex'],background:['cha','con'],free:['cha','dex','con','int']},
 feiya:{ancestry:['dex','int'],background:['int','wis'],free:['dex','con','int','wis']},
};
export const PRESET_SUBCLASSES:Readonly<Record<string,string>>={
 valeros:'Sword & Board',kyra:'Cloistered Cleric',ezren:'School of Unified Magical Theory',
 merisiel:'Thief Racket',harsk:'Flurry Edge',amiri:'Giant Instinct',seelah:'Justice Cause',
 lem:'Maestro Muse',lini:'Animal Order',seoni:'Imperial (Arcane)',sajan:'Tiger Stance',
 fumbus:'Bomber',feiya:'The Resentment (Occult)',talia:'Dragon Eidolon',
};

/** Authored selections, not class mechanics. These travel in an ordinary draft. */
import type {CharacterBuilderDraft} from '../../../../lib/characterBuilderDraft';
import type {RestrictedSpellSelection} from '../../../../lib/rules/integration/reviewedRestrictedSpellAcquisition';
import restrictedSources from '../../../compendium/reviewed-restricted-spell-sources.json';
type PresetSelection={choices:Partial<CharacterBuilderDraft>;pendingAcquisition?:string;restrictedSelection?:RestrictedSpellSelection};
export const PRESET_CREATION_CHOICES:Readonly<Record<string,PresetSelection>>={
 valeros:{choices:{languageAccess:['kelesh']}},
 amiri:{choices:{languageAccess:['realm-of-mammoth-lords']}},
 lem:{choices:{languageAccess:['cheliax']}},
 seoni:{choices:{languageAccess:['varisia']}},
 ezren:{choices:{languageAccess:['varisia'],wizardThesis:'Experimental Spellshaping',wizardExperimentalFeat:'Widen Spell',bondedItemName:'Staff'}},
 kyra:{choices:{languageAccess:['kelesh'],clericDomain:{deityId:'deities:BNycwu3I21dTh4D9',domain:'fire'},clericSanctification:{deityId:'deities:BNycwu3I21dTh4D9',choice:'Holy'}},restrictedSelection:{kind:'font',deityId:'deities:BNycwu3I21dTh4D9',choice:'heal',revision:restrictedSources.revision}},
 seelah:{choices:{languageAccess:['osirion'],championDeity:{deityId:'deities:eErEiVmBqltYXFJ6',sanctification:'Holy'}}},
 sajan:{choices:{languageAccess:['vudra'],monkQiSpell:'Qi Rush'}},
 fumbus:{choices:{languageAccess:['osirion'],backgroundAdditionalLore:'Cooking Lore'}},
 talia:{choices:{backgroundLore:'Absalom Lore'}},
 lini:{choices:{gnomeObsessionLore:'Forest Lore'}},
 feiya:{choices:{languageAccess:['occult-exposure','linnorm-kingdoms','tian-xia'],witchInitialHex:'Phase Familiar'}},
};
