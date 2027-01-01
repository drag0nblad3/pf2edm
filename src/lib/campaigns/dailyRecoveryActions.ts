import {prepareRootMagicGifts} from '../rules/exploration/rootMagic';
import {settleChampionArmamentDaily} from './championBlessingAdvancement';
import type {CharacterSheet} from '../../types/pf2e';
import {withMakeshiftStaffItem} from '../rules/spellcasting/makeshiftStaff';
import type {SpellcasterProfile,ImportedFeat,CompanionProfile,DailyResources} from '../../types/pf2e';
import type {SessionRecoveryContext} from './sessionRecovery';
import {nightlyArmorOption} from '../inventoryArmor';
import {endAtDailyPreparations} from '../rules/integration/portableCompiledEffects';
import {settleNightlyVitality} from '../rules/integration/sessionVitality';
import {nightlyRestHp,nightlyConditionReduction,takeDailyRest,wakeRested} from '../restTracking';
import {raiseDead} from '../rules/integration/revivalResources';
import {recoverOwnedCompanion} from '../pf2eCompanions';
import {companionVitality,projectCompanionVitality,resizeCompanionVitality} from './companionVitality';
import {refreshSlots} from '../spellcasting';
import {refreshDailyResources} from '../dailyResources';
import {playSfx} from '../sfx';
import {validCommanderDailyPrep} from '../commanderDrill';
import {collectAttunements} from '../animistApparitions';

export interface DailyPrepPatch {
  spellcasters: SpellcasterProfile[];
  feats: ImportedFeat[];
  companions?: CompanionProfile[];
  daily?: DailyResources;
  animistPrimaryId?: string;
  /** All apparitions attuned to for the day. */
  animistAttuned?: string[];
  /** The apparition Relinquish Control was learned with, when first recorded. */
  boundApparitionId?: string;
  championArmamentChoice?:string;
  rootMagicRecipientId?:string;
}

export function createDailyRecoveryActions({party,partyHp,partyConditions,partyCasters,partyDaily,restClock,setPartyHp,setPartyConditions,setPartyCompiledEffects,setPartyCompanionHp,setBattleMedicineImmunity,setPartyFocus,setPartyCasters,setPartyDaily,setRestClock,setRecoveryLog,setConfirmDailyRest,setDailyPrep,onUpdateCharacter,eligible,dailyRestCheck,currentNode,shortRestsAtNode,setShortRestsAtNode,campaignNowSeconds,advanceClock}:Pick<SessionRecoveryContext,'currentNode'|'shortRestsAtNode'|'setShortRestsAtNode'|'campaignNowSeconds'|'party'|'partyHp'|'partyConditions'|'partyCasters'|'partyDaily'|'restClock'|'setPartyHp'|'setPartyConditions'|'setPartyCompiledEffects'|'setPartyCompanionHp'|'setBattleMedicineImmunity'|'setPartyFocus'|'setPartyCasters'|'setPartyDaily'|'setRestClock'|'setRecoveryLog'|'setConfirmDailyRest'|'setDailyPrep'|'onUpdateCharacter'>&{eligible:CharacterSheet[];dailyRestCheck:{allowed:boolean};advanceClock:(minutes:number,note?:string)=>void}){
  /** What a full night's rest gives back, whether slept or granted by a device. */
  const restoreFromRest=(resting:readonly CharacterSheet[],armored:ReadonlySet<string>,options:ReadonlyMap<string,NonNullable<ReturnType<typeof nightlyArmorOption>>>,summary:string[])=>{
    const rested=new Map(resting.map(p=>[p.id,settleNightlyVitality(p,partyHp[p.id]??p.maxHp,partyConditions[p.id]??[],nightlyRestHp(p),nightlyConditionReduction(p),armored.has(p.id)&&options.get(p.id)?.causesFatigue===true)]));
    for(const p of resting)if(armored.has(p.id)){
      const option=options.get(p.id)!;
      summary.push(p.name+' slept in '+option.name+(option.causesFatigue?' and woke Fatigued.':' without armor-induced fatigue.'));
    }
    for(const p of resting){const result=rested.get(p.id)!;const gain=result.hp-(partyHp[p.id]??p.maxHp);if(gain>0)summary.push(`${p.name} regains ${gain} HP (${result.hp}/${result.maxHp}).`);}
    setPartyHp(prev=>({...prev,...Object.fromEntries([...rested].map(([id,result])=>[id,result.hp]))}));
    setPartyConditions(prev=>({...prev,...Object.fromEntries([...rested].map(([id,result])=>[id,result.conditions]))}));
    setPartyCompanionHp?.(prev=>companionVitality(party.map(pc=>{
      const live=projectCompanionVitality(pc,prev[pc.id]);
      return !resting.includes(pc)?live:{...live,companions:live.companions?.map(c=>recoverOwnedCompanion(c,pc.level))};
    })));
    setPartyFocus(prev=>({...prev,...Object.fromEntries(resting.map((p) => [p.id, p.focusPointsMax]))}));
    setPartyCasters((prev) =>
      ({...prev,...Object.fromEntries(resting.map((p) => [p.id, (prev[p.id] ?? p.spellcasters).map(refreshSlots)]))})
    );
    setPartyDaily((prev) => ({...prev,...Object.fromEntries(resting.map((p) => [p.id, refreshDailyResources({ ...p, spellcasters: partyCasters[p.id] ?? p.spellcasters }, prev[p.id])]))}));
    if (resting.some((p) => partyDaily[p.id]?.vials)) summary.push('Versatile vials refilled.');
    if (resting.some((p) => partyDaily[p.id]?.staff)) summary.push('Prepared staves recharged.');
    if (resting.some((p) => p.focusPointsMax > 0)) summary.push('Focus Points refilled.');
    if (resting.some((p) => p.spellcasters.length > 0)) summary.push('All spell slots restored.');
  };

  const restorative=currentNode.type==='debrief'||currentNode.type==='downtime'?undefined:currentNode.restorative;
  const restorativeKey=(pcId:string)=>currentNode.id+':restorative:'+pcId;
  /** Why this hero cannot use the scene's restorative device now, if anything. */
  const restorativeIssue=(pc:CharacterSheet):string|undefined=>{
    if(!restorative)return 'Nothing here restores a creature';
    const conditions=partyConditions[pc.id]??[],dead=conditions.find(c=>c.name==='Dead');
    if(dead){
      if(!restorative.revivesWithinHours)return 'It cannot return the dead';
      if(campaignNowSeconds===undefined||dead.deathAtSeconds!==undefined&&campaignNowSeconds-dead.deathAtSeconds>restorative.revivesWithinHours*3600)return 'Dead for too long';
      return undefined;
    }
    if(conditions.some(c=>c.name==='Dying'))return 'Resolve Dying first';
    return shortRestsAtNode[restorativeKey(pc.id)]?'Already restored':undefined;
  };
  /** One hero wears the device: the living gain a full night's rest, the recently dead return as raise dead. */
  const handleRestorative=(pcId:string)=>{
    const pc=party.find(p=>p.id===pcId);
    if(!restorative||!pc||restorativeIssue(pc))return;
    if(partyConditions[pc.id]?.some(c=>c.name==='Dead')){
      const returned=raiseDead({...pc,spellcasters:partyCasters[pc.id]??pc.spellcasters,daily:partyDaily[pc.id]??pc.daily},partyConditions[pc.id]??[],Math.round(campaignNowSeconds!)+restorative.minutes*60);
      setPartyHp(prev=>({...prev,[pc.id]:returned.hp}));
      setPartyConditions(prev=>({...prev,[pc.id]:returned.conditions}));
      setPartyCasters(prev=>({...prev,[pc.id]:returned.spellcasters}));
      setPartyFocus(prev=>({...prev,[pc.id]:0}));
      if(returned.daily)setPartyDaily(prev=>({...prev,[pc.id]:returned.daily!}));
      const line=`${restorative.name}: ${pc.name} returns to life with 1 HP, no spells or daily resources, and Clumsy 2, Drained 2 and Enfeebled 2 for a week.`;
      advanceClock(restorative.minutes,line);
      setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
      playSfx('heal');
      return;
    }
    const summary:string[]=[];
    const line=`${restorative.name}: ${pc.name} gains a full night's rest in ${restorative.minutes} minutes.`;
    advanceClock(restorative.minutes,line);
    restoreFromRest([pc],new Set(),new Map(),summary);
    setRestClock(c=>wakeRested(c,pc.id,party.map(p=>p.id)));
    setShortRestsAtNode(prev=>({...prev,[restorativeKey(pc.id)]:1}));
    setRecoveryLog(prev=>[line,...summary,...prev].slice(0,13));
    playSfx('heal');
  };

  /** Rest for the night (8 hours) and make daily preparations. */
  const handleDailyRest = (armoredSleepIds:readonly string[]=[]) => {
    if (!dailyRestCheck.allowed||!Array.isArray(armoredSleepIds)||new Set(armoredSleepIds).size!==armoredSleepIds.length) return;
    const options=new Map(eligible.flatMap(pc=>{const option=nightlyArmorOption(pc);return option?[[pc.id,option] as const]:[];}));
    if(armoredSleepIds.some(id=>!options.has(id)))return;
    const summary: string[] = [];
    const armored=new Set(armoredSleepIds);
    restoreFromRest(party,armored,options,summary);
    setPartyCompiledEffects?.(endAtDailyPreparations);
    setBattleMedicineImmunity({});
    const nextDay = restClock.day + 1;
    setRestClock((c) => takeDailyRest(c, `The party rests 8 hours and spends 1 hour on daily preparations. Day ${nextDay} begins.`));
    setRecoveryLog((prev) => [`Night's rest: Day ${nextDay} begins.`, ...prev.slice(0, 12)]);
    setConfirmDailyRest(false);
    playSfx('heal');
    setDailyPrep({ summary: [`Day ${nextDay} begins.`, ...summary] });
  };

  const handleSaveDailyPrep = (patches: Record<string, DailyPrepPatch>) => {
    if(!validCommanderDailyPrep(party,patches))return;
    const liveParty=party.map(pc=>({...pc,daily:partyDaily[pc.id]??pc.daily}));
    const validated=Object.fromEntries(Object.entries(patches).map(([id,patch])=>{
      const live=liveParty.find(pc=>pc.id===id)?.daily;
      const {rootMagicWards:_,rootMagicGifted:__,...daily}=patch.daily??{};
      return [id,{...patch,daily:{...daily,rootMagicWards:live?.rootMagicWards,rootMagicGifted:live?.rootMagicGifted}}];
    }));
    const rootMagic=prepareRootMagicGifts(liveParty,validated);
    if(!rootMagic)return;
    patches=Object.fromEntries(Object.entries(patches).map(([id,patch])=>[id,{...patch,daily:rootMagic[id]}]));
    // Yesterday's sheet may still carry earlier spent slots; the day's own pool is the one being prepared.
    const attuned=collectAttunements(party,patches);
    if(!attuned)return;
    patches=Object.fromEntries(Object.entries(patches).map(([id,patch])=>{
      const pool=attuned.get(id)?.pool;
      return [id,pool?{...patch,spellcasters:patch.spellcasters.map(s=>s.name===pool.name&&s.castingType===pool.castingType?{...s,spells:pool.spells,signatureSpells:pool.signatureSpells}:s)}:patch];
    }));
    const armaments=new Map<string,CharacterSheet>();
    for(const [id,patch] of Object.entries(patches))if(patch.championArmamentChoice!==undefined){
      const pc=party.find(p=>p.id===id),next=pc&&settleChampionArmamentDaily(pc,patch.championArmamentChoice);
      if(!next)return;armaments.set(id,next);
    }
    setPartyCasters((prev) => {
      const next = { ...prev };
      for (const [id, patch] of Object.entries(patches)) next[id] = patch.spellcasters;
      return next;
    });
    setPartyDaily((prev) => {
      const next = { ...prev };
      for (const [id, patch] of Object.entries(patches)) if (patch.daily) next[id] = patch.daily;
      return next;
    });
    for (const [id, patch] of Object.entries(patches)) {
      const pc = party.find((p) => p.id === id);
      if (!pc || !onUpdateCharacter) continue;
      // Resize live HP and committed roster HP independently; do not publish
      // expedition damage early when only daily preparation choices changed.
      const companions=patch.companions??pc.companions;
      if(companions&&setPartyCompanionHp)setPartyCompanionHp(prev=>({...prev,[id]:resizeCompanionVitality(pc,companions,prev[id]??{})}));
      const prepared={...(armaments.get(id)??pc),companions};
      const persistent=companions?projectCompanionVitality(prepared,resizeCompanionVitality(pc,companions,{})):prepared;
      const {pool:_pool,...attunement}=attuned.get(id)??{pool:undefined};
      // Save the preparations (not today's spent slots) so they carry into future days and sessions.
      onUpdateCharacter(withMakeshiftStaffItem({
        ...persistent,
        spellcasters: patch.spellcasters.map(refreshSlots),
        feats: patch.feats,

        daily: patch.daily ?? pc.daily,
        ...attunement,
      }));
    }
    setDailyPrep(null);
  };
  return {handleDailyRest,handleSaveDailyPrep,handleRestorative,restorative,restorativeIssue};
}
