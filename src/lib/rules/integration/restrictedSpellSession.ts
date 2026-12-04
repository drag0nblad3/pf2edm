import type {CharacterSheet,Combatant,SpellcasterProfile} from '../../../types/pf2e';
import {validateRestrictedSpellCampaign,type RestrictedSpellCampaignState} from './restrictedSpellJournal';
import {hasRestrictedSpellCandidate,restrictedSpellCheckpointIssue,sameRestrictedSpellBaseline,validateRestrictedSpellProfile,type RestrictedSpellAuthority} from './restrictedSpellAuthority';
type Failure={ok:false;reason:string};
const fail=(reason:string):Failure=>({ok:false,reason});
const copy=<T,>(v:T):T=>JSON.parse(JSON.stringify(v));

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
    // Ordinary daily preparation may change, but cannot insert an unknown
    // spell or an extra pool. Font/curriculum choices are validated above.
    for(const [rank,list] of Object.entries(current.preparedSlots??{})){
     if(list.some(s=>typeof s.expended!=='boolean'||(!s.font&&!s.curriculum&&s.spellName!==null&&
      !initial.spells.some(sp=>sp.name===s.spellName&&sp.rank>0&&sp.rank<=Number(rank)&&!sp.isFocus&&!sp.isInnate))))return fail('invalid-session-preparation');
    }
    if(current.preparedCantrips!==undefined&&(!Array.isArray(current.preparedCantrips)||
     current.preparedCantrips.length>5||new Set(current.preparedCantrips).size!==current.preparedCantrips.length||
     current.preparedCantrips.some(n=>!initial.spells.some(sp=>sp.name===n&&sp.rank===0&&!sp.isFocus&&!sp.isInnate))))return fail('invalid-session-cantrips');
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
