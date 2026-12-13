import type {CharacterSheet,CompanionProfile} from '../types/pf2e';
import {readRecordedWallet,walletCopper,copperToWallet} from './characterWallet';
import {createAnimalCompanion} from './pf2eCompanions';

// Monster Core actor IDs and statistics. Prices from the Animals table.
export const stock=[
 {name:'Riding Pony',id:'F3ungAqpGjFotwUK',gp:7,level:0,hp:16,ac:14,fort:7,ref:4,will:4,ath:7,attack:5,damage:3,pony:true,war:false},
 {name:'Riding Horse',id:'CLf9k9A9ApTAkZeL',gp:8,level:1,hp:22,ac:16,fort:9,ref:6,will:5,ath:7,attack:7,damage:4,pony:false,war:false},
 {name:'War Pony',id:'BMpBXSq8T20WdUDl',gp:24,level:1,hp:20,ac:16,fort:8,ref:7,will:5,ath:7,attack:7,damage:4,pony:true,war:true},
 {name:'War Horse',id:'ExVmw8bSvUd2wYkI',gp:30,level:2,hp:36,ac:17,fort:8,ref:7,will:6,ath:11,attack:9,damage:5,pony:false,war:true}
];
export function canBuyMount(pc:CharacterSheet,gp:number){
 const wallet=readRecordedWallet(pc.sheetDetails?.currency);
 return !!wallet&&(walletCopper(wallet)??0)>=gp*100;
}
export function buyMount(pc:CharacterSheet,id:string,name:string):CharacterSheet|undefined{
 const row=stock.find(s=>s.id===id),wallet=readRecordedWallet(pc.sheetDetails?.currency);
 if(!row||!wallet||walletCopper(wallet)!<row.gp*100)return;
 const m=createAnimalCompanion('Horse',1,{name:name.trim()||row.name});
 const pet:CompanionProfile={...m,subtype:row.name,purchasedMount:{source:'pathfinder-monster-core:'+id,level:row.level,war:row.war},
  size:row.pony?'Medium':'Large',maxHp:row.hp,currentHp:row.hp,ac:row.ac,speedFt:row.pony?35:40,perception:row.will,
  saves:{fortitude:row.fort,reflex:row.ref,will:row.will},skills:{acrobatics:row.ref,athletics:row.ath},
  supportBenefit:undefined,supportEffectKey:undefined,specialAbilities:[],weapons:[{...m.weapons[0],attackBonus:row.attack,damageBonus:row.damage,damageDice:1,damageDie:row.pony?4:6}]};
 return {...pc,sheetDetails:{...pc.sheetDetails,currency:copperToWallet(walletCopper(wallet)!-row.gp*100)},companions:[...pc.companions??[],pet]};
}
