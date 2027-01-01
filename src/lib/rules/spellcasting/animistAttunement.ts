import type {CharacterSheet,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {characterSourceRevision} from '../../characterSourceFacts';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {animistAttunementCapacity,animistSlotCapacity} from './lateClassSlots';
import catalog from '../../../data/compendium/animist-apparitions.json';

export interface AnimistAttunementSelection {attunedIds:string[];primaryId:string}
type Owner=Pick<CharacterSheet,'className'|'level'|'attributes'|'feats'>;
export function animistApparitionOptions(){
 return catalog.revision===characterSourceRevision?catalog.records.filter(r=>r.rarity==='common').map(r=>({id:r.id,name:r.name})): [];
}
function owned(owner:Owner,sourceId:string,level:number){
 return owner.feats.some(f=>f.category==='Feature'&&f.publishedFeatSourceId===sourceId&&f.level===level&&f.level<=owner.level);
}
export function resolveTraditionGrant(grant:{name:string;rank:number;sourceId:string|null},level:number,tradition:'arcane'|'divine'|'occult'|'primal',focus=false):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(grant.name);
 if(!grant.sourceId||hit?.sourceId!==grant.sourceId||Boolean(hit.fo)!==focus||hit.r!==grant.rank)return;
 // Apparition grants are explicitly divine for this owner even when the
 // ordinary spell list is arcane, occult or primal. Resolve the exact
 // printing through its ordinary legal tradition first; only this
 // source-reviewed acquisition may project it into the apparition pool.
 if(isDniCompendiumSpell(hit))return;
 const ordinary=resolveSpellEntry(grant.name,grant.rank,tradition,level,focus);
 if(ordinary.publishedSpellSourceId===grant.sourceId)return ordinary;
 if(focus||hit.tr.includes(tradition))return;
 const printed=hit.tr.find((t):t is 'arcane'|'divine'|'occult'|'primal'=>t==='arcane'||t==='divine'||t==='occult'||t==='primal');
 if(!printed)return;
 const entry=resolveSpellEntry(grant.name,grant.rank,printed,level,false);
 if(entry.publishedSpellSourceId!==grant.sourceId)return;
 return {...entry,id:ordinary.id,tradition};
}
export function resolveApparitionGrant(grant:{name:string;rank:number;sourceId:string|null},level:number,focus=false){
 return resolveTraditionGrant(grant,level,'divine',focus);
}
/** Build the apparition pool independently of the prepared divine pool.
 * Uncommon apparitions require a separate access authority (not yet supported).
 * No stored actor state is modified by preview or validation. */
export function projectAnimistAttunement(owner:Owner,selection:AnimistAttunementSelection){
 if(owner.className!=='Animist'||owner.level<1||owner.level>8||
    catalog.revision!==characterSourceRevision||
    !owned(owner,'class-features:AHMjKkIx21AoMc9W',1)||
    !owned(owner,'class-features:h825m7hd9qDO3369',1)||
    (owner.level>=7&&!owned(owner,'class-features:bRAjde9LlavcOUuM',7)))return;
 const count=animistAttunementCapacity(owner.level);
 if(!Array.isArray(selection.attunedIds)||selection.attunedIds.length!==count||
    new Set(selection.attunedIds).size!==count||!selection.attunedIds.includes(selection.primaryId))return;
 const records=selection.attunedIds.map(id=>catalog.records.find(r=>r.id===id&&r.rarity==='common'));
 if(records.some(r=>!r))return;
 const attuned=records.filter((r):r is NonNullable<typeof r>=>!!r);
 const primary=attuned.find(r=>r.id===selection.primaryId)!;
 const slotsMax=animistSlotCapacity(owner.level,'apparition');
 const rank=owner.level>=7?4:2;
 const grants=new Map<string,SpellEntry>();
 for(const record of attuned)for(const grant of record.spells){
   if(grant.rank>Math.ceil(owner.level/2))continue;
   // A spell on the do-not-implement list is left out; the rest of its apparition still plays.
   const hit=lookupCompendiumSpell(grant.name);if(hit?.sourceId===grant.sourceId&&isDniCompendiumSpell(hit))continue;
   const entry=resolveApparitionGrant(grant,owner.level);
   // A spell the game deliberately leaves out costs only itself, not the whole apparition.
   if(!entry){const hit=lookupCompendiumSpell(grant.name);if(hit&&hit.sourceId===grant.sourceId&&isDniCompendiumSpell(hit))continue;return;}
   grants.set(grant.sourceId!,entry);
 }
 const vessel=resolveApparitionGrant(primary.vessel,owner.level,true);
 if(!vessel)return;
 const pool:SpellcasterProfile={name:'Animist (Apparition)',castingSource:'class',tradition:'divine',
   castingType:'spontaneous',ability:'wis',proficiencyRank:rank,
   attackBonus:owner.attributes.wis+owner.level+rank,spellDC:10+owner.attributes.wis+owner.level+rank,
   slotsMax,slotsUsed:Object.fromEntries(Object.keys(slotsMax).map(r=>[r,0])),
   spells:[...grants.values()],signatureSpells:[...grants.values()].filter(s=>s.rank>0).map(s=>s.name)};
 return {selection:{attunedIds:[...selection.attunedIds],primaryId:selection.primaryId},pool,
    loreNames:[...new Set(attuned.flatMap(r=>r.lore))],vessel,focusCapacity:owner.level>=7?2:1};
}
/** Retuning during the day is not a new daily preparation and cannot restore
 * previously spent apparition slots. Only a daily reset may initialize uses. */
export function preserveApparitionExpenditure(previous:SpellcasterProfile,projected:SpellcasterProfile):SpellcasterProfile|undefined{
 if(previous.name!=='Animist (Apparition)'||projected.name!==previous.name||
 previous.castingType!=='spontaneous'||projected.castingType!=='spontaneous'||
 previous.castingSource!=='class'||projected.castingSource!=='class'||
 previous.tradition!=='divine'||projected.tradition!=='divine')return;
 const used:Record<number,number>={};
 for(const [r,n] of Object.entries(previous.slotsUsed)){
   const rank=Number(r);
   if(!Number.isSafeInteger(n)||n<0||n>(previous.slotsMax[rank]??0)||n>(projected.slotsMax[rank]??0))return;
   if(rank in projected.slotsMax)used[rank]=n;
 }
 return {...projected,slotsUsed:{...projected.slotsUsed,...used}};
}
