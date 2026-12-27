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
 readonly steps:readonly {readonly type:string;readonly on?:readonly string[];readonly data:Readonly<Record<string,Json>>}[];
}
const whole=(v:Json|undefined)=>Number.isSafeInteger(v)&&Number(v)>0,oneOf=(...xs:Json[])=>(v:Json)=>xs.includes(v);
/** Every step and field a program may use, with the values it may take. */
const vocabulary:Record<string,Record<string,(v:Json)=>boolean>>={
 'strike.resolve':{weapon:oneOf('melee','melee weapon','two-handed melee','melee finesse or polearm','ranged'),attacks:oneOf(2),extraReachFt:oneOf(5),
  requires:v=>Array.isArray(v)&&v.length>0&&v.every(oneOf('free-hand','target-in-hand-reach'))},
 'damage.weapon-dice':{brackets:v=>Array.isArray(v)&&v.length>0&&(v as {start?:Json;value?:Json}[]).every((b,i,all)=>whole(b.start)&&whole(b.value)&&(!i||Number(b.start)>Number(all[i-1].start)))},
 'condition.apply':{name:v=>typeof v==='string'&&!!v,value:whole,ifDamaged:oneOf(true),heldBy:oneOf('free-hand'),within:oneOf('hand-reach'),nextAttackBonus:whole,until:oneOf('end-of-turn','start-of-next-turn','end-of-next-turn')},
 'target.move':{how:oneOf('shove','pull','reposition')},
 'knowledge.recall':{bonus:whole},
 'penalty.uncounted':{},
};
/** Fields a step means nothing without. */
const needed:Record<string,string>={'damage.weapon-dice':'brackets','condition.apply':'name','target.move':'how'};
/** Rules behind a switch the player sets in Foundry. Here using the action is the switch, and the program says what it does. */
const onlySwitched=(rules:readonly {key?:string;option?:string;toggleable?:unknown;predicate?:readonly unknown[]}[])=>{
 const switches=rules.filter(r=>r.key==='RollOption'&&r.toggleable).map(r=>r.option);
 return rules.every(r=>r.key==='RollOption'&&r.toggleable||!!r.predicate?.some(p=>switches.includes(p as string)));
};
export function authoredProgram(d:SourceDoc,program:AuthoredProgram,source:RuleSource,text:string):ActionDefinition{
 const fail=(why:string):never=>{throw Error('Authored program '+d.id+': '+why);},s=d.system;
 if(program.name!==d.name||program.text!==text)fail('the published text is not the one it was written from');
 if(s.actionType?.value!=='action'||![1,2,3].includes(s.actions?.value))fail('only activities with a printed number of actions are supported');
 if(s.frequency||!onlySwitched(s.rules??[]))fail('it has a frequency or rules of its own');
 for(const [sentence,file] of Object.entries(program.elsewhere??{}))if(!text.includes(sentence)||!fs.existsSync(file))fail('nothing plays '+JSON.stringify(sentence));
 const [strike,...rest]=program.steps;
 if(strike?.type!=='strike.resolve'||strike.on||rest.some(x=>x.type==='strike.resolve'))fail('it starts with its one Strike');
 for(const x of program.steps){
  const fields=vocabulary[x.type]??fail('unknown step '+x.type);
  for(const [k,v] of Object.entries(x.data))if(!Object.hasOwn(fields,k)||!fields[k](v))fail('unknown '+x.type+' '+k+' '+JSON.stringify(v));
 }
 for(const x of rest)if(!x.on?.length||x.on.some(o=>!['criticalSuccess','success','failure'].includes(o))||needed[x.type]&&x.data[needed[x.type]]===undefined)fail(x.type+' does not say '+(x.on?.length?'what it does':'when it happens'));
 const effects=program.steps.map((x,i):EffectDefinition=>({id:d.id+'/step:'+i,type:x.type,...(x.on?{when:{effectId:d.id+'/step:0',outcomes:x.on}}:{}),data:x.data}));
 return {id:d.id+'/action',source,traits:{action:[...new Set<string>(s.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
  costs:[{id:d.id+'/cost',resource:'actions',amount:s.actions.value}],target:{min:1,max:1,kind:'creature'},effects};
}
