import assert from 'node:assert/strict';
import {ownedCheckDegree,ownedCheckModifiers,ownedSkillDegree,withOwnedDegrees,type OwnedCheckOwner} from '../src/lib/rules/imports/ownedCheckRules';
import {getEffectiveSave,maneuverDefenseDC,resolveCombatSkillCheck,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import type {Combatant,DegreeOfSuccess,SaveKey} from '../src/types/pf2e';

const OCCULT='feats:zPJ2NyMv97AfkN3P',ANKLE='feats:ifiaewasPbc091BQ',SNEAK='feats:2Nu4ZdKQM8hx8x5D',LEGS='feats:PeBz8f9h8Y4OFdws';
const feat=(id:string,name:string,level:number,extra?:string)=>({id,publishedFeatSourceId:id,name,level,actions:'passive' as const,...(extra?{extra}:{})});
const owner=(o:Partial<OwnedCheckOwner>):OwnedCheckOwner=>({id:'pc',side:'pc',level:20,feats:[],...o});
const pc=(className:string,level:number,feats:readonly unknown[]=[])=>({id:'pc',name:'Hero',side:'pc',className,level,feats,conditions:[],weapons:[],skills:{athletics:10,stealth:10},skillRanks:{athletics:4,stealth:4},perception:5,saves:{fortitude:10,reflex:10,will:10}}) as unknown as Combatant;
const degree=(c:Combatant,save:SaveKey,natural:number,dc:number,traits:string[]=[])=>resolveRolledEffectSave(c,save,natural,dc,traits).degree;

// class save features change the rolled degree in play from the level that grants them.
{
 // 10 + 10 against DC 20 is a success.
 const rows:[string,number,SaveKey][]=[['Rogue',7,'reflex'],['Barbarian',7,'fortitude'],['Bard',9,'will'],['Fighter',9,'fortitude'],['Wizard',17,'will']];
 for(const [name,level,save] of rows){
  assert.equal(degree(pc(name,level),save,10,20),'criticalSuccess',name);
  assert.equal(degree(pc(name,level-1),save,10,20),'success',name+' a level early');
 }
 assert.equal(degree(pc('Rogue',7),'will',10,20),'success','only the printed save');
 assert.equal(degree({...pc('Rogue',7),side:'enemy'},'reflex',10,20),'success','no class progression for creatures');
 assert.equal(getEffectiveSave(pc('Rogue',7),'reflex'),getEffectiveSave(pc('Rogue',6),'reflex'),'the modifier itself is unchanged');
}
// greater save features lift a critical failure once and never chain.
{
 const rogue=pc('Rogue',13);
 assert.equal(degree(rogue,'reflex',2,40),'failure');
 assert.equal(degree(rogue,'reflex',10,25),'failure','an ordinary failure stays');
 assert.equal(degree(pc('Rogue',12),'reflex',2,40),'criticalFailure');
}
// a saved class choice supplies the save; without one nothing is picked.
{
 const path=(extra?:string)=>feat('class-features:1K6m6AVmn3r8XZ9d','Path to Perfection',7,extra);
 const at=(extra:string|undefined,statistic:SaveKey)=>ownedCheckDegree(owner({className:'Monk',level:7,feats:[path(extra)]}),{kind:'save',statistic,effectTraits:[]},'success').degree;
 assert.equal(at('will','will'),'criticalSuccess');
 assert.equal(at('will','reflex'),'success');
 for(const save of ['fortitude','reflex','will'] as const){assert.equal(at(undefined,save),'success');assert.equal(at('initiative',save),'success');}
}
// conditional bonuses need every fact of their predicate.
{
 const resist=owner({feats:[feat('feats:x','Occult Resistance',9)]});
 assert.deepEqual(ownedCheckModifiers(resist,{kind:'save',statistic:'will',effectTraits:['occult']}),[],'an unknown identity owns nothing');
 const real=owner({feats:[feat(OCCULT,'Occult Resistance',9)]});
 assert.deepEqual(ownedCheckModifiers(real,{kind:'save',statistic:'will',effectTraits:['occult']}),[{source:OCCULT,type:'circumstance',value:1}]);
 assert.deepEqual(ownedCheckModifiers(real,{kind:'save',statistic:'will',effectTraits:['arcane']}),[]);
 assert.deepEqual(ownedCheckModifiers(real,{kind:'save',statistic:'will'}),[],'unstated traits stay unknown');
 assert.deepEqual(ownedCheckModifiers({...real,level:8},{kind:'save',statistic:'will',effectTraits:['occult']}),[],'above the owner level');
}
// Ankle Biter helps only a prone Trip, through the ordinary Athletics check.
{
 const base=pc('Fighter',8,[feat(ANKLE,'Ankle Biter',4)]);
 const total=(c:Combatant,action:string)=>resolveCombatSkillCheck(c,'athletics',[],'rolled-skill',action).total;
 const prone={...base,conditions:[{name:'Prone'}]} as Combatant,plain={...prone,feats:[]} as Combatant;
 assert.equal(total(prone,'trip')-total(plain,'trip'),1);
 assert.equal(total(prone,'shove')-total(plain,'shove'),0);
 assert.equal(total(base,'trip')-total({...base,feats:[]} as Combatant,'trip'),0);
}
// skill degree changes read the original roll and yield to settled native ones.
{
 const sneak=owner({feats:[feat(SNEAK,'Sneak Adept',10)]});
 assert.equal(ownedSkillDegree(sneak,'stealth','sneak','failure'),'success');
 assert.equal(ownedSkillDegree(sneak,'stealth','basic:sneak','criticalFailure'),'criticalFailure');
 assert.equal(ownedSkillDegree(sneak,'stealth','hide','failure'),'failure');
 assert.equal(ownedSkillDegree(sneak,'stealth','sneak','failure','criticalFailure'),'criticalFailure');
 const existing=[{source:'native',from:'failure' as DegreeOfSuccess,to:'criticalSuccess' as DegreeOfSuccess}];
 assert.deepEqual(withOwnedDegrees(sneak,{kind:'skill',statistic:'stealth',action:'sneak'},existing),existing);
}
// a feat that protects against one action raises only the DC that action rolls against.
{
 const legs=pc('Fighter',12,[feat(LEGS,'Legs of Stone',12)]),plain=pc('Fighter',12);
 for(const [save,action,more] of [['fortitude','shove',2],['reflex','trip',2],['reflex','disarm',0]] as const)assert.equal(maneuverDefenseDC(legs,save,action)-maneuverDefenseDC(plain,save,action),more,action);
}
// a condition only the printed text states keeps the source silent.
{
 const lord=owner({feats:[feat('feats:wbS8f7R7KqHkwOzM','Sacral Lord',5)]});
 assert.deepEqual(ownedCheckModifiers(lord,{kind:'skill',statistic:'diplomacy',action:'make-an-impression',targetTraits:['fey']}),[]);
 const beasts=owner({feats:[feat('feats:PPSH5vdf90KC95jJ','Reveal Beasts',0)]});
 const roll=(action:string)=>ownedCheckDegree(beasts,{kind:'skill',statistic:'nature',action,targetTraits:['animal']},'success').degree;
 assert.equal(roll('recall-knowledge'),'criticalSuccess');
 assert.equal(roll('demoralize'),'success');
}
