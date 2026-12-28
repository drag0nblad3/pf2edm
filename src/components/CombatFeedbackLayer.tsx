import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {footprintCenter} from '../lib/rules/combat/attackVfx';
import {occupiesSquare,footprintWidth} from '../lib/combatEngine';
import {formatEnemyHpStatus} from '../lib/enemyIntel';
import {planeToScreen} from '../lib/tabletopView';
import type {Combatant} from '../types/pf2e';
import type {FeedbackTone} from '../lib/rules/combat/combatFeedback';
import {CombatAvatarThumb} from './CombatBoardTokens';
import type {CombatFeedback} from './useCombatFeedback';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

const CALLOUT_MS=1700;
export const TONE_COLOR:Record<FeedbackTone,string>={crit:'#FFD166',hit:'#FF8A80',miss:'#CBD5E1',neutral:'#A5C8FF'};
const FLOAT_CLASS={crit:'combat-float-crit',hit:'combat-float-hit',heal:'combat-float-heal',condition:'combat-float-condition',miss:'combat-float-miss',info:'combat-float-info'} as const;

/** Names the creature acting while the player waits, in place of the target panel. */
export function ActingCreatureHud({context}:{context:TacticalBoardViewContext}){
  const actor=context.activeCombatant;
  if(!actor)return null;
  const left=Math.max(0,actor.actionsRemaining),slots=Math.max(3,left);
  const enemy=actor.side==='enemy';
  return <div className={'absolute top-1 left-1 z-40 max-w-[calc(100%-120px)] flex items-center gap-2 rounded-lg border bg-[#11141B]/92 px-2 py-1.5 shadow-lg pointer-events-none '+(enemy?'border-[#E26A66]/70':'border-[#62C38E]/70')} aria-live="polite">
    <CombatAvatarThumb src={actor.portraitUrl} name={actor.name} color={actor.tokenColor} className={'w-7 h-7 ring-1 '+(enemy?'ring-[#E26A66]':'ring-[#62C38E]')}/>
    <div className="min-w-0">
      <div className="text-xs font-semibold text-[#F3F4F6] truncate">{actor.name}</div>
      <div className="flex items-center gap-1.5 text-[11px] leading-tight text-[#B4BAC6]">
        <span aria-label={left+' actions left'} className="tracking-tight">{Array.from({length:slots},(_,i)=><span key={i} className={i<left?'text-[#F5C563]':'text-white/25'}>{i<left?'◆':'◇'}</span>)}</span>
        <span className="truncate">{enemy?formatEnemyHpStatus(actor):actor.currentHp+'/'+actor.maxHp+' HP'}</span>
      </div>
    </div>
  </div>;
}

/**
 * Results drawn in screen space over the board, so words and numbers stay sharp
 * and upright on the tilted map and are kept inside its edges.
 */
export function CombatFeedbackLayer({context,feedback}:{context:TacticalBoardViewContext;feedback:CombatFeedback}){
  const {viewportRef,getCameraView,toMapPlane,watchCamera,camera,floatingTexts,storedCombatants,combatants}=context;
  const layerRef=useRef<HTMLDivElement|null>(null);
  const [size,setSize]=useState({w:0,h:0});
  useLayoutEffect(()=>{
    const el=layerRef.current;if(!el)return;
    const read=()=>setSize({w:el.clientWidth,h:el.clientHeight});
    read();
    if(typeof ResizeObserver==='undefined')return;
    const ro=new ResizeObserver(read);ro.observe(el);return ()=>ro.disconnect();
  },[viewportRef]);
  const [,refresh]=useState(0);
  const latest=feedback.latest;
  const {tilePx}=getCameraView();
  useEffect(()=>{if(!latest)return;const t=setTimeout(()=>refresh(n=>n+1),CALLOUT_MS+20);return ()=>clearTimeout(t);},[latest]);

  const project=(x:number,y:number)=>{const at=toMapPlane(x+.5,y+.5);return planeToScreen(at.x,at.y,size.w,size.h,camera);};
  const at=(c:Combatant)=>{const p=footprintCenter(c);return project(p.x,p.y);};
  const headroom=(c?:Combatant)=>tilePx*(c?footprintWidth(c):1)*.5+8;
  const event=latest&&Date.now()-latest.at<CALLOUT_MS?feedback.events.find(e=>e.id===latest.id&&!e.refused):undefined;
  const actor=event?.actorId?combatants.find(c=>c.id===event.actorId&&!c.defeated):undefined;
  const color=TONE_COLOR[event?.outcome?.tone??'neutral'];
  const from=actor&&at(actor);
  // Words sit in screen space, so they follow the map themselves, but only while there are any.
  const follow=!!event||floatingTexts.length>0;
  useEffect(()=>{
    if(!follow)return;
    let raf:number|null=null;
    const unsub=watchCamera(()=>{
      if(raf!==null)return;
      raf=window.requestAnimationFrame(()=>{
        raf=null;
        refresh(n=>n+1);
      });
    });
    return ()=>{
      unsub();
      if(raf!==null)window.cancelAnimationFrame(raf);
    };
  },[follow,watchCamera]);
  const targets=event&&!event.move&&actor?event.targetIds.flatMap(id=>{const t=storedCombatants.find(c=>c.id===id);return t?[t]:[];}):[];

  // The callout takes its place first, so results step around it.
  const placed:{x:number;y:number;half:number;height:number}[]=event?.action&&from&&actor?[{x:Math.max(70,Math.min(size.w-70,from.x)),y:Math.max(64,from.y-headroom(actor)-14)+2,half:Math.min(80,event.action.length*3.7+12),height:28}]:[];
  const zeros=floatingTexts.filter(t=>/^[-−+]0\b/.test(t.text)).length;
  return <div ref={layerRef} className="absolute inset-0 z-[41] overflow-hidden pointer-events-none">
    {size.w>0&&<>
    {event&&from&&targets.length>0&&<svg key={'arrow-'+event.id} aria-hidden="true" className="absolute inset-0 w-full h-full combat-arrow">
      {targets.map(t=>{
        const to=at(t),dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy);
        if(d<8)return null;
        const gap=Math.min(d*.3,tilePx*.5),ux=dx/d,uy=dy/d,bend=Math.min(34,d*.18);
        const a={x:from.x+ux*gap,y:from.y+uy*gap},b={x:to.x-ux*gap,y:to.y-uy*gap};
        const mid={x:(a.x+b.x)/2-uy*bend*Math.sign(dx||1),y:(a.y+b.y)/2+ux*bend*-Math.sign(dx||1)};
        const angle=Math.atan2(b.y-mid.y,b.x-mid.x)*180/Math.PI;
        const path=`M${a.x} ${a.y}Q${mid.x} ${mid.y} ${b.x} ${b.y}`;
        return <g key={t.id}>
          <path d={path} fill="none" stroke="#0B0E14" strokeOpacity=".75" strokeWidth="6" strokeLinecap="round"/>
          <path d={path} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" pathLength={1} className="combat-arrow-line"/>
          <path d="M-9 -7L4 0L-9 7Z" fill={color} stroke="#0B0E14" strokeWidth="1.5" transform={`translate(${b.x} ${b.y}) rotate(${angle})`}/>
        </g>;
      })}
    </svg>}
    {event&&from&&actor&&event.action&&<div key={'call-'+event.id} className="absolute combat-callout" style={{left:Math.max(70,Math.min(size.w-70,from.x)),top:Math.max(64,from.y-headroom(actor)-14)}}>
      <span className="block max-w-[160px] truncate rounded-md border bg-[#11141B]/95 px-2 py-0.5 text-xs font-semibold text-[#F8FAFC] shadow-lg" style={{borderColor:color}}>{event.action}</span>
    </div>}
    {floatingTexts.map(ft=>{
      const unit=storedCombatants.find(c=>occupiesSquare(c,Math.round(ft.x),Math.round(ft.y)));
      // A zero is only worth saying when nothing else happened to the creature.
      const zero=/^[-−+]0\b/.test(ft.text);
      if(zero&&zeros>2)return null;
      if(zero&&unit&&floatingTexts.some(o=>o.id!==ft.id&&!/^[-−+]0\b/.test(o.text)&&occupiesSquare(unit,Math.round(o.x),Math.round(o.y))))return null;
      // Its save already says so.
      if(unit&&/^resisted$/i.test(ft.text)&&floatingTexts.some(o=>/saved$/i.test(o.text)&&occupiesSquare(unit,Math.round(o.x),Math.round(o.y))))return null;
      // The callout above the actor already says it.
      if(unit&&unit.id===event?.actorId&&event.action.toLowerCase().includes(ft.text.toLowerCase().replace(/\W+$/,'')))return null;
      const acting=!!event?.action&&!!unit&&unit.id===event.actorId;
      const p=unit?at(unit):project(ft.x,ft.y),big=/^[-−+][1-9]/.test(ft.text);
      const text=zero?'No effect':big?ft.text.replace('-','−').replace(/ HP$/,''):sentence(ft.text);
      const half=big?text.length*8+6:text.length*4.2+6,height=big?28:19;
      // Results sit above the creature, or below one whose action is named above it;
      // anything off the visible map is held at its edge.
      const x=Math.max(half,Math.min(size.w-half,p.x));
      let y=Math.max(70,Math.min(size.h-30,acting?p.y+headroom(unit)+22:p.y-headroom(unit)*.4));
      // Neighbours and repeated results step clear of each other.
      const step=acting||y<140?1:-1;
      for(let tries=0;tries<8;tries++){
        const hit=placed.find(o=>Math.abs(o.x-x)<o.half+half&&y-height<o.y&&o.y-o.height<y);
        if(!hit)break;
        y=step>0?hit.y+height:hit.y-hit.height;
      }
      placed.push({x,y,half,height});
      return <div key={ft.id} className="absolute combat-float-slot" style={{left:x,top:y}}>
        <span className={'combat-float '+FLOAT_CLASS[ft.tone]+(big?' combat-float-number':'')}>{text}</span>
      </div>;
    })}
    </>}
  </div>;
}
/** Older call sites shout ("FELL PRONE!"); show them in the same voice as the rest. */
function sentence(text:string){
  if(text!==text.toUpperCase()||!/[A-Z]{3}/.test(text))return text;
  const lower=text.toLowerCase().replace(/!+$/,'');
  return lower.charAt(0).toUpperCase()+lower.slice(1);
}
