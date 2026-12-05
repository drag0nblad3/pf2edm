/** Already authorized, exact term-local DamageAlteration operations.
 * Based on Foundry's pinned damage-alteration semantics; native resolver
 * retains dice, category and source identity until the roll is assembled.
 * No selectors, predicates, mutable actor/item paths or expression evaluation. */
export interface AlterableDamageDice {id:string;count:number;sides:number;type:string}
export type DamageDiceAlteration={id:string;targetId:string;priority:number}&(
 {property:'damage-type';mode:'override';value:string}|
 {property:'dice-number';mode:'add'|'subtract'|'multiply'|'upgrade'|'downgrade'|'override';value:number}|
 {property:'dice-faces';mode:'upgrade'|'downgrade'|'override';value:number|null}
);
const dieSizes=[4,6,8,10,12];
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','untyped']);
function validChange(change:DamageDiceAlteration){
 if(!change.id||!change.targetId||!Number.isSafeInteger(change.priority))return false;
 switch(change.property){
 case 'damage-type':return change.mode==='override'&&damageTypes.has(change.value);
 case 'dice-number':return ['add','subtract','multiply','upgrade','downgrade','override'].includes(change.mode)&&
   Number.isSafeInteger(change.value)&&change.value>=0&&change.value<=99;
 case 'dice-faces':return ['upgrade','downgrade','override'].includes(change.mode)&&
   (change.value===null?change.mode!=='override':dieSizes.includes(change.value));
 default:return false;
 }
}
export interface DamageAlterationTrace {
 id:string;targetId:string;property:DamageDiceAlteration['property'];
 before:number|string;after:number|string;
}
export function alterDamageDice<T extends AlterableDamageDice>(terms:readonly T[],changes:readonly DamageDiceAlteration[]=[]){
 const ids=new Set<string>();
 for(const t of terms){
  if(!t.id||ids.has(t.id)||!Number.isSafeInteger(t.count)||t.count<0||t.count>99||
    !dieSizes.includes(t.sides)||!damageTypes.has(t.type))throw Error('Invalid damage dice term: '+t.id);
  ids.add(t.id);
 }
 const changeIds=new Set<string>();
 for(const c of changes){
  if(!validChange(c)||changeIds.has(c.id)||!ids.has(c.targetId))throw Error('Invalid damage alteration: '+c.id);
  changeIds.add(c.id);
 }
 const ordered=[...changes].sort((a,b)=>a.priority-b.priority||(a.id<b.id?-1:a.id>b.id?1:0));
 const trace:DamageAlterationTrace[]=[];
 const result=terms.map(term=>{
  const t={...term};
  for(const c of ordered){
   if(c.targetId!==term.id)continue;
   let before:number|string,after:number|string;
   if(c.property==='damage-type'){
     before=t.type;t.type=c.value;after=t.type;
   }else if(c.property==='dice-faces'){
     before=t.sides;
     const step=c.mode==='upgrade'?1:-1;
     const value=c.value??dieSizes[Math.max(0,Math.min(dieSizes.length-1,dieSizes.indexOf(t.sides)+step))];
     t.sides=c.mode==='override'?value:c.mode==='upgrade'?Math.max(t.sides,value):Math.min(t.sides,value);
     after=t.sides;
   }else{
     before=t.count;
     const v=c.value;
     const next=c.mode==='add'?t.count+v:c.mode==='subtract'?t.count-v:c.mode==='multiply'?t.count*v:
       c.mode==='upgrade'?Math.max(t.count,v):c.mode==='downgrade'?Math.min(t.count,v):v;
     t.count=Math.max(0,Math.min(99,next));after=t.count;
   }
   trace.push({id:c.id,targetId:c.targetId,property:c.property,before,after});
  }
  return t;
 });
 return {terms:result,trace};
}
