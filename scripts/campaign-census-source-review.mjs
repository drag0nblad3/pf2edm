// Pinned archive identity review for campaign source linking.
const key = (...parts) => JSON.stringify(parts);
const sort = (a,b) => a.localeCompare(b,'en');
export const nameKey = value => typeof value==='string'?value.trim().toLowerCase().replace(/[’‘`]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' '):'';
/** Search only pinned, licensed standalone archive roots. A unique display
 * match is a review lead, not proof of the runtime instance's identity. */
export function createCampaignSourceReview(archiveSources) {
  const byName=new Map();
  for(const r of archiveSources){
    if(r.parentId!==null||!['ORC','OGL'].includes(r.publication?.license)||!['spells','equipment'].includes(r.pack))continue;
    const k=key(r.pack,nameKey(r.name));
    const hits=byName.get(k)??[];hits.push(r);byName.set(k,hits);
  }
  return (kind,entry,expectedType)=>{
    if(kind!=='spell'&&kind!=='item')return undefined;
    const pack=kind==='spell'?'spells':'equipment';
    const hits=(byName.get(key(pack,nameKey(entry.name)))??[]).filter(r=>{
      if(kind==='item'&&expectedType&&r.type!==expectedType)return false;
      if(entry.sourceBook&&nameKey(entry.sourceBook)!==nameKey(r.publication?.title))return false;
      if(kind==='spell'){
        if(r.type!=='spell')return false;
        const isRitual=!!r.system?.ritual||r.file?.split('/').includes('rituals');
        if(expectedType==='spell'&&isRitual)return false;
        if(expectedType==='ritual'&&!isRitual)return false;
        const traits=r.system?.traits?.value??[];
        if(typeof entry.isCantrip==='boolean'&&entry.isCantrip!==traits.includes('cantrip'))return false;
        if(entry.rank===0&&!traits.includes('cantrip'))return false;
        if(Number.isSafeInteger(entry.rank)&&entry.rank>0&&Number.isSafeInteger(r.system?.level?.value)&&r.system.level.value>entry.rank)return false;
        if(['arcane','divine','occult','primal'].includes(entry.tradition)&&!r.system?.traits?.traditions?.includes(entry.tradition))return false;
        if(entry.isFocus===true&&!traits.includes('focus'))return false;
      }
      return true;
    }).map(r=>({id:r.id,name:r.name,type:r.type,publication:r.publication?.title??null}));
    hits.sort((a,b)=>sort(a.id,b.id));
    return {status:hits.length===1?'unique-candidate':hits.length?'ambiguous':'unmatched',candidates:hits};
  };
}
