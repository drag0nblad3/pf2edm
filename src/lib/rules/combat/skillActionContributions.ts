import {stanceClimbDegree} from '../../earlyClassFeatures';
import {hasActorHeritage} from '../../ancestryHeritageRules';
import {classFeatSwimCheckDegree} from './classFeatPassives';
import {effectiveCombatSkillRank} from '../integration/temporaryMutagenSkills';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type {Combatant,ConditionInstance,DegreeOfSuccess,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import links from '../../../data/compendium/feats-source-links.json';

type Owner=Pick<Combatant,'feats'|'level'|'skillRanks'|'playerAttributes'>&Partial<Pick<Combatant,'side'|'id'|'sourceCharacterId'|'conditions'|'skills'|'className'|'masterCombatantId'|'stanceState'|'playerAncestry'|'playerHeritage'|'versatileChoices'|'climbRoute'>>;
type SkillContext={action:'demoralize'|'coerce';skill:SkillKey;physicalMenace:boolean;targetLevel:number;degree?:DegreeOfSuccess};
type ActionRule={source:string;minimumLevel:number;minimumRank:number;minimumStrength?:number;actions:readonly SkillContext['action'][];
 physicalMenace?:true;circumstance?:number;increased?:{rank:number;strength:number;value:number};ignoreLanguagePenalty?:true;
 condition?:{degree:DegreeOfSuccess;lowerLevelTarget:boolean;grant:ConditionInstance}};
const rules:readonly ActionRule[]=[
 {source:'feats:XFJiGllNZp8Xebda',minimumLevel:2,minimumRank:4,minimumStrength:3,actions:['demoralize','coerce'],physicalMenace:true,
  circumstance:1,increased:{rank:6,strength:5,value:2},ignoreLanguagePenalty:true},
 {source:'feats:QNgnwkKZmJR5jT7K',minimumLevel:9,minimumRank:6,actions:['demoralize'],ignoreLanguagePenalty:true}, // Laughing Kholo
 {source:'feats:dc8X2Mbtwq6kGp7F',minimumLevel:7,minimumRank:6,actions:['demoralize'],
  condition:{degree:'criticalSuccess',lowerLevelTarget:true,grant:{name:'Fleeing',durationRounds:1,expiresAt:'end'}}},
];
function owns(owner:Owner,rule:Pick<ActionRule,'source'|'minimumLevel'>){
 return owner.level>=rule.minimumLevel&&owner.feats?.some(f=>f.level>=rule.minimumLevel&&f.level<=owner.level&&
  (f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===rule.source&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===rule.source):
   (f.publishedFeatSourceId??f.id)===rule.source))===true;
}
/** Source identity and explicit action context produce ordinary modifier and
 * condition contributions; the consumer still owns checks and action costs. */
export function skillActionContributions(actor:Owner,context:SkillContext){
 const rank=effectiveCombatSkillRank(actor,'intimidation')??0,strength=actor.playerAttributes?.str??0;
 const modifiers:NumericModifier[]=[],grants:ConditionInstance[]=[];
 let ignoreLanguagePenalty=false;
 for(const rule of rules){
  if(context.skill!=='intimidation'||!rule.actions.includes(context.action)||rank<rule.minimumRank||
   (rule.minimumStrength??0)>strength||rule.physicalMenace&&!context.physicalMenace||!owns(actor,rule))continue;
  if(rule.circumstance!==undefined){
   const value=rule.increased&&rank>=rule.increased.rank&&strength>=rule.increased.strength?rule.increased.value:rule.circumstance;
   modifiers.push({source:rule.source,type:'circumstance',value});
  }
  if(rule.ignoreLanguagePenalty)ignoreLanguagePenalty=true;
  const condition=rule.condition;
  if(condition&&context.degree===condition.degree&&(!condition.lowerLevelTarget||context.targetLevel<actor.level))grants.push({...condition.grant});
 }
 return {modifiers,ignoreLanguagePenalty,grants};
}

/** Movement allowances are alternatives, not stacking speed bonuses.
 * Both reachability and transaction settlement use the effective Speed. */
type MovementAllowanceRule={source:string;minimumLevel:number;skill:SkillKey;minimumRank:number;action:string;speedFraction:number};
const movementAllowanceRules:readonly MovementAllowanceRule[]=[
 {source:'feats:Imvu2RV2ggjJ2HZt',minimumLevel:7,skill:'stealth',minimumRank:6,action:'sneak',speedFraction:1},
];
export function skillMovementAllowance(actor:Owner,action:string,speed:number,ordinaryAllowance:number):number{
 return Math.max(ordinaryAllowance,...movementAllowanceRules.filter(r=>r.action===action&&
  (effectiveCombatSkillRank(actor,r.skill)??0)>=r.minimumRank&&owns(actor,r))
  .map(r=>Math.min(speed,Math.floor(speed*r.speedFraction/5)*5)));
}

/** Outcome-dependent distance contributions. Keep check outcomes separate
 * from the movement budget; the consumer owns the roll and path settlement. */
type OutcomeMovementRule={source:string;minimumLevel:number;skill:SkillKey;minimumRank:number;action:string;extraFt:Partial<Record<DegreeOfSuccess,number>>;fullSpeedRank?:number};
const outcomeMovementRules:readonly OutcomeMovementRule[]=[
 {source:'feats:bFoh3267kNLk68cU',minimumLevel:7,skill:'athletics',minimumRank:6,action:'swim',extraFt:{success:5,criticalSuccess:10},fullSpeedRank:8},
 {source:'feats:P04Hw8E6WAWARKHP',minimumLevel:7,skill:'athletics',minimumRank:6,action:'climb',extraFt:{success:5,criticalSuccess:10},fullSpeedRank:8},
];
function activeOutcomeMovementRules(actor:Owner,action:string){
 return outcomeMovementRules.filter(r=>r.action===action&&(effectiveCombatSkillRank(actor,r.skill)??0)>=r.minimumRank&&owns(actor,r));
}
export function skillMovementHasFullSpeed(actor:Owner,action:string){
 return activeOutcomeMovementRules(actor,action).some(r=>r.fullSpeedRank!==undefined&&(effectiveCombatSkillRank(actor,r.skill)??0)>=r.fullSpeedRank);
}
export function skillOutcomeMovementAllowance(actor:Owner,action:string,speed:number,ordinary:number,degree:DegreeOfSuccess):number{
 if(degree!=='success'&&degree!=='criticalSuccess')return 0;
 if(skillMovementHasFullSpeed(actor,action))return speed;
 return Math.max(ordinary,...activeOutcomeMovementRules(actor,action).map(r=>Math.min(speed,ordinary+(r.extraFt[degree]??0))));
}
/** Cavernstalker Kobold (heritages:35k2aujXYvqUCSS1): natural stone is climbed at half Speed on a success, and at full
 * Speed on a critical success or with Quick Climb. A climb Speed is unaffected. */
export const climbsStoneFaster=(actor:Owner)=>actor.side==='pc'&&hasActorHeritage({...actor,side:'pc'},'Kobold','Cavernstalker Kobold');
export function climbMovementAllowance(actor:Owner,speed:number,degree:DegreeOfSuccess):number{
 if(speed<=0)return 0;
 degree=stanceClimbDegree(actor,degree);
 const ordinary=5+5*Math.max(0,Math.floor(speed/20)-1)+(degree==='criticalSuccess'?5:0);
 const reached=skillOutcomeMovementAllowance(actor,'climb',speed,ordinary,degree);
 if(actor.climbRoute!=='natural-stone'||!climbsStoneFaster(actor)||degree!=='success'&&degree!=='criticalSuccess')return reached;
 return degree==='criticalSuccess'||activeOutcomeMovementRules(actor,'climb').length?speed:Math.max(reached,Math.floor(speed/10)*5);
}

/** Degree upgrade belongs to an actual Swim check, not to the actor's other
 * Athletics rolls or a fixed movement distance. Calm water is already critical. */
export function swimCheckDegree(actor:Owner,degree:DegreeOfSuccess):DegreeOfSuccess{
 return degree==='success'&&ownedArchetypeGrant(actor,'viking')?'criticalSuccess':classFeatSwimCheckDegree(actor,degree);
}
/** The board's ordinary water tiles represent calm water, so the native
 * Swim action uses critical success without rolling. The budget also accepts
 * ordinary degrees for future explicit turbulence authority. */
export function swimMovementAllowance(actor:Owner,speed:number,degree:DegreeOfSuccess):number{
 if(speed<=0)return 0;
 degree=swimCheckDegree(actor,degree);
 const ordinary=10+5*Math.max(0,Math.floor(speed/20)-1)+(degree==='criticalSuccess'?5:0);
 return skillOutcomeMovementAllowance(actor,'swim',speed,ordinary,degree);
}

/** Source-owned statistic alternatives for rolled skill actions. The calling
 * action provides its existing contextual modifier calculation. */
type SkillSubstitution={source:string;minimumLevel:number;action:string;from:SkillKey;to:SkillKey;minimumRank?:number;grant:Parameters<typeof ownedArchetypeGrant>[1]};
const substitutions:readonly SkillSubstitution[]=[
 {source:'feats:63sSYk5yqiAyZGb9',minimumLevel:7,action:'long-jump',from:'athletics',to:'acrobatics',minimumRank:6,grant:'gracefulLeaper'},
 {source:'feats:63sSYk5yqiAyZGb9',minimumLevel:7,action:'high-jump',from:'athletics',to:'acrobatics',minimumRank:6,grant:'gracefulLeaper'},
 {source:'feats:B2sX3irC8DEH7JyY',minimumLevel:4,action:'tumble-through',from:'acrobatics',to:'performance',grant:'twirlThrough'},
];
export function bestCombatSkillStatistic(actor:Combatant,action:string,defaultSkill:SkillKey,modifier:(skill:SkillKey)=>number){
 let skill=defaultSkill,total=modifier(defaultSkill);
 for(const rule of substitutions){
  if(rule.action!==action||rule.from!==defaultSkill||!ownedArchetypeGrant(actor,rule.grant)||(rule.minimumRank??0)>(effectiveCombatSkillRank(actor,rule.to)??0)||!Number.isFinite(actor.skills?.[rule.to]))continue;
  const candidate=modifier(rule.to);
  if(Number.isFinite(candidate)&&candidate>total){skill=rule.to;total=candidate;}
 }
 return {skill,total};
}

/** Owned skill feats can grant a free variant of an existing native action.
 * The existing action's restrictions and condition transition still apply. */
const freeSkillActions:readonly {source:string;minimumLevel:number;skill:SkillKey;minimumRank:number;action:string}[]=[
 {source:'feats:gBSPbQRXdagZTUwY',minimumLevel:7,skill:'acrobatics',minimumRank:6,action:'feat:kip-up'},
];
export function skillFreeActionAvailable(actor:Owner,action:string):boolean{
 return freeSkillActions.some(r=>r.action===action&&(effectiveCombatSkillRank(actor,r.skill)??0)>=r.minimumRank&&owns(actor,r));
}

// Reporting reads the production declarations, not a duplicate feat inventory.
export {rules as skillActionRuleBindings,movementAllowanceRules,outcomeMovementRules,substitutions as combatSkillSubstitutions,freeSkillActions};
