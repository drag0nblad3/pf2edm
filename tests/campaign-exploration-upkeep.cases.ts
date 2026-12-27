import {strict as assert} from 'node:assert';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {startEncounter} from '../src/lib/rules/integration/encounterStart';
import {createdArmor} from '../src/lib/rules/effects/createdArmor';
import {exploringParty,keepUp,keptUpBy,standingEffectsFor,KINETIC_AURA} from '../src/lib/rules/exploration/standingEffects';
import {gearRows,planGearChange,canChangeGear} from '../src/lib/campaigns/sessionGear';
import {costWorthShowing,firstExpiryMinutes,roughDuration} from '../src/lib/campaigns/shownTime';
import {STANDALONE_ENCOUNTERS} from '../src/data/initialCampaign';
import type {CharacterSheet} from '../src/types/pf2e';

// ---- Times: shown from 10 minutes, or when an effect would run out, and never finer than that needs.
assert.equal(roughDuration(.5),'under a minute');
assert.equal(roughDuration(47.3),'47 min');
assert.equal(roughDuration(202.4),'3 h 20 min');
assert.equal(costWorthShowing(.5),undefined);
assert.equal(costWorthShowing(5),undefined);
assert.equal(costWorthShowing(10),'10 min');
assert.equal(costWorthShowing(0),undefined);
assert.equal(costWorthShowing(20,{leadMinutesLeft:45}),undefined,'time inside a reserved lead costs nothing more');
assert.equal(costWorthShowing(60,{leadMinutesLeft:45}),'1 h');
assert.equal(costWorthShowing(1,{effectMinutesLeft:.6}),'1 min, an effect ends');
assert.equal(firstExpiryMinutes(1000,[900,1300,undefined,4000]),5);
assert.equal(firstExpiryMinutes(undefined,[1300]),undefined);

// ---- Lasting effects that cost nothing are running when a fight starts.
const encounter=STANDALONE_ENCOUNTERS[0],start=(party:CharacterSheet[])=>startEncounter(party,encounter,[]);
const hero=(r:ReturnType<typeof start>,pc:CharacterSheet)=>r.combatants.find(c=>c.sourceCharacterId===pc.id&&!c.masterCombatantId)!;
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Wood Gate'});
 const wood={...base,feats:[...base.feats,classifyImportedFeat('Hardwood Armor','Class',1),classifyImportedFeat('Born to the Trees','Class',4)]};
 const fighter=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4));
 assert.deepEqual(standingEffectsFor(fighter,[fighter]),[]);
 assert.equal(exploringParty([fighter])[0],fighter);
 assert.equal(hero(start([wood]),wood).kineticAuraActive,undefined,'a hero who was not exploring channels in the fight');
 const [ready]=exploringParty([wood,fighter]);
 assert.deepEqual(ready.keptUp,{[KINETIC_AURA]:'on'},'only the aura is on without being chosen');
 assert.equal(hero(start([ready]),wood).kineticAuraActive,true);
 const effect=(name:string)=>standingEffectsFor(wood,[wood,fighter]).find(e=>e.name===name)!;
 const armored=keepUp(wood,effect('Hardwood Armor').id,'shield'),fight=start(exploringParty([armored]));
 const dressed=hero(fight,wood);
 assert.equal(createdArmor(dressed)?.name,'Hardwood Armor');
 assert.equal(dressed.shield?.name,'Hardwood Shield');
 assert.equal(dressed.actionsRemaining,3,'nothing is paid in the fight');
 assert.match(fight.explorationLogs.find(l=>l.summary.includes('Kept up'))!.detail,/Kinetic aura, Hardwood Armor \(Armor and a wooden shield\)/);
 // Both hands full: the fight begins without the armor, and the log says why.
 const weapon=wood.weapons[0],gripped={...exploringParty([armored])[0],weapons:[{...weapon,id:'staff-a'},{...weapon,id:'staff-b'}],inventory:['staff-a','staff-b'].map(id=>({id:'i-'+id,name:weapon.name,quantity:1,category:'weapon' as const,carryState:'held' as const,hands:1 as const,linkedWeaponId:id}))};
 const refused=start([gripped as CharacterSheet]);
 assert.equal(hero(refused,wood).freeHands,0);
 assert.equal(hero(refused,wood).kineticAuraActive,true);assert.equal(createdArmor(hero(refused,wood)),undefined);
 assert.match(refused.explorationLogs.find(l=>l.summary==='Exploration · Hardwood Armor')!.detail,/not possible with what is in hand/);
 // The aura is what impulses hang on.
 const dark=keepUp(armored,KINETIC_AURA,undefined);
 assert.deepEqual(keptUpBy(dark,[dark]),{});
 const plain=hero(start(exploringParty([dark])),wood);
 assert.equal(plain.kineticAuraActive,undefined);assert.equal(createdArmor(plain),undefined);
 // Born to the Trees is kept on one chosen hero.
 const party=exploringParty([keepUp(wood,effect('Born to the Trees').id,fighter.id),fighter]),both=start(party);
 assert.ok(hero(both,fighter).compiledEffects?.groups.some(g=>g.sourceId===effect('Born to the Trees').id));
 assert.ok(!hero(both,wood).compiledEffects?.groups.length);
 // Someone who left the party cannot be chosen any more.
 assert.deepEqual(keptUpBy(party[0],[wood]),{[KINETIC_AURA]:'on'});
 // Down heroes start nothing.
 const down=exploringParty([{...wood,currentHp:0,persistentConditions:[{name:'Unconscious' as const}]}]);
 assert.ok(!hero(start(down),wood).kineticAuraActive);
}

// ---- Gear is changed between fights, in the time it takes, and one tap makes room.
{
 assert.equal(canChangeGear({type:'exploration'},false),true);
 assert.equal(canChangeGear({type:'chase'},false),false);
 assert.equal(canChangeGear({type:'combat'},false),false);
 assert.equal(canChangeGear({type:'combat'},true),true);
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Champion',4)),row=(sheet:CharacterSheet,category:string)=>gearRows(sheet).find(r=>r.item.category===category)!;
 const armor=row(pc,'armor'),off=planGearChange(pc,armor.item.id,{state:'stowed'});
 assert.equal(armor.place,'worn');
 assert.ok(off.ok);if(!off.ok)throw Error();
 assert.equal(off.minutes,1);assert.ok(off.sheet.ac<pc.ac);
 const on=planGearChange(off.sheet,armor.item.id,{state:'worn'});
 assert.ok(on.ok);if(!on.ok)throw Error();
 assert.equal(on.minutes,5,'heavy armor');assert.equal(on.sheet.ac,pc.ac);
 const weapon=row(pc,'weapon');
 const away=planGearChange(pc,weapon.item.id,{state:'stowed'});
 assert.ok(away.ok);if(!away.ok)throw Error();
 assert.equal(away.minutes,.1);
 assert.equal(gearRows(away.sheet).find(r=>r.item.id===weapon.item.id)?.place,'stowed');
 assert.equal(hero(start([away.sheet]),pc).heldWeaponHands?.[weapon.item.linkedWeaponId!],undefined,'the next fight starts with what is in hand');
 assert.equal(planGearChange(pc,weapon.item.id,{state:'worn'}).ok,false);
 assert.equal(planGearChange(pc,'nothing',{state:'stowed'}).ok,false);
 assert.ok(gearRows(pc).every(r=>r.item.category!=='consumable'));
}
console.log('Shown times, lasting effects and gear between fights passed');
