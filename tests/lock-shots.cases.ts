// Blast Lock: a firearm attack in place of Picking a Lock, from the authored scene to the ammunition it spends.
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {acquiredPublishedBaseWeapon} from '../src/data/characterBuilder/publishedBaseWeapons';
import {mundaneWeaponProfile} from '../src/lib/inventoryWeapon';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {resolveExplorationAttempt,resolveExplorationCheck} from '../src/lib/campaignExploration';
import {lockShots} from '../src/lib/campaigns/lockShots';
import {nodes} from '../src/data/campaigns/starstone/sessionFiveNodes02';
import {ammunitionBaseItem,weaponAmmunitionDemand} from '../src/lib/rules/integration/playerAmmunition';
import {lookupEquipmentByName,searchEquipment} from '../src/lib/equipmentCompendium';
import type {CharacterSheet,ConditionInstance,ConsumableItem,ImportedFeat} from '../src/types/pf2e';

const LOCK=Object.values(nodes).flatMap(n=>n.type==='exploration'?n.hotspots:[]).find(h=>h.checkAction==='pick-a-lock')!;
const row=lookupCompendiumFeat('Blast Lock')!,blast:ImportedFeat={id:row.sourceId!,publishedFeatSourceId:row.sourceId,name:row.n,category:'Class',level:row.l,summary:'',ruleStatus:'resolved'};
const build=(cls:string,feats:ImportedFeat[]=[])=>{const pc=buildCharacterSheetFromDraft(createRecommendedDraft(cls,4));return {...pc,id:cls,feats:[...pc.feats.filter(f=>f.name!==row.n),...feats]} as CharacterSheet;};
const musket=acquiredPublishedBaseWeapon(lookupEquipmentByName('Flintlock Musket')!)!;
const armed=(pc:CharacterSheet):CharacterSheet=>({...pc,weapons:[...pc.weapons,mundaneWeaponProfile(musket,'wpn-inv-'+musket.id,'Gunslinger',4,pc.attributes,4,false)]});
assert.deepEqual(lockShots(LOCK,[build('Gunslinger',[blast])],'auto',false,()=>[]),[],'a crossbow is not a firearm');
const gunner=armed(build('Gunslinger',[blast])),none=():ConsumableItem[]=>[],shots=(party:CharacterSheet[],hs=LOCK,who='auto',tracking=false,stock=none)=>lockShots(hs,party,who,tracking,stock);
const guns=shots([gunner]);
assert.ok(guns.length,'their firearm can shoot the lock');
const [shot]=guns,gun=gunner.weapons.find(w=>w.id===shot.weaponId)!;
assert.equal(shot.modifier,gun.attackBonus,'the ordinary attack modifier');assert.equal(shot.dc,LOCK.dc);
assert.deepEqual(shots([armed(build('Gunslinger'))]),[],'not without the feat');
assert.deepEqual(shots([gunner],{...LOCK,checkAction:'disable-a-device'}),[],'only a lock');
assert.deepEqual(shots([gunner],LOCK,'someone else'),[]);
assert.deepEqual(shots([{...gunner,currentHp:0}]),[]);
// Conditions carry over: sickened is a penalty to attack rolls.
const sick:ConditionInstance={name:'Sickened',value:1};
assert.equal(shots([{...gunner,persistentConditions:[sick]}])[0].modifier,shot.modifier-1);
// It needs neither thieves' tools nor Thievery, and the lock's own outcomes follow.
const die=(n:number)=>()=>n,open=resolveExplorationAttempt(LOCK,shot,die(19))!;
assert.ok(open.succeeded);assert.equal(open.check!.total,19+shot.modifier);
assert.equal(resolveExplorationAttempt(LOCK,shot,die(2))!.succeeded,false);
assert.notEqual(resolveExplorationCheck(LOCK,[gunner],'auto')?.label,shot.label,'Picking the lock is still its own choice');
// A campaign that counts ammunition spends it, and an empty pouch cannot shoot.
assert.deepEqual(shots([gunner],LOCK,'auto',true),[]);
const demand=weaponAmmunitionDemand(gun)!,ammo=searchEquipment({type:'ammo',includeDni:true}).find(e=>ammunitionBaseItem({equipmentSourceId:e.id})===demand.baseType)!;
const pouch=[{id:'pouch',name:ammo.n,equipmentSourceId:ammo.id,quantity:demand.expend,usedThisSession:0,category:'other'} as ConsumableItem];
assert.deepEqual(shots([gunner],LOCK,'auto',true,()=>pouch).find(s=>s.weaponId===gun.id)?.shots,{item:pouch[0],quantity:demand.expend});
assert.equal(shots([gunner],LOCK,'auto',true,()=>[{...pouch[0],usedThisSession:demand.expend}]).length,0);
console.log('Blast Lock: attack roll against the lock, feat, conditions and ammunition');
