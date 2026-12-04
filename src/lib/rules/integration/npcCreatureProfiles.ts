import type {Combatant,WeaponAttack} from '../../../types/pf2e';
export const orcScrapperRoot='pathfinder-monster-core:YReM6QbqwUz3UTP7';
export const boneScavengerRoot='pathfinder-npc-core:8IVbWVMYUhBE4Yyc';
export const reviewedScrapperScavengerRoot=(id:string)=>id===orcScrapperRoot||id===boneScavengerRoot;
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const prefix='Published rule (manual unless separately automated): ';
export function ownsNpcProfile(a:Combatant,parentId:string){
 const r=a.monsterSaveRoot;
 return a.side==='enemy'&&r?.parentId===parentId&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId;
}
export function reviewedRuggedTravel(a:Combatant):boolean{
 return ownsNpcProfile(a,boneScavengerRoot)&&a.abilities?.filter(b=>b.name==='Rugged Travel'&&b.type==='passive'&&b.actions==='free'&&b.description===prefix+'A kholo ignores the first square of difficult terrain they move into each time they Step or Stride.'&&b.traits?.length===0).length===1;
}
export function reviewedScrapperFerocity(a:Combatant):boolean{
 return ownsNpcProfile(a,orcScrapperRoot)&&a.abilities?.filter(b=>b.name==='Ferocity'&&b.actions==='reaction'&&b.description===prefix+'[Reference: Ferocity]'&&b.traits?.length===0).length===1;
}
export function reviewedBoneArmor(a:Combatant):boolean{
 return ownsNpcProfile(a,boneScavengerRoot)&&a.abilities?.filter(b=>b.name==='Bone Armor'&&b.actions==='reaction'&&b.traits?.length===0&&b.description===prefix+'Trigger The bone scavenger takes bludgeoning damage\nEffect The bone scavenger angles their makeshift armor to absorb some of the blow, causing shards of bone to splinter outward. All adjacent creatures take @Damage[2d4[piercing]|options:area-damage] damage (@Check[reflex|dc:16|basic|options:area-effect] save).').length===1;
}

export const ORC_JAVELIN='TS7iVUZNmP0Szdfh',BONE_THROWN_DAGGER='txTtbFycogYKRvZ5',BONE_MELEE_DAGGER='nlOxeIF3Gk4VfXOn';
export const npcThrownProfiles={
 javelin:{parentId:orcScrapperRoot,weaponId:ORC_JAVELIN,itemId:'4efOifXa4TffTvDf',name:'Javelin',quantity:3,attack:4,die:6,damage:3,range:30,traits:['thrown 30']},
 dagger:{parentId:boneScavengerRoot,weaponId:BONE_THROWN_DAGGER,itemId:'tdpHGnPlmLYZnUN4',name:'Dagger',quantity:2,attack:6,die:4,damage:2,range:10,traits:['agile','finesse','thrown 10','versatile s']},
} as const;
export type NpcThrownKind=keyof typeof npcThrownProfiles;
export function npcThrownKind(id:string):NpcThrownKind|undefined{return id===ORC_JAVELIN?'javelin':id===BONE_THROWN_DAGGER?'dagger':undefined;}
export function makeNpcThrownWeapon(kind:NpcThrownKind):WeaponAttack{
 const p=npcThrownProfiles[kind];
 return {id:p.weaponId,name:p.name,group:'other',attackBonus:p.attack,damageDice:1,damageDie:p.die,damageBonus:p.damage,damageType:'piercing',isRanged:true,rangeIncrementFt:p.range,reachFt:5,reload:0,loaded:true,handsRequired:1,attackHands:1,traits:[...p.traits],propertyRunes:[],damageComponents:[{formula:'1d'+p.die+'+'+p.damage,type:'piercing'}],attackEffects:[]};
}
export function reviewedNpcThrown(a:Combatant,kind:NpcThrownKind):WeaponAttack|undefined{
 const p=npcThrownProfiles[kind],rows=a.weapons.filter(w=>w.id===p.weaponId);
 if(!ownsNpcProfile(a,p.parentId)||rows.length!==1)return;
 const w=rows[0],delta=w.attackBonus-p.attack;
 if(w.name!==p.name||!w.isRanged||w.rangeIncrementFt!==p.range||w.reachFt!==5||w.reload!==0||w.damageDice!==1||w.damageDie!==p.die||w.damageType!=='piercing'||![-2,0,2].includes(delta)||w.damageBonus!==p.damage+delta||w.traits.length!==p.traits.length||!p.traits.every(t=>w.traits.includes(t))||w.propertyRunes.length||w.attackEffects?.length||w.damageComponents?.length!==1||w.damageComponents[0].formula!=='1d'+p.die+'+'+p.damage||w.damageComponents[0].type!=='piercing')return;
 return w;
}
export function reviewedBoneMelee(a:Combatant,w:WeaponAttack):boolean{
 const delta=w.attackBonus-6;
 return ownsNpcProfile(a,boneScavengerRoot)&&a.weapons.filter(v=>v.id===BONE_MELEE_DAGGER).length===1&&w.id===BONE_MELEE_DAGGER&&!w.isRanged&&w.reachFt===5&&w.damageType==='piercing'&&w.damageDice===1&&w.damageDie===4&&[-2,0,2].includes(delta)&&w.damageBonus===2+delta&&w.traits.length===3&&['agile','finesse','versatile-s'].every(t=>w.traits.includes(t));
}
