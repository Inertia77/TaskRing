import type {ReactNode} from 'react'
import type {Action,Domain,OrbitData} from './orbitData'
import {ascensionProgress,rankInfo} from './ascensionModel'
import {dashboardDecision,phaseProgress} from './dashboardPhaseModel'
import {intelligence} from './intelligenceModel'
import {remainingLabel} from './orbitStats'
import {meter} from './telemetryMeter'
import {domainLabel} from './domainLabel'
import {tierLabels,tierDescriptions,tierFullLabel} from './gameConfigModel'
import {todayAiActions} from './Dashboard'
import {OrbitGlyph,type OrbitGlyphName} from './OrbitGlyph'
import type {OrbitPage} from './orbitNavigation'
import type {DeckPeriod} from './deckPrefs'
type Props={launcher?:ReactNode;data:OrbitData;now:number;pending:number;dial:ReactNode;ai:ReactNode;urgent:Action[];onOpen:(page:OrbitPage)=>void;onAiOpen:()=>void;onToday:(domain:Domain|'全部',period?:'daily'|'weekly',optionalOnly?:boolean)=>void;onGame:(phase:'required'|'free'|'limited',period:DeckPeriod,tier?:number)=>void;onDeadline:(a:Action)=>void;onDetails:()=>void;chronicleStatus:'idle'|'saved'|'error'}
export function CommandOverview({launcher,data,now,pending,dial,ai,urgent,onOpen,onAiOpen,onToday,onGame,onDeadline,onDetails,chronicleStatus}:Props){
 const {rank,primary,starlight}=ascensionProgress(data),info=rankInfo[rank],decision=dashboardDecision(data,now)
 const stages=phaseProgress(data.actions,true,now)
 const next=intelligence(data,now).steps.find(s=>s.kind==='daily'&&(decision.kind==='personal'?s.focus.domain!=='游戏':decision.kind==='games'?s.focus.domain==='游戏':false))
 const focus=next?.kind==='daily'?next.focus:undefined
 const go=()=>decision.kind==='personal'?onToday(focus?.domain||'全部','daily'):decision.kind==='games'?onGame('required','daily',focus?.tier):decision.kind==='weekly-personal'?onToday('全部','weekly'):decision.kind==='weekly-games'?onGame('required','weekly'):onGame('free','daily')
 const personal=data.actions.filter(a=>!a.aiCollab&&a.domain!=='游戏'),games=data.actions.filter(a=>!a.aiCollab&&a.domain==='游戏')
 const domains=(['生活','成长','事业','事务'] as const).filter(domain=>!['事务','事业'].includes(domain)||personal.some(a=>a.domain===domain))
 const aiTasks=todayAiActions(data),aiPending=aiTasks.filter(a=>!a.done).length
 const shortcuts:{title:string;icon:OrbitGlyphName;page:OrbitPage}[]=[{title:'经济战略',icon:'economy',page:'economy'},{title:'创作事业',icon:'creator',page:'creative'},{title:'时间星环',icon:'time',page:'time'},{title:'资料库',icon:'library',page:'resources'}]
 return <section className="or-overview" aria-label="今日指挥台">
 <section className="or-panel or-overview-core"><style>{`.or-app .or-overview-core{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto auto;align-content:center;align-items:center;gap:10px;padding:12px}.or-app .or-overview-core .or-overview-dial .or-hud-svg{width:100%;height:auto;aspect-ratio:1;max-height:none;max-width:280px;margin-inline:auto}.or-app .or-overview-core .or-overview-status{gap:6px;align-content:center}.or-app .or-overview-core .or-overview-status h2{font-size:clamp(17px,4.5vw,23px)}.or-app .or-overview-core .or-overview-status strong{font-size:clamp(13px,3.6vw,17px)}.or-app .or-overview-core .or-primary-cta{width:100%;min-height:44px;padding:6px 4px;font-size:12px;white-space:normal}.or-overview-core-actions{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;border-top:1px solid #38566a;padding-top:9px}.or-app .or-overview-core-actions>button{width:100%;max-width:none;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;padding:6px 4px;border-radius:8px}.or-app .or-overview-core-actions .or-archive-cta span{margin-left:0}.or-app .or-overview-core-actions .or-archive-cta svg{width:16px;height:16px;flex:none}@media(max-width:359px){.or-app .or-overview-core{padding:8px;gap:7px}.or-app .or-overview-core .or-overview-status .or-eyebrow{font-size:9px;letter-spacing:.4px}}`}</style><div className="or-overview-dial">{dial}</div><div className="or-overview-status"><div className="or-eyebrow">ORBIT ASCENSION</div><h2 style={{color:info.color}}>{rank==='voyaging'?'航行中':rank+' · '+info.label}</h2><strong>{primary.total?primary.total-primary.done+' 项主轨待办':'暂无主轨任务'}</strong><small>星辉 +{starlight}</small><button className="or-primary-cta" onClick={go}>{decision.kind==='clear'?'自由航行（可选）':decision.kind.startsWith('weekly')?'查看周常':'继续主轨行动'} ›</button>{pending>0&&<small className="or-pending-text">{pending} 项待同步，未计入云端完成度</small>}{chronicleStatus==='error'&&<small role="status">快照同步未确认</small>}</div><div className="or-overview-core-actions"><button type="button" className="or-intelligence-cta" onClick={onDetails}><span aria-hidden="true">◎</span> 详细态势 ›</button><button className="or-archive-cta" onClick={()=>onOpen('chronicle')}><OrbitGlyph name="history"/> 星轨档案 <span>›</span></button></div></section>
 <section className="or-panel or-overview-progress" aria-label="今日星域"><header><h2>主轨星图</h2><small>已确认 · 日常 / 周常</small></header>
 <div className="or-telemetry-wings or-home-rings"><div className="or-telemetry-wing" aria-label="个人与学习进度"><div className="or-telemetry-track-head"><button type="button" className="or-home-personal-link" aria-label="查看今日行动" onClick={()=>onToday('全部','daily')}>个人与学习 ›</button><span>日常</span><span>周常</span></div>
 {domains.map(domain=>{const x=phaseProgress(personal.filter(a=>a.domain===domain),false,now);return <div className="or-telemetry-track" data-domain={domain} key={domain}><button className="or-home-ring-label" onClick={()=>onToday(domain,'daily')}>{domainLabel(domain)}</button>{meter(domainLabel(domain)+' 日常',x.daily,()=>onToday(domain,'daily'))}{meter(domainLabel(domain)+' 周常',x.weekly,()=>onToday(domain,'weekly'))}</div>})}</div>
 <div className="or-telemetry-wing" aria-label="游戏分级进度"><div className="or-telemetry-track-head"><span>游戏星域</span><span>日常</span><span>周常</span></div>
 {[1,2,3].map(t=>{const x=phaseProgress(games.filter(a=>a.tier===t),false,now);if(t===3&&!x.daily.total&&!x.weekly.total)return null;return <div className="or-telemetry-track" data-tier={t} key={t}><button className="or-home-ring-label" title={tierFullLabel(t)+' · '+tierDescriptions[t]} onClick={()=>onGame('required','daily',t)}>{t===3?'γ 专项':tierLabels[t]}</button>{meter(tierLabels[t]+(t===1?' 核心日常':t===2?' 次要日常':' 必要日常'),x.daily,()=>onGame('required','daily',t))}{meter(tierLabels[t]+' 周常',x.weekly,()=>onGame('required','weekly',t))}</div>})}</div></div></section>
 <section className="or-panel or-inertia" aria-label="INERTIA 控制台">
   <h2>INERTIA <span>控制台</span></h2>
   <section className="or-overview-shortcuts" aria-label="快捷入口">{shortcuts.map(t=><button key={t.page} onClick={()=>onOpen(t.page)}><OrbitGlyph name={t.icon}/><span>{t.title}</span></button>)}<button className="or-ai-shortcut" onClick={onAiOpen} aria-label={'AI 协作'+(aiPending>0?' · '+aiPending:'')}><OrbitGlyph name="task"/><span>AI 协作</span>{aiPending>0&&<b className="or-shortcut-count" aria-hidden="true">{aiPending}</b>}</button><a href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer"><OrbitGlyph name="plan"/><span>现实日程</span></a></section>
   {launcher}
 </section>
 <section className="or-panel or-overview-free" aria-label="自由航行概览"><header><h2>自由航行概览</h2><small>自主选择 · 日常 / 周常</small></header><div className="or-home-free-rings">{[{label:'个人可选',x:phaseProgress(personal,true,now),go:(k:'daily'|'weekly')=>onToday('全部',k,true)},{label:'游戏可选',x:phaseProgress(games,true,now),go:(k:'daily'|'weekly')=>onGame('free',k)}].map(({label,x,go})=><div className="or-home-free-row" key={label}><span>{label}</span>{(['daily','weekly'] as const).map(k=><div key={k}><small>{k==='daily'?'日常':'周常'}</small>{meter(label+' '+(k==='daily'?'日常':'周常'),x[k],()=>go(k))}</div>)}</div>)}</div></section>
 <section className="or-panel or-overview-phases or-overview-deadlines" aria-label="限时周期预警"><header><h2>限时周期预警</h2><button onClick={()=>onGame('limited','limited')}>活动列表 ›</button></header>
 <div className="or-overview-event-summary"><span><b>{stages.limited.ready}</b> 项当前可做</span><span data-urgent={urgent.length>0}><b>{urgent.length}</b> 项临期</span></div>
 {urgent.slice(0,2).map(a=><button className="or-overview-urgent" key={a.id} onClick={()=>onDeadline(a)}><span>临期</span><strong>{a.title}</strong><small>{a.deadlineMs===undefined?'日期待定':a.deadlineDateOnly?new Date(a.deadlineMs+9*3600000).toISOString().slice(5,10)+' 全天':remainingLabel(a.deadlineMs-now)}</small><span aria-hidden="true">›</span></button>)}
 {!urgent.length&&<p className="or-muted or-overview-no-alert">未来七日暂无临期活动</p>}
 {urgent.length>2&&<button type="button" className="or-overview-more-alerts" onClick={onDetails}>还有 {urgent.length-2} 项临期 · 查看完整预警 ›</button>}
 </section>

 <div className="or-overview-ai" id="or-quick-ai" tabIndex={-1}>{aiTasks.length?ai:<section className="or-panel or-muted">今日暂无 AI 协作安排。</section>}</div>
 </section>
}
