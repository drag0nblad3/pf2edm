import type {CharacterSheet,DailyResources,SpellcasterProfile} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {slotRanks} from './preparation';
import {sorcererBloodline} from './sorcererAcquisition';

type Owner=Omit<Parameters<typeof ownsReviewedClassFeat>[0],'side'>&{daily?:DailyResources};
interface ExtraSlot {source:string;name:string;className:string;tradition:SpellcasterProfile['tradition'];spells:readonly string[]}
/** Feats that add one spell slot of the caster's highest rank which can cast
 * only the listed spells, whether or not they are in the repertoire. The slot
 * is kept apart from slotsMax so no ordinary cast can ever spend it. */
const EXTRA_SLOTS:readonly ExtraSlot[]=[
 {source:'feats:WHOCaVobY7N3UTtA',name:'Divine Evolution',className:'sorcerer',tradition:'divine',spells:['Heal','Harm']},
 {source:'feats:K3TasgeZLJQ84qtZ',name:'Primal Evolution',className:'sorcerer',tradition:'primal',spells:['Summon Animal','Summon Plant or Fungus']},
];
/** The unspent extra slot of this spellcasting entry, if the owner has one. */
export function extraSlotOf(owner:Owner,sc:SpellcasterProfile):(ExtraSlot&{rank:number})|undefined{
 if(sc.castingType!=='spontaneous'||sc.castingSource&&sc.castingSource!=='class'||sc.archetypeDedicationSourceId)return;
 const row=EXTRA_SLOTS.find(r=>r.tradition===sc.tradition&&ownsReviewedClassFeat({...owner,side:'pc'},{source:r.source,name:r.name,className:r.className,level:4},true));
 const rank=Math.max(0,...Object.entries(sc.slotsMax).filter(([,n])=>n>0).map(([r])=>Number(r)));
 return row&&rank?{...row,rank}:undefined;
}
export const extraSlotSpent=(owner:Owner,source:string)=>!!owner.daily?.classFeatureDailyUses?.includes(source);
export const spendExtraSlot=(owner:Owner,source:string):DailyResources|undefined=>extraSlotSpent(owner,source)?undefined:
 {...owner.daily,classFeatureDailyUses:[...owner.daily?.classFeatureDailyUses??[],source]};

type EvolutionOwner=Pick<CharacterSheet,'level'>&Partial<Pick<CharacterSheet,'className'|'subclass'|'feats'|'spellcasters'>>&{playerSubclass?:string};
const ARCANE_EVOLUTION_ID='feats:qxh4evekG28Gt1vj';
const OCCULT_EVOLUTION_ID='feats:lL2fQJ2oRyBgga8Q';
function ownsSorcererEvolution(pc:EvolutionOwner,sourceId:string,name:string,tradition:'arcane'|'occult',sc:SpellcasterProfile):boolean{
 if(pc.level<4||sc.castingType!=='spontaneous'||sc.tradition!==tradition||sc.archetypeDedicationSourceId)return false;
 if(sorcererBloodline(pc.className??'',pc.playerSubclass??pc.subclass??'')?.tradition!==tradition)return false;
 if((pc.spellcasters??[]).filter(s=>s.castingType==='spontaneous'&&s.tradition===tradition&&!s.archetypeDedicationSourceId).length!==1)return false;
 return Boolean(pc.feats?.some(f=>f.category==='Class'&&f.level>=4&&f.level<=pc.level&&
  normalizeRulesName(f.name)===normalizeRulesName(name)&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===sourceId)));
}
export const hasArcaneEvolution=(pc:EvolutionOwner,sc:SpellcasterProfile)=>ownsSorcererEvolution(pc,ARCANE_EVOLUTION_ID,'Arcane Evolution','arcane',sc);
export const hasOccultEvolution=(pc:EvolutionOwner,sc:SpellcasterProfile)=>ownsSorcererEvolution(pc,OCCULT_EVOLUTION_ID,'Occult Evolution','occult',sc);
function publishedArcaneSpell(name:string){
 const hit=lookupCompendiumSpell(name);
 return hit&&normalizeRulesName(hit.n)===normalizeRulesName(name)&&hit.tr.includes('arcane')&&!hit.fo&&(!hit.ra||hit.ra==='common')?hit:undefined;
}
function publishedMentalOccultSpell(name:string){
 const hit=lookupCompendiumSpell(name);
 return hit&&normalizeRulesName(hit.n)===normalizeRulesName(name)&&hit.tr.includes('occult')&&hit.t.includes('mental')&&!hit.fo&&hit.r>=1&&(!hit.ra||hit.ra==='common')?hit:undefined;
}
/** Arcane Evolution (PC2): record an arcane spell learned via Learn a Spell. */
export function recordArcaneEvolutionLearned(pc:EvolutionOwner,sc:SpellcasterProfile,name:string):SpellcasterProfile{
 if(!hasArcaneEvolution(pc,sc))return sc;
 const hit=publishedArcaneSpell(name);
 if(!hit||hit.r>Math.max(0,...slotRanks(sc))||sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(hit.n))||
  sc.arcaneEvolutionBook?.some(n=>normalizeRulesName(n)===normalizeRulesName(hit.n)))return sc;
 return {...sc,arcaneEvolutionBook:[...(sc.arcaneEvolutionBook??[]),hit.n]};
}
/** Arcane Evolution (PC2): during daily preparations, pick one repertoire spell
 * to be a signature spell today, or one learned arcane spell to temporarily add
 * to the repertoire at a chosen castable rank. */
export function arcaneEvolutionChoices(pc:EvolutionOwner,sc:SpellcasterProfile):{name:string;rank:number;signature:boolean}[]{
 if(!hasArcaneEvolution(pc,sc))return [];
 const seen=new Set<string>(),out:{name:string;rank:number;signature:boolean}[]=[];
 const add=(name:string,rank:number,signature:boolean)=>{const k=normalizeRulesName(name)+':'+rank;if(seen.has(k))return;seen.add(k);out.push({name,rank,signature});};
 const ranks=slotRanks(sc);
 for(const s of sc.spells)if(!s.isFocus&&!s.isInnate&&!s.isCantrip&&ranks.includes(s.rank)&&!(sc.signatureSpells??[]).some(n=>normalizeRulesName(n)===normalizeRulesName(s.name)))add(s.name,s.rank,true);
 for(const name of sc.arcaneEvolutionBook??[]){
  const hit=publishedArcaneSpell(name);
  if(!hit||sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(hit.n)))continue;
  if(hit.r===0||hit.t.includes('cantrip'))add(hit.n,0,false);
  else for(const rank of ranks.filter(r=>r>=hit.r))add(hit.n,rank,false);
 }
 return out.sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
}
export function prepareArcaneEvolutionSpell(pc:EvolutionOwner,sc:SpellcasterProfile,name:string,rank:number):SpellcasterProfile{
 if(!name)return {...sc,arcaneEvolutionPrepared:undefined};
 const choice=arcaneEvolutionChoices(pc,sc).find(c=>normalizeRulesName(c.name)===normalizeRulesName(name)&&c.rank===rank);
 return choice?{...sc,arcaneEvolutionPrepared:{name:choice.name,rank:choice.rank}}:sc;
}
/** Occult Evolution (PC2): once per day (1 minute), choose one mental occult
 * spell you don't know of a rank you can cast and temporarily add it to your
 * repertoire until your next daily preparations. */
export function occultEvolutionChoices(pc:EvolutionOwner,sc:SpellcasterProfile):{name:string;rank:number}[]{
 if(!hasOccultEvolution(pc,sc))return [];
 const ranks=slotRanks(sc),maxRank=Math.max(0,...ranks);
 if(maxRank<1)return [];
 const known=new Set(sc.spells.map(s=>normalizeRulesName(s.name)));
 const out:{name:string;rank:number}[]=[];
 for(const s of listCompendiumSpells(sp=>sp.r>=1&&sp.r<=maxRank&&!sp.fo&&(!sp.ra||sp.ra==='common')&&sp.tr.includes('occult')&&sp.t.includes('mental'))){
  if(known.has(normalizeRulesName(s.n)))continue;
  for(const rank of ranks.filter(r=>r>=s.r))out.push({name:s.n,rank});
 }
 return out.sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
}
export function selectOccultEvolutionSpell(pc:EvolutionOwner,sc:SpellcasterProfile,name:string,rank:number):SpellcasterProfile{
 if(!name)return {...sc,occultEvolutionSpell:undefined};
 if(!hasOccultEvolution(pc,sc)||sc.occultEvolutionSpell)return sc;
 const hit=publishedMentalOccultSpell(name),ranks=slotRanks(sc);
 if(!hit||!ranks.includes(rank)||rank<hit.r||sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(hit.n)))return sc;
 return {...sc,occultEvolutionSpell:{name:hit.n,rank}};
}
export const clearOccultEvolutionSpell=(sc:SpellcasterProfile):SpellcasterProfile=>sc.occultEvolutionSpell?{...sc,occultEvolutionSpell:undefined}:sc;
/** Pure daily projection for Arcane Evolution and Occult Evolution. */
export function projectSorcererEvolutionSpells(pc:EvolutionOwner,sc:SpellcasterProfile):SpellcasterProfile{
 let next=sc;
 if(next.arcaneEvolutionPrepared&&hasArcaneEvolution(pc,next)){
  const choice=arcaneEvolutionChoices(pc,next).find(c=>normalizeRulesName(c.name)===normalizeRulesName(next.arcaneEvolutionPrepared!.name)&&c.rank===next.arcaneEvolutionPrepared!.rank);
  if(choice)next=choice.signature?{...next,signatureSpells:[...(next.signatureSpells??[]),choice.name]}:{...next,spells:[...next.spells,resolveSpellEntry(choice.name,choice.rank,'arcane',pc.level)]};
 }
 if(next.occultEvolutionSpell&&hasOccultEvolution(pc,next)){
  const hit=publishedMentalOccultSpell(next.occultEvolutionSpell.name),ranks=slotRanks(next);
  if(hit&&ranks.includes(next.occultEvolutionSpell.rank)&&next.occultEvolutionSpell.rank>=hit.r&&!next.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(hit.n))){
   next={...next,spells:[...next.spells,resolveSpellEntry(hit.n,next.occultEvolutionSpell.rank,'occult',pc.level)]};
  }
 }
 return next;
}
