import type {Combatant} from '../../../types/pf2e';
import {enemyAIProfile} from './enemyCognition';
import {enemyTacticalTier} from './enemyTacticalAppraisal';

/** Whether a game-run creature spends a legal Shield Block on this hit (user,
 * 2026-12-22). Dim creatures block big hits, or everything; clever ones block
 * small hits to keep the shield, and any hit in an emergency.
 * `physical` is what the shield can stop; `total` is the whole hit. */
export function enemyWantsShieldBlock(actor:Combatant,hit:{physical:number;total:number;hardness:number}):boolean{
 const shield=actor.shield;
 if(!shield)return false;
 const profile=enemyAIProfile(actor),tier=enemyTacticalTier(profile);
 if(tier==='mindless')return true;
 const through=Math.max(0,hit.physical-hit.hardness);
 // Instinct, or a very dull mind, puts the shield up when it is going to hurt.
 if(tier==='instinctive'||profile.intelligenceMod<=-2)return through>0;
 const life=actor.currentHp+(actor.tempHp??0),after=life-hit.total,blocked=after+hit.physical-through;
 // Emergency: this hit would drop it or leave it at a quarter of its Hit
 // Points. A block that cannot keep it up only costs the shield.
 if(after<=0)return blocked>0;
 if(after<=actor.maxHp/4)return true;
 // Hit Points the shield can lose before it breaks.
 const spare=shield.currentHp-(shield.brokenThreshold??Math.floor(shield.maxHp/2))-1;
 return through<=(tier==='baseline_sapient'?spare:Math.floor(spare/2));
}
