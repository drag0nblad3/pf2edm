// Three independent readings of what a timed drink or food grants, as one table
// of numbers per situation: the compiled entry (from the item's text), the
// pinned Foundry effect item (its own rules and duration), and the live engine.
// What no effect item states is read a second time from the published prose.
import {effectCheckModifiers} from '../src/lib/rules/effects/conditions';
import * as live from '../src/lib/rules/integration/timedConsumableEffects';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
import type {Json} from '../src/lib/rules/core/contracts';
import {planRetaliationDamage,retaliationGrant} from '../src/lib/rules/integration/retaliationPotions';
import type {Combatant,ConditionInstance} from '../src/types/pf2e';
import type {LentActivity} from '../src/lib/rules/effects/compiledDoses';
import {plain,type SourceDoc} from './compile-entries';

export type GrantTable=Readonly<Record<string,number>>;
const saves={fortitude:'con',reflex:'dex',will:'wis'} as const,against=['','disease','poison','fear','mental','auditory','sonic','sleep'] as const;
const energies=['acid','cold','electricity','fire','sonic','water','bludgeoning','piercing','slashing','physical','poison'] as const,movements=['climb','swim','fly'] as const;
// A fly Speed can be capped by land Speed, so both a slow and a fast one are tried.
const landSpeeds=[25,40] as const,landSpeed=landSpeeds[0];
const outcomes=['sickened','fatigued','petrified'] as const,bleeds=['bleed','poison'] as const;
/** A skill and what it is used for; '' is any other use. Foundry lists only
 * some Recall Knowledge skills, so two of those stand for all. */
const uses:Readonly<Record<string,readonly string[]>>={athletics:['','climb','force-open','swim'],acrobatics:['','balance','maneuver-in-flight'],thievery:['','palm-an-object'],diplomacy:[''],arcana:['','recall-knowledge'],nature:['recall-knowledge'],deception:['','lie','impersonate']};
const checks=Object.entries(uses).flatMap(([name,actions])=>actions.map(action=>({name,action})));
/** What only the prose states, never an effect item. */
const proseOnly=['steps into difficult terrain','breathes water'];
type Save=keyof typeof saves;
type Reader={
 save(save:Save,trait:string):number;upgrades(trait:string):boolean;resistance(type:string):number;land():number;darkvision():boolean;
 temporaryHp():number;fastHealing():number;perception(finding:boolean):number;skill(name:string,action:string):number;speed(movement:typeof movements[number],land:number):number;
 outcome(save:Save,condition:string):number;devils(save:Save):number;weakness(type:string):number;persistent(type:typeof bleeds[number]):{resistance:number;dc:number};
 perceptionDC():number;disarmDC():number;cover():number;recovery():number;fist():number;
 /** Cells no effect item can state. */
 more():Readonly<Record<string,number>>;
};
/** Only non-zero cells, so a table shows exactly what the drink does. */
function table(seconds:number,r:Reader):GrantTable{
 const cells:[string,number][]=[['seconds',seconds],
  ...(Object.keys(saves) as Save[]).flatMap(s=>against.map(t=>[s+' against '+(t||'anything'),r.save(s,t)] as [string,number])),
  ...against.map(t=>['success upgraded against '+(t||'anything'),Number(r.upgrades(t))] as [string,number]),
  ...energies.map(t=>['resistance '+t,r.resistance(t)] as [string,number]),['land Speed',r.land()],['darkvision',Number(r.darkvision())],
  ['temporary HP each turn',r.temporaryHp()],['fast healing',r.fastHealing()],['Perception',r.perception(false)],['Perception for secret doors and traps',r.perception(true)],
  ...checks.map(({name,action})=>[name+(action?' to '+action:''),r.skill(name,action)] as [string,number]),...movements.flatMap(m=>landSpeeds.map(land=>[m+' Speed at land Speed '+land,r.speed(m,land)] as [string,number])),
  ...(Object.keys(saves) as Save[]).flatMap(s=>[...outcomes.map(c=>[s+' against being '+c,r.outcome(s,c)] as [string,number]),[s+' against devils',r.devils(s)] as [string,number]]),
  ...energies.map(t=>['weakness '+t,r.weakness(t)] as [string,number]),...bleeds.flatMap(t=>{const p=r.persistent(t);return [['persistent '+t+' resistance',p.resistance],['persistent '+t+' recovery DC',p.dc]] as [string,number][];}),
  ['Perception DC',r.perceptionDC()],['Reflex DC against Disarm',r.disarmDC()],['cover ignored by bombs',r.cover()],['recovery DC decrease',r.recovery()],['fist damage die',r.fist()],...Object.entries(r.more())];
 return Object.fromEntries(cells.filter(([,v])=>v!==0).sort(([a],[b])=>a<b?-1:1));
}
const best=(values:readonly number[])=>Math.max(0,...values);

type Grant=Readonly<Record<string,Json>>;
export function entryTable(data:Readonly<Record<string,Json>>,docs:readonly SourceDoc[]=[]):GrantTable{
 const grants=data.grants as readonly Grant[],of=(kind:string,match:(g:Grant)=>boolean=()=>true)=>grants.filter(g=>g.kind===kind&&match(g)),value=(list:Grant[],key='value')=>best(list.map(g=>Number(g[key])));
 const scoped=(g:Grant)=>['against','origin','inflicts'].some(k=>g[k]!==undefined),saving=(s:Save,match:(g:Grant)=>boolean)=>value(of('save-modifier',g=>(g.save==='all'||g.save===s)&&match(g)));
 const applies=(g:Grant,trait:string)=>!(g.traits as string[]).length||(g.traits as string[]).includes(trait);
 return table(Number(data.seconds),{
  save:(s,t)=>saving(s,g=>!scoped(g)&&applies(g,t)),
  upgrades:t=>of('save-degree',g=>applies(g,t)).length>0,
  resistance:t=>value(of('resistance',g=>g.damageType===t)),land:()=>value(of('speed-modifier')),darkvision:()=>of('sense',g=>g.sense==='darkvision').length>0,
  temporaryHp:()=>value(of('temporary-hp-each-turn')),fastHealing:()=>value(of('fast-healing')),
  perception:f=>value(of('perception-modifier',g=>g.finding===undefined||f)),skill:(name,action)=>value(of('skill-modifier',g=>(g.skill===name||g.skill==='any')&&(g.actions===undefined||(g.actions as string[]).includes(action)))),
  speed:(m,land)=>best(of('speed',g=>g.movement===m).map(g=>g.feet==='land-speed'?land:g.atMost==='land-speed'?Math.min(land,Number(g.feet)):Number(g.feet))),
  outcome:(s,c)=>saving(s,g=>g.inflicts===c),devils:s=>saving(s,g=>g.origin==='devil'),weakness:t=>value(of('weakness',g=>g.damageType===t)),
  persistent:t=>{const mine=of('persistent-damage-defense',g=>(g.damageTypes as string[]).includes(t));return {resistance:value(mine),dc:mine.length?10:0};},
  perceptionDC:()=>value(of('perception-dc-modifier')),disarmDC:()=>value(of('reflex-dc-modifier',g=>g.against==='disarm')),cover:()=>value(of('cover-reduction')),recovery:()=>value(of('recovery-dc-decrease')),
  fist:()=>of('fist',g=>g.formula==='1d6').length?6:0,
  more:()=>{
   const cells:Record<string,number>={},targeting=of('targeting')[0],retaliation=of('retaliation')[0],named=of('spell-effect')[0];
   if(of('step-into-difficult-terrain').length)cells['steps into difficult terrain']=1;
   if(of('unflanked').length)cells['not Off-Guard when flanked']=1;
   if(of('concealed',g=>g.hide===false).length)cells['concealed, but not to hide']=1;
   if(targeting)Object.assign(cells,{'flat check for hidden':Number(targeting.hiddenDC),'ignores concealed':Number(targeting.ignoresConcealed),'targeting range':Number(targeting.rangeFt)});
   for(const s of Object.keys(saves) as Save[]){const n=saving(s,g=>g.against==='affliction');cells[s+' on exposure']=n;cells[s+' on a ten-minute stage']=n;}
   if(retaliation)cells[(retaliation.adjacentMeleeHits?'touch or adjacent melee hit: ':'touch: ')+retaliation.formula+' '+retaliation.damageType]=1;
   const lent=of('save-activity')[0];
   if(lent)cells[activityCell(String(lent.name),lent.activity as unknown as LentActivity['activity'])]=1;
   return named?{...cells,...spellCells(String(named.spell),docs)}:cells;
  },
 });
}

/** One lent activity in words, so every reading of it can be compared. */
export function activityCell(name:string,{actions,target,save,dc,damage,frequency,outcomes}:LentActivity['activity']):string{
 const basic=[outcomes.criticalSuccess,outcomes.success,outcomes.failure,outcomes.criticalFailure].map(o=>o.damageMultiplier).join()==='0,0.5,1,2',recharge=typeof frequency==='object'&&frequency.kind==='recharge'&&frequency.delay.kind==='die'?'1d'+frequency.delay.sides:'?';
 const worse=([['success','success'],['failure','failure'],['criticalFailure','critical failure']] as const).flatMap(([k,label])=>[...outcomes[k].conditions].map(c=>', '+label+' '+c.name+(c.value?' '+c.value:'')+' '+(c.durationRounds??(c.durationDie?'1d'+c.durationDie:'on'))).sort());
 return name+': '+actions+' action, '+(target.kind==='area'?target.shape+' '+target.sizeFt:target.kind)+', '+(basic?'basic ':'')+save+' '+dc+', '+damage.map(d=>d.formula+' '+d.type).join(' + ')+', again after '+recharge+worse.join('');
}
/** What a fixed-rank spell does, from the spell's own published text. */
function spellCells(slug:string,docs:readonly SourceDoc[]):Record<string,number>{
 const doc=docs.find(d=>d.type==='spell'&&d.name.toLowerCase().replace(/ /g,'-')===slug),text=doc?plain(String(doc.system.description.value)).split('Heightened')[0]:'';
 if(/can breathe underwater\./.test(text))return {'breathes water':1};
 if(/gains the Quickened condition and can use the extra action each round only for Strike and Stride actions/.test(text))return {'extra action for strike, stride':1};
 const jump=/^.*You jump (\d+) feet in any direction/.exec(text),tough=/resistance (\d+) to bludgeoning and piercing damage and weakness (\d+) to fire/.exec(text);
 if(jump)return {'Leap distance':Number(jump[1])};
 if(tough)return {'resistance bludgeoning':Number(tough[1]),'resistance piercing':Number(tough[1]),'weakness fire':Number(tough[2])};
 throw Error('No oracle for the spell '+slug);
}
const times:Record<string,number>={round:6,minute:60,hour:3600};
/** The prose read without the compiler's grammar: a few loose patterns, each
 * blind to the sentence around it. */
export function proseTable(item:SourceDoc,docs:readonly SourceDoc[]):GrantTable{
 const text=plain(String(item.system.description.value)).split(/Secondary Effect|Activate—/)[0],cells:Record<string,number>={},number=(p:RegExp)=>Number(p.exec(text)?.[1]??0);
 const time=/(?:For|for)(?: the next)?(?: (\d+))? (round|minute|hour)s?/.exec(text);
 if(time)cells.seconds=Number(time[1]??1)*times[time[2]];
 if(/you can Step into difficult terrain/.test(text))cells['steps into difficult terrain']=1;
 if(/and you can breathe underwater\./.test(text))cells['breathes water']=1;
 if(/making you Concealed/.test(text)&&/can't use this concealment to Hide or Sneak/.test(text))cells['concealed, but not to hide']=1;
 if(/target Hidden/.test(text))Object.assign(cells,{'flat check for hidden':number(/dc:(\d+)\]/),'ignores concealed':Number(/don't need to attempt a flat check to target Concealed/.test(text)),'targeting range':number(/within (\d+) feet/)});
 const affliction=number(/\+(\d) item bonus to all saves against afflictions/);
 if(affliction&&number(/stages that last (\d+) minutes or less/)===10)for(const s of Object.keys(saves)){cells[s+' on exposure']=affliction;cells[s+' on a ten-minute stage']=affliction;}
 const aura=/@Damage\[(\w+)\[(\w+)\]\]/.exec(text);
 if(aura&&/a creature that touches you/.test(text))cells[(/adjacent to you and hits you with a melee weapon/.test(text)?'touch or adjacent melee hit: ':'touch: ')+aura[1]+' '+aura[2]]=1;
 // A lent action: its cost, area, save, damage and recharge, each from its own tag.
 const area=/@Template\[(?:type:)?(\w+)\|distance:(\d+)\]/.exec(text),check=/@Check\[(\w+)\|dc:(\d+)/.exec(text),hurt=/@Damage\[(\w+)\[(\w+)\]/.exec(text),again=/you can't do so again for \[\[\/(?:gm)?r 1(d\d+)/.exec(text);
 // The same with its four results printed apart.
 const apart=/Critical Success The creature is unaffected\. Success (.*?) Failure (.*?) Critical Failure (.*)$/.exec(text),pause=again?.[1]??/once every \[\[\/r 1(d\d)/.exec(text)?.[1];
 if(area&&check&&pause&&apart){
  const spans=/for (?:\[\[\/gmr (1d4)|1 (round|minute))/,rows=apart.slice(1).flatMap((said,i)=>[...said.matchAll(/(stupefied|slowed|frightened) (\d)/gi)].map(m=>{const s=spans.exec(said.slice(m.index)),name=m[1][0].toUpperCase()+m[1].slice(1).toLowerCase();return ', '+['success','failure','critical failure'][i]+' '+name+' '+m[2]+' '+(s?.[1]??(s?s[2]==='minute'?10:1:'on'));}).sort());
  if(hurt&&!['half','full','double'].every((w,i)=>apart[i+1].includes(w+' damage')))throw Error('No oracle for '+item.name);
  cells[item.name+': 1 action, '+area[1]+' '+area[2]+', '+(hurt?'basic ':'')+check[1]+' '+check[2]+', '+(hurt?hurt[1]+' '+hurt[2]:'')+', again after 1'+pause+rows.join('')]=1;
 }else if(area&&check&&hurt&&again&&/\|basic/.test(text)){
  const name=/\b(?:the|the) ([A-Z][\w ]+?) action for/.exec(text)?.[1]??item.name;
  if(!/uses a single action|use a single action/.test(text)&&!new RegExp(name+' 1 ').test(text))throw Error('No oracle for the cost of '+name);
  const worse=/A creature that fails the saving throw is also (\w+) for 1 round \(or 1 minute on a critical failure\)/.exec(text)?.[1];
  cells[name+': 1 action, '+area[1]+' '+area[2]+', basic '+check[1]+' '+check[2]+', '+hurt[1]+' '+hurt[2]+', again after 1'+again[1]+(worse?', failure '+worse+' 1, critical failure '+worse+' 10':'')]=1;
 }
 const spell=/effects? of (?:an? |the )?(?:(\d)\w\w-rank )?([A-Z][a-z]+(?: [A-Z][a-z]+)?)/.exec(text);
 // The spell that comes with a scream is listed as not played.
 if(spell&&!/access to two other activations/.test(text)){
  const doc=docs.find(d=>d.type==='spell'&&d.name===spell[2]);
  if(!doc||spell[1]&&Number(spell[1])!==doc.system.level.value)throw Error('No oracle for '+spell[0]);
  Object.assign(cells,spellCells(spell[2].toLowerCase().replace(/ /g,'-'),docs));
 }
 return Object.fromEntries(Object.entries(cells).filter(([,v])=>v!==0).sort(([a],[b])=>a<b?-1:1));
}
/** The effect item's table, with what it cannot state added from the prose. */
export function pinnedTable(item:SourceDoc,effect:SourceDoc|undefined,docs:readonly SourceDoc[]):GrantTable{
 const prose=proseTable(item,docs);
 return effect?Object.fromEntries(Object.entries({...effectTable(item,effect),...Object.fromEntries(Object.entries(prose).filter(([k])=>proseOnly.includes(k)))}).sort(([a],[b])=>a<b?-1:1)):prose;
}

/** The effect item the drink links to, or undefined when it links to none. */
export function linkedEffects(item:SourceDoc,docs:readonly SourceDoc[]):SourceDoc[]{
 const same=(s:string)=>s.replace(/[’‘]/g,"'");
 return [...String(item.system.description?.value).matchAll(/@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.([^\]]+)\]/g)].flatMap(([,name])=>docs.find(d=>d.pack==='equipment-effects'&&(d.sourceId===name||same(d.name)===same(name)))??[]);
}
export const linkedEffect=(item:SourceDoc,docs:readonly SourceDoc[]):SourceDoc|undefined=>linkedEffects(item,docs)[0];
// Raw upstream rules; each field is checked where it is read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
export function holds(p:unknown,options:ReadonlySet<string>):boolean{
 if(typeof p==='string')return options.has(p);
 if(Array.isArray(p))return p.every(x=>holds(x,options));
 const o=p as Raw;
 if(o.or)return o.or.some((x:unknown)=>holds(x,options));
 if(o.and)return holds(o.and,options);
 if(o.not!==undefined)return !holds(o.not,options);
 throw Error('No oracle for predicate '+JSON.stringify(p));
}
const units:Record<string,number>={rounds:6,minutes:60,hours:3600};
const readable=new Set(['ChoiceSet','FlatModifier','AdjustModifier','AdjustDegreeOfSuccess','Resistance','Sense','TempHP','FastHealing','BaseSpeed','Weakness','RollOption','ItemAlteration','ActiveEffectLike','EphemeralEffect','Strike']);
export function effectTable(item:SourceDoc,effect:SourceDoc):GrantTable{
 const rules=(effect.system.rules??[]) as Raw[],choice=rules.find(r=>r.key==='ChoiceSet'),unknown=rules.find(r=>!readable.has(r.key));
 if(unknown)throw Error('No oracle for rule '+unknown.key);
 const slug=item.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 // A choice names either the item's variant or, for tea, how it was used.
 const quick=choice?.choices.find((c:Raw)=>c.label==='PF2E.SpecificRule.Actions.OneAction')?.value,variant=choice?[choice.rollOption+':'+(quick??slug)]:[];
 if(choice&&quick===undefined&&!choice.choices.some((c:Raw)=>String(c.value).endsWith('.'+item.name)))throw Error('Effect does not list '+item.name);
 const {duration}=effect.system,active=(key:string,options:string[]=[])=>rules.filter(r=>r.key===key&&holds(r.predicate??[],new Set([...variant,...options])));
 const on=(r:Raw,selectors:string[])=>[r.selector].flat().some(s=>selectors.includes(s));
 const modifier=(selectors:string[],options:string[]=[])=>best(active('FlatModifier',options).filter(r=>on(r,selectors)).map(r=>active('AdjustModifier',options).filter(a=>on(a,selectors)&&a.slug===r.slug&&a.mode==='upgrade').reduce((n,a)=>Math.max(n,Number(a.value)),r.value==='@item.badge.value'?Number(effect.system.badge?.value):Number(r.value))));
 // A bonus to every save is not one against this in particular.
 const beyond=(s:Save,option:string)=>{const n=modifier(['saving-throw',s],[option]);return n>modifier(['saving-throw',s])?n:0;};
 const altered=(path:string)=>active('ActiveEffectLike').filter(r=>r.path===path).map(r=>r.value==='@item.flags.system.rulesSelections.'+choice?.flag?Number(quick):Number(r.value));
 const traits=(t:string)=>t?['item:trait:'+t]:[];
 return table(Number(duration.value)*(units[duration.unit]??NaN),{
  save:(s,t)=>modifier(['saving-throw',s],traits(t)),
  upgrades:t=>active('AdjustDegreeOfSuccess',traits(t)).some(r=>on(r,['saving-throw'])&&r.adjustment.success==='one-degree-better'),
  resistance:t=>best(active('Resistance').filter(r=>[r.type].flat().includes(t)).map(r=>Number(r.value))),land:()=>modifier(['land-speed']),darkvision:()=>active('Sense').some(r=>r.selector==='darkvision'),
  temporaryHp:()=>best(active('TempHP').filter(r=>r.events?.onCreate&&r.events.onTurnStart).map(r=>Number(r.value))),fastHealing:()=>best(active('FastHealing').map(r=>Number(r.value))),
  perception:f=>modifier(['perception'],f?['secret-door']:[]),skill:(name,action)=>modifier([name],action?['action:'+action]:[]),
  speed:(m,land)=>best(active('BaseSpeed').filter(r=>r.selector===m).map(r=>{const cap=/^min\((\d+),@actor\.system\.movement\.speeds\.land\.value\)$/.exec(String(r.value));return cap?Math.min(land,Number(cap[1])):r.value==='@actor.system.movement.speeds.land.value'?land:Number(r.value);})),
  outcome:(s,c)=>beyond(s,'inflicts:'+c),devils:s=>beyond(s,'origin:trait:devil'),weakness:t=>best(active('Weakness').filter(r=>[r.type].flat().includes(t)).map(r=>Number(r.value))),
  persistent:t=>({resistance:best(active('Resistance').filter(r=>t==='bleed'?r.type==='bleed':r.type==='custom'&&JSON.stringify(r.definition)===JSON.stringify(['damage:category:persistent','damage:type:'+t])).map(r=>Number(r.value))),
   dc:best(active('ItemAlteration',['item:damage:type:'+t]).filter(r=>r.property==='pd-recovery-dc').map(r=>Number(r.value)))}),
  perceptionDC:()=>modifier(['perception-dc']),disarmDC:()=>modifier(['reflex'],['avoid-disarm']),cover:()=>best(altered('flags.system.bombersEyeElixir')),recovery:()=>best(altered('system.attributes.dying.recoveryDC')),
  fist:()=>best(active('Strike').filter(r=>r.damage.base.damageType==='bludgeoning'&&!r.traits.includes('nonlethal')).map(r=>r.damage.base.dice===1?Number(r.damage.base.die.slice(1)):NaN)),more:()=>({}),
 });
}
/** Read through the same projections the check, Speed and damage owners use. */
export function liveTable(conditions:readonly ConditionInstance[],sourceId:string,now:number):GrantTable{
 const mine=conditions.filter(c=>c.sourceId===sourceId);
 if(mine.length!==1)throw Error('Expected one live grant, saw '+mine.length);
 const checks=[{name:'dose',checkModifiers:live.timedConsumableCheckModifiers(mine[0])}] as unknown as Parameters<typeof effectCheckModifiers>[0],values=(list:readonly {value:number}[])=>best(list.map(m=>m.value));
 return table(mine[0].expiresAtSeconds!-now,{
  save:(s,t)=>values(effectCheckModifiers(checks,{kind:'check',selector:s==='reflex'?'reflex':'save',attribute:saves[s],effectTraits:t?[t]:[]} as Parameters<typeof effectCheckModifiers>[1])),
  upgrades:t=>t==='fear'&&live.timedConsumableFearSuccessUpgrade(mine),
  resistance:t=>best(live.timedConsumableResistances(mine).filter(r=>r.type===t).map(r=>r.value)),land:()=>values(live.timedConsumableSpeedModifiers(mine)),darkvision:()=>live.timedConsumableDarkvision(mine),
  temporaryHp:()=>best(live.timedConsumableRecurringGrants(mine,'temporaryHp').map(g=>g.amount)),fastHealing:()=>best(live.timedConsumableRecurringGrants(mine,'fastHealing').map(g=>g.amount)),
  perception:f=>values(live.timedConsumablePerceptionModifiers(mine,f)),skill:(name,action)=>values(live.timedConsumableSkillModifiers(mine,name,action||(name==='athletics'?'shove':undefined))),
  speed:(m,land)=>m==='climb'?live.timedConsumableClimbSpeed(mine)??0:m==='fly'?live.timedConsumableFlySpeed(mine,land)??0:live.timedConsumableSwimSpeed(mine)??(live.timedConsumableSwimEqualsLand(mine)?land:0),
  outcome:(s,c)=>values(live.timedConsumableOutcomeSaveModifiers(mine,[c[0].toUpperCase()+c.slice(1)],s)),devils:()=>values(live.timedConsumableScopedSaveModifiers(mine,['devil'],undefined,now)),weakness:t=>best(live.timedConsumableWeaknesses(mine).filter(r=>r.type===t).map(r=>r.value)),
  persistent:t=>{const resistance=live.timedPersistentDamageResistance(mine,t),dc=persistentRecoveryDC({conditions:mine} as unknown as Combatant,t);return {resistance,dc:dc===15?0:dc};},
  perceptionDC:()=>values(live.timedConsumablePerceptionPenalties(mine,true)),disarmDC:()=>values(live.timedConsumableManeuverDefense(mine,'reflex','disarm')),cover:()=>live.timedConsumableBombCoverReduction(mine),recovery:()=>live.timedConsumableRecoveryDCDecrease(mine),
  fist:()=>live.timedConsumableStoneFist(mine,{name:'Fist',weaponCategory:'unarmed',group:'brawling',damageType:'bludgeoning',traits:['unarmed']})?6:0,
  more:()=>{
   const flat=(feet:number,hidden:boolean)=>live.timedConsumableTargetingDC(mine,feet,11,hidden),helped=[5,30,35,60].filter(feet=>flat(feet,true)<11),stage=(intervalSeconds:number)=>values(live.timedConsumableScopedSaveModifiers(mine,[],{kind:'stage',intervalSeconds},now));
   const answer=retaliationGrant(sourceId,'drinker','dose',now),hit={eventId:'hit',originId:'foe',recipientId:'drinker',nowSeconds:now},[touched]=planRetaliationDamage(answer?[answer]:[],{...hit,kind:'unarmed-hit'}),[struck]=planRetaliationDamage(answer?[answer]:[],{...hit,kind:'melee-weapon-hit',adjacent:true});
   return {'steps into difficult terrain':Number(live.timedConsumableStepIntoDifficult(mine)),'concealed, but not to hide':Number(live.timedConsumableTargetingConcealment(mine)),'breathes water':Number(live.timedConsumableWaterBreathing(mine)),'not Off-Guard when flanked':Number(live.timedConsumableAllAroundVision(mine)),'Leap distance':live.timedConsumableLeapDistance(mine),
    ...Object.fromEntries(live.lentSaveActivities(mine,now).map(l=>[activityCell(l.name,l.activity),1])),
    ...(helped.length?{'flat check for hidden':flat(helped[0],true),'ignores concealed':Number(flat(helped[0],false)===0),'targeting range':best(helped)}:{}),
    ...Object.fromEntries(Object.keys(saves).flatMap(s=>[[s+' on exposure',values(live.timedConsumableScopedSaveModifiers(mine,[],{kind:'exposure'},now))],[s+' on a ten-minute stage',stage(600)],[s+' on a daily stage',stage(86400)]])),
    ...(mine[0].name==='Quickened'?{['extra action for '+mine[0].extraActions?.join(', ')]:1}:{}),
    ...(touched?{[(struck?'touch or adjacent melee hit: ':'touch: ')+touched.formula+' '+touched.damageType]:1}:{})};
  },
 });
}
