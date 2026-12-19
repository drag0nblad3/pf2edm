import type {CharacterSheet,Combatant,DailyResources} from '../../../types/pf2e';
import {ownsLowLevelSource} from './lowLevelSkillFeats';

export const ROOT_MAGIC_SOURCE='feats:22P7IFyhrF7Fbw8B';
export function rootMagicGiftBonus(pc:CharacterSheet):number{
 const rank=pc.skills?.occultism?.profRank??0;
 return [2,4,6,8].includes(rank)&&ownsLowLevelSource(pc,ROOT_MAGIC_SOURCE,1,'Skill')?rank===8?3:rank>=4?2:1:0;
}
type Choice={daily?:DailyResources;rootMagicRecipientId?:string};
/** The whole daily preparation batch owns the gifts. A player cannot give
 * their own PC a talisman, repeat the same owner's gift, or select a nonparty target. */
export function prepareRootMagicGifts(party:readonly CharacterSheet[],patches:Readonly<Record<string,Choice>>):Record<string,DailyResources>|undefined{
 const result:Record<string,DailyResources>={};
 if(new Set(party.map(p=>p.id)).size!==party.length)return;
 for(const pc of party){
  const d={...patches[pc.id]?.daily??pc.daily??{}};
  result[pc.id]=d;
 }
 for(const [ownerId,patch] of Object.entries(patches)){
  if(patch.rootMagicRecipientId===undefined)continue;
  const owner=party.find(p=>p.id===ownerId),target=party.find(p=>p.id===patch.rootMagicRecipientId);
  const bonus=owner?rootMagicGiftBonus(owner):0;
  if(!owner||!target||target.id===owner.id||!bonus)return;
  // Once granted, the owner cannot create a second talisman before rest.
  if(result[owner.id].rootMagicGifted)return;
  result[owner.id]={...result[owner.id],rootMagicGifted:true};
  const ward={ownerId:owner.id,bonus};
  const existing=result[target.id].rootMagicWards??[];
  if(existing.some(w=>w.ownerId===owner.id))return;
  result[target.id]={...result[target.id],rootMagicWards:[...existing,ward]};
 }
 return result;
}
export function rootMagicSaveBonus(target:Combatant,sourceKind:'spell'|'haunt'|undefined):number{
 if(target.side!=='pc'||target.defeated||!sourceKind)return 0;
 const ownerId=target.sourceCharacterId??target.id;
 const wards=target.daily?.rootMagicWards??[];
 if(wards.some(w=>!w.ownerId||w.ownerId===ownerId||![1,2,3].includes(w.bonus))||new Set(wards.map(w=>w.ownerId)).size!==wards.length)return 0;
 return Math.max(0,...wards.map(w=>w.bonus));
}
export function spendRootMagicWard(target:Combatant):Combatant{
 const daily={...target.daily};delete daily.rootMagicWards;
 return {...target,daily};
}
