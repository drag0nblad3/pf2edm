// A program written by hand for prose no grammar reads. It may say only what the
// text says: cost, traits, name and source come from the pinned record, and the
// text it was written from must still be the published one, word for word.
import type {ActionDefinition,EffectDefinition,Json,RuleSource} from '../src/lib/rules/core/contracts';
import type {SourceDoc} from './compile-entries';

export interface AuthoredProgram {
 readonly name:string;readonly text:string;
 readonly steps:readonly {readonly type:string;readonly on?:readonly string[];readonly data:Readonly<Record<string,Json>>}[];
}
/** Every step and field a program may use, with the values it may take. */
const vocabulary:Record<string,Record<string,(v:Json)=>boolean>>={
 'strike.resolve':{weapon:v=>v==='melee',requires:v=>Array.isArray(v)&&v.length>0&&v.every(r=>r==='free-hand'||r==='target-in-hand-reach')},
 'condition.apply':{name:v=>typeof v==='string'&&!!v,value:v=>Number.isSafeInteger(v)&&Number(v)>0,ifDamaged:v=>v===true,heldBy:v=>v==='free-hand',within:v=>v==='hand-reach',until:v=>v==='start-of-next-turn'||v==='end-of-next-turn'},
 'knowledge.recall':{bonus:v=>Number.isSafeInteger(v)&&Number(v)>0},
};
export function authoredProgram(d:SourceDoc,program:AuthoredProgram,source:RuleSource,text:string):ActionDefinition{
 const fail=(why:string):never=>{throw Error('Authored program '+d.id+': '+why);},s=d.system;
 if(program.name!==d.name||program.text!==text)fail('the published text is not the one it was written from');
 if(s.actionType?.value!=='action'||![1,2,3].includes(s.actions?.value))fail('only activities with a printed number of actions are supported');
 if(s.frequency||s.rules?.length)fail('it has a frequency or rules of its own');
 const [strike,...rest]=program.steps;
 if(strike?.type!=='strike.resolve'||strike.on||rest.some(x=>x.type==='strike.resolve'))fail('it starts with its one Strike');
 for(const x of program.steps){
  const fields=vocabulary[x.type]??fail('unknown step '+x.type);
  for(const [k,v] of Object.entries(x.data))if(!Object.hasOwn(fields,k)||!fields[k](v))fail('unknown '+x.type+' '+k+' '+JSON.stringify(v));
 }
 for(const x of rest)if(!x.on?.length||x.on.some(o=>o!=='success'&&o!=='criticalSuccess')||x.type==='condition.apply'&&!x.data.name)fail(x.type+' does not say when it happens');
 const effects=program.steps.map((x,i):EffectDefinition=>({id:d.id+'/step:'+i,type:x.type,...(x.on?{when:{effectId:d.id+'/step:0',outcomes:x.on}}:{}),data:x.data}));
 return {id:d.id+'/action',source,traits:{action:[...new Set<string>(s.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
  costs:[{id:d.id+'/cost',resource:'actions',amount:s.actions.value}],target:{min:1,max:1,kind:'creature'},effects};
}
