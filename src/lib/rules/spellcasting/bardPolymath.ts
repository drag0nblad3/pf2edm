import type { CharacterSheet, SpellcasterProfile } from '../../../types/pf2e';
import { lookupCompendiumSpell, normalizeRulesName } from '../../pf2eRulesCompendium';
import { resolveSpellEntry } from '../../pf2eCompendium';
import { ownsBardFeat } from '../integration/bardFeatures';
import { slotRanks } from './preparation';

type Owner=Pick<CharacterSheet,'level'>&Partial<Pick<CharacterSheet,'className'|'feats'|'spellcasters'>>;
export function hasEsotericPolymath(pc:Owner,sc:SpellcasterProfile):boolean{
 return pc.level>=2&&ownsBardFeat(pc,'Esoteric Polymath')&&sc.castingType==='spontaneous'&&sc.tradition==='occult'&&
  (pc.spellcasters??[]).filter(s=>s.castingType==='spontaneous'&&s.tradition==='occult').length===1;
}
function publishedBookSpell(name:string){
 const hit=lookupCompendiumSpell(name);
 return hit&&normalizeRulesName(hit.n)===normalizeRulesName(name)&&hit.tr.includes('occult')&&!hit.fo&&(!hit.ra||hit.ra==='common')?hit:undefined;
}
/** Learning eligibility/cost must have been resolved externally before recording. */
export function recordPolymathLearned(pc:Owner,sc:SpellcasterProfile,name:string):SpellcasterProfile{
 if(!hasEsotericPolymath(pc,sc))return sc;
 const hit=publishedBookSpell(name);
 if(!hit||hit.r>Math.max(0,...slotRanks(sc))||sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(hit.n))||
  sc.polymathBook?.some(n=>normalizeRulesName(n)===normalizeRulesName(hit.n)))return sc;
 return {...sc,polymathBook:[...(sc.polymathBook??[]),hit.n]};
}
export function polymathChoices(pc:Owner,sc:SpellcasterProfile):{name:string;rank:number;signature:boolean}[]{
 if(!hasEsotericPolymath(pc,sc))return [];
 const seen=new Set<string>(),out:{name:string;rank:number;signature:boolean}[]=[];
 const add=(name:string,rank:number,signature:boolean)=>{
   const key=normalizeRulesName(name)+':'+rank;
   if(seen.has(key))return;seen.add(key);out.push({name,rank,signature});
 };
 const ranks=slotRanks(sc);
 for(const s of sc.spells)if(!s.isFocus&&!s.isInnate&&!s.isCantrip&&ranks.includes(s.rank)&&!(sc.signatureSpells??[]).some(n=>normalizeRulesName(n)===normalizeRulesName(s.name)))add(s.name,s.rank,true);
 for(const name of sc.polymathBook??[]){
   const hit=publishedBookSpell(name);
   if(!hit||sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(hit.n)))continue;
   if(hit.r===0||hit.t.includes('cantrip'))add(hit.n,0,false);
   else for(const rank of ranks.filter(r=>r>=hit.r))add(hit.n,rank,false);
 }
 return out.sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
}
export function preparePolymathSpell(pc:Owner,sc:SpellcasterProfile,name:string,rank:number):SpellcasterProfile{
 if(!name)return {...sc,polymathPrepared:undefined};
 const choice=polymathChoices(pc,sc).find(c=>normalizeRulesName(c.name)===normalizeRulesName(name)&&c.rank===rank);
 return choice?{...sc,polymathPrepared:{name:choice.name,rank:choice.rank}}:sc;
}
/** Pure daily projection. Permanent repertoire and signature data remain unchanged;
 * actual slots are debited on the original caster profile by the cast planner. */
export function projectPolymathSpell(pc:Owner,sc:SpellcasterProfile):SpellcasterProfile{
 const selected=sc.polymathPrepared;
 if(!selected)return sc;
 const choice=polymathChoices(pc,sc).find(c=>normalizeRulesName(c.name)===normalizeRulesName(selected.name)&&c.rank===selected.rank);
 if(!choice)return sc;
 if(choice.signature)return {...sc,signatureSpells:[...(sc.signatureSpells??[]),choice.name]};
 return {...sc,spells:[...sc.spells,resolveSpellEntry(choice.name,choice.rank,'occult',pc.level)]};
}
