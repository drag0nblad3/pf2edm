// No eval, dynamic property access, actor state or arbitrary arithmetic.
// @item.level here means the EFFECT item's level, not automatically the
// casting rank. Only an explicitly reviewed binding may equate the two.
export function compileRankValue(raw){
 const valid=n=>Number.isSafeInteger(n)&&n>=-100&&n<=100&&n!==0;
 if(valid(raw))return {value:raw};
 if(typeof raw!=='string'||raw.length>512)return;
 const input=raw.replace(/\s+/g,'');
 let pos=0;
 const take=s=>{if(!input.startsWith(s,pos))throw Error('Unexpected token');pos+=s.length;};
 const integer=()=>{const m=/^-?(?:0|[1-9]\d{0,2})/.exec(input.slice(pos));if(!m)throw Error('Expected integer');pos+=m[0].length;return Number(m[0]);};
 const parse=(depth=0)=>{
  if(depth>8)throw Error('Expression too deep');
  if(input.startsWith('ternary(',pos)){
   take('ternary(');
   const comparator=input.startsWith('gte(',pos)?'gte':input.startsWith('gt(',pos)?'gt':input.startsWith('lte(',pos)?'lte':input.startsWith('lt(',pos)?'lt':null;
   if(!comparator)throw Error('Unsupported comparator');
   take(comparator+'(@item.level,');const threshold=integer();take('),');
   if(threshold<1||threshold>10)throw Error('Invalid rank threshold');
   const yes=parse(depth+1);take(',');const no=parse(depth+1);take(')');
   return rank=>(comparator==='gte'?rank>=threshold:comparator==='gt'?rank>threshold:comparator==='lte'?rank<=threshold:rank<threshold)?yes(rank):no(rank);
  }
  const n=integer();if(!valid(n))throw Error('Unsupported modifier value');return ()=>n;
 };
 try{
  const value=parse();
  if(pos!==input.length||!input.startsWith('ternary('))return;
  const values=Array.from({length:10},(_,i)=>({rank:i+1,value:value(i+1)}));
  if(!values.every(v=>valid(v.value)))return;
  return {rankValues:values,rankSource:'effect-item-level'};
 }catch{return undefined;}
}
