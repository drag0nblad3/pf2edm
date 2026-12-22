// Three independent readings of what a timed drink grants, as one table of
// numbers per situation: the compiled entry (from the item's text), the pinned
// Foundry effect item (its own rules and duration), and the live engine.
import {effectCheckModifiers} from '../src/lib/rules/effects/conditions';
import * as live from '../src/lib/rules/integration/timedConsumableEffects';
import type {Json} from '../src/lib/rules/core/contracts';
import type {ConditionInstance} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';

export type GrantTable=Readonly<Record<string,number>>;
const saves={fortitude:'con',reflex:'dex',will:'wis'} as const,against=['','disease','poison','fear','mental'] as const;
const energies=['acid','cold','electricity','fire','sonic','bludgeoning'] as const,movements=['climb','swim','fly'] as const;
const landSpeed=25;
type Save=keyof typeof saves;
type Reader={
 save(save:Save,trait:string):number;upgrades(trait:string):boolean;resistance(type:string):number;land():number;darkvision():boolean;
 temporaryHp():number;fastHealing():number;perception(finding:boolean):number;climbing(climb:boolean):number;speed(movement:typeof movements[number]):number;
};
/** Only non-zero cells, so a table shows exactly what the drink does. */
function table(seconds:number,r:Reader):GrantTable{
 const cells:[string,number][]=[['seconds',seconds],
  ...(Object.keys(saves) as Save[]).flatMap(s=>against.map(t=>[s+' against '+(t||'anything'),r.save(s,t)] as [string,number])),
  ...against.map(t=>['success upgraded against '+(t||'anything'),Number(r.upgrades(t))] as [string,number]),
  ...energies.map(t=>['resistance '+t,r.resistance(t)] as [string,number]),['land Speed',r.land()],['darkvision',Number(r.darkvision())],
  ['temporary HP each turn',r.temporaryHp()],['fast healing',r.fastHealing()],['Perception',r.perception(false)],['Perception for secret doors and traps',r.perception(true)],
  ['Athletics to Climb',r.climbing(true)],['other Athletics',r.climbing(false)],...movements.map(m=>[m+' Speed',r.speed(m)] as [string,number])];
 return Object.fromEntries(cells.filter(([,v])=>v!==0));
}
const best=(values:readonly number[])=>Math.max(0,...values);

type Grant=Readonly<Record<string,Json>>;
export function entryTable(data:Readonly<Record<string,Json>>):GrantTable{
 const grants=data.grants as readonly Grant[],of=(kind:string,match:(g:Grant)=>boolean=()=>true)=>grants.filter(g=>g.kind===kind&&match(g)),value=(list:Grant[],key='value')=>best(list.map(g=>Number(g[key])));
 const applies=(g:Grant,trait:string)=>!(g.traits as string[]).length||(g.traits as string[]).includes(trait);
 return table(Number(data.seconds),{
  save:(s,t)=>value(of('save-modifier',g=>(g.save==='all'||g.save===s)&&applies(g,t))),
  upgrades:t=>of('save-degree',g=>applies(g,t)).length>0,
  resistance:t=>value(of('resistance',g=>g.damageType===t)),land:()=>value(of('speed-modifier')),darkvision:()=>of('sense',g=>g.sense==='darkvision').length>0,
  temporaryHp:()=>value(of('temporary-hp-each-turn')),fastHealing:()=>value(of('fast-healing')),
  perception:f=>value(of('perception-modifier',g=>g.finding===undefined||f)),climbing:c=>value(of('skill-modifier',g=>g.skill==='athletics'&&(g.action===undefined||c&&g.action==='climb'))),
  speed:m=>best(of('speed',g=>g.movement===m).map(g=>g.feet==='land-speed'?landSpeed:Number(g.feet))),
 });
}

/** The effect item the drink links to, or undefined when it links to none. */
export function linkedEffect(item:SourceDoc,docs:readonly SourceDoc[]):SourceDoc|undefined{
 const name=/@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.([^\]]+)\]/.exec(String(item.system.description?.value))?.[1],same=(s:string)=>s.replace(/[’‘]/g,"'");
 return name===undefined?undefined:docs.find(d=>d.pack==='equipment-effects'&&(d.sourceId===name||same(d.name)===same(name)));
}
// Raw upstream rules; each field is checked where it is read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
function holds(p:unknown,options:ReadonlySet<string>):boolean{
 if(typeof p==='string')return options.has(p);
 if(Array.isArray(p))return p.every(x=>holds(x,options));
 const o=p as Raw;
 if(o.or)return o.or.some((x:unknown)=>holds(x,options));
 if(o.and)return holds(o.and,options);
 if(o.not!==undefined)return !holds(o.not,options);
 throw Error('No oracle for predicate '+JSON.stringify(p));
}
const units:Record<string,number>={rounds:6,minutes:60,hours:3600};
const readable=new Set(['ChoiceSet','FlatModifier','AdjustModifier','AdjustDegreeOfSuccess','Resistance','Sense','TempHP','FastHealing','BaseSpeed']);
export function effectTable(item:SourceDoc,effect:SourceDoc):GrantTable{
 const rules=(effect.system.rules??[]) as Raw[],choice=rules.find(r=>r.key==='ChoiceSet'),unknown=rules.find(r=>!readable.has(r.key));
 if(unknown)throw Error('No oracle for rule '+unknown.key);
 const slug=item.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),variant=choice?[choice.rollOption+':'+slug]:[];
 if(choice&&!choice.choices.some((c:Raw)=>String(c.value).endsWith('.'+item.name)))throw Error('Effect does not list '+item.name);
 const {duration}=effect.system,active=(key:string,options:string[]=[])=>rules.filter(r=>r.key===key&&holds(r.predicate??[],new Set([...variant,...options])));
 const on=(r:Raw,selectors:string[])=>[r.selector].flat().some(s=>selectors.includes(s));
 const modifier=(selectors:string[],options:string[]=[])=>best(active('FlatModifier',options).filter(r=>on(r,selectors)).map(r=>active('AdjustModifier',options).filter(a=>on(a,selectors)&&a.slug===r.slug&&a.mode==='upgrade').reduce((n,a)=>Math.max(n,Number(a.value)),Number(r.value))));
 const traits=(t:string)=>t?['item:trait:'+t]:[];
 return table(Number(duration.value)*(units[duration.unit]??NaN),{
  save:(s,t)=>modifier(['saving-throw',s],traits(t)),
  upgrades:t=>active('AdjustDegreeOfSuccess',traits(t)).some(r=>on(r,['saving-throw'])&&r.adjustment.success==='one-degree-better'),
  resistance:t=>best(active('Resistance').filter(r=>[r.type].flat().includes(t)).map(r=>Number(r.value))),land:()=>modifier(['land-speed']),darkvision:()=>active('Sense').some(r=>r.selector==='darkvision'),
  temporaryHp:()=>best(active('TempHP').filter(r=>r.events?.onCreate&&r.events.onTurnStart).map(r=>Number(r.value))),fastHealing:()=>best(active('FastHealing').map(r=>Number(r.value))),
  perception:f=>modifier(['perception'],f?['secret-door']:[]),climbing:c=>modifier(['athletics'],c?['action:climb']:[]),
  speed:m=>best(active('BaseSpeed').filter(r=>r.selector===m).map(r=>r.value==='@actor.system.movement.speeds.land.value'?landSpeed:Number(r.value))),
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
  perception:f=>values(live.timedConsumablePerceptionModifiers(mine,f)),climbing:c=>values(live.timedConsumableSkillModifiers(mine,'athletics',c?'climb':'shove')),
  speed:m=>m==='climb'?live.timedConsumableClimbSpeed(mine)??0:m==='fly'?live.timedConsumableFlySpeed(mine,landSpeed)??0:live.timedConsumableSwimSpeed(mine)??(live.timedConsumableSwimEqualsLand(mine)?landSpeed:0),
 });
}
