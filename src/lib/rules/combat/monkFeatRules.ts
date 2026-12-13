import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';

const rows={
 stumblingFeint:{source:'feats:kYA6LkDw4AzKI156',name:'Stumbling Feint',level:6},
 stunningBlows:{source:'feats:8bMmGBO6gsMfWZk3',name:'Stunning Blows',level:2},
 wolfDrag:{source:'feats:uJpghjJtNbqKUxRd',name:'Wolf Drag',level:6},
 oneInchPunch:{source:'feats:jaAnxfXVmUQy0IKU',name:'One-Inch Punch',level:6},
 tigerSlash:{source:'feats:6J2ZSGNsXPKPcJGV',name:'Tiger Slash',level:6},
 brawlingFocus:{source:'feats:VeVHWTrzE3aDm3rx',name:'Brawling Focus',level:2},
 monasticWeaponry:{source:'feats:YW4FdWgzTwRFneFF',name:'Monastic Weaponry',level:1},
 advancedWeaponry:{source:'feats:Sebm8u9jyKPRguNf',name:'Advanced Monastic Weaponry',level:6},
 mountainStronghold:{source:'feats:n2hawNmzW7DBn1Lm',name:'Mountain Stronghold',level:6},
 gorillaPound:{source:'feats:nRjyyDulHnP5OewA',name:'Gorilla Pound',level:6},
 tributary:{source:'feats:0HgfWQMIo2UEAlAm',name:'Tributary Circulation',level:4},
 innerFire:{source:'feats:PdQAAKtCW5dS9IYj',name:'Inner Fire (Monk)',level:6},
} as const;
export type MonkFeatKey=keyof typeof rows;
type Owner=Partial<Pick<Combatant,'side'|'className'|'level'|'masterCombatantId'|'feats'>>;
const norm=(s:string)=>s.trim().toLowerCase();
/** Exact or unambiguous acquired class feat; a conflicting source is never
 * repaired by a display-name match. */
export function ownsMonkFeat(a:Owner,key:MonkFeatKey):boolean{
 const g=rows[key];
 return a.side==='pc'&&norm(a.className??'')==='monk'&&!a.masterCombatantId&&(a.level??0)>=g.level&&!isDniFeat(g.name,g.source)&&
 !!a.feats?.some(f=>f.category==='Class'&&f.level>=g.level&&f.level<=(a.level??0)&&
  (norm(f.name)===norm(g.name)||key==='innerFire'&&norm(f.name)==='inner fire'&&(f.publishedFeatSourceId===g.source||f.sourceLink?.documentId===g.source))&&
  (!f.publishedFeatSourceId||f.publishedFeatSourceId===g.source)&&(!f.sourceLink||f.sourceLink.documentId===g.source));
}
export const MOUNTAIN_STRONGHOLD=rows.mountainStronghold.source;
export const mountainStrongholdSource={id:MOUNTAIN_STRONGHOLD,kind:'feat',name:'Mountain Stronghold'} as const;
export function brawlingFocusCritical(a:Combatant,w:WeaponAttack):boolean{
 if(!ownsMonkFeat(a,'brawlingFocus'))return false;
 if(w.group==='brawling')return true;
 if(!ownsMonkFeat(a,'monasticWeaponry')||!w.traits.some(t=>norm(t)==='monk')||w.traits.some(t=>norm(t)==='unarmed'))return false;
 return w.weaponCategory==='simple'||w.weaponCategory==='martial'||w.weaponCategory==='advanced'&&ownsMonkFeat(a,'advancedWeaponry');
}
/** Mountain's bonus applies to the explicitly scoped movement defense,
 * not to every Fortitude or Reflex save. */
export function mountainMovementDefense(active:string|undefined,applies:boolean){
 return active==='Mountain Stance'&&applies?[{source:'feats:ZL5UU9quCTvcWzfY',type:'circumstance' as const,value:2}]:[];
}
export function mountainStrongholdDexCap(a:Owner):number{return ownsMonkFeat(a,'mountainStronghold')?1:0;}
export function gorillaPoundClimbSpeed(a:Owner,active:string|undefined):number|undefined{
 return active==='Gorilla Stance'&&ownsMonkFeat(a,'gorillaPound')?15:undefined;
}
export function innerFireResistance(a:Owner,active:string|undefined):number{
 return active==='Stoked Flame Stance'&&ownsMonkFeat(a,'innerFire')?Math.floor((a.level??0)/2):0;
}
