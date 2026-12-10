import type {CharacterSheet,SceneHazardPlacement} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {creatureXp} from '../pf2eRules';

/** Simple hazards use one fifth of the equivalent creature XP. Award only
 * after a native disable or spent trigger, never for detection or avoidance.
 * This is a ledger reward, not a campaign advancement gate. */
export function hazardResolutionXp(placement:SceneHazardPlacement,partyLevel:number){
 if(placement.complex||!Number.isSafeInteger(placement.level)||!Number.isSafeInteger(partyLevel)||partyLevel<1||partyLevel>20)return;
 return creatureXp(placement.level,partyLevel)/5;
}
export function hazardPartyLevel(progress:SavedSessionProgress,party:readonly Pick<CharacterSheet,'id'|'level'>[]){
 const ids=Object.keys(progress.partyHp),expected=progress.partyIds??ids;
 if(!ids.length||expected.length!==ids.length||party.length!==ids.length||new Set(party.map(p=>p.id)).size!==party.length||
    new Set(expected).size!==expected.length||expected.some(id=>!ids.includes(id))||
    party.some(p=>!ids.includes(p.id)||!Number.isSafeInteger(p.level)||p.level<1||p.level>20))return;
 // Campaigns use a common milestone level. Do not silently pick a level for
 // a mixed-level party; that policy needs to be supplied by its owner.
 if(party.some(p=>p.level!==party[0].level))return;
 return party[0].level;
}
export function awardHazardResolutionXp(progress:SavedSessionProgress,placement:SceneHazardPlacement,party:readonly Pick<CharacterSheet,'id'|'level'>[]):SavedSessionProgress|undefined{
 const level=hazardPartyLevel(progress,party),state=progress.simpleHazardStates?.[placement.id];
 if(level===undefined||!state||state.sourceId!==placement.sourceId||state.placementId!==placement.id||
    !['disabled','spent'].includes(state.phase))return;
 if(state.phase==='spent'&&!progress.simpleHazardReceipts?.[placement.id])return;
 const xp=hazardResolutionXp(placement,level);
 if(xp===undefined)return;
 const id='xp-hazard-'+placement.id,existing=(progress.xpLedger??[]).filter(e=>e.id===id);
 if(existing.length)return existing.length===1&&existing[0].xp===xp&&existing[0].category==='combat'?progress:undefined;
 if(xp===0)return progress;
 return {...progress,xpLedger:[...(progress.xpLedger??[]),{id,label:placement.name+' — hazard overcome',xp,category:'combat'}]};
}
