import assert from 'node:assert/strict';
import {resolveDamagePackets} from '../src/lib/damagePackets.ts';
import {strikeDamageSource,meleeDamageContextSupported} from '../src/lib/rules/integration/strikeDamageSource.ts';
import {supportedStrikeTraits} from '../src/lib/rules/integration/atomicStrike.ts';
const actor={side:'enemy',conditions:[]};
const weapon={id:'weapon',traits:['finesse','magical','unholy'],isRanged:false,propertyRunes:[],damageComponents:[{formula:'1d6+2',type:'piercing'}]};
assert.equal(supportedStrikeTraits(weapon.traits),false);
assert.equal(supportedStrikeTraits(weapon.traits,meleeDamageContextSupported(weapon)),true);
const source=strikeDamageSource(actor,weapon);
assert.equal(source.magical,true);assert.equal(source.sanctification,'unholy');
const target={weaknesses:[{type:'unholy',value:4},{type:'holy',value:9},{type:'magical',value:2}],resistances:[{type:'piercing',value:1}],immunities:[]};
const packets=[{amount:10,type:'piercing'}];
assert.equal(resolveDamagePackets(target,packets,undefined,source).total,15);
assert.equal(resolveDamagePackets(target,packets).total,9);
assert.equal(resolveDamagePackets({...target,immunities:['unholy']},packets,undefined,source).total,0);
assert.equal(resolveDamagePackets({...target,weaknesses:[],resistances:[{type:'unholy',value:3}]},packets,undefined,source).total,7);
const exploited=resolveDamagePackets(target,packets,{mode:'personal',amount:3,type:'personal'},source);
assert.equal(exploited.total,18);
assert.throws(()=>strikeDamageSource(actor,weapon,{mixed:true,requireCompleteContext:true}),/packet ownership/);
assert.throws(()=>strikeDamageSource(actor,{...weapon,traits:['holy','unholy']},{requireCompleteContext:true}),/conflicting/);
assert.equal(meleeDamageContextSupported({...weapon,isRanged:true}),false);
// Every plain printed part of the Strike shares its whole-event traits; the
// weakness still applies once to the whole damage instance.
const twoPart={...weapon,damageComponents:[...weapon.damageComponents,{formula:'1d4',type:'fire'}]};
assert.equal(meleeDamageContextSupported(twoPart),true);
assert.equal(strikeDamageSource(actor,twoPart,{requireCompleteContext:true}).magical,true);
assert.equal(resolveDamagePackets(target,[...packets,{amount:3,type:'fire'}],undefined,strikeDamageSource(actor,twoPart)).total,18);
assert.equal(meleeDamageContextSupported({...weapon,damageComponents:[...weapon.damageComponents,{formula:'1d4',type:'fire',category:'persistent'}]}),true);
assert.equal(strikeDamageSource(actor,{...weapon,traits:['finesse']}),undefined);
assert.throws(()=>resolveDamagePackets(target,packets,undefined,{sanctification:'fake'}),/Invalid sanctification/);
console.log('Native damage trait context matches holy/unholy/magical IWR without type conversion, double application or unsupported mixed packet admission');

assert.equal(strikeDamageSource(actor,weapon,{mixed:true}),undefined);
assert.equal(strikeDamageSource(actor,{...weapon,traits:['holy','unholy']})?.sanctification,undefined);
assert.equal(resolveDamagePackets(target,packets,undefined,{sanctification:'holy'}).total,18);
assert.equal(resolveDamagePackets({...target,weaknesses:[{type:'non-magical',value:5}]},packets,undefined,{magical:false}).total,14);
assert.equal(meleeDamageContextSupported({...weapon,damageComponents:[{formula:'1d4',type:'fire',category:'persistent'}]}),false,'persistent damage alone is no hit');
