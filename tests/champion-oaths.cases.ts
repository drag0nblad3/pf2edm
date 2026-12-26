import assert from 'node:assert/strict';
import type {Combatant,GridTile} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {BUILDER_CLASSES} from '../src/data/characterBuilder/classes';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {championResistance,applyChampionReactionChange,championReactionChange} from '../src/lib/rules/integration/championStrikeReaction';
import {OATH_OF_THE_DEFENDER,OATH_OF_THE_SLAYER,oathOfTheSlayerDamage,vengeanceOath} from '../src/lib/rules/combat/championOaths';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {ensureDailyResources} from '../src/lib/dailyResources';
import {classPreparedOptions,validAncestryPreparationChoices} from '../src/lib/ancestryPreparedChoices';
import {ACCLIMATED_MOUNT,acclimatedMountTerrain,acclimatedTerrains} from '../src/lib/pf2eCompanions';
import {ignoresRangerTerrain} from '../src/lib/rules/integration/rangerTerrain';
import {championDeityOptions} from '../src/lib/rules/progression/championDeity';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

const feat=(name:string,level=2)=>classifyImportedFeat(name,'Class',level);
const lay=(level:number)=>resolveSpellEntry('Lay on Hands',Math.ceil(level/2),'focus',level,true);
const knight=(feats:string[],sworn:Record<string,string>={},level=2):Combatant=>({...spellHero,id:'knight',className:'Champion',level,heroPoints:0,tempHp:0,currentHp:20,maxHp:30,feats:feats.map(f=>feat(f)),
 hasChampionsReaction:true,championCause:'justice',daily:{ancestryPreparationChoices:sworn} as Combatant['daily'],saves:{fortitude:5,reflex:3,will:4},focusPointsCurrent:1,focusPointsMax:1,focusSpells:[lay(level)],spellcasters:[],
 playerAttributes:{...(spellHero.playerAttributes??{}),cha:2} as Combatant['playerAttributes']});
const foe=(traits:string[]):Combatant=>({...saveEnemy,id:'foe',currentHp:40,maxHp:40,tempHp:0,traits,conditions:[],resistances:[],weaknesses:[],immunities:[]});
const ally=(k:Combatant,dx=0):Combatant=>({...k,id:'ally',x:k.x+dx,y:k.y+1,feats:[],hasChampionsReaction:false,championCause:undefined,daily:undefined,resistances:[],currentHp:30});
const hurt=(state:Combatant[],targetId:string,amount=10)=>applyCombatDamage(state,{targetId,rawDamage:amount,damageType:'slashing',extra:{attackerId:'foe',strike:true,physicalAttack:true}},'foe',()=>1);

// Oath of the Defender: allies in the aura, not the champion, resist what the sworn kind deals.
{
 const k=knight(['Oath of the Defender'],{[OATH_OF_THE_DEFENDER.sourceId]:'undead'}),undead=foe(['undead']);
 assert.equal(hurt([k,ally(k),undead],'ally').damage,8);
 assert.equal(hurt([{...k,level:12},ally(k),undead],'ally').damage,6,'grows with level');
 assert.equal(hurt([k,ally(k),undead],'knight').damage,10,'not the champion');
 assert.equal(hurt([k,ally(k,8),undead],'ally').damage,10,'only in the aura');
 assert.equal(hurt([k,ally(k),foe(['dragon'])],'ally').damage,10,'only the sworn kind');
 assert.equal(hurt([{...k,feats:[]},ally(k),undead],'ally').damage,10,'needs the feat');
 assert.equal(championResistance(k,'justice',undead)-championResistance(k,'justice',foe([])),5,'the reaction resists 5 more');
 assert.equal(championResistance({...k,championCause:'iniquity'},'iniquity',undead),0,'a reaction without resistance gains none');
}
// Oath of the Slayer: more spirit damage, doubled once the creature triggers the champion's reaction.
{
 const k=knight(['Oath of the Slayer'],{[OATH_OF_THE_SLAYER.sourceId]:'fiend'}),fiend=foe(['fiend','unholy']);
 assert.equal(oathOfTheSlayerDamage(k,fiend),1);
 assert.equal(oathOfTheSlayerDamage({...k,level:14},fiend),3);
 assert.equal(oathOfTheSlayerDamage(k,foe(['undead'])),0);
 const geometry={...spellGeometry,turnOwnerId:'foe'};
 const trigger={id:'hit',type:'damage.before' as const,transactionId:'t',actorId:'foe',actionId:'strike',targetIds:['ally'],data:{amount:10,packets:[{type:'slashing',amount:10}],damageType:'slashing',critical:false}};
 const state=[k,ally(k),fiend],change=championReactionChange(state,{id:JSON.stringify(['hit','knight','champion']),eventId:'hit',reactorId:'knight',actionId:'reaction:champions-reaction'},trigger,geometry,{next:()=>.5});
 const after=applyChampionReactionChange(state,change,geometry);
 assert.equal(oathOfTheSlayerDamage(after[0],fiend),2);
 const ended=settleTurnBoundary(after,'knight',2,new Set(['knight']),{sizeGeometry:{encounter:geometry.encounter,tileMap:new Map()}}).state[0];
 assert.equal(oathOfTheSlayerDamage(ended,fiend),1,'until the end of the next turn');
}
const castGeometry={...spellGeometry,turnOwnerId:'knight'};
const layOn=(state:Combatant[],rng=.01)=>{
 const snapshot=initialCombatantSnapshot(state),option=buildCastOptions(state[0]).find(o=>o.spell.isFocus)!;
 const request=compiledEffectSpellRequest('lay',{actorId:'knight',optionKey:option.key,rank:option.spell.rank,actionCost:1},'foe');
 const result=executeCompiledEffectSpell(snapshot,request,0,castGeometry,{next:()=>rng});
 return result.status==='completed'?result.snapshot.state.find(c=>c.id==='foe')!:undefined;
};
const beside=(k:Combatant,f:Combatant)=>({...f,x:k.x+1,y:k.y});
// The Slayer's bonus also rides Lay on Hands against sworn undead.
{
 const undead={...foe(['undead']),voidHealing:true};
 const plain=knight(['Oath of the Slayer']),sworn=knight(['Oath of the Slayer'],{[OATH_OF_THE_SLAYER.sourceId]:'undead'});
 const lost=(k:Combatant)=>40-layOn([k,beside(k,undead)])!.currentHp;
 assert.equal(lost(sworn)-lost(plain),2,'doubled with the rest on a critical failure');
}
// Oath of the Avenger and Vengeful Oath: Lay on Hands harms a creature seen harming an ally.
for(const name of ['Oath of the Avenger','Vengeful Oath']){
 const k=knight([name]),human=beside(k,foe(['humanoid']));
 assert.equal(layOn([k,human,ally(k)]),undefined,'not before it harms anyone');
 const watched=hurt([k,ally(k),human],'ally').state;
 assert.ok(vengeanceOath(watched[0],'foe','spells:zNN9212H2FGfM7VS'));
 const harmed=layOn(watched)!;
 assert.ok(harmed.currentHp<40);
 assert.ok(harmed.compiledEffects,'the AC penalty follows the failed save');
 const weak=(type:string)=>40-layOn(watched.map(c=>c.id==='foe'?{...c,weaknesses:[{type,value:5}]}:c))!.currentHp;
 assert.equal(weak('spirit')-weak('vitality'),5,'spirit, not vitality');
 assert.equal(weak('holy')-weak('cold'),name==='Vengeful Oath'?5:0,'only the Vengeful Oath is holy');
 assert.equal(vengeanceOath(hurt([k,human],'knight').state[0],'foe','spells:zNN9212H2FGfM7VS'),undefined,'harm to the champion alone is no oath');
 assert.equal(vengeanceOath(hurt([{...k,conditions:[{name:'Blinded'}]},ally(k),human],'ally').state[0],'foe','spells:zNN9212H2FGfM7VS'),undefined,'it must be seen');
}
// Each day's choice: sanctification limits the kinds; a stale choice is dropped.
{
 const pc={...buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',2),attachCompanion:false}),sanctification:'Holy' as const};
 const sworn={...pc,feats:[...pc.feats,feat('Oath of the Slayer')]};
 assert.deepEqual(classPreparedOptions(sworn).map(o=>o.options),[['aberration','dragon','fiend','undead']]);
 assert.deepEqual(validAncestryPreparationChoices(sworn,{[OATH_OF_THE_SLAYER.sourceId]:'celestial'}),{});
 assert.deepEqual(ensureDailyResources({...sworn,daily:{...sworn.daily,ancestryPreparationChoices:{[OATH_OF_THE_SLAYER.sourceId]:'fiend'}}}).ancestryPreparationChoices,{[OATH_OF_THE_SLAYER.sourceId]:'fiend'});
}
// Acclimated Mount: the steed ignores difficult ground in the chosen land; an expert in Survival can change it.
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',4),selectedFeats:['Faithful Steed'],attachCompanion:false});
 const pc={...base,feats:[...base.feats,{...feat('Acclimated Mount',4),extra:'forest'}]},steed=pc.companions![0];
 assert.ok(!acclimatedTerrains(pc).includes('aquatic'));
 assert.ok(acclimatedTerrains({...pc,companions:[{...steed,mountSpeeds:{swim:20}}]}).includes('aquatic'));
 assert.deepEqual(acclimatedMountTerrain(pc,steed),{rangerFavoredTerrain:'forest'});
 const daily={...pc.daily,ancestryPreparationChoices:{[ACCLIMATED_MOUNT.sourceId]:'swamp'}};
 assert.deepEqual(acclimatedMountTerrain({...pc,daily},steed),{rangerFavoredTerrain:'forest'},'needs an expert');
 const expert={...pc,daily,skills:{...pc.skills,survival:{...pc.skills.survival,profRank:4 as const}}};
 assert.deepEqual(acclimatedMountTerrain(expert,steed),{rangerFavoredTerrain:'swamp'});
 const tile={x:1,y:1,terrain:'difficult',naturalTerrain:'swamp'} as GridTile,mount={...foe([]),side:'pc',companionKind:'animal_companion',rangerFavoredTerrain:'swamp'} as Combatant;
 assert.equal(ignoresRangerTerrain(mount,tile),true);
 assert.equal(ignoresRangerTerrain(mount,{...tile,naturalTerrain:'forest'}),false);
}
// The two unholy causes can be chosen, with a deity that allows unholy champions.
{
 const causes=BUILDER_CLASSES.find(c=>c.name==='Champion')!.subclasses;
 for(const [cause,reaction] of [['Desecration Cause','Selfish Shield'],['Iniquity Cause','Destructive Vengeance']]){
  assert.ok(causes.includes(cause));
  const deity=championDeityOptions(cause)[0];
  assert.deepEqual(deity.sanctification,['Unholy']);
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',1),subclassName:cause,championDeity:{deityId:deity.id,sanctification:'Unholy',skill:deity.skills[0]},attachCompanion:false});
  assert.ok(sheet.feats.some(f=>f.name===reaction));
  assert.equal(sheet.sanctification,'Unholy');
 }
}
console.log('Champion oaths, Acclimated Mount and the unholy causes passed');
