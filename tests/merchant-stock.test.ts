import assert from 'node:assert/strict';
import {merchantCatalog,merchantStock,selectMerchantStock,filterMerchantStock,defaultMerchantFilters,merchantLevelCap, type MerchantOffer} from '../src/lib/merchantStock';
const catalog=merchantCatalog();
assert.ok(catalog.length>1000);
assert.ok(catalog.every(i=>i.rarity==='common'||i.rarity==='uncommon'));
assert.equal(new Set(catalog.map(i=>i.id)).size,catalog.length);
for(const level of [1,5,10,19,20]){
 const a=merchantStock('campaign',3,level);
 assert.deepEqual(a,merchantStock('campaign',3,level));
 assert.ok(a.every(i=>i.level<=merchantLevelCap(level)));
 assert.ok(a.some(i=>i.id==='shop-minor-healing-potion'));
 assert.ok(a.some(i=>i.kind==='equipment'));
 assert.ok(a.some(i=>i.type==='weapon'));
 assert.ok(a.some(i=>i.type==='armor'));
 assert.notDeepEqual(a.map(i=>i.id),merchantStock('campaign',4,level).map(i=>i.id));
 assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,affordable:true},4).every(i=>i.priceGp<=4));
 assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,automated:true},100).every(i=>i.kind==='supply'));
}
const uncommon=catalog.find(i=>i.rarity==='uncommon')!;
let count=0;
for(let n=1;n<=2000;n++)count+=selectMerchantStock([uncommon],'test',n,20).length;
assert.ok(count>900&&count<1100,'Uncommon acceptance should be close to 50%: '+count);
assert.equal(selectMerchantStock([{...uncommon,rarity:'rare'} as unknown as MerchantOffer],'test',1,20).length,0);
const a=merchantStock('test',1,5),first=a[0];
assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,query:first.name},100).some(i=>i.id===first.id));
assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,type:first.type,level:String(first.level),rarity:first.rarity},100).every(i=>i.type===first.type&&i.level===first.level&&i.rarity===first.rarity));
console.log('Merchant stock tests passed');
