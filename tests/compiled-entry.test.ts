import assert from 'node:assert/strict';
import {validateCompiledEntry} from '../src/lib/rules/core/compiledEntryValidation';
import {effectItemIds,effectItemEntry} from '../src/lib/rules/effects/effectItems';

for(const id of effectItemIds())assert.deepEqual(validateCompiledEntry(effectItemEntry(id)),[],id);

const source={id:'feats:x',kind:'feat' as const,name:'X'};
const action={id:'x:act',source,traits:{},costs:[],target:{min:0,max:0,kind:'self'},effects:[],automation:'manual'};
const entry={sourceId:'feats:x',sourceKind:'feat',status:'automated',unresolvedClauses:[] as string[],
 rules:[{id:'x:rule',type:'FlatModifier',source,data:{selector:'ac',type:'status',value:1}}],actions:[action],
 triggers:[{id:'x:trigger',event:'turn.start',activation:'reaction',actionId:'x:act'}],
 resources:[{id:'x:pool',scope:'owner',max:1,recovery:{kind:'seconds',seconds:600}}]};
assert.deepEqual(validateCompiledEntry(entry),[]);
const bad=(change:object,label:string)=>assert.ok(validateCompiledEntry({...entry,...change}).length,label);
bad({extra:1},'unknown field');
bad({status:'partial'},'partial needs an unresolved clause');
bad({unresolvedClauses:['text']},'automated keeps none');
bad({status:'dni'},'DNI carries no mechanics');
bad({status:'uncompiled'},'uncompiled carries no mechanics');
bad({rules:[{...entry.rules[0],source:{...source,id:'feats:y'}}]},'rule from another source');
bad({triggers:[{...entry.triggers[0],actionId:'missing'}]},'dangling action reference');
bad({triggers:[{...entry.triggers[0],event:'turn.sideways'}]},'unknown event');
bad({resources:[{...entry.resources[0],max:0}]},'empty pool');
bad({resources:[{...entry.resources[0],recovery:{kind:'encounter',seconds:1}}]},'recovery shape');
bad({resources:[{...entry.resources[0],id:'x:rule'}]},'duplicate ID');
bad({rules:undefined},'arrays required');
console.log('Compiled entries: effect items and schema cases pass');
