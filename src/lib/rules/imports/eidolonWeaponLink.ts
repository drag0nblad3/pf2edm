import type {CharacterSheet,Combatant,EidolonWeaponLink,WeaponAttack} from '../../../types/pf2e';
import {EIDOLON_PRESETS} from '../../pf2eCompanions';
import {weaponHands} from '../../playerRules';
import {explicitRuneTier} from './equipmentProvenance';

/** Exact archive base equipment:FNDq4NFSN0g2HKWO is +1, no striking.
 * Accept only a single inventory entry with an unambiguous fundamental label.
 * No inferred rune effects from additional words or multiple copies. */
export function handwrapsFundamentalRunes(name:string){
 const match=name.trim().match(/^(?:\+([1-3])\s+)?(?:(major striking|greater striking|striking)\s+)?handwraps of mighty blows$/i);
 if(!match)return undefined;
 const potency=Number(match[1]??1) as 1|2|3;
 const label=match[2]?.toLowerCase();
 const striking=label==='major striking'?3:label==='greater striking'?2:label==='striking'?1:0;
 if(label&&!match[1])return undefined;
 return {potency,striking} as const;
}
export function ownedEidolonHandwraps(pc:Pick<CharacterSheet,'equipment'>):string[]{
 return pc.equipment.filter(n=>handwrapsFundamentalRunes(n)&&pc.equipment.filter(m=>m.trim().toLowerCase()===n.trim().toLowerCase()).length===1);
}
export function eligibleEidolonWeapon(w:WeaponAttack):boolean {
 const p=explicitRuneTier(w.potency),s=explicitRuneTier(w.striking);
 return !!w.id&&weaponHands(w)>0&&p!==undefined&&p>0&&s!==undefined&&w.damageDice===s+1;
}
export function expectedEidolonWeaponLinks(party:readonly CharacterSheet[]):ReadonlyMap<string,EidolonWeaponLink>{
 const result=new Map<string,EidolonWeaponLink>(),owners=new Map<string,number>(),companions=new Map<string,number>();
 for(const pc of party){owners.set(pc.id,(owners.get(pc.id)??0)+1);for(const c of pc.companions??[])companions.set(c.id,(companions.get(c.id)??0)+1);}
 for(const pc of party){
  if(!pc.id||owners.get(pc.id)!==1||pc.className.trim().toLowerCase()!=='summoner'||
     (!pc.eidolonInvestedWeaponId&&!pc.eidolonInvestedHandwraps)||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)continue;
  const linked=(pc.companions??[]).filter(c=>c.kind==='eidolon');
  if(linked.length!==1)continue;
  const comp=linked[0],preset=EIDOLON_PRESETS.find(p=>p.subtype===comp.subtype);
  if(!comp.id||companions.get(comp.id)!==1||!preset||comp.eidolonArmorBase?.version!=='native-eidolon-ac-v1')continue;
  if(pc.eidolonInvestedWeaponId&&pc.eidolonInvestedHandwraps)continue;
  const handwraps=pc.eidolonInvestedHandwraps;
  let weaponId:string,p:1|2|3,s:0|1|2|3;
  if(handwraps){
   if(!ownedEidolonHandwraps(pc).includes(handwraps))continue;
   const runes=handwrapsFundamentalRunes(handwraps);
   if(!runes)continue;
   weaponId='handwraps';p=runes.potency;s=runes.striking;
  }else{
   const selected=pc.weapons.filter(w=>w.id===pc.eidolonInvestedWeaponId);
   if(selected.length!==1||!eligibleEidolonWeapon(selected[0]))continue;
   const w=selected[0];weaponId=w.id;p=explicitRuneTier(w.potency)! as 1|2|3;s=explicitRuneTier(w.striking)!;
  }
  const rank=pc.level+(pc.level>=13?6:pc.level>=5?4:2),included=pc.level>=10?2:pc.level>=2?1:0,dice=pc.level>=12?3:pc.level>=4?2:1;
  const base=preset.strMod+rank;
  const ids=[1,2].map(i=>'eid-'+preset.subtype.toLowerCase()+'-'+i);
  if(comp.weapons.length!==2||ids.some(id=>comp.weapons.filter(a=>a.id===id&&a.attackBonus===base+included&&a.damageDice===dice&&!a.isRanged).length!==1))continue;
  result.set('comb-comp-'+comp.id,{characterId:pc.id,companionId:comp.id,weaponId,...(handwraps?{handwraps}:{}),potency:p,striking:s,attacks:ids.map(id=>({id,attackBonus:base,damageDice:1}))});
 }
 return result;
}
function ownerWeapon(state:readonly Combatant[],actor:Combatant,link:EidolonWeaponLink){
 if(actor.side!=='pc'||actor.companionKind!=='eidolon'||actor.id!=='comb-comp-'+link.companionId||actor.masterCombatantId!=='comb-pc-'+link.characterId)return;
 const owner=state.find(c=>c.id===actor.masterCombatantId&&c.side==='pc'&&c.sourceCharacterId===link.characterId&&!c.masterCombatantId);
 if(!owner)return;
 if(link.handwraps){
  const runes=handwrapsFundamentalRunes(link.handwraps);
  if(link.weaponId!=='handwraps'||!runes||runes.potency!==link.potency||runes.striking!==link.striking)return;
  return {held:true}; // explicit worn confirmation is validated against the campaign inventory at checkpoint boundaries
 }
 const weapons=owner.weapons.filter(w=>w.id===link.weaponId);
 if(weapons.length!==1||!eligibleEidolonWeapon(weapons[0])||weapons[0].potency!==link.potency||weapons[0].striking!==link.striking)return;
 return {held:(owner.heldWeaponHands?.[link.weaponId]??0)>0};
}
export function refreshEidolonWeaponLinks(state:readonly Combatant[]):Combatant[]{
 return state.map(actor=>{
  const link=actor.eidolonWeaponLink;if(!link)return actor;
  const source=ownerWeapon(state,actor,link);
  if(!source)return actor; // unknown/contradictory state is not decomposed
  const p=source.held?link.potency:0,s=source.held?link.striking:0;
  return {...actor,weapons:actor.weapons.map(w=>{
   const base=link.attacks.find(a=>a.id===w.id);
   return base?{...w,attackBonus:base.attackBonus+p,damageDice:base.damageDice+s,potency:p,striking:s}:w;
  })};
 });
}
export function eidolonWeaponLinkIssue(state:readonly Combatant[],actor:Combatant,expected:ReadonlyMap<string,EidolonWeaponLink>):string|undefined{
 const link=actor.eidolonWeaponLink;
 if(link===undefined)return;
 const trusted=expected.get(actor.id);
 if(!trusted||!link||JSON.stringify(link)!==JSON.stringify(trusted))return 'Eidolon weapon link differs from character sheet';
 const source=ownerWeapon(state,actor,link);
 if(!source)return 'Eidolon weapon source or owner unavailable';
 const p=source.held?link.potency:0,s=source.held?link.striking:0;
 if(actor.weapons.length!==link.attacks.length||link.attacks.some(a=>actor.weapons.filter(w=>w.id===a.id&&w.attackBonus===a.attackBonus+p&&w.damageDice===a.damageDice+s&&w.potency===p&&w.striking===s).length!==1))return 'Stale eidolon weapon projection';
}
