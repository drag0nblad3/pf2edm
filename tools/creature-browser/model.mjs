// Read-only browser view of the compact compendium and actual authored encounters.
const arr=x=>Array.isArray(x)?x:[];
const normalize=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function buildCatalog(creatures, sessions, assets){
 const byId=new Map(creatures.map(c=>[c.id,c]));
 const imageSet=new Set(assets);
 const artFor=e=>{
  const path=typeof e.portraitUrl==='string'?e.portraitUrl.replace(/^\//,''):null;
  return imageSet.has(path)?path:null;
 };
 const exactArt=new Map();
 for(const file of assets){
  if(!/^token_/i.test(file.split('/').at(-1)))continue;
  const key=normalize(file.split('/').at(-1).replace(/^token_/i,'').replace(/\.[^.]+$/,'').replace(/_\d+$/,'').replace(/_fullbody$/i,''));
  const matches=exactArt.get(key)??[];matches.push(file);exactArt.set(key,matches);
 }
 const placements=[], linked=new Map(), sessionList=[];
 for(const {campaign,session} of sessions){
  const sessionKey=campaign+':'+session.sessionNumber;
  sessionList.push({id:sessionKey,label:'Session '+session.sessionNumber+' — '+session.title,campaign,number:session.sessionNumber});
  for(const [nodeId,node] of Object.entries(session.nodes??{})){
   if(node.type!=='combat')continue;
   for(const [index,e] of arr(node.encounter?.enemies).entries()){
    const source=byId.get(e.compendiumId);
    const art=artFor(e);
    const row={...source,...e,id:JSON.stringify([sessionKey,nodeId,e.id,index]),kind:'session',sourceId:e.compendiumId??null,sessionId:sessionKey,sessionNumber:session.sessionNumber,sessionTitle:session.title,campaign,encounter:node.encounter.title??nodeId,placementId:e.id,
     source:source?.source??e.sourceBook??'Authored campaign',hp:e.maxHp??source?.hp, speed:e.speedFt??source?.speed,strikes:e.weapons??source?.strikes??[],abilities:e.abilities??source?.abilities??[],notes:e.manualReview??source?.notes??[],art,artLabel:art?'Assigned campaign portrait':null};
    placements.push(row);
    if(source){const group=linked.get(source.id)??[];group.push(row);linked.set(source.id,group);}
   }
  }
 }
 const published=creatures.map(c=>{
  const uses=linked.get(c.id)??[];
  const assigned=[...new Set(uses.map(e=>e.art).filter(Boolean))];
  const exact=exactArt.get(normalize(c.name))??[];
  const art=assigned.length===1?assigned[0]:exact.length===1?exact[0]:null;
  return {...c,kind:'published',sourceId:c.id,art,artLabel:art?(assigned.length===1?'Campaign portrait for linked source':'Exact-name repository token'):null,sessionIds:[...new Set(uses.map(e=>e.sessionId))],placementCount:uses.length};
 });
 return {published,placements,sessions:sessionList.sort((a,b)=>a.campaign.localeCompare(b.campaign)||a.number-b.number)};
}
export function selectRows(catalog,{scope='all',session='',query='',min='',max='',trait='',art=''}={}){
 // All shows compendium and distinct authored/linked placement variants; session filter always shows actual encounter cards.
 const pool=session||scope==='sessions'?catalog.placements:scope==='published'?catalog.published:[...catalog.published,...catalog.placements];
 const q=query.trim().toLowerCase();
 return pool.filter(c=>(!session||session==='any'||c.sessionId===session)&&
  (min===''||c.level>=Number(min))&&(max===''||c.level<=Number(max))&&
  (!trait||arr(c.traits).includes(trait))&&(!art||(art==='yes'?Boolean(c.art):!c.art))&&
  (!q||[c.name,c.source,c.sourceId,c.encounter,c.sessionTitle,...arr(c.traits)].some(v=>String(v??'').toLowerCase().includes(q))));
}
