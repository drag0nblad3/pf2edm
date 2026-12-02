import type { EnemyAbility, Combatant, WeaponAttack } from '../types/pf2e';
export function publishedMonsterFeatures(abilities:readonly EnemyAbility[]){
 const find=(name:string)=>abilities.find(a=>a.name.toLowerCase()===name)?.description??'';
 const sneak=find('sneak attack'),pack=find('pack attack');
 return {
  innateSlow:/permanently slowed 1/i.test(find('slow')) && /can't use reactions/i.test(find('slow')),
  monsterSneakFormula:/off-guard/i.test(sneak)?sneak.match(/\b\d+d\d+\b/i)?.[0]:undefined,
  packAttackFormula:/at least two/i.test(pack)?pack.match(/\b\d+d\d+\b/i)?.[0]:undefined,
  hasFerocity:abilities.some(a=>a.name.toLowerCase()==='ferocity'&&a.actions==='reaction'),
  voidHealing:abilities.some(a=>['void healing','negative healing'].includes(a.name.toLowerCase()))
 };
}
export function followupAbility(enemy:Combatant,target:Combatant,weapon:WeaponAttack):'grab'|'knockdown'|undefined{
 const hit=enemy.lastStrikeHit;
 if(!hit||hit.targetId!==target.id||hit.weaponId!==weapon.id||enemy.actionsRemaining<1||target.defeated)return;
 if(typeof enemy.skills.athletics!=='number')return;
 const names=(weapon.attackEffects??[]).map(s=>s.toLowerCase().replace(/[-_]/g,' '));
 for(const key of ['grab','knockdown'] as const){
  if(!names.includes(key)||!enemy.abilities?.some(a=>a.name.toLowerCase()===key&&a.actions===1))continue;
  if(key==='grab'&&target.conditions.some(c=>['Grabbed','Restrained'].includes(c.name)))continue;
  if(key==='knockdown'&&target.conditions.some(c=>c.name==='Prone'))continue;
  return key;
 }
}
