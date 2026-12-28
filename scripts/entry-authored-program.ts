// A program written by hand for prose no grammar reads. It may say only what the
// text says: cost, traits, name and source come from the pinned record, and the
// text it was written from must still be the published one, word for word.
import fs from 'node:fs';
import type {ActionDefinition,EffectDefinition,Json,RuleSource} from '../src/lib/rules/core/contracts';
import type {SourceDoc} from './compile-entries';

export interface AuthoredProgram {
 readonly name:string;readonly text:string;
 /** Sentences of the text that another owner plays, by the file that does. */
 readonly elsewhere?:Readonly<Record<string,string>>;
 /** Kinds of the record's own rules that only say again what a step says. */
 readonly restates?:readonly string[];
 readonly steps:readonly {readonly type:string;readonly on?:readonly string[];readonly data:Readonly<Record<string,Json>>}[];
}
const whole=(v:Json|undefined)=>Number.isSafeInteger(v)&&Number(v)>0,oneOf=(...xs:Json[])=>(v:Json)=>xs.includes(v);
const typed=(v:Json)=>['circumstance','status','item'].includes(String((v as {type?:Json}|null)?.type));
const brackets=(v:Json)=>Array.isArray(v)&&v.length>0&&(v as {start?:Json;value?:Json}[]).every((b,i,all)=>whole(b.start)&&whole(b.value)&&(!i||Number(b.start)>Number(all[i-1].start)));
/** A printed frequency a program may repeat, in seconds. */
const periods:Readonly<Record<string,number>>={PT10M:600};
/** Every step and field a program may use, with the values it may take. */
const vocabulary:Record<string,Record<string,(v:Json)=>boolean>>={
 'check.skill-action':{action:oneOf('disarm','grapple','shove','trip','demoralize','feint'),rangeFt:whole,withoutHand:oneOf(true),against:oneOf('will'),skill:oneOf('religion'),
  loses:v=>Array.isArray(v)&&v.length>0&&v.every(oneOf('emotion','mental')),targetTrait:oneOf('undead')},
 'strike.resolve':{weapon:oneOf('melee','melee weapon','melee unarmed','two-handed melee','melee finesse or polearm','melee flail','ranged','ranged weapon'),attacks:oneOf(2),extraReachFt:oneOf(5),
  requires:v=>Array.isArray(v)&&v.length>0&&v.every(oneOf('free-hand','target-in-hand-reach','hunted-prey','saw-it-harm-an-ally')),
  noDamage:oneOf(true),everySeconds:whole,oncePerTurn:oneOf(true),
  attackBonus:v=>typed(v)&&whole((v as {value?:Json}).value),ignores:v=>Array.isArray(v)&&v.length>0&&v.every(oneOf('concealed','lesser-cover'))},
 'damage.bonus':{type:v=>typed({type:v}),per:oneOf('others-who-hurt-it-since-its-turn'),max:whole},
 'damage.weapon-dice':{brackets},
 'damage.dice':{type:oneOf('bludgeoning'),sides:oneOf(4,6,8,10,12),brackets},
 'thralls.spend':{type:oneOf('spirit'),sides:oneOf(4,6,8,10,12),brackets,rangeFt:whole,heals:oneOf(true)},
 'save.condition':{save:oneOf('fortitude','reflex','will'),against:oneOf('class-or-spell-dc'),ifDamaged:oneOf(true),name:v=>typeof v==='string'&&!!v,failure:whole,criticalFailure:whole},
 'condition.apply':{name:v=>typeof v==='string'&&!!v,value:whole,ifDamaged:oneOf(true),heldBy:oneOf('free-hand'),within:oneOf('hand-reach'),nextAttackBonus:whole,onLegs:oneOf(true),until:oneOf('end-of-turn','start-of-next-turn','end-of-next-turn')},
 'target.move':{how:oneOf('shove','pull','reposition')},
 'knowledge.recall':{bonus:whole},
 'immunity.temporary':{},
 'penalty.uncounted':{},
};
/** Fields a step means nothing without. */
const roots=['strike.resolve','check.skill-action'];
const needed:Record<string,string>={'check.skill-action':'action','damage.weapon-dice':'brackets','damage.dice':'brackets','thralls.spend':'brackets','save.condition':'save','damage.bonus':'per','condition.apply':'name','target.move':'how'};
/** Rules behind a switch the player sets in Foundry. Here using the action is the switch, and the program says what it does. */
const onlySwitched=(restates:readonly string[],rules:readonly {key?:string;option?:string;toggleable?:unknown;predicate?:readonly unknown[]}[])=>{
 const switches=rules.filter(r=>r.key==='RollOption'&&r.toggleable).map(r=>r.option);
 return restates.every(k=>rules.some(r=>r.key===k))&&rules.every(r=>restates.includes(String(r.key))||r.key==='RollOption'&&r.toggleable||!!r.predicate?.some(p=>switches.includes(p as string)));
};
export function authoredProgram(d:SourceDoc,program:AuthoredProgram,source:RuleSource,text:string):ActionDefinition{
 const fail=(why:string):never=>{throw Error('Authored program '+d.id+': '+why);},s=d.system;
 if(program.name!==d.name||program.text!==text)fail('the published text is not the one it was written from');
 if(s.actionType?.value!=='action'||![1,2,3].includes(s.actions?.value))fail('only activities with a printed number of actions are supported');
 const often=s.frequency as {max?:number;per?:string}|undefined,first=program.steps[0]?.data??{},turnly=often?.per==='turn';
 if(often&&often.max!==1||(often&&!turnly?periods[often.per??'']??0:undefined)!==first.everySeconds||turnly!==(first.oncePerTurn===true))fail('its frequency is not the printed one');
 if(!onlySwitched(program.restates??[],s.rules??[]))fail('it has rules of its own');
 for(const [sentence,file] of Object.entries(program.elsewhere??{}))if(!text.includes(sentence)||!fs.existsSync(file))fail('nothing plays '+JSON.stringify(sentence));
 const [strike,...rest]=program.steps;
 if(!roots.includes(strike?.type)||strike.on||rest.some(x=>roots.includes(x.type)))fail('it starts with its one Strike or skill action');
 if(strike.type==='check.skill-action'&&rest.length)fail('a skill action keeps its own results');
 for(const x of program.steps){
  const fields=vocabulary[x.type]??fail('unknown step '+x.type);
  for(const [k,v] of Object.entries(x.data))if(!Object.hasOwn(fields,k)||!fields[k](v))fail('unknown '+x.type+' '+k+' '+JSON.stringify(v));
 }
 for(const x of rest)if(!x.on?.length||x.on.some(o=>!['criticalSuccess','success','failure','criticalFailure'].includes(o))||needed[x.type]&&x.data[needed[x.type]]===undefined)fail(x.type+' does not say '+(x.on?.length?'what it does':'when it happens'));
 const effects=program.steps.map((x,i):EffectDefinition=>({id:d.id+'/step:'+i,type:x.type,...(x.on?{when:{effectId:d.id+'/step:0',outcomes:x.on}}:{}),data:x.data}));
 return {id:d.id+'/action',source,traits:{action:[...new Set<string>(s.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
  costs:[{id:d.id+'/cost',resource:'actions',amount:s.actions.value}],target:{min:1,max:1,kind:'creature'},effects};
}
