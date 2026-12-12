import type {Combatant} from '../../../types/pf2e';
import type {RuleElement} from '../core/contracts';
import {characterSourceRevision} from '../../characterSourceFacts';
import {resistanceValue} from './ownedDefenseTranslation';

/** Reviewed pinned passive armor-dependent defense. The existing registry
 * owns resistance projection; this adapter binds the live armor predicate
 * and exact class-owned source, not an arbitrary actor flag or feat name. */
const armorDefenses=[{
 id:'class-features:qbTwR81TKsv4fOHk',name:"Guardian's Armor",className:'Guardian',level:1,
 categories:['medium','heavy'],type:'physical',value:'1 + floor(@actor.level / 2)',
}] as const;
type Owner=Partial<Pick<Combatant,'id'|'side'|'level'|'feats'|'className'|'wearingArmor'|'wornArmorCategory'>>;
export function ownedClassArmorDefenseElements(actor:Owner):RuleElement[]{
 if(actor.side!=='pc'||!actor.id||!actor.wearingArmor||!actor.wornArmorCategory||!Number.isSafeInteger(actor.level))return [];
 return armorDefenses.flatMap(r=>{
  if(actor.className!==r.className||actor.level!<r.level||!r.categories.some(c=>c===actor.wornArmorCategory))return [];
  const records=actor.feats?.filter(f=>f.publishedFeatSourceId===r.id&&f.category==='Feature'&&f.level===r.level&&f.name===r.name)??[];
  const value=resistanceValue(r.value,actor.level!);
  if(records.length!==1||value===undefined)return [];
  return [{id:JSON.stringify([actor.id,r.id,0]),type:'Resistance',source:{id:r.id,name:r.name,kind:'feat' as const,edition:'remaster' as const,origin:'foundryvtt/pf2e@'+characterSourceRevision},data:{type:r.type,value}}];
 });
}

export {armorDefenses as classArmorDefenseBindings};
