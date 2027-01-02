// What a running spell's published rules must change on a real creature, for the
// spell fuzzer. The expected side reads only the pinned Foundry effect (and the
// printed words where they name another damage type); the measured side asks the
// same functions a check, a Strike or a move asks.
import type {Combatant,SaveKey,SkillKey,WeaponAttack} from '../src/types/pf2e';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../src/lib/pf2eClassProgression';
import {effectiveRageVision} from '../src/lib/playerBarbarianRules';
import type {CompiledEffectClockContext} from '../src/lib/rules/effects/compiledEffects';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import {runningModifiers} from '../src/lib/rules/imports/liveEffectRules';
import {resolveSpellAttackModifier,resolveSpellDC} from '../src/lib/rules/integration/spellChecks';
import {getEffectiveAttackBonus,maneuverDefenseDC,resolveCombatPerceptionCheck,resolveCombatSkillCheck,resolveRolledPerceptionCheck} from '../src/lib/rules/combat/statistics';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {derivedSpeedFraction} from '../src/lib/rules/combat/derivedSpeeds';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {ownedRuleSenseRange} from '../src/lib/rules/imports/ownedSenseRules';
import {ownedStrikeDamageModifiers,ownedStrikeDice,ownedStrikeFacts} from '../src/lib/rules/imports/ownedStrikeRules';
import {projectWornFundamentalMirror} from '../src/lib/rules/integration/handwrapsRunes';
import {reconcileMutagenWeapons} from '../src/lib/rules/integration/mutagenWeapons';
import type {SourceDoc} from './compile-entries';

export type Rule=Readonly<Record<string,any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Option {readonly key:string;readonly rules:readonly Rule[]}
type Rows=Record<string,number>;
const str=3,dex=2,className='wizard';
const checks:readonly (readonly [SkillKey,string])[]=[['deception','lie'],['deception','impersonate'],['deception','feint'],['intimidation','coerce'],['intimidation','demoralize'],['athletics','swim'],['athletics','climb']];
const defenses:readonly (readonly [Exclude<SaveKey,'will'>,'shove'|'trip'|'disarm'])[]=[['fortitude','shove'],['reflex','trip'],['reflex','disarm']];

/** A focus spell's effect may ask for the caster's level: a rank is first cast two levels after the last. */
const reached=(bound:readonly unknown[],rank:number)=>bound[0]==='self:level'?rank*2-1:rank;
/** Whether a predicate holds for the rank of the cast and the caster's choice;
 * what it asks of the moment is returned, not decided. */
function settle(rule:Rule,rank:number,flag:string,option:string,chosen:string):Rule|undefined{
 const later:unknown[]=[];
 for(const p of [rule.predicate??[]].flat()){
  const bound=p?.gte??p?.lt;
  if(Array.isArray(bound)){if(p.gte?reached(bound,rank)<bound[1]:reached(bound,rank)>=bound[1])return;}
  else if(option&&JSON.stringify(p).includes('"'+option+':')){if(![p?.or??p].flat().includes(option+':'+chosen))return;}
  else later.push(p);
 }
 const fill=(v:unknown):unknown=>typeof v==='string'?v.replace('{item|flags.system.rulesSelections.'+flag+'}',chosen):Array.isArray(v)?v.map(fill):v;
 return {...Object.fromEntries(Object.entries(rule).map(([k,v])=>[k,fill(v)])),predicate:later.length?later:undefined} as Rule;
}
/** Each thing the caster can pick at a rank with the rules it brings, or one
 * unnamed option when the spell offers no choice. */
export function optionsAt(effect:SourceDoc,rank:number):readonly Option[]{
 const rules=effect.system.rules as Rule[],set=rules.find(r=>r.key==='ChoiceSet'),rest=rules.filter(r=>r!==set);
 if(!set)return [{key:'',rules:rest.flatMap(r=>settle(r,rank,'','','')??[])}];
 return (set.choices as Rule[]).filter(c=>[c.predicate??[]].flat().every((p:Rule)=>reached(p.gte,rank)>=p.gte[1])).map(c=>{
  const object=typeof c.value==='object',key=object?String(c.label).replace(/^.*Trait/,'').toLowerCase():String(c.value);
  const parts=object?rest.map(r=>({...r,...(typeof r.type==='string'&&r.type.startsWith('{')?{type:c.value[r.type.split('.').pop()!.slice(0,-1)]}:{})})):rest;
  return {key,rules:parts.flatMap(r=>settle(r,rank,String(set.flag??''),String(set.rollOption??''),key)??[])};
 });
}
/** Martial weapons used as well as simple ones. */
const lendsMartial=(r:Rule)=>r.key==='ActiveEffectLike'&&r.path==='system.proficiencies.attacks.martial.rank'&&r.value==='@actor.system.proficiencies.attacks.simple.rank';
/** A spell the engine plays itself, with only the rules stated here: training and lent actions have their own tests,
 * and where it also offers battle forms the caster's own shape is the first choice. */
export function ownShape(effect:SourceDoc):SourceDoc{
 const rules=(effect.system.rules as Rule[]).filter(r=>r.key!=='GrantItem'&&(r.key!=='ActiveEffectLike'||lendsMartial(r))),set=rules.find(r=>r.key==='ChoiceSet');
 return set&&rules.some(r=>r.key==='BattleForm')?{...effect,system:{...effect.system,rules:rules.flatMap(r=>String(r.predicate)===set.rollOption+':'+set.choices[0].value?[{...r,predicate:undefined}]:[])}}:{...effect,system:{...effect.system,rules}};
}
const number=(v:unknown,rank:number,level:number,land:number)=>{
 const r=typeof v==='number'?undefined:resolveFoundryFormula(String(v).replaceAll('@actor.level',String(level)).replaceAll('@actor.system.movement.speeds.land.value',String(land)).replace(/^min\((\d+), (\d+)\)$/,(_,a,b)=>String(Math.min(Number(a),Number(b)))).replace(/^(?:round|floor)\((\d+)\/2\)$/,(_,n)=>String(Math.floor(Number(n)/2))),{'item:level':rank});
 return r?r.ok?r.value:NaN:v as number;
};
/** Rules this file states. The rest are for the spell fuzzer's own oracle. */
const plainRow:Readonly<Record<string,string>>={'weapon-attack-roll':'to hit with sword','unarmed-attack-roll':'to hit with fist','weapon-damage':'damage bonus sword','unarmed-damage':'damage bonus fist'};
const plainly=['weapon-attack-roll','unarmed-attack-roll','weapon-damage','unarmed-damage','spell-attack','spell-dc'];
export const isPublished=(r:Rule):boolean=>lendsMartial(r)||r.key==='FlatModifier'&&[r.selector].flat().every(s=>plainly.includes(s))||['ItemAlteration','DamageDice','Strike','TempHP'].includes(r.key)||r.key==='Sense'&&!['darkvision','greater-darkvision'].includes(r.selector)||
 r.key==='BaseSpeed'&&r.selector==='swim'||r.key==='FlatModifier'&&(r.predicate!==undefined||r.selector==='damage')||
 r.key==='AdjustStrike'&&r.mode==='add'&&r.property==='traits'&&(r.value==='holy'||r.value==='unholy')||
 r.key==='RollOption'&&r.option==='self:condition:off-guard:ignore:flanking'||
 r.key==='AdjustDegreeOfSuccess'&&[r.selector].flat().includes('perception')&&JSON.stringify(r.predicate)==='["action:seek"]';

const fist=(level:number):WeaponAttack=>{
 const rank=getClassWeaponRank(className,level,'unarmed','brawling');
 return {id:'fist',name:'Fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:str+level+rank,potency:0,striking:0,damageDice:1,damageDie:4,damageBonus:str+getWeaponSpecializationBonus(className,level,rank),damageType:'bludgeoning',
  propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,handsRequired:0,attackHands:0,traits:['agile','finesse','nonlethal','unarmed']} as unknown as WeaponAttack;
};
const sword={id:'sword',name:'Longsword',group:'sword',weaponCategory:'martial',attackAttribute:'str',attackBonus:9,potency:0,striking:0,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',propertyRunes:[],isRanged:false,reachFt:5,traits:['versatile-p']} as unknown as WeaponAttack;
/** A body with real unarmed attacks, one weapon and an untrained skill to lie with. */
export const body=(level:number):Partial<Combatant>=>({className,playerAttributes:{str,dex,con:1,int:4,wis:0,cha:0} as Combatant['playerAttributes'],weapons:[fist(level),sword],
 skills:{deception:0,intimidation:level+2,athletics:3},skillRanks:{deception:0,intimidation:2,athletics:0} as Combatant['skillRanks']});

const strikeRow=(w:{damageDice:number;damageDie:number;damageType:string;attackBonus:number;potency?:number;reachFt?:number;traits:readonly string[]})=>
 'strike '+w.damageDice+'d'+w.damageDie+' '+w.damageType+' +'+w.attackBonus+' reach '+(w.reachFt??5)+' '+[...new Set(w.traits.map(t=>t.toLowerCase()))].filter(t=>t!=='magical').sort().join('/');
const diceRow=(on:string,d:{count:number;sides:number;type:string;category:string;criticalOnly:boolean})=>'dice '+on+' '+d.count+'d'+d.sides+' '+d.type+' '+d.category+(d.criticalOnly?' on a critical hit':'');
const target={traits:['humanoid']};
/** Two opposite melee foes to test whether the creature can be flanked. */
const flanker=(id:string,x:number,y:number,side:'pc'|'enemy'):Combatant=>({id,name:id,side,x,y,size:'Medium',level:4,hp:30,currentHp:30,maxHp:30,tempHp:0,ac:18,perception:10,speed:25,actionsRemaining:3,reactionAvailable:true,defeated:false,conditions:[],traits:['humanoid'],saves:{fortitude:8,reflex:8,will:8},skills:{},weapons:[sword]} as unknown as Combatant);
/** What the creature has now that it did not have before. */
export function publishedChanges(actor:Combatant,before:Combatant,clock?:CompiledEffectClockContext):Rows{
 const read=(c:Combatant):Rows=>{
  if(reconcileMutagenWeapons(c)!==c)throw Error('its Strikes do not match its running spells');
  const foeSide=c.side==='pc'?'enemy':'pc',left=flanker('flank-left',c.x-1,c.y,foeSide),right=flanker('flank-right',c.x+1,c.y,foeSide);
  const seer=c.perception===undefined?{...c,perception:10}:c,seekMod=resolveCombatPerceptionCheck(seer,{action:'seek',effectClock:clock}).total;
  const armed=projectWornFundamentalMirror(c),rows:Rows={'temporary Hit Points':c.tempHp,'low-light vision':Number(effectiveRageVision(c)==='low-light'),'swim speed':reviewedSwimSpeed(c)===undefined&&derivedSpeedFraction(c,'swim')===undefined?0:movementAllowanceFt(c,[c],'swim'),
   'not flanked':Number(!isFlankedBy(c,left,[c,left,right])),
   'seek success->crit':Number(resolveRolledPerceptionCheck(seer,10,10+seekMod,{action:'seek',effectClock:clock}).degree==='criticalSuccess')};
  for(const sense of ['scent','tremorsense'] as const)rows[sense]=ownedRuleSenseRange(c,sense)??0;
  for(const [skill,action] of checks)rows['check '+skill+' '+action]=resolveCombatSkillCheck(c,skill,[],'rolled-skill',action,undefined,clock).total;
  for(const [save,action] of defenses)rows['dc '+save+' '+action]=maneuverDefenseDC(c,save,action);
  rows['spell-dc']=resolveSpellDC(c,20).total;rows['spell-attack']=resolveSpellAttackModifier(c,10,{onOwnTurn:true,effectClock:clock}).total;
  for(const w of armed.weapons){
   if(w.id==='sword'||w.id==='fist')rows['to hit with '+w.id]=getEffectiveAttackBonus(armed,w,null,undefined,{effectClock:clock}).bonus;
   rows[strikeRow(w)]=(rows[strikeRow(w)]??0)+1;
   const on=w.id==='sword'?'sword':w.id==='fist'?'fist':'new';
   rows['damage bonus '+on]=[...ownedStrikeDamageModifiers(armed,w),...runningModifiers(armed,on==='sword'?'weapon-damage':'unarmed-damage')].reduce((n,m)=>n+m.value,0);
   const sanct=ownedStrikeFacts(armed,w).sanctification;
   if(sanct)rows['strike '+on+' '+sanct]=1;
   for(const d of ownedStrikeDice(armed,target,w,w.damageDie))rows[diceRow(on,d)]=1;
  }
  return rows;
 };
 const a=read(actor),b=read(before);
 return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>['published '+k,(a[k]??0)-(b[k]??0)] as const).filter(([,v])=>v));
}
/** What the pinned rules of one option must change, or undefined for a rule this file cannot state. */
export function publishedExpected(rules:readonly Rule[],rank:number,level:number,land:number,text:string,originTraits:readonly string[]=[]):Rows|undefined{
 const rows:Rows={},put=(k:string,v:number)=>{if(v)rows['published '+k]=Math.max(rows['published '+k]??0,v);},add=(k:string,v:number)=>{rows['published '+k]=(rows['published '+k]??0)+v;},base=fist(level);
 const originSet=new Set(originTraits.map(t=>t.toLowerCase()));
 const alter=rules.filter(r=>r.key==='ItemAlteration'),amount=(property:string)=>Math.max(0,...alter.filter(r=>r.property===property).map(r=>number(r.value,rank,level,land)));
 const own=rules.filter(r=>r.key==='Strike'),everyUnarmed=alter.some(r=>r.predicate&&JSON.stringify(r.predicate)==='["item:category:unarmed"]'),potency=amount('runes-potency'),striking=amount('runes-striking');
 if(everyUnarmed){add(strikeRow(base),-1);add(strikeRow({...base,damageDice:1+striking,attackBonus:base.attackBonus+potency}),1);add('to hit with fist',potency);}
 for(const s of own){
  if(s.fist){
   const traits=alter.filter(r=>r.property==='traits').reduce((t:string[],r)=>r.mode==='remove'?t.filter(x=>x!==r.value):[...t,r.value],base.traits);
   add(strikeRow({...base,damageDice:1+striking,damageDie:alter.some(r=>r.property==='damage-dice-faces')?6:4,reachFt:traits.includes('reach')?10:5,traits}),1);continue;
  }
  const d=s.damage.base,printed=[...new Set([...text.toLowerCase().matchAll(new RegExp(d.dice+d.die+' (\\w+) damage','g'))].map(m=>m[1]))];
  if(!printed.length)return;
  add(strikeRow({damageDice:d.dice+striking,damageDie:Number(d.die.slice(1)),damageType:printed.includes(d.damageType)?d.damageType:printed[0],attackBonus:base.attackBonus+potency,reachFt:Number(/reach-(\d+)/.exec(String(s.traits))?.[1]??5),traits:s.traits}),1);
 }
 for(const r of rules){
  if(!isPublished(r)&&r.key!=='FlatModifier'||r.key==='Strike'||r.key==='ItemAlteration')continue;
  // Darkvision sees everything low-light vision does.
  if(r.key==='Sense'&&r.selector==='low-light-vision'&&rules.some(o=>o.key==='Sense'&&o.selector==='darkvision'))continue;
  if(r.key==='AdjustStrike'){
   const preds=Array.isArray(r.predicate)?r.predicate:r.predicate!==undefined?[r.predicate]:[];
   if(preds.every(p=>{const t=typeof p==='string'?/^parent:origin:trait:([a-z-]+)$/.exec(p)?.[1]:undefined;return !t||originSet.has(t);}))
    for(const on of ['fist','sword'])put('strike '+on+' '+r.value,1);
   continue;
  }
  if(r.key==='RollOption'&&r.option==='self:condition:off-guard:ignore:flanking'){put('not flanked',1);continue;}
  if(r.key==='AdjustDegreeOfSuccess'){
   const adj=r.adjustment??r.adjusment;
   if(adj?.success==='one-degree-better'||adj?.all==='one-degree-better')put('seek success->crit',1);
   continue;
  }
  // The sword's own bonus is below what training would give it from some level on.
  if(lendsMartial(r)){add('to hit with sword',Math.max(0,level+getClassWeaponRank(className,level,'simple','club')-(sword.attackBonus-str)));continue;}
  const value=number(r.value??r.range??r.diceNumber,rank,level,land);
  if(r.key==='TempHP')put('temporary Hit Points',value);
  else if(r.key==='FlatModifier'&&[r.selector].flat().every(s=>plainly.includes(s)))for(const s of [r.selector].flat())add(plainRow[s]??s,value);
  else if(r.key==='Sense')put(r.selector==='low-light-vision'?'low-light vision':r.selector,r.range===undefined?1:value);
  else if(r.key==='BaseSpeed')put(r.selector+' speed',value);
  else if(r.key==='DamageDice'){
   const named=/^(?!(?:melee-)?strike-damage$)(.+)-damage$/.exec(r.selector)?.[1];
   for(const on of named?['new']:JSON.stringify(r.predicate)==='["unarmed"]'?['fist']:['fist','sword'])put(diceRow(on,{count:value,sides:Number(r.dieSize.slice(1)),type:r.damageType,category:r.category??'ordinary',criticalOnly:r.critical===true}),1);
  }else if(r.selector==='damage')for(const on of ['fist','sword'])put('damage bonus '+on,value);
  else{
   const said=JSON.stringify(r.predicate),to=[r.selector].flat().flatMap(s=>s==='saving-throw'?['fortitude','reflex']:s==='cha-based'?['deception','intimidation']:s==='skill-check'?checks.map(c=>c[0]):said?.includes('"action:')?[s.replace(/-dc$/,'')]:[s]);
   const during=(action:string)=>said===undefined||said.includes('"action:'+action+'"');
   if(said===undefined&&to.some(s=>s==='attack'||s==='attack-roll'))for(const row of ['to hit with fist','to hit with sword','spell-attack'])add(row,value);
   for(const [skill,action] of checks)if(to.includes(skill)&&during(action))add('check '+skill+' '+action,value);
   for(const [save,action] of defenses)if(said&&to.includes(save)&&during(action))add('dc '+save+' '+action,value);
  }
 }
 return Object.fromEntries(Object.entries(rows).filter(([,v])=>v));
}
