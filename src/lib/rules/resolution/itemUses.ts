import type {Combatant,ConsumableItem,DailyResources} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';

type Stock={readonly consumables?:ConsumableItem[]};
/** Copies of one carried stack that are still unused, or undefined when the
 * stack is missing, ambiguous or malformed. */
export function itemUsesLeft(owner:Stock,itemId:string):number|undefined{
 const stacks=owner.consumables?.filter(i=>i.id===itemId)??[],[stack]=stacks;
 if(stacks.length!==1||!Number.isSafeInteger(stack.quantity)||!Number.isSafeInteger(stack.usedThisSession)||stack.usedThisSession<0||stack.quantity<stack.usedThisSession)return;
 return stack.quantity-stack.usedThisSession;
}
/** The one debit of consumable stock in play. Used copies stay on the sheet
 * as a count, which the campaign settles after the encounter. */
export function spendItemUse<T extends Stock>(owner:T,itemId:string,amount=1):T{
 const left=itemUsesLeft(owner,itemId);
 if(left===undefined||!Number.isSafeInteger(amount)||amount<1||amount>left)throw Error('No unused copy: '+itemId);
 return {...owner,consumables:owner.consumables!.map(i=>i.id===itemId?{...i,usedThisSession:i.usedThisSession+amount}:i)};
}
/** One More Activation (thaumaturge 6): once a day, an invested item of up to half your level can be
 * activated although its limit (once a day or more often) is used up, but not twice in one round. */
const oneMore={source:'feats:yfzpmSF9IYsMeKxo',name:'One More Activation',className:'thaumaturge',level:6};
type Activator=Pick<Partial<Combatant>,'className'|'level'|'feats'|'daily'|'turnSourceUses'>;
export const oneMoreActivationReady=(a:Activator,itemLevel:number|undefined,useKey:string):boolean=>
 ownsReviewedClassFeat({...a,side:'pc'} as Combatant,oneMore,true)&&itemLevel!==undefined&&itemLevel<=Math.floor(a.level!/2)&&!a.daily?.classFeatureDailyUses?.includes(oneMore.source)&&!a.turnSourceUses?.includes(useKey);
export const spendOneMoreActivation=(daily:DailyResources|undefined):DailyResources=>({...daily,classFeatureDailyUses:[...daily?.classFeatureDailyUses??[],oneMore.source]});
