import type { ConsumableItem, SpellcasterProfile, SpellEntry } from '../types/pf2e';
import { lookupEquipment, lookupEquipmentByName } from './equipmentCompendium';
import { lookupCompendiumSpell, normalizeRulesName } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';
import type { CastOption } from './spellcasting';

export function genericScrollRank(name:string){
 const m=/^scroll of (\d{1,2})(?:st|nd|rd|th)-rank spell$/i.exec(name.trim());
 const r=m?Number(m[1]):0;
 return r>=1&&r<=10?r:undefined;
}
export function genericScrollRecord(rank:number){
 const suffix=rank===1?'st':rank===2?'nd':rank===3?'rd':'th';
 return lookupEquipmentByName('Scroll of '+rank+suffix+'-rank Spell','consumable');
}
export function scrollIdentity(item:Pick<ConsumableItem,'name'|'category'|'compendiumId'|'scrollSpell'>){
 if(item.category!=='scroll')return;
 const record=item.compendiumId?lookupEquipment(item.compendiumId):undefined;
 if(item.compendiumId&&(!record||!record.t.includes('scroll')))return;
 const generic=genericScrollRank(item.name);
 const m=generic?null:/^scroll of (.+?)(?: \(rank (\d{1,2})\))?$/i.exec(item.name.trim());
 const name=generic?item.scrollSpell:m?.[1];
 if(!name)return;
 const spell=lookupCompendiumSpell(name);
 if(!spell||normalizeRulesName(spell.n)!==normalizeRulesName(name)||spell.r<1||spell.fo||spell.t.some(t=>['cantrip','focus','ritual'].includes(t))||!spell.tr.length)return;
 const rank=generic??(m?.[2]?Number(m[2]):spell.r);
 if(!Number.isInteger(rank)||rank<spell.r||rank>10)return;
 if(record&&genericScrollRank(record.n)!==undefined&&genericScrollRank(record.n)!==rank)return;
 return {spell,rank};
}
export function bindScrollSpell(item:ConsumableItem,name:string):ConsumableItem|undefined{
 if(!genericScrollRank(item.name)||item.scrollSpell||item.usedThisSession>0||item.quantity!==1)return;
 const next={...item,scrollSpell:name.trim()};
 const identity=scrollIdentity(next);
 return identity?{...next,scrollSpell:identity.spell.n,effectNote:'Contains rank '+identity.rank+' '+identity.spell.n+'. Resolve published casting requirements.'}:undefined;
}
export function scrollCasters(item:ConsumableItem,casters:readonly SpellcasterProfile[]){
 const identity=scrollIdentity(item);
 return identity?casters.flatMap((sc,index)=>sc.castingType!=='innate'&&identity.spell.tr.includes(sc.tradition)?[{sc,index}]:[]):[];
}
export function scrollCastOptions(item:ConsumableItem,casters:readonly SpellcasterProfile[],level:number):CastOption[]{
 const identity=scrollIdentity(item);
 if(!identity||item.usedThisSession>=item.quantity||identity.rank>3)return [];
 const name=normalizeRulesName(identity.spell.n);
 // Only spells whose supported execution path is understood. Other spells are
 // kept as identified, expendable manual items instead of fabricating effects.
 if(!['heal','force barrage','sure strike'].includes(name))return [];
 return scrollCasters(item,casters).map(({sc,index})=>{
  const base=resolveSpellEntry(identity.spell.n,identity.rank,sc.tradition,level);
  const spell:SpellEntry={...base,rank:identity.rank,isCantrip:false,isFocus:false,isInnate:false,traits:identity.spell.t};
  if(name==='heal'){spell.actions='variable';spell.targetType='singleAlly';spell.rangeFt=30;spell.healFormula=identity.rank+'d8+'+identity.rank*8;}
  if(name==='force barrage'){const darts=1+Math.floor((identity.rank-1)/2);spell.actions='variable';spell.targetType='singleEnemy';spell.rangeFt=120;spell.damageFormula=darts+'d4+'+darts;spell.damageType='force';}
  if(name==='sure strike'){spell.actions=1;spell.targetType='self';spell.rangeFt=0;spell.conditionApplied={name:'Sure Strike',durationRounds:1};}
  return {key:'scroll:'+item.id+':'+index,kind:'scroll',casterIndex:index,spell,ranks:[],defaultRank:identity.rank,remaining:item.quantity-item.usedThisSession,usable:true,scrollItemId:item.id};
 });
}
