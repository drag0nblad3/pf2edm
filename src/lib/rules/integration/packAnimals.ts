import type {MonsterStrikeRider} from '../../monsterRules';
import rawCreatures from '../../../data/compendium/creatures.json';
import saveCatalog from '../../../data/compendium/runtime-monster-save-rules.json';
import dni from '../../../data/compendium/content-dni.json';
import {publishedManeuverWeapon} from './publishedManeuverSources';
import {publishedSenseSource,ownedSenseSource,impreciseRange} from './publishedSenseSource';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {strikeFollowupEffect,pronePolicy,IMPROVED_KNOCKDOWN} from './strikeFollowupDefinitions';
import type {StrikeGeometry} from './atomicStrike';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {withinCreatureReach} from '../combat/gridGeometry';
import {maneuverSizeRank} from '../combat/athleticsManeuvers';
import {checkCreatureLine} from '../combat/visibility';
import {meleeReachFt} from '../combat/sizeEffects';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitConditionImmunity} from './creatureImmunity';
import {hasActionGrant} from '../imports/actionGrants';
import {canOfferReaction} from '../../playerRules';

export const wolfRootId='pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL';
export const guardDogRootId='pathfinder-monster-core:KHTYbQgR5hnFZdGL';
export const direWolfRootId='pathfinder-monster-core:AFWmiIBJ7ypgydQD';
export const giantRatRootId='pathfinder-monster-core:iIJPJcDT8wlJ8z5M';
export const giantMorayRootId='pathfinder-monster-core:WamGnH8v0QHz8NFr';
/** A published structured imprecise sense is independently acquired. */
export const isReviewedScentRoot=(id:string)=>impreciseRange(publishedSenseSource(id),'scent')!==undefined;
export const DIRE_WOLF_JAWS_ID='16mvgME2H3Zp8aMW';
export const isPackAnimalRoot=(id:string)=>id===wolfRootId||id===guardDogRootId||id===direWolfRootId;
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const prefix='Published rule (manual unless separately automated): ';
function owned(actor:Combatant,parentId:string){
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root?.parentId===parentId&&root.revision===revision&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&!!root.placementId;
}
/** Source-bound ordinary scent, not an animal-name or root allowlist. */
export function publishedScentRange(actor:Combatant):number|undefined{return impreciseRange(ownedSenseSource(actor),'scent');}
export function hasReviewedPackScent(actor:Combatant):boolean{return publishedScentRange(actor)!==undefined;}
type PackAttackOwner=Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>;
type PackAttackSource={name:string;action:string;actions:number|null;text:string;traits:string[];slug?:string};
const packAbilityKey=(value:string)=>value.trim().toLowerCase().replace(/[\s_]+/g,'-');
/** Compile the complete ordinary Pack Attack clause, including the
 * published grammatical variants. All linked actors must retain the exact
 * acquired passive; a stale projected formula is not an acquisition. */
export function packAttackClause(text:string):MonsterStrikeRider|undefined{
 const normalized=text.replace(/@Damage\[(\d+d\d+)\[untyped\]\]/g,'$1');
 const subject="[A-Za-z '’-]+";
 const dice="([1-9]\\d?d(?:4|6|8|10|12))";
 const head="^(?:The|A|An) "+subject+" (?:Strikes )?deals? ";
 const tail=" damage to (?:any creature(?: that's)?|creatures(?: that are)?) within (?:the )?reach of at least two of (?:the "+subject+"|its|their) allies\\.$";
 const match=normalized.match(new RegExp(head+"an? (?:extra|additional) "+dice+tail))??normalized.match(new RegExp(head+dice+" (?:extra|additional)"+tail));
 return match?{formula:match[1],category:'ordinary',predicate:'pack'}:undefined;
}
const packAttackRoots=new Map<string,PackAttackSource>();
const publishedPackAttackRoots=new Set<string>();
for(const source of rawCreatures as unknown as readonly {id:string;abilities:readonly PackAttackSource[]}[]){
 const rows=source.abilities.filter(a=>packAbilityKey(a.slug??a.name)==='pack-attack');
 if(!rows.length)continue;
 publishedPackAttackRoots.add(source.id);
 const row=rows[0];
 if(rows.length!==1||row.name!=='Pack Attack'||row.action!=='passive'||row.actions!==null||row.traits.length||
    !packAttackClause(row.text)||dni.archiveRevision!==saveCatalog.revision||
    dni.entries.some(e=>e.status==='DNI'&&(e.id===source.id||('root' in e&&e.root===source.id&&'ability' in e&&e.ability===row.name))))continue;
 packAttackRoots.set(source.id,row);
}
export const isPublishedPackAttackRoot=(id:string)=>packAttackRoots.has(id);
export function ownedPublishedPackAttack(actor:Partial<PackAttackOwner>):MonsterStrikeRider|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==saveCatalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return;
 const row=packAttackRoots.get(root.parentId);
 const owned=(actor.abilities??[]).filter(a=>packAbilityKey(a.ruleSlug??a.name)==='pack-attack');
 if(!row||owned.length!==1||owned[0].name!==row.name||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].traits?.length!==0||owned[0].description!==prefix+row.text)return;
 return packAttackClause(row.text);
}
export const hasPublishedPackAttackSource=(id:string)=>publishedPackAttackRoots.has(id);
export function reviewedPackAttack(actor:Combatant):boolean{return !!ownedPublishedPackAttack(actor);}
export const reviewedWolfJaws=(actor:Combatant,w:WeaponAttack):boolean=>publishedManeuverWeapon(actor,w,'knockdown');
export const WOLF_KNOCKDOWN='creature:wolf-knockdown';
const source={id:WOLF_KNOCKDOWN,kind:'creature' as const,name:'Knockdown'};
export const wolfKnockdownDefinition:ActionDefinition={id:WOLF_KNOCKDOWN,source,automation:'automated',traits:{action:[]},costs:[{id:WOLF_KNOCKDOWN+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[strikeFollowupEffect(WOLF_KNOCKDOWN+':effect',pronePolicy)]};
export function wolfKnockdownRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:WOLF_KNOCKDOWN,targetIds:[targetId]};}
/** Improved Knockdown is the same check, free when the carrying Strike hits. */
export const improvedKnockdownDefinition:ActionDefinition={...wolfKnockdownDefinition,id:IMPROVED_KNOCKDOWN,source:{id:IMPROVED_KNOCKDOWN,kind:'creature',name:'Improved Knockdown'},costs:[],effects:[strikeFollowupEffect(IMPROVED_KNOCKDOWN+':effect',pronePolicy)]};
export function wolfKnockdownIssue(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry,free=false):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===a.lastStrikeHit?.weaponId);
 if(!a||!t||!w||!(free?publishedManeuverWeapon(a,w,'improved-knockdown'):reviewedWolfJaws(a,w))||a.lastStrikeHit?.targetId!==t.id||g.turnOwnerId!==a.id||t.side==='enemy'||t.defeated||t.currentHp<=0||hasCondition(t,'Prone'))return 'Requires an exact reviewed preceding successful Knockdown Strike';
 if(cannotAct(a)||combatActionRestrictions(a,{id:'trip',traits:['attack']}).length||!Number.isFinite(a.skills.athletics)||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Creature cannot attempt Knockdown';
 // Knockdown uses Trip, including its maximum target-size restriction.
 if(maneuverSizeRank(t,'trip')>maneuverSizeRank(a,'trip')+1||a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId||t.companionKind==='eidolon'||state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon'))return 'Unsupported Knockdown geometry or linked HP';
 if(!withinCreatureReach(a,t,meleeReachFt(a,w))||checkCreatureLine(a,t,g.tileMap,meleeReachFt(a,w),true).blocked||explicitConditionImmunity(t,{name:'Prone'}))return 'Target cannot be tripped';
 if(canOfferReaction(t)&&(hasActionGrant(t,'reaction:shield-block')||hasCondition(t,'Magic Shield'))||state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return 'Knockdown damage reaction window not migrated';
}
