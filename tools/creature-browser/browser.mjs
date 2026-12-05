import {selectRows} from './model.mjs';
const $=id=>document.getElementById(id);
const arr=x=>Array.isArray(x)?x:[];
const shown=x=>x===undefined||x===null||x===''?'—':String(x);
const sign=x=>typeof x==='number'?(x>=0?'+':'')+x:shown(x);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const add=(parent,...children)=>{parent.append(...children);return parent;};
const ids=['scope','session','query','min','max','trait','art'];
let catalog,limit=48,active=null;
const hosted=document.documentElement.dataset.hosted==='pages';
const dataUrl=hosted?'./catalog.json':'/api/creatures';
const artUrl=path=>hosted?'../'+path.split('/').map(encodeURIComponent).join('/'):'/art?path='+encodeURIComponent(path);
function picture(c,lazy=true){
 if(!c.art)return el('div','No repository artwork','art');
 const img=el('img',null,'art');img.alt=c.name+' — '+c.artLabel;img.loading=lazy?'lazy':'eager';img.src=artUrl(c.art);
 img.addEventListener('error',()=>img.replaceWith(el('div','Artwork unavailable','art')),{once:true});return img;
}
function stats(c){
 const grid=el('div',null,'stats');
 for(const [k,v] of [['HP',c.hp],['AC',c.ac],['Perception',sign(c.perception)],['Fort',sign(c.saves?.fortitude)],['Ref',sign(c.saves?.reflex)],['Will',sign(c.saves?.will)]])add(grid,add(el('span'),el('b',shown(v)),el('small',k)));
 return grid;
}
function card(c){
 const button=el('button',null,'card');button.type='button';
 const body=el('div',null,'summary');
 add(body,add(el('div',null,'titleline'),el('h2',c.name),el('strong','Lv '+shown(c.level),'level')),
  el('p',c.kind==='session'?'Session '+c.sessionNumber+' · '+c.encounter:c.source,'muted'),
  el('p',arr(c.traits).join(' · '),'traits'),stats(c));
 if(c.kind==='published'&&c.placementCount)add(body,el('small',c.placementCount+' session placement(s)'));
 add(button,picture(c),body);button.addEventListener('click',()=>detail(c));return button;
}
function section(parent,title,lines){
 const values=lines.filter(x=>x!==null&&x!==undefined&&x!=='');
 if(!values.length)return;
 const s=add(el('section',null,'section'),el('h3',title));for(const line of values)add(s,el('p',line));add(parent,s);
}
function defense(xs){return arr(xs).map(x=>typeof x==='string'?x:[x.type,x.value,arr(x.exceptions).length?'except '+x.exceptions.join(', '):null].filter(v=>v!=null).join(' ')).join(', ')||'None listed';}
function detail(c){
 active=c.id;const body=$('detailBody');body.replaceChildren();
 const heading=el('h2',c.name+' · Creature '+shown(c.level));add(body,heading,el('p',c.source+' · '+shown(c.rarity)+' · '+shown(c.size)+' · '+arr(c.traits).join(', '),'muted'));
 const grid=el('div',null,'detailGrid'),left=el('div'),right=el('div');
 add(left,picture(c,false),el('small',c.artLabel??'No assigned or exact-name token'));
 add(right,stats(c));
 section(right,'Movement and senses',['Speed '+shown(c.speed)+' ft',...arr(c.alternateSpeeds).map(s=>shown(s.type)+' '+shown(s.value??s.speed)+' ft'),...arr(c.senses).map(s=>[s.type,s.range,s.acuity].filter(v=>v!=null).join(' ')),c.vision?'Vision: '+c.vision:null,'Intelligence '+sign(c.intelligenceMod)]);
 section(right,'Skills',Object.entries(c.skills??{}).map(([k,v])=>k+' '+sign(v)));
 section(right,'Defenses',['Immunities: '+defense(c.immunities),'Resistances: '+defense(c.resistances),'Weaknesses: '+defense(c.weaknesses)]);
 section(right,'Strikes',arr(c.strikes).map(w=>[w.name+' '+sign(w.attackBonus),(arr(w.damageComponents).map(d=>d.formula+' '+d.type).join(' + ')||[w.damageDice!=null?w.damageDice+'d'+w.damageDie+sign(w.damageBonus):null,w.damageType].filter(Boolean).join(' ')),w.isRanged?'Range '+shown(w.rangeIncrementFt)+' ft':'Reach '+shown(w.reachFt)+' ft',arr(w.traits).join(', '),arr(w.attackEffects).join(', ')].filter(Boolean).join(' · ')));
 section(right,'Abilities',arr(c.abilities).map(a=>a.name+' · '+shown(a.actions??a.action??a.type)+'\n'+(a.description??a.text??'Consult source')));
 section(right,'Spells',arr(c.spells).map(s=>s.name+' · Rank '+shown(s.rank)));
 section(right,'Import / manual-review notes',arr(c.notes));
 section(left,'Session usage',c.kind==='session'?[c.campaign+' · Session '+c.sessionNumber,c.sessionTitle,c.encounter,'Placement: '+c.placementId,c.conditionalFlag?'Conditional: '+c.conditionalFlag:null]:catalog.placements.filter(p=>p.sourceId===c.id).map(p=>'Session '+p.sessionNumber+' · '+p.encounter+' · '+p.name));
 section(left,'Source ID',[c.sourceId??'Custom authored creature']);
 if(c.sourceId){const b=el('button','Copy compendium ID');b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(c.sourceId);b.textContent='Copied';}catch{b.textContent='Copy unavailable; select ID above';}});add(left,b);}
 add(grid,left,right);add(body,grid);if(!$('detail').open)$('detail').showModal();
}
function options(id,entries){const select=$(id),old=select.value;while(select.options.length>(id==='session'?2:1))select.remove(select.options.length-1);for(const [value,label] of entries){const o=el('option',label);o.value=value;add(select,o);}if([...select.options].some(o=>o.value===old))select.value=old;}
function render(){
 if(!catalog)return;
 const filters=Object.fromEntries(ids.map(id=>[id,$(id).value]));
 const rows=selectRows(catalog,filters);
 const name=(a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
 rows.sort((a,b)=>$('sort').value==='name'?name(a,b):$('sort').value==='level'?a.level-b.level||name(a,b):$('sort').value==='levelDesc'?b.level-a.level||name(a,b):(a.sessionNumber??Infinity)-(b.sessionNumber??Infinity)||name(a,b));
 $('cards').replaceChildren(...rows.slice(0,limit).map(card));$('more').hidden=rows.length<=limit;
 $('status').className='';$('status').textContent=rows.length+' matches · '+Math.min(limit,rows.length)+' shown · '+catalog.published.length+' published / '+catalog.placements.length+' session placements';
 if(!rows.length)add($('cards'),el('p','No creatures match these filters.','muted'));
}
async function refresh(){
 $('refresh').disabled=true;$('status').textContent='Loading repository data…';
 try{const res=await fetch(dataUrl,{cache:'no-store'});if(!res.ok)throw Error(await res.text());catalog=await res.json();
  $('revision').textContent=catalog.revision?'Deployed repository revision: '+catalog.revision.slice(0,12):'Local checkout · reread on refresh';
  options('session',catalog.sessions.map(s=>[s.id,s.label+' ('+s.campaign+')']));
  const traits=[...new Set([...catalog.published,...catalog.placements].flatMap(c=>arr(c.traits)))].sort();options('trait',traits.map(t=>[t,t]));
  limit=48;render();if($('detail').open){const c=[...catalog.published,...catalog.placements].find(c=>c.id===active);if(c)detail(c);else $('detail').close();}
 }catch(e){catalog=null;$('cards').replaceChildren();$('more').hidden=true;$('detail').close();$('status').className='error';$('status').textContent='Load failed: '+e.message;}
 finally{$('refresh').disabled=false;}
}
for(const id of [...ids,'sort'])$(id).addEventListener('input',()=>{if(id==='session'&&$('session').value)$('scope').value='sessions';if(id==='scope'&&$('scope').value==='published')$('session').value='';limit=48;render();});
$('reset').addEventListener('click',()=>{for(const id of ids)$(id).value=id==='scope'?'all':'';$('sort').value='session';limit=48;render();});
$('more').addEventListener('click',()=>{limit+=48;render();});$('refresh').addEventListener('click',refresh);$('close').addEventListener('click',()=>$('detail').close());refresh();
