/** Presentation only. Never changes action authority, visibility, or resources. */
export type BattleMapFocus='idle'|'movement'|'spell'|'ability'|'reposition'|'reaction'|'fortune'|'resolving';
export interface BattleMapFocusInput {
 resolving?:boolean; reaction?:boolean; fortune?:boolean;
 spell?:boolean; ability?:boolean; reposition?:boolean; movement?:boolean;
}
/** Only one active task can own the map. Pending decisions outrank drafts. */
export function battleMapFocus(input:BattleMapFocusInput):BattleMapFocus {
 if(input.resolving)return 'resolving';
 if(input.reaction)return 'reaction';
 if(input.fortune)return 'fortune';
 if(input.spell)return 'spell';
 if(input.ability)return 'ability';
 if(input.reposition)return 'reposition';
 if(input.movement)return 'movement';
 return 'idle';
}
export function battleMapPresentation(focus:BattleMapFocus){
 const aiming=focus==='spell'||focus==='ability'||focus==='movement'||focus==='reposition';
 return {
   aiming,showSecondary:focus==='idle',showTarget:focus==='idle'||focus==='spell'||focus==='ability'||focus==='reposition',
   showMovement:focus==='movement',showArea:focus==='spell'||focus==='ability',
   showReposition:focus==='reposition',showReaction:focus==='reaction',showFortune:focus==='fortune',
   showTileLabels:focus==='idle'
 };
}
export function mapTokenDetail(tilePx:number,focused:boolean,highRules:boolean){
 return {badgeLimit:focused||highRules?2:1,showRole:tilePx>=26&&(focused||highRules),showFullHealth:focused||highRules,showOverflow:tilePx>=30};
}
