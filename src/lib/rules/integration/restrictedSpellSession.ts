import type {CharacterSheet,Combatant,SpellcasterProfile} from '../../../types/pf2e';
import {cantripLimit} from '../../spellcasting';
import {preparedSlotRank} from '../spellcasting/dailySlotUses';
import {approvedClericPreparation} from './clericDomains';
import {equalJson} from '../core/predicates';
import {validateRestrictedSpellCampaign,type RestrictedSpellCampaignState} from './restrictedSpellJournal';
import {hasRestrictedSpellCandidate,restrictedSpellCheckpointIssue,sameRestrictedSpellBaseline,validateRestrictedSpellProfile,type RestrictedSpellAuthority} from './restrictedSpellAuthority';
type Failure={ok:false;reason:string};
const fail=(reason:string):Failure=>({ok:false,reason});
const copy=<T,>(v:T):T=>JSON.parse(JSON.stringify(v));
const sameJson=(a:unknown,b:unknown):boolean=>a===undefined||b===undefined?a===b:
 equalJson(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));

/** Project authority for only the actual encounter party, with current session
 * preparations (not stale roster preparations). Campaign journal/roster
 * establish permanent identity, capacities and spellbook. Session storage
 * may hold valid preparation choices and expenditure, not new acquisitions.
 * Session progress is the local offline trust boundary, not receipt proof. */
export function restrictedSpellSessionAuthority(campaign:RestrictedSpellCampaignState,party:readonly CharacterSheet[]):
 Failure|{ok:true;authority:RestrictedSpellAuthority}{
 const checked=validateRestrictedSpellCampaign(campaign);if(!checked.ok)return checked;
 const result=new Map<string,ReadonlyMap<number,Readonly<SpellcasterProfile>>>();
 const owners=new Set<string>();
 try{
  for(const live of party){
   const matches=campaign.roster.filter(s=>s.id===live.id);
   if(matches.length!==1||owners.has(live.id))return fail('unknown-or-duplicate-party-owner');
   owners.add(live.id);
   const roster=matches[0],id='comb-pc-'+live.id,expected=checked.authority.get(id);
   if(live.level!==roster.level||live.source!==roster.source||live.className!==roster.className||
      live.subclass!==roster.subclass)return fail('stale-session-character');
   const indices=new Set([...live.spellcasters.map((_,i)=>i),...(expected?.keys()??[])]);
   const bound=new Map<number,Readonly<SpellcasterProfile>>();
   for(const i of indices){
    const current=live.spellcasters[i],initial=expected?.get(i);
    if(!initial&&!hasRestrictedSpellCandidate(current))continue;
    if(!initial||!current||!validateRestrictedSpellProfile(current,live.level,live.id)||
     !sameRestrictedSpellBaseline(current,initial))return fail('stale-or-unapproved-session-caster');
    // Full-list clerics and spellbook casters have different ordinary access.
    // Keep the immutable roster baseline and restricted slots unchanged.
    const allowed=(name:string,rank:number)=>initial.fontAcquisition?
      approvedClericPreparation(initial,name,rank):
      initial.spells.some(sp=>sp.name===name&&!sp.isFocus&&!sp.isInnate&&(rank===0?sp.rank===0:sp.rank>0&&sp.rank<=rank));
    for(const [rank,list] of Object.entries(current.preparedSlots??{})){
     if(list.some(s=>typeof s.expended!=='boolean'||(!s.font&&!s.curriculum&&s.spellName!==null&&
      !allowed(s.spellName,preparedSlotRank(s,Number(rank))))))return fail('invalid-session-preparation');
    }
    if(current.preparedCantrips!==undefined&&(!Array.isArray(current.preparedCantrips)||
     current.preparedCantrips.length>Math.max(cantripLimit(roster,current),cantripLimit(live,current))||new Set(current.preparedCantrips).size!==current.preparedCantrips.length||
     current.preparedCantrips.some(n=>!allowed(n,0))))return fail('invalid-session-cantrips');
    bound.set(i,copy(current));
   }
   if(bound.size)result.set(id,bound);
  }
 }catch{return fail('malformed-session-caster');}
 return {ok:true,authority:result};
}
/** Validate a completed encounter's restricted profiles before session
 * resource settlement. Does not perform HP/XP/other caster settlement.
 * Must receive the frozen authority from encounter start, not rebuild it
 * from the completed encounter. Exact debit receipts remain a separate task. */
export function validateRestrictedSpellSettlement(actors:readonly Combatant[],authority:RestrictedSpellAuthority):
 Failure|{ok:true;spellcastersByPc:Record<string,SpellcasterProfile[]>}{
 const result:Record<string,SpellcasterProfile[]>={};
 try{
  const seen=new Set<string>();
  for(const actor of actors){
   if(seen.has(actor.id))return fail('duplicate-encounter-actor');seen.add(actor.id);
   if(restrictedSpellCheckpointIssue(actor,authority))return fail('restricted-resource-settlement-rejected');
   if(authority.has(actor.id)){
    if(!actor.sourceCharacterId||!actor.spellcasters)return fail('missing-encounter-caster');
    result[actor.sourceCharacterId]=copy(actor.spellcasters);
   }
  }
  for(const id of authority.keys())if(!seen.has(id))return fail('missing-encounter-owner');
 }catch{return fail('malformed-encounter-settlement');}
 return {ok:true,spellcastersByPc:result};
}

/** Resume candidates using the current roster's immutable profile and the
 * exact saved preparation/spend state. Never silently refresh a missing
 * candidate on resume or accept a shifted caster index. A fresh session
 * inherits the roster's recorded resources; only a rest refreshes them. Legacy caster reconciliation
 * remains the host's responsibility; this result touches restricted owners
 * only and returns the initial encounter-authority projection. */
export function restoreRestrictedSessionCasters(campaign:RestrictedSpellCampaignState,
 party:readonly CharacterSheet[],saved:Readonly<Record<string,readonly SpellcasterProfile[]>>|undefined,
 mode:'new-session'|'resume'):
 Failure|{ok:true;party:CharacterSheet[];authority:RestrictedSpellAuthority}{
 const checked=validateRestrictedSpellCampaign(campaign);if(!checked.ok)return checked;
 if(mode==='new-session'&&saved!==undefined)return fail('fresh-session-cannot-resume-progress');
 if(mode==='resume'&&(!saved||typeof saved!=='object'||Array.isArray(saved)))return fail('missing-session-caster-progress');
 try{
  const live:CharacterSheet[]=[];
  for(const sheet of party){
   const expected=checked.authority.get('comb-pc-'+sheet.id);
   const stored=saved?.[sheet.id];
   if(mode==='resume'&&stored!==undefined&&!Array.isArray(stored))return fail('malformed-session-caster-progress');
   if(mode==='resume'&&expected&&(!stored||stored.length!==sheet.spellcasters.length))return fail('missing-or-shifted-session-caster');
   if(stored?.some((sc,i)=>hasRestrictedSpellCandidate(sc)&&!expected?.has(i)))return fail('unapproved-saved-caster');
   const profiles=sheet.spellcasters.map((sc,i)=>{
    if(!expected?.has(i))return sc;
    if(mode==='new-session')return sc;
    const old=stored![i];
    if(!old||!sameRestrictedSpellBaseline(old,sc))throw Error('stale-restricted-caster');
    return {...sc,slotsUsed:copy(old.slotsUsed),preparedSlots:copy(old.preparedSlots),
     preparedCantrips:old.preparedCantrips===undefined?undefined:copy(old.preparedCantrips),
     curriculum:sc.curriculum?{...sc.curriculum,cantripName:old.curriculum!.cantripName}:undefined};
   });
   live.push({...sheet,spellcasters:profiles});
  }
  const authority=restrictedSpellSessionAuthority(campaign,live);
  return authority.ok?{ok:true,party:live,authority:authority.authority}:authority;
 }catch{return fail('invalid-session-caster-progress');}
}

/** Apply only the authorized caster indices to the current session profiles.
 * Unrelated casters and characters are not copied from the encounter payload.
 * The caller separately settles legacy caster resources and other results.
 * Reject stale session baselines or preparations before any mutation. */
export function mergeRestrictedSpellSettlement(party:readonly CharacterSheet[],actors:readonly Combatant[],
 authority:RestrictedSpellAuthority):Failure|{ok:true;party:CharacterSheet[]}{
 const settled=validateRestrictedSpellSettlement(actors,authority);if(!settled.ok)return settled;
 try{
  const seen=new Set<string>(),updated:CharacterSheet[]=[];
  for(const sheet of party){
   const id='comb-pc-'+sheet.id,expected=authority.get(id);
   if(seen.has(id))return fail('duplicate-session-owner');seen.add(id);
   if(!expected){updated.push(sheet);continue;}
   const synthetic={id,side:'pc',sourceCharacterId:sheet.id,level:sheet.level,spellcasters:sheet.spellcasters} as Combatant;
   if(restrictedSpellCheckpointIssue(synthetic,authority))return fail('stale-session-before-settlement');
   const actual=settled.spellcastersByPc[sheet.id];
   for(const [i,initial] of expected){
    // Compare the exact initial spend as well: a second settlement or
    // intervening resource edit must not overwrite the current session.
    const current=sheet.spellcasters[i];
    if(!sameJson(current.slotsUsed,initial.slotsUsed)||
      !sameJson(current.preparedSlots,initial.preparedSlots)||
      !actual?.[i])return fail('session-resources-changed-before-settlement');
   }
   updated.push({...sheet,spellcasters:sheet.spellcasters.map((sc,i)=>expected.has(i)?copy(actual[i]):sc)});
  }
  for(const id of authority.keys())if(!seen.has(id))return fail('missing-session-owner');
  return {ok:true,party:updated};
 }catch{return fail('malformed-session-settlement');}
}
