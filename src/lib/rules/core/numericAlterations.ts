/** Shared bounded numeric operation used by reviewed derived and item projections.
 * Domain validation, mode eligibility and rounding policy stay with the caller. */
export type NumericAlterationMode='multiply'|'add'|'subtract'|'remove'|'downgrade'|'upgrade'|'override';
export function applyNumericAlteration(old:number,operand:number,mode:NumericAlterationMode):number{
 if(!Number.isSafeInteger(old)||!Number.isSafeInteger(operand))throw Error('Invalid alteration operand');
 let value:number;
 switch(mode){
  case 'multiply':value=Math.trunc(old*operand);break;
  case 'add':value=old+operand;break;
  case 'subtract':case 'remove':value=old-operand;break;
  case 'downgrade':value=Math.min(old,operand);break;
  case 'upgrade':value=Math.max(old,operand);break;
  case 'override':value=operand;break;
  default:throw Error('Unsupported alteration mode');
 }
 if(!Number.isSafeInteger(value))throw Error('Invalid alteration result');
 return value;
}
