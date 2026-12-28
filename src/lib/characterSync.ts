import {advanceAcquiredWeapon} from './inventoryWeapon';
import {rescaledCompanionHp} from './campaigns/companionVitality';
import { projectReimportWornArmor } from './inventoryArmor';
import {preservedWornHpBonus,syncSharedEquipmentHp} from './inventoryVitality';
import { applyFamiliarStats } from './characterCompanionStats';
import { preserveArmorRuneStatistics, preserveOwnedWeapon, baseWeaponName, explicitRuneTier } from './rules/imports/equipmentProvenance';
import { carryFeatSourceHints } from './rules/integration/persistedFeatSources';
import { carryIntrinsicChoiceHints } from './rules/integration/reviewedChoiceSelections';
import type { CharacterSheet, SpellEntry, SpellcasterProfile } from '../types/pf2e';
import { divineFontCount, ensurePreparedSlots, slotRanks } from './spellcasting';
import { resliceReviewedCurriculum } from './rules/integration/curriculumResources';
import { mergePreservedBuildRecords } from './characterBuildRecord';
import { wandUseKey } from './rules/spellcasting/scrollCasting';
import { innateResourceKey } from './rules/spellcasting/castOptions';
const norm = (s: string) => s.trim().toLowerCase();
export const preserveHitPointDeficit = (current: number, oldMax: number, newMax: number) => current <= 0 ? 0 : Math.max(0, Math.min(newMax, newMax - Math.max(0, oldMax-current)));

/** The daily ledger uses caster position plus spell ID. Reimport can change
 * both, so carry a spent use only through a unique, matching caster and spell.
 * Reject unresolved spent resources rather than granting a free daily refresh. */
function remapInnateUsage(old:CharacterSheet,casters:SpellcasterProfile[],casterKey:(s:SpellcasterProfile)=>string):{ok:true;daily:CharacterSheet['daily']}|{ok:false} {
 const ledger=old.daily?.innateUsed;
 if(!ledger)return {ok:true,daily:old.daily};
 const ranked=(sc:SpellcasterProfile)=>sc.castingType==='innate'?sc.spells.filter(s=>s.rank>0&&!s.isCantrip&&!s.isFocus):[];
 const nextLedger:Record<string,number>={};
 for(const [key,used] of Object.entries(ledger)){
  if(!Number.isSafeInteger(used)||used<0)return {ok:false};
  if(used===0)continue;
  // An item's use belongs to the item, not to a caster.
  if(key.startsWith(wandUseKey(''))||key.startsWith('item:')){nextLedger[key]=used;continue;}
  const previous=old.spellcasters.flatMap((sc,index)=>ranked(sc).filter(s=>innateResourceKey(index,s.id)===key).map(sp=>({sc,sp})));
  if(previous.length!==1)return {ok:false};
  const {sc,sp}=previous[0];
  if(sp.innateUsesPerDay===undefined||!Number.isSafeInteger(sp.innateUsesPerDay)||used>sp.innateUsesPerDay)return {ok:false};
  const matchingCasters=casters.map((candidate,index)=>({candidate,index})).filter(row=>casterKey(row.candidate)===casterKey(sc));
  if(matchingCasters.length!==1)return {ok:false};
  const {candidate,index}=matchingCasters[0];
  const sameSpell=(s:SpellEntry)=>norm(s.name)===norm(sp.name)&&s.rank===sp.rank&&s.tradition===sp.tradition&&s.publishedSpellSourceId===sp.publishedSpellSourceId;
  const matches=ranked(candidate).filter(sameSpell);
  if(matches.length!==1||ranked(sc).filter(sameSpell).length!==1)return {ok:false};
  const match=matches[0],limit=match.innateUsesPerDay;
  if(limit===undefined||!Number.isSafeInteger(limit)||used>limit)return {ok:false};
  const newKey=innateResourceKey(index,match.id);
  if(ranked(candidate).filter(s=>s.id===match.id).length!==1||Object.hasOwn(nextLedger,newKey))return {ok:false};
  nextLedger[newKey]=used;
 }
 return {ok:true,daily:{...old.daily,innateUsed:nextLedger}};
}

function preserveSpell(old: SpellEntry[], spell: SpellEntry): SpellEntry {
  const match = old.find(s => norm(s.name) === norm(spell.name) && s.rank === spell.rank && s.tradition === spell.tradition);
  // External adjudication applies to the same spell and rank only.
  return match?.ruleStatus === 'resolved' && spell.ruleStatus === 'custom' ? { ...match, id: spell.id } : spell;
}
function preserveCaster(old: SpellcasterProfile | undefined, next: SpellcasterProfile): SpellcasterProfile {
  if (!old) return next;
  const slotsUsed: SpellcasterProfile['slotsUsed'] = {};
  const preparedSlots: NonNullable<SpellcasterProfile['preparedSlots']> = {};
  const names = new Set(next.spells.map(s => norm(s.name)));
  for (const [rank, max] of Object.entries(next.slotsMax)) {
    const n = Number(rank);
    const spent = Math.min(max, Math.max(old.slotsUsed[n] ?? 0, old.preparedSlots?.[n]?.filter(s => s.expended).length ?? 0));
    slotsUsed[n] = spent;
    if (next.castingType === 'prepared') {
      const incoming = next.preparedSlots?.[n] ?? [];
      const prior = old.preparedSlots?.[n] ?? [];
      const slots = Array.from({length:max}, (_, i) => {
        const prev = prior[i], fresh = incoming[i];
        const valid = prev?.spellName && (names.has(norm(prev.spellName)) || prev.font);
        return { ...fresh, spellName: valid ? prev.spellName : prev ? null : fresh?.spellName ?? null, expended: Boolean(prev?.expended), font: fresh?.font ?? prev?.font };
      });
      let missing = spent - slots.filter(s => s.expended).length;
      for (const slot of slots) if (missing > 0 && !slot.expended) { slot.expended = true; missing--; }
      preparedSlots[n] = slots;
    }
  }
  return {
    ...next, slotsUsed, spells: next.spells.map(s => preserveSpell(old.spells, s)),
    preparedSlots: next.castingType === 'prepared' ? preparedSlots : undefined,
    preparedCantrips: old.preparedCantrips?.filter(s => names.has(norm(s))),
    signatureSpells: old.signatureSpells?.filter(s => names.has(norm(s))) ?? next.signatureSpells,
    fontSpell: old.fontSpell ?? next.fontSpell,
  };
}

/**
 * An established low-level cleric Font is a resource pool, not a positional
 * slot. Reconcile it separately when the exact caster survives a rebuild.
 * Unknown extra capacity must not be classified as Font by this path.
 */
function preserveKnownFont(old: SpellcasterProfile, next: SpellcasterProfile, oldLevel: number, nextLevel: number): SpellcasterProfile | undefined {
  if (![oldLevel,nextLevel].every(l=>Number.isSafeInteger(l)&&l>=1&&l<=5) ||
      old.castingType!=='prepared'||next.castingType!=='prepared'||
      old.tradition!=='divine'||next.tradition!=='divine'||
      old.fontSlots!==divineFontCount(oldLevel)||
      (old.fontSpell!=='heal'&&old.fontSpell!=='harm')||
      next.fontSpell!==undefined&&next.fontSpell!==old.fontSpell) return;
  const previous=ensurePreparedSlots(old);
  const oldRank=Math.ceil(oldLevel/2),rank=Math.ceil(nextLevel/2);
  if(slotRanks(previous).slice(-1)[0]!==oldRank||slotRanks(next).slice(-1)[0]!==rank)return;
  const count=divineFontCount(nextLevel),ordinaryMax=nextLevel%2===1?2:3;
  const total=next.slotsMax[rank];
  if(total!==ordinaryMax&&total!==ordinaryMax+count)return;
  if(next.fontSlots!==undefined&&(next.fontSlots!==count||total!==ordinaryMax+count))return;
  const font=previous.preparedSlots?.[oldRank]?.filter(s=>s.font)??[];
  if(font.length!==old.fontSlots)return;
  // The ordinary preservation helper must never see the restricted expenditure
  // or positional slots; otherwise the old top rank can absorb spent Font uses.
  const strip=(sc:SpellcasterProfile,top:number,capacity:number):SpellcasterProfile=>{
    const max={...sc.slotsMax,[top]:capacity};
    const slots:NonNullable<SpellcasterProfile['preparedSlots']>={};
    const used:Record<number,number>={};
    for(const r of Object.keys(max).map(Number)){
      slots[r]=(sc.preparedSlots?.[r]??[]).filter(s=>!s.font).slice(0,max[r]);
      used[r]=slots[r].filter(s=>s.expended).length;
    }
    return {...sc,slotsMax:max,slotsUsed:used,preparedSlots:slots,fontSlots:undefined,fontAcquisition:undefined};
  };
  const oldOrdinary=previous.slotsMax[oldRank]-old.fontSlots;
  if(oldOrdinary<0)return;
  const base=preserveCaster(strip(previous,oldRank,oldOrdinary),strip(next,rank,ordinaryMax));
  const prepared=base.preparedSlots??{};
  const used=Math.min(count,font.filter(s=>s.expended).length);
  const spellName=old.fontSpell==='heal'?'Heal':'Harm';
  const slots={...prepared,[rank]:[...(prepared[rank]??[]),...Array.from({length:count},(_,i)=>({spellName,expended:i<used,font:true}))]};
  return {...base,fontSpell:old.fontSpell,fontAcquisition:old.fontAcquisition,fontSlots:count,
    slotsMax:{...base.slotsMax,[rank]:ordinaryMax+count},
    slotsUsed:{...base.slotsUsed,[rank]:(base.slotsUsed[rank]??0)+used},
    preparedSlots:slots};
}

/** Pathbuilder supplies planned mechanics; the campaign remains authoritative for live resources and inventory. */
export function preserveCampaignCharacterState(old: CharacterSheet, next: CharacterSheet): CharacterSheet {
  if(old.id!==next.id)return {...next,feats:carryFeatSourceHints([],next.feats),intrinsicGrantChoices:undefined};
  // Legacy exports do not expose stable caster IDs. Only a unique, complete
  // entry signature may inherit spent resources; do not pick by array order.
  const casterKey=(s:SpellcasterProfile)=>JSON.stringify([norm(s.name),s.tradition,s.castingType,s.ability]);
  const unique=(keys:string[])=>new Set(keys).size===keys.length;
  if(!unique(old.spellcasters.map(casterKey))||!unique(next.spellcasters.map(casterKey)))return old;
  const companions=next.companions;
  const priorCompanions=old.companions??[];
  if(companions&&(!unique(companions.map(c=>c.id))||!unique(priorCompanions.map(c=>c.id))))return old;
  const mergedCompanions=companions?.map(c=>{
    const exact=priorCompanions.find(o=>o.id===c.id&&o.kind===c.kind);
    const matches=priorCompanions.filter(o=>o.kind===c.kind&&norm(o.name)===norm(c.name));
    // A unique legacy signature is a compatibility bridge for regenerated
    // Pathbuilder companion IDs, not a general same-kind ownership grant.
    const prior=exact??(old.source==='pathbuilder'&&next.source==='pathbuilder'&&matches.length===1?matches[0]:undefined);
    if(!prior)return c;
    const merged={...c,id:prior.id,portraitUrl:prior.portraitUrl??c.portraitUrl,tokenArtRequest:prior.tokenArtRequest,dailyAbilities:prior.dailyAbilities};
    const projected=merged.kind==='familiar'?applyFamiliarStats(merged,next.level):merged;
    return {...projected,currentHp:rescaledCompanionHp(prior,projected.maxHp)};
  });
  if(mergedCompanions&&!unique(mergedCompanions.map(c=>c.id)))return old;
  if(companions&&companions.some(c=>!priorCompanions.some(o=>o.id===c.id&&o.kind===c.kind)&&priorCompanions.filter(o=>o.kind===c.kind&&norm(o.name)===norm(c.name)).length>1))return old;
  // Candidate reslicing is limited to the same stored blueprint and owner.
  // A changed import or lossy downslice requires adjudication before mutation.
  const curriculumCasters=old.spellcasters.filter(s=>s.curriculum);
  const curriculumUpdates=new Map<SpellcasterProfile,SpellcasterProfile>();
  if(curriculumCasters.length){
    if(curriculumCasters.length!==1||old.id!==next.id||old.className!=='Wizard'||next.className!=='Wizard'||
      !old.pathbuilderBlueprint||!next.pathbuilderBlueprint||
      JSON.stringify(old.pathbuilderBlueprint.rawBuild)!==JSON.stringify(next.pathbuilderBlueprint.rawBuild))return old;
    const prior=curriculumCasters[0];
    const matches=next.spellcasters.filter(s=>s.name===prior.name&&s.tradition===prior.tradition&&s.castingType===prior.castingType);
    if(matches.length!==1||old.spellcasters.filter(s=>s.name===prior.name&&s.tradition===prior.tradition&&s.castingType===prior.castingType).length!==1)return old;
    const updated=resliceReviewedCurriculum(prior,matches[0],old.level,next.level,old.id);
    if(!updated)return old;
    curriculumUpdates.set(matches[0],updated);
  }
  const usedCasters = new Set<number>();
  const spellcasters = next.spellcasters.map(c => {
    const curriculum=curriculumUpdates.get(c);if(curriculum){usedCasters.add(old.spellcasters.indexOf(curriculumCasters[0]));return curriculum;}
    const i = old.spellcasters.findIndex((s,i) => !usedCasters.has(i) && casterKey(s)===casterKey(c));
    if (i >= 0) usedCasters.add(i);
    const prior=i<0?undefined:old.spellcasters[i];
    if(prior&&typeof old.className==='string'&&typeof next.className==='string'&&norm(old.className)==='cleric'&&norm(next.className)==='cleric'){
      const exact=preserveKnownFont(prior,c,old.level,next.level);
      if(exact)return exact;
    }
    return preserveCaster(prior,c);
  });
  const innateUsage=remapInnateUsage(old,spellcasters,casterKey);
  if(!innateUsage.ok)return old;
  const feats = next.feats.map(f => {
    const prior = old.feats.find(x => norm(x.name) === norm(f.name) && x.level === f.level);
    return prior?.ruleStatus === 'resolved' && f.ruleStatus === 'custom' ? { ...f, actions: prior.actions, summary: prior.summary, ruleStatus: prior.ruleStatus, combatActionKey: prior.combatActionKey, customRule: prior.customRule } : f;
  });
  for (const f of old.feats.filter(f => f.dailyChoice)) if (!feats.some(n => norm(n.name) === norm(f.name))) feats.push(f);
  const armorProjection=projectReimportWornArmor(old,next);
  if(armorProjection?.ok===false)return old;
  const hpDelta=preservedWornHpBonus(old,next);
  if(hpDelta===undefined)return old;
  const maxHp=next.maxHp+hpDelta;
  const merged:CharacterSheet={
    ...next,
    xp: old.xp, pendingLevelUp: old.pendingLevelUp,
    maxHp,
    wornEquipmentHpBonus:old.wornEquipmentHpBonus,
    currentHp: preserveHitPointDeficit(old.currentHp, old.maxHp, maxHp),
    tempHp: old.tempHp,
    heroPoints: old.heroPoints,
    focusPointsCurrent: Math.max(0, Math.min(next.focusPointsMax, next.focusPointsMax - Math.max(0, old.focusPointsMax - old.focusPointsCurrent))),
    persistentConditions: old.persistentConditions,
    battleMedicineImmuneFrom: old.battleMedicineImmuneFrom,
    daily: innateUsage.daily,
    sanctification: old.sanctification,
    downtimeCompletedSession: old.downtimeCompletedSession,
    startingWealthStipendGp: undefined,
    equipmentResetNote: old.equipmentResetNote,
    externalRuleRequests: old.externalRuleRequests,
    ...preserveArmorRuneStatistics(old,next),
    ...(armorProjection?.ok?{ac:armorProjection.ac}:{}),
    passiveSaveBase:explicitRuneTier(old.armorResilient)!==undefined&&explicitRuneTier(next.armorResilient)!==undefined?next.passiveSaveBase:undefined,
    equipment: old.equipment,
    // Label identities describe the kept display inventory.
    equipmentSourceIds: old.equipmentSourceIds,
    inventory: (armorProjection?.ok?armorProjection.inventory:undefined) ?? old.inventory ?? next.inventory,
    // Derived projections must come from the new build, not a stale snapshot.
    sheetDetails: { ...next.sheetDetails, currency: old.sheetDetails?.currency },
    eidolonInvestedHandwraps:typeof next.className==='string'&&next.className.trim().toLowerCase()==='summoner'&&!!old.eidolonInvestedHandwraps&&old.equipment.filter(n=>n===old.eidolonInvestedHandwraps).length===1?old.eidolonInvestedHandwraps:undefined,
    eidolonInvestedWeaponId:typeof next.className==='string'&&next.className.trim().toLowerCase()==='summoner'&&!!old.eidolonInvestedWeaponId&&old.weapons.filter(w=>w.id===old.eidolonInvestedWeaponId).length===1?old.eidolonInvestedWeaponId:undefined,
    wornItemRules:old.wornItemRules,
    consumables: old.consumables,
    // Keep owned weapon identities and shield, update stats only for matching planned weapons.
    weapons: old.weapons.map(w => {
      const exact=next.weapons.find(n=>n.id===w.id&&baseWeaponName(n)===baseWeaponName(w));
      const matches=next.weapons.filter(n=>baseWeaponName(n)===baseWeaponName(w)&&n.isRanged===w.isRanged);
      const match=exact??(matches.length===1?matches[0]:undefined);
      return match?preserveOwnedWeapon(w,match):(next.source==='builder'?undefined:advanceAcquiredWeapon(old,w,next.level,next.attributes))??w;
    }),
    shield: old.shield,
    spellcasters, focusSpells: next.focusSpells.map(s => preserveSpell(old.focusSpells,s)),
    // Source links are inert hints until independently revalidated at runtime.
    feats: carryFeatSourceHints(old.id === next.id ? old.feats : [], feats),
    intrinsicGrantChoices: carryIntrinsicChoiceHints(old,next),
    ...mergePreservedBuildRecords(old, next),
    companions: mergedCompanions ?? old.companions,
  };
  return old.wornEquipmentHpBonus||hpDelta?syncSharedEquipmentHp(merged):merged;
}
