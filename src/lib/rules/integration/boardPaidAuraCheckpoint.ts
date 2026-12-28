import {counteractedAuraGroups} from './reviewedOpposingAura';
import type {Combatant,CombatEncounterData,SpellEntry} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';
import {projectBattlefieldTiles} from './battlefieldObjects';
import {derivePaidAuraCheckpointAuthority,type PaidAuraCheckpointAuthority} from './reviewedPaidAuraCheckpoint';
import {decodeAuraSaveResults} from './reviewedAuraSaveGate';
import type {PaidAuraGrowthProof} from './reviewedPaidAuraCheckpoint';
import type {ReviewedAuraCastProof} from './reviewedAuraCast';
import type {ReviewedAuraAuthority} from './reviewedAuraEffects';
import {ownedInnateAura} from './reviewedInnateAura';
import {paidAuraReview} from './compiledSpellAuras';
import {canDedicate} from './spellshapes';
import {auraTurnEnds} from './reviewedAuraBoundary';
import {buildCastOptions} from '../spellcasting/castOptions';
import {encounterRoundSeconds} from './encounterTime';

const CAST='spell:reviewed-aura';
const int=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
/** The reviewed source comes from code and the caster's own sheet, never from
 * the saved receipt: the receipt supplies only the selection and the clock,
 * which reviewedAuraCastReceiptIssue then checks against the full receipt. */
function reviewFor(state:readonly Combatant[],actorId:string,optionKey:string,dedicated:unknown){
 const caster=state.find(a=>a.id===actorId);
 if(caster?.side==='enemy'){const owned=ownedInnateAura(caster);return owned?.key===optionKey?owned.review:undefined;}
 const spell=caster&&buildCastOptions({...caster,castScene:state}).find(o=>o.key===optionKey)?.spell as SpellEntry|undefined;
 if(dedicated!==undefined&&(typeof dedicated!=='string'||!caster||!canDedicate(caster,dedicated)))return;
 return spell?paidAuraReview(spell,dedicated):undefined;
}
/** Rebuild the paid aura census the checkpoint decoder demands from the
 * committed cast and Sustain receipts still active at the board clock. */
export function boardPaidAuraCensus(snapshot:RuleSnapshot<Combatant[]>,round:number,nowSeconds:number):PaidAuraCheckpointAuthority{
 const ended=counteractedAuraGroups(snapshot);
 const active:{cast:ReviewedAuraCastProof;growths:PaidAuraGrowthProof[]}[]=[];
 for(const receipt of snapshot.receipts){
  if(receipt.request.actionId!==CAST||receipt.status!=='completed')continue;
  const c=receipt.request.choices,activation=receipt.changes.find(x=>x.type==='aura.cast');
  if(!c||!activation||typeof c.optionKey!=='string'||!int(c.rank)||![1,2,3].includes(Number(c.cost))||!int(activation.data.castRound)||!int(activation.data.castSeconds))throw Error('Malformed paid aura receipt');
  const review=reviewFor(snapshot.state,receipt.request.actorId,c.optionKey,c.dedicated);
  if(!review)throw Error('Paid aura cast has no current source review');
  const groupId=String(activation.data.groupId),owner=snapshot.state.find(a=>a.id===receipt.request.actorId);
  const lifecycle=snapshot.receipts.flatMap(r=>r.changes.filter(x=>x.type==='aura.lifecycle'&&x.data.groupId===groupId).map(x=>({r,x})));
  if(ended.has(groupId)||!owner||owner.defeated||Number(activation.data.castSeconds)+review.durationSeconds<=nowSeconds||review.sustained&&auraTurnEnds(snapshot.receipts,groupId,owner.id)>1||lifecycle.some(l=>l.x.data.kind==='dismiss'))continue;
  active.push({cast:{requestId:receipt.request.id,selection:{actorId:receipt.request.actorId,optionKey:c.optionKey,rank:Number(c.rank),actionCost:Number(c.cost) as 1|2|3},castRound:Number(activation.data.castRound),castSeconds:Number(activation.data.castSeconds),review,...(activation.data.castDC===undefined?{}:{castDC:Number(activation.data.castDC)}),...(review.definition.saveGate?{saveResults:decodeAuraSaveResults(activation.data.saveResults)}:{})},
   growths:lifecycle.map(l=>({requestId:l.r.request.id,round:Number(l.x.data.round),nowSeconds:Number(l.x.data.nowSeconds),...(l.x.data.saveResults!==undefined?{saveResults:decodeAuraSaveResults(l.x.data.saveResults)}:{})}))});
 }
 return {kind:'paid-aura-census',nowSeconds,round,active};
}
/** The restored board's aura authority, derived the same way the decoder does. */
export function restoredBoardPaidAuras(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData,round:number,nowSeconds:number):ReviewedAuraAuthority{
 return derivePaidAuraCheckpointAuthority(snapshot,encounter,projectBattlefieldTiles(encounter,snapshot.receipts,snapshot.state),boardPaidAuraCensus(snapshot,round,nowSeconds),round);
}
/** Census for a saved checkpoint that holds paid auras, computed from its own
 * receipts at the trusted encounter clock; undefined when it holds none. */
export function savedPaidAuraCensus(raw:string|null,startSeconds:number|undefined):PaidAuraCheckpointAuthority|undefined{
 if(raw===null)return;
 const v=JSON.parse(raw) as {auraGroups?:unknown[];round?:number;snapshot?:RuleSnapshot<Combatant[]>};
 if(!Array.isArray(v.auraGroups)||!v.auraGroups.length||!v.snapshot||!int(v.round))return;
 const now=encounterRoundSeconds(startSeconds,v.round);
 if(now===undefined)throw Error('Saved aura needs the encounter clock');
 return boardPaidAuraCensus(v.snapshot,v.round,now);
}
