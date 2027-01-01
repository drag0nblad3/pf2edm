import {checkCreatureLine,getTargetVisibilityState} from './visibility';
import {hasCondition} from './conditionState';
import {ownsLowLevelSource,lowLevelSkillSources,canLeadExpert,followerCircumstance} from '../exploration/lowLevelSkillFeats';
import type {CharacterSheet,Combatant,CombatEncounterData,GridTile,MapLightSource} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {ownsScoutDedication} from '../imports/archetypeGrants';
import {hazardPerceptionRank} from '../exploration/hazardChecks';
import {hasImprovedScout} from '../imports/runtimeModifiers';
import {canParticipate} from '../../campaigns/challengeChecks';
import {applyCombatConditionGrants} from '../integration/combatConditionGrants';
import {applyOracularWarning} from '../integration/oracleActions';
import {lookupEquipment} from '../../equipmentCompendium';
import type {NumericModifier} from '../resolution/modifiers';
type ExplorationLog={actorName:string;summary:string;detail:string};

export function repeatedOpeningCantrip(pc:CharacterSheet){
  const spells=[...pc.spellcasters.flatMap(c=>c.spells),...pc.focusSpells];
  return (['shield','light'] as const).find(key=>spells.some(s=>s.rank===0&&s.name.trim().toLowerCase()===key));
}

export function encounterScoutFacts(party:CharacterSheet[],explorationLogs:ExplorationLog[]){
  // Scout grants the party a +1 circumstance initiative bonus.
  const mobileParty=party.filter(canParticipate);
  const dedicationScouts=mobileParty.filter(p=>ownsScoutDedication(p)&&(p.explorationActivity==='Scout'||p.explorationActivity==='Avoid Notice'));
  const guides=mobileParty.filter(p=>p.explorationActivity==='Scout'&&matchesAncestryFeat(['yaksha'],p.ancestry,p.heritage)&&ownedFixedAncestrySource(p.feats,p.level,{feat:'Unwavering Guide',sourceId:'feats:lroRguweCwS6hosD'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'));
  const incredibleScouts=mobileParty.filter(p=>p.explorationActivity==='Scout'&&(hazardPerceptionRank(p)??0)>=6&&ownsLowLevelSource(p,'feats:aFoVHsuInMOkTZoQ',11,'General'));
  const scoutPc = dedicationScouts[0]??guides[0]??incredibleScouts[0]??mobileParty.find((p) => p.explorationActivity === 'Scout');
  const hasPartyScout = Boolean(scoutPc);
  const improvedScoutIds = new Set(mobileParty.filter(p=>p.explorationActivity==='Scout'&&(hasImprovedScout(p)||incredibleScouts.includes(p))).map(p=>p.id));
  if (scoutPc) {
    explorationLogs.push({
      actorName: scoutPc.name,
      summary: dedicationScouts.length?'Exploration · Scout Dedication (+2 Party Initiative)':guides.length?'Exploration · Unwavering Guide (+2 Party Initiative)':incredibleScouts.length?'Exploration · Incredible Scout':improvedScoutIds.size ? 'Exploration · Scout (Eye of Ozem)' : 'Exploration · Scout (+1 Party Initiative)',
      detail: dedicationScouts.length?'Scout Dedication grants a +2 circumstance bonus to party initiative; Avoid Notice may continue alongside scouting.':guides.length?'Unwavering Guide grants the entire party a +2 circumstance bonus to initiative.':incredibleScouts.length?'Incredible Scout grants +2 circumstance initiative to the scout’s allies.':improvedScoutIds.size ? 'Scouting grants +1 circumstance to initiative, or +2 to allies of an Eye of Ozem scout.' : `${scoutPc.name} scouts ahead, granting every Pathfinder ally a +1 circumstance bonus to Initiative.`,
    });
  }

  // Find best expert ally for Follow the Expert (prefers Avoid Notice Stealth expert, else highest Perception)
  const avoidNoticeExpert = [...mobileParty]
    .filter((p) => p.explorationActivity === 'Avoid Notice' && canLeadExpert(p, p.skills?.stealth?.profRank ?? 0))
    .sort((a, b) => (b.skills?.stealth?.modifier ?? 0) - (a.skills?.stealth?.modifier ?? 0))[0];

  return {mobileParty,dedicationScouts,hasPartyScout,improvedScoutIds,avoidNoticeExpert,partyScoutBonus:(id:string)=>dedicationScouts.length||guides.length||[...improvedScoutIds].some(s=>s!==id)?2:hasPartyScout?1:0};
}

export function applyRepeatSpellPartyBuffs(combatants:Combatant[],repeatSpellPartyBuffs:readonly {name:'Courageous'|'Blessed';casterName:string}[]){
  if (repeatSpellPartyBuffs.length > 0) {
    combatants = combatants.map((c) => {
      if (c.side !== 'pc') return c;
      return applyCombatConditionGrants(c,repeatSpellPartyBuffs.map(buff=>({name:buff.name,durationRounds:1})));
    });
  }

  return combatants;
}

export function applyEncounterOracularWarning(combatants:Combatant[],party:CharacterSheet[],explorationLogs:ExplorationLog[]){
  // Oracular Warning: the oracle chose (at daily preparations) to warn allies whenever initiative is rolled.
  for (const pc of party) {
    if (!pc.daily?.oracularWarning) continue;
    const warned = applyOracularWarning(combatants, `comb-pc-${pc.id}`);
    if (!warned.ok) continue;
    combatants = warned.state;
    explorationLogs.push({ actorName: pc.name, summary: 'Oracular Warning (cursebound)', detail: warned.detail });
  }

  return combatants;
}

/** The pendant only contributes during a real Follow the Expert check.
 * Physical inventory and an unprojected item-bonus basis are required; the
 * initiative owner stacks the contribution with existing worn item bonuses. */
export function followExpertItemModifiers(pc:CharacterSheet):NumericModifier[]{
 if(pc.explorationActivity!=='Follow the Expert')return [];
 const skill=pc.skills?.stealth,rank=skill?.profRank,dex=pc.attributes?.dex;
 const nativeBase=pc.source==='builder'&&Number.isSafeInteger(pc.level)&&pc.level>=1&&pc.level<=20&&Number.isSafeInteger(dex)&&rank!==undefined&&[0,2,4,6,8].includes(rank)&&skill?.modifier===dex!+(rank?pc.level+rank:0);
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1'&&!nativeBase)return [];
 const id='equipment:eRDtYkNm8lQHwo4g',source=lookupEquipment(id),items=pc.inventory??[];
 if(source?.type!=='equipment'||source.license!=='ORC'||source.usage!=='worn'||!source.t.includes('invested')||
    !source.d.includes('you gain a +1 item bonus to checks when you Follow the Expert.'))return [];
 return items.some(i=>i.equipmentSourceId===id&&i.name===source.n&&i.quantity===1&&i.carryState==='worn'&&i.invested&&!i.containerId&&
    !i.linkedConsumableId&&!i.linkedWeaponId&&!i.linkedShield&&items.filter(x=>x.id===i.id).length===1)?[{source:id+':follow-the-expert',type:'item',value:1}]:[];
}

/** Actual untrained Follow the Expert proficiency, also consumed by the
 * group detection check. The caller establishes the qualified expert. */
export function followExpertUntrainedProficiency(pc:CharacterSheet):number{
 const learns=matchesAncestryFeat(['awakened-animal'],pc.ancestry,pc.heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,{feat:'Learn by Watching',sourceId:'feats:Z3zahFC7SzzkX6Cs'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
 return pc.level+(learns?2:0);
}

export function followExpertStealth(pc:CharacterSheet,avoidNoticeExpert:CharacterSheet,initCircBonus:number){
  // Follow the Expert grants level if untrained and a rank bonus.
  const expertRank = avoidNoticeExpert.skills?.stealth?.profRank ?? 4;
  const followCirc = followerCircumstance(pc,expertRank,avoidNoticeExpert.skills?.stealth?.profRank===expertRank?avoidNoticeExpert:undefined);
  const ownStealth = pc.skills?.stealth;
  const effectiveStealth =
    ownStealth && ownStealth.profRank > 0
      ? ownStealth.modifier
      : (ownStealth?.modifier ?? 0) + followExpertUntrainedProficiency(pc);
  const totalCirc = Math.max(initCircBonus, followCirc);
  return {effectiveStealth,totalCirc};
}

/** Resolve once after opening detection is known and before initiative slots are sorted. */
export function applyAurochsOpeningInitiative(combatants:Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,lights:MapLightSource[],logs:ExplorationLog[]){
 const owners=combatants.filter(c=>c.side==='pc'&&!c.defeated&&!c.masterCombatantId&&
 ((c.skillRanks?.diplomacy??0)>=2||(c.skillRanks?.intimidation??0)>=2)&&ownsLowLevelSource(c,lowLevelSkillSources.aurochs,3,'Skill'));
 if(!owners.length)return combatants;
 return combatants.map(enemy=>{
  if(enemy.side!=='enemy'||enemy.defeated||!enemy.traits?.some(t=>t.toLowerCase()==='orc')||hasCondition(enemy,'Blinded'))return enemy;
  const visible=owners.find(owner=>!checkCreatureLine(enemy,owner,tiles).blocked&&getTargetVisibilityState(enemy,owner,encounter,tiles,lights,encounter.darknessZones??[]).state!=='hidden');
  if(!visible)return enemy;
  logs.push({actorName:visible.name,summary:'Aurochs-Headed',detail:enemy.name+' takes a –1 initiative penalty.'});
  return {...enemy,initiative:enemy.initiative-1};
 });
}
