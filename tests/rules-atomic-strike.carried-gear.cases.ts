import assert from 'node:assert/strict';
import { initialCombatantSnapshot, dispatchCombatAction, equipmentRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planEquipmentAction } from '../src/lib/rules/integration/equipmentActions';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import { sword, hero } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { equipmentGeometry } from './rules-atomic-strike.outcome-and-paired-actions.cases';
const gripSword={...sword,handsRequired:1 as const,traits:['Two-Hand d12']};
const gripHero={...hero,weapons:[gripSword],heldWeaponHands:{sword:1},shieldHeld:false,freeHands:1,quickenedAction:true};
// Ordinary gear uses the same transactional action costs and reaction path.
{
 const gearHero={...gripHero,carriedItems:[{id:'torch',name:'Torch',hands:1 as const,drawAllowed:true}]};
 const initial=initialCombatantSnapshot([gearHero]);
 const draw=equipmentRequest('draw-torch','hero','basic:draw',{kind:'item',itemId:'torch'});
 const drawn=dispatchCombatAction(initial,draw,0,equipmentGeometry,new SeededRandom(42)).snapshot;
 assert.equal(drawn.receipts[0]?.status,'completed');
 assert.equal(drawn.state[0].heldItemHands?.torch,1);
 assert.equal(drawn.state[0].actionsRemaining,2);
 assert.equal(drawn.state[0].freeHands,0);
 assert.equal(planEquipmentAction(drawn.state,'hero','basic:grip-two',{kind:'weapon',weaponId:'sword'},equipmentGeometry).route,'rejected');
 const stow=equipmentRequest('stow-torch','hero','basic:stow',{kind:'item',itemId:'torch'});
 const stowed=dispatchCombatAction(drawn,stow,drawn.revision,equipmentGeometry,new SeededRandom(42)).snapshot;
 assert.equal(stowed.receipts[1]?.status,'completed');
 assert.equal(stowed.state[0].freeHands,1);
 assert.equal(stowed.state[0].actionsRemaining,1);
 assert.equal(planEquipmentAction(stowed.state,'hero','basic:draw',{kind:'item',itemId:'unowned'},equipmentGeometry).route,'rejected');
}
