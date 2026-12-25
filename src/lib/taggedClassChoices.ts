import {L4_CLASS_FEAT_ACTION_SPECS,l4ActionFeatId} from './rules/integration/l4ClassFeatActionSpecs';
import {OFFENSIVE_BOOST,offensiveBoostChoices} from './rules/integration/inventorOffensiveBoost';
import {constructChoiceOptions,constructBreakthroughOptions,constructRevolutionOptions,REVOLUTIONARY_INNOVATION,BREAKTHROUGH_INNOVATION,CONSTRUCT_INNOVATION} from './rules/integration/constructCompanion';
import {weaponModificationChoices,weaponProgressionChoices} from './rules/integration/inventorInnovation';
import {armorModifications,innovationSuits,armorProgressionChoices} from './rules/integration/inventorArmorInnovation';
import {characterSourceRevision,classLevelFeatureRequirements} from './characterSourceFacts';
import type {ImportedFeat,SkillKey} from '../types/pf2e';

export interface TaggedClassChoice {sourceId:string;flag:string;value:string}
export interface TaggedClassChoiceOption {sourceId:string;flag:string;label:string;options:string[]}
type Option={id:string;name:string;actions:ImportedFeat['actions'];traits:string[];book:string;children?:Option[];skill?:SkillKey;selectionLabel?:string;extra?:string};
type Row=[string,string,1|2|'passive',string[]?];
const tactic=(rows:Row[]):Option[]=>rows.map(([id,name,actions,extra])=>({id:'actions:'+id,name,actions,traits:['commander','tactic',...(extra??[])],book:['5stdIykWux9WHqce','h3NqgU6MEEF7mgzH'].includes(id)?"Pathfinder #223: Hell's Destiny":'Pathfinder Battlecry!'}));
const basic=tactic([
 ['5yBBgZ7OCWWJsnLo','Protective Screen',1,['brandish']],['BfC5pWAns8PNewW3','Passage of Lines',1],['EZcykqDJzQyZmJ7E','Shadows in the Moonlight',1],['Kp325Qf0qpF6RCDE','Coordinating Maneuvers',1,['brandish']],['UJi0VYnhVSdnl9II','Defensive Retreat',2,['brandish']],['URxnrN8ji84AoVup','Gather to Me!',1],['bAXkEXAlnBx78S7t','Mountaineering Training',1],['zuTNF3UEr0ZNleqR','Naval Training',1],
 ['73W3mBLXRPfeVl3G','Strike Hard!',2,['brandish']],['KtxzyElOleyy74Lg','Tactical Takedown',2],['LAo3ERyiaHx3E8qg','Shields Up!',1],['NjS64g60oV74XZjq','Reload!',1],['c5jVVnNYlP5HB6Ob','Double Team',2],['lI4JCQcqvrZE2U5n','End It!',2,['brandish','incapacitation']],['zLFfwNmmPTND6OMO','Pincer Attack',1]
]);
const expert=tactic([
 ['3sNSr6NEVkUZ0dIr','Buckle-Cut Blitz',2,['brandish']],['5stdIykWux9WHqce','Wait For It...',1],['7HRhXh46dJVb241Y','Stupefying Raid',2],['HUJBYqs2vTTBeZgO','Take the High Ground',1],['OULAoPQYFoiRhjXP','Slip and Sizzle',2,['brandish']],['Z0HyZyvCe3Y1Chaa','Alley-Oop',1],['h3NqgU6MEEF7mgzH','Seek and Destroy',2],['q1dvlKJI2Kfegc4Y','Demoralizing Charge',2,['brandish']]
]);
const passive=(cls:string,book:string,rows:[string,string][]):Option[]=>rows.map(([id,name])=>({id:'class-features:'+id,name,actions:'passive',traits:[cls],book}));
type Group={embedded?:boolean;className:string;level:number;parentId:string;name:string;flags:string[];options:Option[];fixed?:{index:number;uuid:string;option:Option}};
// Each way's two child grants are conditioned only on class:gunslinger in
// the pinned source. Spellshot is a class archetype; Pistolero's nested
// skill choice is encoded as two distinct selections of the same published feature.
const gunAction=(id:string,name:string,actions:ImportedFeat['actions']):Option=>({id:'actions:'+id,name,actions,traits:['gunslinger'],book:'Pathfinder Guns & Gears'});
const gunWay=(id:string,name:string,skill:SkillKey,children:Option[]):Option=>({id:'class-features:'+id,name,actions:'passive',traits:['gunslinger'],book:'Pathfinder Guns & Gears',skill,children});
const pistoleroChildren=[gunAction('RADNqsvAt4gP9FOX',"Raconteur's Reload",1),gunAction('EeM0Czaep7G5ZSh5','Ten Paces','free')];
const gunWays=[
 ...(['deception','intimidation'] as const).map(skill=>({...gunWay('qRLRrHf0kzaJ7xt0','Way of the Pistolero',skill,pistoleroChildren),selectionLabel:'Way of the Pistolero — '+skill,extra:skill})),
 gunWay('QWXvksGJhOjXbBqi','Way of the Sniper','stealth',[gunAction('gBhWEy3ToxQeCLQm','Covered Reload',1),gunAction('Tlrde2xh7AhesXNB','One Shot, One Kill','free')]),
 gunWay('a3pSIKkDVTvvNSRO','Way of the Drifter','acrobatics',[gunAction('jSC5AYEfliOPpO3H','Reloading Strike',1),gunAction('Uq2qy9aGNQ5JcPI1','Into the Fray','free')]),
 gunWay('YryaWAGcHeaRnXzS','Way of the Triggerbrand','thievery',[gunAction('WpCs3QmPVn8SRbXy','Touch and Go',1),gunAction('DFRLID6lIRw7CzOT','Spring the Trap','free')]),
 gunWay('vB0yVFxJVZwalt2g','Way of the Vanguard','athletics',[gunAction('tw1KDRPdBAkg5DlS','Clear a Path',1),gunAction('9MJcQEMVVrmMyGyq','Living Fortification','free')]),
];
/** Reviewed projection of pinned ChoiceSet filters and unconditional/matching
 * class predicates. Nested ChoiceSet/GrantItem children are excluded. Ownership
 * is not proof of runtime execution or of prepared-tactic availability. */
const animistFeat=(id:string,name:string,actions:ImportedFeat['actions'],traits:string[]):Option=>({id:'feats:'+id,name,actions,traits,book:'Pathfinder War of Immortals'});
const animistPractice=(id:string,name:string,child:Option):Option=>({...passive('animist','Pathfinder War of Immortals',[[id,name]])[0],children:[child]});
const exemplarAction=(id:string,name:string,actions:1|2,traits:string[]):Option=>({id:'actions:'+id,name,actions,traits,book:'Pathfinder War of Immortals'});
const bodyIkon=(id:string,name:string,action:Option):Option=>({id:'class-features:'+id,name,actions:'passive',traits:['ikon'],book:'Pathfinder War of Immortals',children:[action]});
// These four source documents are body ikons without an equipment ChoiceSet.
// Weapon/worn ikons are withheld until their item binding is represented.
const bodyIkons=[
 bodyIkon('9mYcuun58wYNL1Ci','Scar of the Survivor',exemplarAction('JdpUaQeNwoVr2VHL','No Scar but This',1,['concentrate','healing','transcendence','vitality'])),
 bodyIkon('hfn5w8ZuI22vfimn','Gaze Sharp as Steel',exemplarAction('kAwE9YqU6GH1cD7W','A Moment Unending',1,['concentrate','prediction','transcendence'])),
 bodyIkon('Em5gwwyVHql9cSW2','Eye-Catching Spot',exemplarAction('jTfJzj1yfmPLsxmj','Captivating Charm',2,['concentrate','emotion','mental','transcendence','visual'])),
 bodyIkon('GyvVXuL0fDaNsa93','Skin Hard as Horn',exemplarAction('Cu7P7NB3XH67mi1N','Crash Against Me',1,['transcendence'])),
];
const groups:Group[]=[
 {className:'Inventor',level:1,parentId:'class-features:jIAgXe2FetAKBwt7',name:'Innovation',flags:['innovation'],options:[...weaponModificationChoices.map(m=>({...passive('inventor','Pathfinder Guns & Gears',[['bok3P78CMchFibxC','Weapon Innovation']])[0],selectionLabel:m.label,children:[{...passive('inventor','Pathfinder Guns & Gears',[[m.id.replace('class-features:',''),m.name]])[0],...(m.types.length?{extra:m.types.join(',')}:{})}]})),
 ...constructChoiceOptions.map(o=>({...passive('inventor','Pathfinder Guns & Gears',[['o70O2FysDd7BS9e0','Construct Innovation']])[0],extra:o.extra,selectionLabel:o.label})),
 ...innovationSuits.flatMap(suit=>armorModifications.filter(m=>!m.suit||m.suit===suit.id).map(m=>({...passive('inventor','Pathfinder Guns & Gears',[['fpwtpm8pdwO1I6MO','Armor Innovation']])[0],extra:suit.id,selectionLabel:'Armor Innovation — '+suit.name+' ('+m.name+'; replaces starting armor)',children:passive('inventor','Pathfinder Guns & Gears',[[m.id.replace('class-features:',''),m.name]])})))]},
 {className:'Exemplar',level:1,parentId:'class-features:GtxSH6TudkQoKToW',name:'Divine Spark and Ikons',flags:['firstIkon','secondIkon','thirdIkon'],options:bodyIkons,fixed:{index:0,uuid:'Compendium.pf2e.actionspf2e.Item.Shift Immanence',option:exemplarAction('9cGJBXSJW6EpgibP','Shift Immanence',1,['divine','exemplar'])}},
 {className:'Animist',level:1,parentId:'class-features:P3rO6yeGY7YbccRG',name:'Animistic Practice',flags:['animisticPractice'],options:[
   animistPractice('NRQOorKeZ310FXuk','Seer',animistFeat('0CjMvMLW6kL1TO6e','Apparition Sense','passive',['animist','divine'])),
   animistPractice('Zz7FPvmAaOpebHbu','Liturgist',animistFeat('M8jbV0il124Ve5oV','Circle of Spirits',1,['animist','apparition','concentrate'])),
   animistPractice('haYJQRVJ8RaA74nt','Shaman',animistFeat('8VvRnIQI2x9bmlmQ','Spirit Familiar (Animist)','passive',['animist'])),
   animistPractice('k6c2gesVQ8QuEWGm','Medium',animistFeat('Gw8tjM91F6i3fOnR','Relinquish Control','free',['animist','apparition'])),
 ]},
 {className:'Necromancer',level:1,parentId:'class-features:lM2qUPIKrxDGp5HQ',name:'Fatal Method',flags:['fatalMethod'],options:[
   ...passive('necromancer','Pathfinder Impossible Magic',[['u9U4ySRgjX77gwsq','Reaper']]),
   {...passive('necromancer','Pathfinder Impossible Magic',[['vt0idZAV9EDD1UN1','Puppeteer']])[0],children:[{id:'actions:HW8FAK8Gp9GBrFUo',name:'Consume Thrall',actions:'free',traits:['concentrate','necromancer','occult'],book:'Pathfinder Impossible Magic'}]},
 ]},
 {className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',name:"Gunslinger's Way",flags:['way'],options:gunWays},
 {className:'Commander',level:1,parentId:'class-features:2IysodKQuf62jmd7',name:'Tactics',flags:['firstTactic','secondTactic','thirdTactic','fourthTactic','fifthTactic'],options:basic},
 {className:'Commander',level:7,parentId:'class-features:ZvsiPWL9mVZk5Tz1',name:'Expert Tactician',flags:['firstTactic','secondTactic'],options:[...basic,...expert]},
 {className:'Exemplar',level:3,parentId:'class-features:Mlane2mQ7gCFQrfw',name:'Root Epithet',flags:['rootEpithet'],options:passive('exemplar','Pathfinder War of Immortals',[['GF9uIGA947DiC2dR','The Proud'],['HkN5OePNW60bce77','The Cunning'],['Mu89z7bsdXfZTUwb','The Deft'],['orqLdCTvno0mx2j8','The Radiant'],['pa3Q4L7YwYGksuQK','The Brave'],['t74H8o9zHFx43Bdg','The Mournful']])},
 {className:'Exemplar',level:7,parentId:'class-features:yQY2griL1Sykw25V',name:'Dominion Epithet',flags:['dominionEpithet'],options:passive('exemplar','Pathfinder War of Immortals',[['1I85hvg8k1aVrj5c','Peerless under Heaven']])},
 {className:'Necromancer',level:1,parentId:'class-features:PGUiN4995rreH3aU',name:'Grim Fascination',flags:['grimFascination'],options:passive('necromancer','Pathfinder Impossible Magic',[['4Y2Bt7bvuOeptAqS','Bone'],['gyN8OZZ3txxIAKLf','Blood'],['nJLKij2UY2nxVmb9','Flesh'],['qle7hjEReQK0nByC','Spirit']])}
];
type OwnedChoiceRecord=Pick<ImportedFeat,'publishedFeatSourceId'|'sourceLink'> & Partial<Pick<ImportedFeat,'extra'>>;
const groupAt=(className:string,level:number,owned:readonly OwnedChoiceRecord[]=[])=>characterSourceRevision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'
 ?groups.filter(g=>g.className===className&&g.level===level).filter(g=>{
   const req=classLevelFeatureRequirements(className,level)?.find(r=>r.sourceId===g.parentId);
   return req&&req.choices.length===g.flags.length&&req.grants.length===g.flags.length+Number(!!g.fixed)&&(!g.fixed||req.grants.some(grant=>grant.index===g.fixed!.index&&grant.uuid===g.fixed!.uuid))&&g.flags.every(flag=>
    req.choices.some(c=>c.flag===flag)&&req.grants.some(c=>c.uuid==='{item|flags.system.rulesSelections.'+flag+'}'));
 }).concat(className==='Inventor'?(level===7||level===15)?[...embeddedConstructGroups(owned,level),...armorProgressionGroups(owned,level),...weaponProgressionGroups(owned,level)]:level===9?offensiveBoostGroups(owned):[]:[]):[];
function embeddedConstructGroups(owned:readonly OwnedChoiceRecord[],level:number):Group[]{
 const acquired=owned.filter(f=>f.publishedFeatSourceId===CONSTRUCT_INNOVATION);
 const choice=acquired.length===1?constructChoiceOptions.find(o=>o.extra===acquired[0].extra)?.choice:undefined;
 const parentId=level===7?BREAKTHROUGH_INNOVATION:REVOLUTIONARY_INNOVATION,flag=level===7?'breakthroughModification':'revolutionaryModification',name=level===7?'Breakthrough Innovation':'Revolutionary Innovation';
 const req=classLevelFeatureRequirements('Inventor',level)?.find(g=>g.sourceId===parentId);
 if(!choice||!req||!req.identityResolved||req.choices.length!==1||req.choices[0].flag!==flag)return [];
 return [{className:'Inventor',level,parentId,name,flags:[flag],embedded:true,options:(level===7?constructBreakthroughOptions(choice):constructRevolutionOptions(choice,owned.filter(f=>f.publishedFeatSourceId===BREAKTHROUGH_INNOVATION).length===1?owned.find(f=>f.publishedFeatSourceId===BREAKTHROUGH_INNOVATION)?.extra:undefined)).map(o=>({id:parentId,name,actions:'passive',traits:['inventor'],book:'Pathfinder Guns & Gears',selectionLabel:o.label,extra:o.value}))}];
}
function armorProgressionGroups(owned:readonly OwnedChoiceRecord[],level:number):Group[]{
 const parentId=level===7?BREAKTHROUGH_INNOVATION:REVOLUTIONARY_INNOVATION,flag=level===7?'breakthroughModification':'revolutionaryModification',name=level===7?'Breakthrough Innovation':'Revolutionary Innovation';
 const req=classLevelFeatureRequirements('Inventor',level)?.find(g=>g.sourceId===parentId);
 const options=armorProgressionChoices(owned,level);
 if(!options.length||!req?.identityResolved||req.choices.length!==1||req.choices[0].flag!==flag||!req.grants.some(g=>g.uuid==='{item|flags.system.rulesSelections.'+flag+'}'))return [];
 return [{className:'Inventor',level,parentId,name,flags:[flag],options:options.map(o=>({id:o.id,name:o.name,actions:'passive',traits:['inventor'],book:'Pathfinder Guns & Gears',...(o.selectionLabel?{selectionLabel:o.selectionLabel}:{}),...(o.extra?{extra:o.extra}:{})}))}];
}
function weaponProgressionGroups(owned:readonly OwnedChoiceRecord[],level:number):Group[]{
 const parentId=level===7?BREAKTHROUGH_INNOVATION:REVOLUTIONARY_INNOVATION,flag=level===7?'breakthroughModification':'revolutionaryModification',name=level===7?'Breakthrough Innovation':'Revolutionary Innovation';
 const req=classLevelFeatureRequirements('Inventor',level)?.find(g=>g.sourceId===parentId);
 const options=weaponProgressionChoices(owned,level);
 if(!options.length||!req?.identityResolved||req.choices.length!==1||req.choices[0].flag!==flag||!req.grants.some(g=>g.uuid==='{item|flags.system.rulesSelections.'+flag+'}'))return [];
 return [{className:'Inventor',level,parentId,name,flags:[flag],options:options.map(o=>({id:o.id,name:o.name,actions:'passive',traits:['inventor'],book:'Pathfinder Guns & Gears'}))}];
}
function offensiveBoostGroups(owned:readonly OwnedChoiceRecord[]):Group[]{
 const req=classLevelFeatureRequirements('Inventor',9)?.find(g=>g.sourceId===OFFENSIVE_BOOST);
 if(!owned.some(f=>[CONSTRUCT_INNOVATION,'class-features:bok3P78CMchFibxC','class-features:fpwtpm8pdwO1I6MO'].includes(f.publishedFeatSourceId??''))||!req?.identityResolved||req.choices.length!==1||req.choices[0].flag!=='offensiveBoostDamage')return [];
 return [{className:'Inventor',level:9,parentId:OFFENSIVE_BOOST,name:'Offensive Boost',flags:['offensiveBoostDamage'],embedded:true,options:offensiveBoostChoices.map(o=>({id:OFFENSIVE_BOOST,name:'Offensive Boost',actions:'passive',traits:['inventor'],book:'Pathfinder Guns & Gears',selectionLabel:o.label,extra:o.value}))}];
}
const ownedIds=(records:readonly OwnedChoiceRecord[])=>new Set(records.map(f=>f.sourceLink?.documentId??f.publishedFeatSourceId));
export function taggedClassChoiceOptions(className:string,level:number,owned:readonly OwnedChoiceRecord[]=[]):TaggedClassChoiceOption[]{
 const ids=ownedIds(owned);
 return groupAt(className,level,owned).flatMap(g=>g.flags.map((flag,i)=>({sourceId:g.parentId,flag,label:g.name+(g.flags.length>1?' '+(i+1):''),options:g.options.filter(o=>!ids.has(o.id)).map(o=>o.selectionLabel??o.name)})));
}
export function resolveTaggedClassChoices(className:string,level:number,choices:readonly TaggedClassChoice[],owned:readonly OwnedChoiceRecord[]=[]){
 const available=groupAt(className,level,owned), ids=ownedIds(owned);
 const result=new Map<string,ImportedFeat[]>();
 if(choices.length!==available.reduce((n,g)=>n+g.flags.length,0))return;
 for(const group of available){
  const req=classLevelFeatureRequirements(className,level)!.find(r=>r.sourceId===group.parentId)!;
  const records:ImportedFeat[]=[];
  const record=(item:Option)=>({id:'class-edge:'+req.classId+':'+req.edge+(group.embedded?'':':grant:'+item.id),name:item.name,category:'Feature' as const,level,...(item.extra?{extra:item.extra}:{}),actions:item.actions,traits:[...item.traits],ruleStatus:'resolved' as const,publishedFeatSourceId:item.id,...(item.id.startsWith('feats:')&&L4_CLASS_FEAT_ACTION_SPECS.some(s=>l4ActionFeatId(s)===item.id)?{combatActionKey:'custom_active' as const}:{}),sourceBook:item.book,summary:'Granted through '+group.name});
  if(group.fixed){const item=group.fixed.option;if(ids.has(item.id))return;ids.add(item.id);records.push(record(item));}
  for(const flag of group.flags){
   const picked=choices.filter(c=>c.sourceId===group.parentId&&c.flag===flag);
   const option=picked.length===1?group.options.find(o=>(o.selectionLabel??o.name)===picked[0].value):undefined;
   if(!option||ids.has(option.id))return;
   ids.add(option.id);
   for(const item of [option,...(option.children??[])]){
    if(item!==option){if(ids.has(item.id))return;ids.add(item.id);}
    records.push(record(item));
   }
  }
  result.set(group.parentId,records);
 }
 return result;
}
export function defaultTaggedClassChoices(className:string,level:number):TaggedClassChoice[]{
 const picks:TaggedClassChoice[]=[];
 const known:ImportedFeat[]=[];
 const preferred=['Strike Hard!','Shields Up!','Gather to Me!','Reload!','Pincer Attack','Take the High Ground','Seek and Destroy','The Brave','Peerless under Heaven','Bone','Way of the Sniper','Seer','Puppeteer'];
 for(let at=1;at<=level;at++){
  const chosen=new Set<string>();
  const batch=taggedClassChoiceOptions(className,at,known).map(o=>{
   const value=preferred.find(n=>o.options.includes(n)&&!chosen.has(n))??o.options.find(n=>!chosen.has(n))??'';
   chosen.add(value);return {sourceId:o.sourceId,flag:o.flag,value};
  });
  const resolved=resolveTaggedClassChoices(className,at,batch,known);
  if(!resolved)return picks;
  picks.push(...batch);for(const children of resolved.values())known.push(...children);
 }
 return picks;
}
export function taggedConstructionOptions(className:string,level:number,choices:readonly TaggedClassChoice[]=[]){
 if(className!=='Inventor')return Array.from({length:Math.max(0,Math.min(20,level))},(_,i)=>taggedClassChoiceOptions(className,i+1)).flat();
 const known:ImportedFeat[]=[],result:TaggedClassChoiceOption[]=[];
 for(let at=1;at<=Math.max(0,Math.min(20,level));at++){
  // Preserve the original all-options display for existing class groups.
  const options=taggedClassChoiceOptions(className,at,known);
  result.push(...options);
  const batch=choices.filter(c=>options.some(o=>c.sourceId===o.sourceId&&c.flag===o.flag));
  const resolved=resolveTaggedClassChoices(className,at,batch,known);
  if(resolved)for(const children of resolved.values())known.push(...children);
 }
 return result;
}
export function validTaggedConstructionChoices(className:string,level:number,choices:readonly TaggedClassChoice[]){
 const known:ImportedFeat[]=[];
 let count=0;
 for(let at=1;at<=level;at++){
  const options=taggedClassChoiceOptions(className,at,known);
  const selected=choices.filter(c=>options.some(o=>o.sourceId===c.sourceId&&o.flag===c.flag));
  const resolved=resolveTaggedClassChoices(className,at,selected,known);
  if(!resolved)return false;
  count+=selected.length;for(const children of resolved.values())known.push(...children);
 }
 return count===choices.length;
}

/** Source-owned fixed skill from a validated starting way. */
export function taggedStartingSkills(className:string,choices:readonly TaggedClassChoice[]=[]):SkillKey[]{
 const resolved=resolveTaggedClassChoices(className,1,choices.filter(c=>taggedClassChoiceOptions(className,1).some(o=>o.sourceId===c.sourceId&&o.flag===c.flag)));
 if(!resolved)return [];
 const owned=[...resolved.values()].flat();
 return groupAt(className,1).flatMap(g=>g.options.filter(o=>o.skill&&owned.some(f=>f.publishedFeatSourceId===o.id&&f.extra===o.extra)).map(o=>o.skill!));
}
