import assert from 'node:assert/strict';
import {attachCues,feedbackEvent,mergeAreaEvents,messageCoversCue,projectUnitCues,shortNames,summarizeEffects,type FeedbackUnit} from '../src/lib/rules/combat/combatFeedback';
import {routeDistanceFt} from '../src/lib/rules/integration/movementPresentation';
import type {CombatLogEntry,ConditionInstance} from '../src/types/pf2e';

const unit=(id:string,name:string,over:Partial<FeedbackUnit>={}):FeedbackUnit=>({id,name,side:id.startsWith('e')?'enemy':'pc',currentHp:20,tempHp:0,defeated:false,conditions:[],...over});
const cond=(name:ConditionInstance['name'],value?:number):ConditionInstance=>({name,value});
const labels=(a:FeedbackUnit,b:FeedbackUnit)=>projectUnitCues([a],[b]).map(c=>c.kind+':'+c.label);
const kyra=unit('p1','Kyra');

// Any committed change is announced, whichever action caused it.
assert.deepEqual(labels(kyra,{...kyra,currentHp:13}),['damage:−7']);
assert.deepEqual(labels({...kyra,tempHp:5},{...kyra,currentHp:18}),['damage:−7'],'damage absorbed by temporary HP counts');
assert.deepEqual(labels({...kyra,currentHp:5},{...kyra,currentHp:12,tempHp:3}),['heal:+7','temp:+3 temp HP']);
assert.deepEqual(labels(kyra,{...kyra,conditions:[cond('Frightened',2)]}),['gain:Frightened 2']);
assert.deepEqual(labels({...kyra,conditions:[cond('Frightened',2)]},{...kyra,conditions:[cond('Frightened',1)]}),['loss:Frightened 1']);
assert.deepEqual(labels({...kyra,conditions:[cond('Frightened',1)]},kyra),['loss:No longer Frightened']);
assert.deepEqual(labels({...kyra,conditions:[cond('Shield Raised')]},kyra),[],'a lapsing buff is not news');
assert.deepEqual(labels(kyra,{...kyra,conditions:[cond('Guidance Immunity')]}),[],'bookkeeping stays in the inspector');
assert.deepEqual(labels(kyra,{...kyra,currentHp:0,conditions:[cond('Dying',1),cond('Unconscious'),cond('Prone')]}),['damage:−20','down:Down! Dying 1']);
assert.deepEqual(labels(kyra,{...kyra,currentHp:0,defeated:true,conditions:[cond('Prone')]}),['damage:−20','defeated:Defeated']);

const units=[kyra,unit('e1','Aspis Blade'),unit('e2','Gutter Rat'),unit('e3','Gutter Rat')];
const log=(over:Partial<CombatLogEntry>):CombatLogEntry=>({id:'l1',round:1,actorName:'Aspis Blade',side:'enemy',action:'Strike (1◆)',detail:'Rolled 20 vs AC 15 against Kyra',degree:'success',...over});
const strike=feedbackEvent(log({}),units)!;
assert.deepEqual([strike.actorId,strike.targetIds,strike.action,strike.cost,strike.outcome?.label],['e1',['p1'],'Strike','◆','Hit']);
assert.equal(feedbackEvent(log({action:'Fear',detail:'Will save'}),units)!.outcome?.label,'Success');
assert.equal(feedbackEvent(log({action:'Damage'}),units),undefined);
assert.equal(feedbackEvent(log({action:'Initiative Shift (Dying)',side:'system'}),units),undefined);
// Two creatures share this name: point at neither rather than guess.
assert.equal(feedbackEvent(log({actorName:'Gutter Rat'}),units)!.actorId,undefined);
assert.deepEqual(feedbackEvent(log({detail:'hits Gutter Rat'}),units)!.targetIds,[]);
// Secret checks reveal neither their result nor their subject.
const secret=feedbackEvent(log({isSecret:true,targetIds:['p1'],gmDetail:'nat 1'}),units)!;
assert.deepEqual([secret.targetIds,secret.outcome],[[],undefined]);
assert.ok(!JSON.stringify(secret).includes('nat 1'));

const far=feedbackEvent(log({action:'Rapier',detail:'Kyra is out of reach/range (25 ft vs 5 ft).',degree:undefined}),units)!;
assert.deepEqual([far.refused,far.targetIds,far.outcome?.label],[true,[],'Not possible'],'a refused action never looks like an attack');
assert.equal(strike.refused,false);
const wave=mergeAreaEvents(['p1','e2'].map(t=>({...strike,id:t,action:'Filth Wave',targetIds:[t]})));
assert.deepEqual(wave.map(e=>e.targetIds),[['p1','e2']],'one area effect is one event');
assert.equal(mergeAreaEvents([strike,strike]).length,2,'two attacks on one creature stay separate');
const [hurt]=projectUnitCues([kyra],[{...kyra,currentHp:13}]);
let n=0;const id=()=>'c'+(++n);
const paired=attachCues([strike],[hurt,hurt],new Set(['l1']),1,id);
assert.deepEqual(paired[0].effects.map(e=>e.label),['−14'],'repeated hits add up');
const orphan=attachCues([strike],[hurt],new Set(),1,id);
assert.deepEqual([orphan.length,orphan[1].actorName,orphan[1].effects[0].label],[2,'Kyra','−7'],'a change with no cause is still shown');
assert.deepEqual(summarizeEffects([...paired,...orphan]).map(s=>s.parts.map(p=>p.label)),[['−21']]);
assert.ok(messageCoversCue('-7 (WEAK +2)',hurt)&&!messageCoversCue('MISS',hurt));
assert.deepEqual([...shortNames([kyra,unit('e1','Aspis Bronze Blade'),unit('e2','Aspis Mercenary Enforcer'),unit('e3','Plague Rat (North)'),unit('e4','Plague Rat (East)')]).values()],['Kyra','Blade','Enforcer','Rat (North)','Rat (East)']);
const step=(x:number,y:number)=>({x,y,hold:false,jump:false});
assert.equal(routeDistanceFt({id:'m',durationMs:1,points:[step(0,0),step(1,1),step(2,2),step(3,2)]}),20);
assert.equal(routeDistanceFt(undefined),0);
