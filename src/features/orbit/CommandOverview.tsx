import {useState,useEffect} from 'react'
import {supabase} from '../../lib/supabaseClient'
import type {SupabaseClient} from '@supabase/supabase-js'
import {countingUnits} from './dailyBundleModel'
import {limitedDisplayState} from './orbitStats'
import {ActionQueue,type QueueGroup} from './ActionQueue'
import type {ReactNode} from 'react'
import type {Action,Domain,OrbitData} from './orbitData'
import {ascensionProgress,rankInfo} from './ascensionModel'
import {dashboardQueue,dashboardDecision,phaseProgress} from './dashboardPhaseModel'
import {intelligence} from './intelligenceModel'
import {remainingLabel} from './orbitStats'
import {meter} from './telemetryMeter'
import {domainLabel} from './domainLabel'

import {todayAiActions} from './Dashboard'
import {OrbitGlyph} from './OrbitGlyph'
import type {OrbitPage} from './orbitNavigation'
import type {DeckPeriod} from './deckPrefs'
type Props={uid?:string;launcher?:ReactNode;onAiOpen?:()=>void;data:OrbitData;now:number;pending:number;dial:ReactNode;ai:ReactNode;urgent:Action[];onOpen:(page:OrbitPage)=>void;onToday:(domain:Domain|'全部',period?:'daily'|'weekly',optionalOnly?:boolean)=>void;onGame:(phase:'required'|'free'|'limited',period:DeckPeriod,tier?:number,game?:string)=>void;onDeadline:(a:Action)=>void;onDetails:()=>void;chronicleStatus:'idle'|'saved'|'error'}
export function CommandOverview({uid,data:source,now,pending,dial,ai,urgent,onOpen,onToday,onGame,onDeadline,onDetails,chronicleStatus}:Props){
 const data:OrbitData={...source,actions:source.actions.filter(a=>a.domain!=='游戏'),games:[]}
 const games=source.actions.filter(a=>a.domain==='游戏'&&!a.aiCollab)
 const [stars,setStars]=useState<{uid:string;keys:string[]}|null>(null)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
   if(!uid||!supabase)return
   const db=supabase as unknown as SupabaseClient
   let token=0
   const refresh=async()=>{
     const seq=++token
     const {data:rows,error}=await db.from('gucc_game_focus').select('game_key').eq('user_id',uid).eq('starred',true)
     if(seq!==token)return
     setFailed(!!error)
     if(!error)setStars({uid,keys:(rows||[]).map(r=>String(r.game_key))})
   }
   void refresh()
   window.addEventListener('focus',refresh)
   return ()=>{token++;window.removeEventListener('focus',refresh)}
 },[uid])
 const names=source.games.filter(g=>stars&&stars.uid===uid&&stars.keys.includes(g.game_key)).map(g=>g.game_name)
 const ready=games.filter(a=>a.period==='limited'&&limitedDisplayState(a,now)==='ready').length
 const {rank,primary,starlight}=ascensionProgress(data),info=rankInfo[rank],decision=dashboardDecision(data,now)
 
 const next=intelligence(data,now).steps.find(s=>s.kind==='daily'&&(decision.kind==='personal'?s.focus.domain!=='游戏':decision.kind==='games'?s.focus.domain==='游戏':false))
 const focus=next?.kind==='daily'?next.focus:undefined
 const [tab,setTab]=useState<QueueGroup|null>(null)
 const queue=dashboardQueue(data.actions)
 const target=queue.daily.find(a=>a.domain===focus?.domain&&(!focus.tier||a.tier===focus.tier))
 const suggestion=target?.game?data.games.find(g=>g.game_key===target.game)?.game_name:target?.title
 const go=()=>decision.kind==='personal'?onToday(focus?.domain||'全部','daily'):decision.kind==='games'?onGame('required','daily',focus?.tier,target?.game):decision.kind==='weekly-personal'?onToday('全部','weekly'):decision.kind==='weekly-games'?onGame('required','weekly'):setTab('optional')
 const personal=data.actions.filter(a=>!a.aiCollab&&a.domain!=='游戏')
 const domains=(['生活','成长','事业','事务'] as const).filter(domain=>!['事务','事业'].includes(domain)||personal.some(a=>a.domain===domain))
 const aiTasks=todayAiActions(data)
 return <section className="or-overview" aria-label="今日指挥台">
 <section className="or-panel or-overview-core"><style>{`.or-app .or-overview-core{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto auto;align-content:center;align-items:center;gap:10px;padding:12px}.or-app .or-overview-core .or-overview-dial .or-hud-svg{width:100%;height:auto;aspect-ratio:1;max-height:none;max-width:280px;margin-inline:auto}.or-app .or-overview-core .or-overview-status{gap:6px;align-content:center}.or-app .or-overview-core .or-overview-status h2{font-size:clamp(17px,4.5vw,23px)}.or-app .or-overview-core .or-overview-status strong{font-size:clamp(13px,3.6vw,17px)}.or-app .or-overview-core .or-primary-cta{width:100%;min-height:44px;padding:6px 4px;font-size:12px;white-space:normal}.or-overview-core-actions{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;border-top:1px solid #38566a;padding-top:9px}.or-app .or-overview-core-actions>button{width:100%;max-width:none;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;padding:6px 4px;border-radius:8px}.or-app .or-overview-core-actions .or-archive-cta span{margin-left:0}.or-app .or-overview-core-actions .or-archive-cta svg{width:16px;height:16px;flex:none}@media(max-width:359px){.or-app .or-overview-core{padding:8px;gap:7px}.or-app .or-overview-core .or-overview-status .or-eyebrow{font-size:9px;letter-spacing:.4px}}`}</style><div className="or-overview-dial">{dial}</div><div className="or-overview-status"><div className="or-eyebrow">ORBIT ASCENSION</div><h2 style={{color:info.color}}>{rank==='voyaging'?'航行中':rank+' · '+info.label}</h2><strong>{primary.total?primary.done===primary.total?'今日必做已完成':suggestion||focus?.label||'今日必做':'暂无日常必做'}</strong><small>今日个人行动 · {primary.done}/{primary.total}</small><button className="or-primary-cta" onClick={go}>{decision.kind==='clear'?'查看可选行动':decision.kind.startsWith('weekly')?'查看周常':'继续行动'} ›</button>{pending>0&&<small className="or-pending-text">{pending} 项待同步，未计入云端完成度</small>}{chronicleStatus==='error'&&<small role="status">快照同步未确认</small>}</div>
 <ActionQueue queue={queue} tab={tab} setTab={setTab} data={data} open={(a,optional)=>{
  const period=a.period==='weekly'?'weekly':'daily'
  if(a.domain==='游戏')onGame(optional?'free':'required',period,a.tier,a.game)
  else onToday(a.domain,period,optional)
 }}/>
 <div className="or-overview-core-actions"><button type="button" className="or-intelligence-cta" onClick={onDetails}><span aria-hidden="true">◎</span> 详细态势 ›</button><button className="or-archive-cta" onClick={()=>onOpen('chronicle')}><OrbitGlyph name="history"/> 星轨档案 <span>›</span></button></div></section>
 <section className="or-panel or-overview-progress" aria-label="今日星域"><header><h2>个人发展</h2><small>已确认 · 日常 / 周常</small></header>
 <div style={{gridTemplateColumns:"minmax(0,1fr)"}} className="or-telemetry-wings or-home-rings"><div className="or-telemetry-wing" aria-label="个人与学习进度"><div className="or-telemetry-track-head"><button type="button" className="or-home-personal-link" aria-label="查看今日行动" onClick={()=>onToday('全部','daily')}>个人与学习 ›</button><span>日常</span><span>周常</span></div>
 {domains.map(domain=>{const x=phaseProgress(personal.filter(a=>a.domain===domain),false,now);return <div className="or-telemetry-track" data-domain={domain} key={domain}><button className="or-home-ring-label" onClick={()=>onToday(domain,'daily')}>{domainLabel(domain)}</button>{meter(domainLabel(domain)+' 日常',x.daily,()=>onToday(domain,'daily'))}{meter(domainLabel(domain)+' 周常',x.weekly,()=>onToday(domain,'weekly'))}</div>})}</div>

 </div></section>
 <section className="or-panel or-inertia" aria-label="任务快捷操作">
   <div role="region" aria-label="快捷入口" className="or-overview-shortcuts">
     <button onClick={()=>onOpen('strategy')}><OrbitGlyph name="plan"/><span>计划</span></button>
     <button onClick={()=>onOpen('time')}><OrbitGlyph name="time"/><span>时间星环</span></button>
     <a href="https://inertia77.github.io/IAP/" target="_blank" rel="noopener noreferrer"><OrbitGlyph name="domains"/><span>IAP ↗</span></a>
   </div>
 </section>
 <section className="or-panel or-overview-free" aria-label="游戏资源" style={{display:'grid',gap:10,height:'auto',minWidth:0}}>
 <header style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}><h2>游戏资源</h2><a style={{color:'#8cdecd'}} href="https://inertia77.github.io/GUCC/#resources">进入 GUCC ↗</a></header>
 <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:10}}>
 {(['daily','weekly'] as const).map(period=>{
 const units=countingUnits(games.filter(a=>a.period===period))
 const done=units.filter(a=>a.done).length,skip=units.filter(a=>a.skipped&&!a.done).length
 const tint=period==='daily'?'#76ddc7':'#c1afff'
 return <div key={period} style={{border:'1px solid #314860',background:'#0e2033',borderRadius:12,padding:'10px 12px'}}>
 <small style={{color:'#b8cada'}}>{period==='daily'?'日常 · 按组':'周常 · 按项'}</small>
 <div style={{fontSize:22,color:tint,fontWeight:650,fontVariantNumeric:'tabular-nums'}}>{units.length?done+'/'+units.length:'—'}</div>
 <div style={{height:4,borderRadius:5,background:'#294157',overflow:'hidden',margin:'6px 0'}}><div style={{height:'100%',width:(units.length?100*done/units.length:0)+'%',background:tint}}/></div>
 <small>{skip?'不做 '+skip+' · ':''}待处理 {units.length-done-skip}</small></div>
 })}
 </div>
 <div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}><small>近期主玩</small>
 {names.length?names.map(name=><span key={name} style={{color:'#f1d293',borderRadius:8,padding:'4px 8px',background:'#302c28'}}>★ {name}</span>):<small>{!uid?'—':failed?'暂时无法读取':stars?.uid===uid?'尚未星标':'读取中…'}</small>}</div>
 </section>
 <section className="or-panel or-overview-phases or-overview-deadlines" aria-label="限时活动"><header><h2>限时活动</h2><button onClick={()=>onGame('limited','limited')}>资源总览 ›</button></header>
 <div className="or-overview-event-summary"><span><b>{ready}</b> 项当前可做</span><span data-urgent={urgent.length>0}><b>{urgent.length}</b> 项七日内截止</span></div>

 {!urgent.length&&<p className="or-muted or-overview-no-alert">未来七日暂无临期活动</p>}

 </section>

 {!!aiTasks.length&&<div className="or-overview-ai" id="or-quick-ai" tabIndex={-1}>{ai}</div>}
 </section>
}
