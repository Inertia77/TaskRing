import {useQuery} from '@tanstack/react-query'
import {dateAgo,percent} from './chronicleModel'
import {queryClient} from '../../app/queryClient'
import {ascensionProgress} from './ascensionModel'
import {loadChronicle} from './chronicleRepository'
import {countingUnits} from './dailyBundleModel'
import {ReportCell} from './ReportCell'
import {domainLabel} from './domainLabel'
import {Fragment,useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import type {Action,Domain,OrbitData} from './orbitData'
import {gameProgress,processedStats,limitedDisplayState,isExpiredLimited,dueSoonActions} from './orbitStats'
import {inDashboard,phaseProgress} from './dashboardPhaseModel'
import {isSettled} from './limitedOutcome'
import {tierLabels,tierDescriptions,tierFullLabel} from './gameConfigModel'
import type {DeckPeriod} from './deckPrefs'
import type {PersonalPeriod} from './personalOpsModel'
import {TaskDetails} from './TaskDetails'
import {actionLinks} from './taskDetailsModel'
import {GuardedCheck} from './GuardedCheck'
export const tiers=[1,2,3,4].map(id=>({id,label:tierLabels[id]}))
export function dashboardTiers(data:OrbitData,now?:number){
 return tiers.map(t=>{const games=data.games.filter(g=>g.play_tier===t.id),actions=data.actions.filter(a=>a.domain==='游戏'&&a.tier===t.id),stats=gameProgress(actions,now);return {...t,games:games.length,stats,optional:(()=>{const n=processedStats(actions.filter(a=>a.period!=='limited'&&a.optional));return n.total-n.done})()}})
}
const progress=(r:{done:number;total:number})=>r.total?r.done+'/'+r.total:'—'
type Phase='required'|'free'
export type AnalysisView='structure'|'trend'|'events'
type Props={analysisView?:AnalysisView;onAnalysisView?:(view:AnalysisView)=>void;historyUid?:string;historyOnline?:boolean;onChronicle?:()=>void;aiOnly?:boolean;radar?:ReactNode;onOpenAi?:()=>void;data:OrbitData;now:number;onToday:(domain:Domain|'全部',period?:PersonalPeriod,optionalOnly?:boolean)=>void;onPhaseGame:(phase:Phase|'limited',period:DeckPeriod,tier?:number,game?:string)=>void;onGame:(tier:number,period:DeckPeriod)=>void;canAiAct?:(a:Action)=>boolean;onAiToggle?:(a:Action,value:boolean,element:HTMLInputElement)=>void}
const domains=['生活','成长','事业','事务'] as const
const shortNames:Record<string,string>={hsr:'崩铁',endfield:'终末地',azur_promilia:'蓝色星原'}

const sigils:Record<string,string>={zzz:'ZZZ',wuwa:'WW',onmyoji:'ONM',hsr:'HSR',nte:'NTE',endfield:'EF',azur_promilia:'AP'}
function AiActionIcon({kind}:{kind:'copy'|'chat'|'archive'|'link'}){return <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind==='copy'?<><rect x="8" y="7" width="12" height="14" rx="2"/><path d="M16 3H6a2 2 0 0 0-2 2v12"/></>:kind==='chat'?<path d="M20 11a8 8 0 0 1-8 8H5l1.4-4A8 8 0 1 1 20 11ZM8 11h.1M12 11h.1M16 11h.1"/>:kind==='archive'?<><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/></>:<path d="M14 4h6v6M20 4l-9 9M10 4H5v15h15v-5"/>}</svg>}
function AiPromptCopy({prompt}:{prompt:string}){
 const [status,setStatus]=useState<'idle'|'copied'|'failed'>('idle')
 useEffect(()=>{if(status!=='copied')return;const timer=window.setTimeout(()=>setStatus('idle'),1800);return()=>window.clearTimeout(timer)},[status])
 const copy=async()=>{try{await navigator.clipboard.writeText(prompt);setStatus('copied')}catch{setStatus('failed')}}
 return <><button type="button" onClick={()=>void copy()} aria-label="复制完整 Prompt" title="复制完整 Prompt" className="or-ai-action or-ai-review-copy"><AiActionIcon kind="copy"/><span aria-hidden="true">{status==='copied'?'已复制':'复制'}</span></button><span role="status" aria-live="polite" style={{position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)'}}>{status==='copied'?'已复制完整 Prompt':status==='failed'?'复制失败，请手动复制':''}</span>{status==='failed'&&<details open style={{flexBasis:'100%',fontSize:12,color:'#a3b4c6'}}><summary>复制失败，展开手动复制</summary><textarea aria-label="完整 Prompt" readOnly value={prompt} rows={5} className="or-field" onFocus={e=>e.currentTarget.select()}/></details>}</>
}
export function todayAiActions(data:OrbitData){
 const weekday=new Date(data.date+'T00:00:00Z').getUTCDay()
 const aiIds=new Set((data.workspace?.configuration.tasks||[]).filter(t=>t.enabled!==false&&'ai_enabled' in t&&t.ai_enabled===true&&(!t.days?.length||t.days.includes(weekday))).map(t=>t.id))
 return data.actions.filter(a=>data.workspace?!!a.definitionId&&aiIds.has(a.definitionId):a.aiCollab===true).sort((a,b)=>Number(a.done)-Number(b.done)||Number(a.optional)-Number(b.optional))
}

// Read-only statistical projection; use the same daily bundle and phase rules as the command view.
function AnalysisReport({data,now,onToday,onPhaseGame,historyUid,historyOnline,onChronicle,analysisView,onAnalysisView,radar}:Pick<Props,'data'|'now'|'onToday'|'onPhaseGame'|'historyUid'|'historyOnline'|'onChronicle'|'analysisView'|'onAnalysisView'|'radar'>){
 const [localView,setLocalView]=useState<AnalysisView>('structure')
 const view=analysisView??localView
 const chooseView=(v:AnalysisView)=>{setLocalView(v);onAnalysisView?.(v)}
 const [dimension,setDimension]=useState<'domain'|'game'>('domain')
 const [sort,setSort]=useState<'remaining'|'rate'|'name'>('remaining')
 const [loadIndex,setLoadIndex]=useState(0)
 const [eventScale,setEventScale]=useState<'count'|'share'>('count')
 const [expanded,setExpanded]=useState<string|null>(null)
 const [range,setRange]=useState(7)
 const history=useQuery({queryKey:['orbit-chronicle',historyUid,dateAgo(data.date,range-1),data.date],queryFn:()=>loadChronicle(historyUid!,dateAgo(data.date,range-1),data.date),enabled:view==='trend'&&!!historyUid&&!!historyOnline,retry:false},queryClient)
 const regular=countingUnits(data.actions.filter(a=>inDashboard(a)&&a.period!=='limited'))
 const personal=regular.filter(a=>a.domain!=='游戏'),game=regular.filter(a=>a.domain==='游戏')
 const metric=(items:Action[],optional:boolean,weekly:boolean)=>{
  const rows=items.filter(a=>a.optional===optional&&(weekly?a.period==='weekly':a.period==='daily'||a.period==='sequence'))
  const done=rows.filter(a=>a.done&&!a.skipped).length,skip=optional?rows.filter(a=>a.skipped&&!a.done).length:0
  return {total:rows.length,done,skip,left:rows.length-done-skip}
 }
 const columns=[{label:'主轨日常',optional:false,weekly:false,tone:'#74c6b5'},{label:'主轨周常',optional:false,weekly:true,tone:'#74c6b5'},{label:'自由日常',optional:true,weekly:false,tone:'#b4a0e0'},{label:'自由周常',optional:true,weekly:true,tone:'#b4a0e0'}]
 const measure=(items:Action[])=>columns.map(x=>metric(items,x.optional,x.weekly))
 const remaining=(m:ReturnType<typeof metric>[])=>m.reduce((s,r)=>s+r.left,0)
 const groupRate=(m:ReturnType<typeof metric>)=>m.total?(m.done+m.skip)/m.total:1
 const groups=dimension==='domain'?[...domains.map(d=>({key:d,label:domainLabel(d),items:personal.filter(a=>a.domain===d),open:(optional:boolean,weekly:boolean)=>onToday(d,weekly?'weekly':'daily',optional)})),...[1,2,3,4].map(t=>({key:'tier-'+t,label:t===3?'γ 自由 / 专项':tierLabels[t],items:game.filter(a=>a.tier===t),open:(optional:boolean,weekly:boolean)=>onPhaseGame(optional?'free':'required',weekly?'weekly':'daily',t)}))]:data.games.filter(g=>g.play_tier>=1&&g.play_tier<=4).map(g=>({key:g.game_key,label:shortNames[g.game_key]||g.game_name,items:game.filter(a=>a.game===g.game_key),open:(optional:boolean,weekly:boolean)=>onPhaseGame(optional?'free':'required',weekly?'weekly':'daily',g.play_tier,g.game_key)}))
 const rows=groups.map(g=>({...g,metrics:measure(g.items)})).filter(g=>g.items.length).sort((a,b)=>sort==='remaining'?b.metrics[loadIndex].left-a.metrics[loadIndex].left:sort==='rate'?groupRate(a.metrics[loadIndex])-groupRate(b.metrics[loadIndex]):a.label.localeCompare(b.label,'zh-CN'))
 const all=measure(regular),selected=measure(dimension==='game'?game:regular)
 const loads=rows.filter(r=>r.metrics[loadIndex].left>0).slice().sort((a,b)=>b.metrics[loadIndex].left-a.metrics[loadIndex].left)
 const loadTotal=selected[loadIndex].left,loadMax=Math.max(1,...loads.map(r=>r.metrics[loadIndex].left)),topThree=loads.slice(0,3).reduce((s,r)=>s+r.metrics[loadIndex].left,0)
 const limited=data.actions.filter(a=>inDashboard(a)&&a.domain==='游戏'&&a.period==='limited'&&!isExpiredLimited(a,now))
 const states=[{key:'ready',label:'可执行',tone:'#d2ad68'},{key:'upcoming',label:'未开放',tone:'#688baa'},{key:'verify',label:'待核验',tone:'#ac91c9'},{key:'done',label:'已完成',tone:'#69b7a5'},{key:'skipped',label:'不做',tone:'#58677a'}]
 const distribution=(items:Action[])=>states.map(s=>({...s,n:items.filter(a=>limitedDisplayState(a,now)===s.key).length}))
 const buckets=distribution(limited)
 const events=data.games.map(g=>({g,items:limited.filter(a=>a.game===g.game_key)})).filter(r=>r.items.length).map(r=>({...r,buckets:distribution(r.items),risk:dueSoonActions(r.items,now).length})).sort((a,b)=>b.risk-a.risk||b.buckets[0].n-a.buckets[0].n)
 const maxEvents=Math.max(1,...events.map(r=>r.items.length))
 const today=ascensionProgress(data)
 const dateRows=Array.from({length:range},(_,i)=>{const date=dateAgo(data.date,range-i-1);const h=history.data?.find(r=>r.date===date);return {date,primary:date===data.date?percent(today.primary):h?percent(h.snapshot.primary):null,free:date===data.date?percent(today.free):h?percent(h.snapshot.free):null,recorded:date===data.date||!!h}})
 const observed=dateRows.filter(r=>r.recorded&&r.date!==data.date).length
 const average=(key:'primary'|'free')=>{const vals=dateRows.slice(0,-1).flatMap(r=>r[key]===null?[]:[r[key]]);return {n:vals.length,value:vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length)+'%':'—'}}
 const x=(i:number)=>46+i*530/Math.max(1,range-1)
 const y=(v:number)=>182-v*1.56
 const meter=(m:ReturnType<typeof metric>)=><span className="or-analysis-meter" aria-hidden="true"><i style={{width:(m.total?m.done/m.total*100:0)+'%'}}/><i className="or-analysis-skip" style={{width:(m.total?m.skip/m.total*100:0)+'%'}}/></span>
 const bar=(items:ReturnType<typeof distribution>,max?:number)=><div className="or-analysis-bar" role="img" aria-label={items.map(b=>b.label+' '+b.n).join('，')}>{items.filter(b=>b.n).map(b=><span key={b.key} style={{flex:max?'0 0 '+(b.n/max*100)+'%':b.n,background:b.tone}}/>)}</div>
 return <section className="or-analysis-report" aria-label="详细态势统计分析">
 <style>{`
 .or-analysis-report{--ar-line:#2b4053;--ar-muted:#a4b7c9;--ar-panel:#101e2e;container:analysis-report / inline-size;min-width:0;color:#e1ebf4;background:linear-gradient(145deg,#14283a 0%,#0d1928 36%,#0d1928 100%);border:1px solid #3b5368;border-radius:12px;padding:18px;font-variant-numeric:tabular-nums;box-shadow:0 8px 28px #0003}
 .or-analysis-report *{box-sizing:border-box;min-width:0}
 .or-analysis-report h2,.or-analysis-report h3,.or-analysis-report p{margin:0}
 .or-analysis-report h2{font-size:22px;line-height:1.3;font-weight:750;letter-spacing:.015em}
 .or-analysis-report h3{font-size:14px;font-weight:700;color:#d8e6f0;line-height:1.45}
 .or-analysis-report small{font-size:12px;line-height:1.4;color:var(--ar-muted)}
 .or-analysis-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 0 14px}
 .or-analysis-head small{display:block;font-size:10px;letter-spacing:.10em;color:#98afc2}
 .or-analysis-head>small{white-space:nowrap;letter-spacing:0}
 .or-analysis-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:4px;gap:4px;border:1px solid #30475a;background:#0a1521;border-radius:9px;margin:0 0 18px}
 .or-analysis-tabs button{border:1px solid transparent;border-radius:5px;background:transparent;color:#b3c5d4;padding:9px 4px;font-size:13px;font-weight:600;min-height:40px;white-space:nowrap}
 .or-analysis-tabs button[aria-pressed=true]{color:#e1f6ef;border-color:#4d857f;background:#214044;box-shadow:inset 0 1px #85cbb62b}
 .or-analysis-view{min-width:0}
 .or-analysis-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:22px}
 .or-analysis-kpi{position:relative;min-height:104px;padding:12px 10px 10px;background:linear-gradient(150deg,#172b3b,#101e2e);border:1px solid #30475a;border-top:2px solid var(--analysis-tone);border-radius:7px;display:grid;align-content:start;gap:7px}
 .or-analysis-kpi[data-selected=true]{background:linear-gradient(150deg,#203a43,#142635);border-color:color-mix(in srgb,var(--analysis-tone) 65%,#263e4e)}
 .or-analysis-kpi .or-analysis-kpi-label{color:var(--analysis-tone);font-weight:650;white-space:nowrap}
 .or-analysis-kpi-value{display:flex;align-items:baseline;gap:3px;line-height:1}
 .or-analysis-kpi-value>b{font-size:clamp(23px,4cqi,34px);font-weight:750;letter-spacing:-.035em;color:#f0f6fb}
 .or-analysis-kpi-value>span{color:#9db1c3;font-size:14px}
 .or-analysis-kpi-foot{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:3px 6px}
 .or-analysis-kpi-foot strong{color:#e4edf5;font-size:13px;font-weight:700}
 .or-analysis-structure-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
 .or-analysis-tools{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:10px 0 12px}
 .or-analysis-tools button,.or-analysis-tools select{min-height:38px;padding:6px 9px;border:1px solid #3b5369;border-radius:6px;background:#112235;color:#d7e3ee;font-size:12px;line-height:1.3}
 .or-analysis-tools button[aria-pressed=true]{border-color:#75b9b0;background:#24494b;color:#e0fff4}
 .or-analysis-filters select{flex:1 1 auto;min-width:0;max-width:100%}
 .or-analysis-table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;font-size:13px;text-align:center;overflow:hidden;border:1px solid var(--ar-line);border-radius:7px;background:#0c1826}
 .or-analysis-table .or-analysis-name-col{width:30%}
 .or-analysis-table th,.or-analysis-table td{padding:9px 5px;border-bottom:1px solid #25394b;vertical-align:middle}
 .or-analysis-table thead th{font-size:11px;font-weight:650;color:#b9c9d7;background:#16283a}
 .or-analysis-table thead .or-analysis-phase-heading[data-phase=required]{color:#94d8c9;background:#16383c}
 .or-analysis-table thead .or-analysis-phase-heading[data-phase=free]{color:#ccbbf4;background:#2a2840}
 .or-analysis-table thead th[data-selected=true]{box-shadow:inset 0 -2px #8fcbbd;color:#e3f4f1}
 .or-analysis-table th:first-child{text-align:left}
 .or-analysis-table tbody th{padding-left:9px;background:#101e2d}
 .or-analysis-table tbody td:nth-child(4),.or-analysis-table thead tr:last-child th:nth-child(3){border-left:1px solid #3b425a}
 .or-analysis-table tbody td[data-selected=true]{background:#18303980}
 .or-analysis-table tbody td[data-status=clear] strong{color:var(--analysis-tone)}
 .or-analysis-table tbody td[data-status=pending] strong{color:#d4b080}
 .or-analysis-table tbody td[data-status=empty]{color:#62798d}
 .or-analysis-table tbody tr:last-child>*{border-bottom:0}
 .or-analysis-table button{border:0;background:transparent;color:inherit;padding:0;font:inherit;min-height:40px;cursor:pointer;width:100%}
 .or-analysis-table td button{display:grid;align-content:center;gap:4px;text-align:center;padding:2px 1px}
 .or-analysis-table td button small{font-size:10px}
 .or-analysis-cell-value{display:flex;align-items:baseline;justify-content:center;gap:1px;white-space:nowrap;line-height:1.2}
 .or-analysis-cell-value strong{font-size:16px;color:#e7eef5;font-weight:700}
 .or-analysis-cell-value small{font-size:12px!important;color:#98adbf}
 .or-analysis-row-name{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 3px;text-align:left;font-weight:650!important;overflow-wrap:anywhere}
 .or-analysis-row-name small{grid-column:1/-1;font-weight:400;font-size:11px}
 .or-analysis-row-chevron{font-size:11px;color:#89a7be}
 .or-analysis-empty{color:#526779}
 .or-analysis-meter{display:flex;width:100%;height:6px;background:#273b4d;overflow:hidden;border-radius:3px;margin:0}
 .or-analysis-meter>i{display:block;flex-shrink:0;background:var(--analysis-tone,#77bfaf)}
 .or-analysis-meter>.or-analysis-skip{background:#71849a}
 .or-analysis-total{color:#e0ecf3;font-weight:700;background:#192d3e}
 .or-analysis-total th{background:#192d3e!important}
 .or-analysis-key{display:flex;flex-wrap:wrap;gap:5px 12px;margin-top:9px}
 .or-analysis-key>span{display:flex;align-items:center;gap:5px;font-size:11px;color:var(--ar-muted)}
 .or-analysis-key i{width:8px;height:8px;border-radius:2px;flex:none}
 .or-analysis-block{border-top:1px solid var(--ar-line);padding-top:14px;margin-top:4px}
 .or-analysis-load-panel{border:1px solid var(--ar-line);background:#101e2d;border-radius:8px;padding:12px;margin:0}
 .or-analysis-load-total{display:flex;align-items:baseline;gap:6px;padding:10px 0 0}
 .or-analysis-load-total b{font-size:29px;line-height:1;color:#e8f4f6}
 .or-analysis-load{display:grid;grid-template-columns:minmax(64px,32%) minmax(0,1fr) 30px;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #263a4a;font-size:12px}
 .or-analysis-load:last-child{border-bottom:0}
 .or-analysis-load .or-analysis-meter{height:9px}
 .or-analysis-load b{text-align:right}
 .or-analysis-averages{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0;margin:0 0 12px}
 .or-analysis-averages>div{display:grid;gap:6px;border:1px solid var(--ar-line);background:#101e2d;border-radius:7px;padding:13px}
 .or-analysis-averages b{font-size:28px;font-weight:750}
 .or-analysis-trend{width:100%;height:auto;display:block;background:#0c1826;border:1px solid var(--ar-line);border-radius:8px;max-height:none}
 .or-analysis-event-summary{background:#101e2d;border:1px solid var(--ar-line);border-radius:8px;padding:12px;margin:10px 0 12px}
 .or-analysis-bar{display:flex;height:14px;background:#273b4d;overflow:hidden;margin:0 0 12px;border-radius:3px}
 .or-analysis-legend{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px 14px}
 .or-analysis-legend>div{display:flex;align-items:center;gap:5px;font-size:12px;color:#c2d2df}
 .or-analysis-legend i{width:8px;height:8px;flex:none;border-radius:2px}
 .or-analysis-legend b{margin-left:auto;font-size:15px;color:#e5eef5}
 .or-analysis-event-row{display:grid;grid-template-columns:minmax(64px,26%) minmax(0,1fr) minmax(48px,12%) 35px;gap:9px;align-items:center;border-bottom:1px solid #263a4a;padding:5px 0;font-size:13px;min-height:42px}
 .or-analysis-event-head{min-height:28px;padding:4px 0;border-bottom:1px solid #3b5368}
 .or-analysis-event-row button{border:0;background:none;color:#e0eaf2;text-align:left;font-size:13px;font-weight:600;padding:7px 0;min-height:38px;overflow-wrap:anywhere}
 .or-analysis-event-row b{text-align:right}
 .or-analysis-event-row .or-analysis-bar{margin:0;height:12px}
 .or-analysis-risk-count{border-radius:4px;padding:3px 5px;text-align:center!important}
 .or-analysis-event-row[data-risk=true] .or-analysis-risk-count{background:#6f4c272e}
 .or-analysis-note{margin-top:8px!important;font-size:11px;line-height:1.6;color:var(--ar-muted)}
 .or-analysis-link{padding:8px 0;border:0;background:transparent;color:#a7d5de;font-size:12px;text-align:left;text-decoration:underline;text-underline-offset:3px}
 .or-analysis-drill{display:grid;gap:6px;text-align:left;padding:9px;background:#132638;border-radius:5px}
 .or-analysis-drill>div{display:flex;justify-content:space-between;gap:8px;color:#c7d6e3;font-size:12px}
 .or-analysis-drill>div small{white-space:nowrap}
 .or-analysis-legacy{grid-column:1/-1;border:1px solid #30475a;background:#0f1d2b;border-radius:8px;padding:4px 10px}
 .or-analysis-legacy>summary{cursor:pointer;color:#afc6d6;font-size:12px;padding:8px 4px}
 .or-analysis-legacy[open]>summary{margin-bottom:8px}
 .or-analysis-legacy[open]>.or-telemetry-panel{margin:0 0 8px;width:100%}
 .or-analysis-report .or-deadline-radar{margin:16px 0 0!important;width:100%;max-width:100%;box-shadow:none}
 .or-analysis-report button:focus-visible,.or-analysis-report select:focus-visible{outline:2px solid #8dd7cf;outline-offset:2px}
 .or-app .or-main.or-command-center[data-orbit-expanded=true]:has(.or-hud-dial){display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto;grid-auto-rows:auto;align-items:start;align-content:start;gap:12px;max-width:1560px}
 .or-app .or-command-center[data-orbit-expanded=true]>.or-command-hero{grid-column:1;grid-row:1;contain:none;align-self:start;min-width:0}
 .or-app .or-command-center[data-orbit-expanded=true]>.or-dashboard-stack{display:grid;grid-column:1;grid-row:2;min-width:0;gap:10px}
 .or-app .or-command-center[data-orbit-expanded=true] .or-telemetry-dashboard{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:none;grid-auto-rows:auto;gap:10px;align-items:start;container-type:normal}
 .or-app .or-command-center[data-orbit-expanded=true] .or-telemetry-dashboard>.or-analysis-report,.or-app .or-command-center[data-orbit-expanded=true] .or-telemetry-dashboard>.or-analysis-legacy,.or-app .or-command-center[data-orbit-expanded=true] .or-telemetry-dashboard>.or-telemetry-panel[data-dashboard-ai=true]{grid-column:1;grid-row:auto;align-self:start;width:100%}
 @media(min-width:1100px){.or-app .or-main.or-command-center[data-orbit-expanded=true]:has(.or-hud-dial){grid-template-columns:minmax(300px,31fr) minmax(0,69fr);gap:14px;padding-inline:16px}.or-app .or-command-center[data-orbit-expanded=true]>.or-dashboard-stack{grid-column:2;grid-row:1}.or-app .or-command-center[data-orbit-expanded=true] .or-hud-console-expanded .or-hud-dial .or-hud-svg{max-width:380px;max-height:380px}}
 @media(min-width:650px) and (max-width:1099px){.or-app .or-command-center[data-orbit-expanded=true]>.or-command-hero{grid-template-columns:minmax(220px,36%) minmax(0,1fr);grid-template-rows:auto auto;gap:8px;align-items:start}.or-app .or-command-center[data-orbit-expanded=true] .or-command-hero-head{grid-column:1/-1}.or-app .or-command-center[data-orbit-expanded=true] .or-hud-console-expanded{grid-column:1;grid-row:2}.or-app .or-command-center[data-orbit-expanded=true] .or-command-intel-panel{grid-column:2;grid-row:2}}
 @container analysis-report (min-width:850px){.or-analysis-structure-grid{grid-template-columns:minmax(0,2fr) minmax(0,1fr)}.or-analysis-load-panel{margin-top:0}.or-analysis-table .or-analysis-name-col{width:28%}}
 @container analysis-report (max-width:520px){.or-analysis-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.or-analysis-kpi{min-height:94px;padding:9px}.or-analysis-kpi-value>b{font-size:26px}.or-analysis-table .or-analysis-name-col{width:32%}.or-analysis-table th,.or-analysis-table td{padding:7px 3px}.or-analysis-table tbody th{padding-left:6px}.or-analysis-table{font-size:12px}.or-analysis-cell-value strong{font-size:15px}.or-analysis-cell-value small{font-size:10px!important}.or-analysis-legend{grid-template-columns:1fr 1fr}.or-analysis-event-row{gap:5px;grid-template-columns:minmax(60px,27%) minmax(0,1fr) 48px 29px}.or-analysis-event-row button{font-size:12px}.or-analysis-report small{font-size:11px}.or-analysis-tabs button{font-size:12px}.or-analysis-averages>div{padding:10px}.or-analysis-averages b{font-size:24px}}
 @media(max-width:649px){.or-app .or-command-center[data-orbit-expanded=true]>.or-command-hero{grid-row:2}.or-app .or-command-center[data-orbit-expanded=true]>.or-dashboard-stack{grid-row:1}.or-app .or-command-center[data-orbit-expanded=true] .or-hud-console-expanded{width:100%;min-width:0;grid-template-columns:minmax(0,1fr)}.or-app .or-command-center[data-orbit-expanded=true] .or-hud-console-expanded .or-hud-dial{width:100%;justify-items:center}.or-analysis-report{padding:12px}.or-analysis-report h2{font-size:19px}.or-analysis-head{gap:6px}.or-app .or-command-center[data-orbit-expanded=true] .or-hud-console-expanded .or-hud-dial .or-hud-svg{display:block;width:min(100%,420px);height:auto;aspect-ratio:1;max-width:100%;max-height:none;margin-inline:auto}.or-app .or-command-center[data-orbit-expanded=true] .or-command-hero-head{display:flex;justify-content:space-between;min-height:44px}}
 `}</style>
 <header className="or-analysis-head"><div><small>OPERATIONS ANALYTICS / LIVE</small><h2>任务分析工作台</h2></div><small>{data.date} · JST</small></header>
 <div className="or-analysis-tabs" role="group" aria-label="分析视图">{([{key:'structure',label:'结构与负载'},{key:'trend',label:'历史趋势'},{key:'events',label:'游戏时域'}] as const).map(t=><button key={t.key} aria-pressed={view===t.key} onClick={()=>chooseView(t.key)}>{t.label}</button>)}</div>
 {view==='structure'&&<div className="or-analysis-view"><div className="or-analysis-kpis">{columns.map((x,i)=>{const m=all[i];return <button type="button" key={x.label} aria-pressed={loadIndex===i} onClick={()=>{setExpanded(null);setLoadIndex(i);setSort('remaining')}} className="or-analysis-kpi"  data-phase={x.optional?'free':'required'} data-selected={loadIndex===i||undefined} style={{'--analysis-tone':x.tone} as CSSProperties}><small className="or-analysis-kpi-label">{x.label}</small><div className="or-analysis-kpi-value"><b>{m.total?m.done:'—'}</b>{m.total>0&&<span>/ {m.total}</span>}</div>{meter(m)}<div className="or-analysis-kpi-foot"><small>剩余 <strong>{m.left}</strong></small>{m.skip>0&&<small>不做 {m.skip}</small>}</div></button>})}</div>
 <div className="or-analysis-structure-grid"><section className="or-analysis-matrix" aria-label="任务结构矩阵"><h3>01 / 任务结构矩阵</h3>
 <div className="or-analysis-tools or-analysis-filters" role="group" aria-label="统计维度"><button aria-pressed={dimension==='domain'} onClick={()=>{setDimension('domain');setExpanded(null)}}>按领域</button><button aria-pressed={dimension==='game'} onClick={()=>{setDimension('game');setExpanded(null)}}>按游戏</button><select aria-label="排序统计范围" value={loadIndex} onChange={e=>setLoadIndex(Number(e.target.value))}>{columns.map((c,i)=><option key={c.label} value={i}>{c.label}</option>)}</select><select aria-label="统计排序" value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="remaining">剩余量 ↓</option><option value="rate">处理率 ↑</option><option value="name">名称</option></select></div>
 <table className="or-analysis-table"><colgroup><col className="or-analysis-name-col"/><col/><col/><col/><col/></colgroup><thead><tr><th scope="col" rowSpan={2}>分区</th><th scope="colgroup" colSpan={2} className="or-analysis-phase-heading" data-phase="required">主轨</th><th scope="colgroup" colSpan={2} className="or-analysis-phase-heading" data-phase="free">自由</th></tr><tr>{columns.map((c,i)=><th scope="col" key={c.label} data-selected={loadIndex===i||undefined}>{c.weekly?'周常':'日常'}</th>)}</tr></thead><tbody>{rows.map(r=><Fragment key={r.key}><tr><th scope="row"><button className="or-analysis-row-name" aria-expanded={expanded===r.key} onClick={()=>setExpanded(expanded===r.key?null:r.key)}><span>{r.label}</span><span className="or-analysis-row-chevron" aria-hidden="true">{expanded===r.key?'▴':'▾'}</span><small>剩余 {r.metrics[loadIndex].left}</small></button></th>{r.metrics.map((m,i)=><td key={columns[i].label} data-selected={loadIndex===i||undefined} data-status={m.total?(m.left===0?'clear':m.done===0?'pending':'partial'):'empty'} style={{'--analysis-tone':columns[i].tone} as CSSProperties}>{m.total?<button onClick={()=>r.open(columns[i].optional,columns[i].weekly)} aria-label={r.label+' '+columns[i].label+' 实际完成 '+m.done+'/'+m.total+(m.skip?' 不做 '+m.skip:'')}><span className="or-analysis-cell-value"><strong>{m.done}</strong><small>/{m.total}</small></span>{meter(m)}{m.skip>0&&<small>不做 {m.skip}</small>}</button>:<span className="or-analysis-empty">—</span>}</td>)}</tr>{expanded===r.key&&<tr><td colSpan={5}><div className="or-analysis-drill">{r.items.filter(a=>!(a.optional?isSettled(a):a.done)).map(a=><div key={a.id}><span>{a.id.startsWith('daily-bundle:')?(data.games.find(g=>g.game_key===a.game)?.game_name||a.game)+' · 日常':a.title}</span><small>{a.optional?'自由':'主轨'} · {a.period==='weekly'?'周':'日'}</small></div>)}{remaining(r.metrics)===0&&<small>当前范围已全部处理</small>}</div></td></tr>}</Fragment>)}<tr className="or-analysis-total"><th scope="row">合计</th>{selected.map((m,i)=><td key={columns[i].label}>{m.total?m.done+'/'+m.total:'—'}{m.skip>0&&<small style={{display:'block'}}>不做 {m.skip}</small>}</td>)}</tr></tbody></table>
 <div className="or-analysis-key"><span><i style={{background:'#74c6b5'}}/>主轨完成</span><span><i style={{background:'#b4a0e0'}}/>自由完成</span><span><i style={{background:'#71849a'}}/>不做</span><span><i style={{background:'#273b4d'}}/>剩余</span></div><p className="or-analysis-note">完成与不做独立统计，排序不跨周期混算。</p></section>
 <section className="or-analysis-block or-analysis-load-panel" aria-label="剩余负载集中度"><h3>02 / 剩余负载 · {columns[loadIndex].label}</h3><div className="or-analysis-load-total"><b>{loadTotal}</b><small>项剩余</small></div><p className="or-analysis-note">{loadTotal?'前三分区占 '+Math.round(topThree/loadTotal*100)+'%（'+topThree+'/'+loadTotal+' 项），按任务数量统计，不代表所需时长。':'当前范围无剩余任务。'}</p>{loads.slice(0,5).map(r=><div key={r.key} className="or-analysis-load"><span>{r.label}</span><div className="or-analysis-meter" aria-hidden="true"><i style={{width:r.metrics[loadIndex].left/loadMax*100+'%',background:columns[loadIndex].tone}}/></div><b>{r.metrics[loadIndex].left}</b></div>)}</section></div></div>}
 {view==='trend'&&<section className="or-analysis-view"><h3>01 / 日常完成趋势</h3><div className="or-analysis-tools" role="group" aria-label="趋势时间范围">{[7,30].map(n=><button key={n} aria-pressed={range===n} onClick={()=>setRange(n)}>{n}天</button>)}<small>历史 {observed}/{range-1} 日有记录</small></div><div className="or-analysis-averages">{(['primary','free'] as const).map((k,i)=>{const avg=average(k);return <div key={k}><small style={{color:i?'#b4a0e0':'#74c6b5'}}>{i?'自由':'主轨'}历史日均完成率</small><b>{avg.value}</b><small>有效样本 {avg.n} 日 · 不含今日</small></div>})}</div>
 <svg className="or-analysis-trend" viewBox="0 0 600 216" role="img" aria-label="主轨与自由日常数量完成率趋势，缺失日期留空">
 {[0,25,50,75,100].map(v=><g key={v}><line x1="46" x2="576" y1={y(v)} y2={y(v)} stroke="#354d60" strokeDasharray="3 5"/><text x="38" y={y(v)+4} textAnchor="end" fontSize="12" fill="#b3c6d6">{v}%</text></g>)}<line x1="576" x2="576" y1="26" y2="182" stroke="#71859b" strokeDasharray="3 5"/>
 {dateRows.map((r,i)=><g key={r.date}>{(['primary','free'] as const).map((k,j)=>{const v=r[k],prev=i?dateRows[i-1][k]:null,color=j?'#b4a0e0':'#74c6b5';return v===null?null:<g key={k}>{prev!==null&&<line x1={x(i-1)} y1={y(prev)} x2={x(i)} y2={y(v)} stroke={color} strokeWidth="2.5" strokeDasharray={i===range-1?'5 4':undefined}/>}<circle cx={x(i)} cy={y(v)} r={i===range-1?4.5:3} fill={color}><title>{r.date+' '+(j?'自由':'主轨')+' '+v+'%'}</title></circle></g>})}{(i===0||i===range-1||range===7)&&<text x={x(i)} y="205" textAnchor={i===0?'start':i===range-1?'end':'middle'} fontSize="12" fill="#a1b6c8">{r.date.slice(5)}</text>}</g>)}
 </svg>
 <div className="or-analysis-tools"><small style={{color:'#74c6b5'}}>● 主轨</small><small style={{color:'#b4a0e0'}}>● 自由</small><small>仅日常数量完成率 · 今日实时</small></div>
 <p className="or-analysis-note">{history.isFetching?'正在读取星轨快照。':history.isError?'历史快照读取失败，不补造。':!historyOnline?'历史暂不可读。':observed?'历史采用当日确认快照，缺失日期不连线。':'尚无历史快照，当前仅显示今日。'} {onChronicle&&<button className="or-analysis-link" onClick={onChronicle}>星轨档案 ›</button>}</p></section>}
 {view==='events'&&<section className="or-analysis-view"><h3>01 / 游戏时域分布 · {limited.length} 项</h3><div className="or-analysis-event-summary">{bar(buckets)}<div className="or-analysis-legend">{buckets.map(b=><div key={b.key}><i style={{background:b.tone}}/><span>{b.label}</span><b>{b.n}</b></div>)}</div></div>
 <div className="or-analysis-tools" role="group" aria-label="时域比较方式"><button aria-pressed={eventScale==='count'} onClick={()=>setEventScale('count')}>绝对数量</button><button aria-pressed={eventScale==='share'} onClick={()=>setEventScale('share')}>状态占比</button></div><div className="or-analysis-event-row or-analysis-event-head"><small>游戏</small><small>状态分布</small><small style={{textAlign:'right'}}>可做/总数</small><small style={{textAlign:'right'}}>临期</small></div><div>{events.map(({g,buckets:items,risk})=><div className="or-analysis-event-row" key={g.game_key} data-risk={risk>0||undefined}><button onClick={()=>onPhaseGame('limited','limited',g.play_tier,g.game_key)}>{shortNames[g.game_key]||g.game_name}</button>{bar(items,eventScale==='count'?maxEvents:undefined)}<b>{items[0].n}/{items.reduce((n,b)=>n+b.n,0)}</b><b className="or-analysis-risk-count" style={{color:risk?'#f0be83':'#8b9eaf'}}>{risk}</b></div>)}</div><p className="or-analysis-note">{eventScale==='count'?'按最大游戏库存统一尺度，条长可直接比较数量。':'每个游戏按自身总量归一化，便于比较状态比例。'} 未载入归档不计入。</p>{radar}</section>}
 </section>
}

export function Dashboard({analysisView,onAnalysisView,historyUid,historyOnline,onChronicle,aiOnly=false,radar,data,now,onToday,onPhaseGame,onGame,onOpenAi,canAiAct,onAiToggle}:Props){
 const personal=data.actions.filter(a=>!a.aiCollab&&a.domain!=='游戏'),game=data.actions.filter(a=>!a.aiCollab&&a.domain==='游戏')
 const aiToday=todayAiActions(data)
 const aiDone=aiToday.filter(a=>a.done).length
 const aiPending=aiToday.length-aiDone
 const required=phaseProgress(data.actions,false,now),free=phaseProgress(data.actions,true,now)
 const freePersonal=phaseProgress(personal,true,now),freeGame=phaseProgress(game,true,now)
 const optionalWeeklySkipped=(rows:Action[])=>rows.filter(a=>inDashboard(a)&&a.optional&&a.period==='weekly'&&a.skipped&&!a.done).length
 const group=(t:number)=>game.filter(a=>a.tier===t)
 const [expanded,setExpanded]=useState<Record<string,boolean>>({})
 const toggleGroup=(key:string)=>setExpanded(old=>({...old,[key]:!old[key]}))
 const openRows=(items:Action[],optional=false)=>countingUnits(items).filter(a=>inDashboard(a)&&a.period!=='limited'&&a.optional===optional&&!(optional?isSettled(a):a.done))
 const remaining=(x:ReturnType<typeof phaseProgress>)=>x.daily.total-x.daily.done+x.weekly.total-x.weekly.done
 const rowDetails=(items:Action[],open:(a:Action)=>void,optional=false)=>{const rows=openRows(items,optional);return <div className="or-intel-drill-list">{rows.length?rows.map(a=><button type="button" key={a.id} onClick={()=>open(a)}><span>{a.id.startsWith('daily-bundle:')?(data.games.find(g=>g.game_key===a.game)?.game_name||a.game)+' · '+(a.game==='onmyoji'&&!a.optional&&a.tier===3?'专项日常':'日常'):a.title}</span><small>{a.period==='weekly'?'周常':'日常'} ›</small></button>):<p className="or-muted">当前范围已清空</p>}</div>}
 const [showCompletedAi,setShowCompletedAi]=useState(false)
 const [fleetPhase,setFleetPhase]=useState<Phase>('required')
 const fleet=useRef<HTMLDialogElement>(null)
 const [fleetOpen,setFleetOpen]=useState(false)
 useEffect(()=>{const d=fleet.current;if(!d)return;if(fleetOpen&&!d.open)d.showModal();else if(!fleetOpen&&d.open)d.close()},[fleetOpen])
 const optional=fleetPhase==='free'
 const gameRows=data.games.filter(g=>g.play_tier<=4).map(g=>({g,items:game.filter(a=>a.game===g.game_key),x:phaseProgress(game.filter(a=>a.game===g.game_key),optional,now)})).filter(({x})=>x.daily.total||x.weekly.total).sort((a,b)=>remaining(b.x)-remaining(a.x))
 const openFleet=(phase:Phase)=>{setFleetPhase(phase);setFleetOpen(true)}
 const jump=(phase:Phase,period:DeckPeriod,tier?:number,key?:string)=>{setFleetOpen(false);onPhaseGame(phase,period,tier,key)}
 return <section className={aiOnly?"or-ai-only":"or-command-dashboard or-phase-dashboard or-telemetry-dashboard"}>
 {!aiOnly&&<><AnalysisReport data={data} now={now} onToday={onToday} onPhaseGame={onPhaseGame} historyUid={historyUid} historyOnline={historyOnline} onChronicle={onChronicle} analysisView={analysisView} onAnalysisView={onAnalysisView} radar={radar}/><details className="or-analysis-legacy"><summary>展开原始战线明细 / 游戏星图</summary>
 <section className="or-telemetry-panel" data-phase="required" aria-label="第一阶段 必要任务">
 <header className="or-telemetry-heading"><span className="or-telemetry-index">Ⅰ</span><div><small>PRIMARY ORBIT</small><h2>主轨战线明细</h2></div><span className="or-telemetry-status or-required-summary" title="日常 / 周常独立">{remaining(required)?'待收尾 '+remaining(required)+' 项':'必要任务已清空'}</span></header>
 <div className="or-telemetry-wings">
 <div className="or-telemetry-wing or-telemetry-personal" aria-label="个人日常周常统计">
 <div className="or-telemetry-track-head"><button aria-label="查看今日行动" onClick={()=>onToday('全部','daily')}>个人与学习 ›</button><span>日常</span><span>周常</span></div>
 {domains.filter(domain=>!['事务','事业'].includes(domain)||personal.some(a=>a.domain===domain)).map(domain=>{const items=personal.filter(a=>a.domain===domain),x=phaseProgress(items,false,now),key='domain:'+domain,open=!!expanded[key];return <Fragment key={domain}><div className="or-telemetry-track" data-domain={domain} data-drill-pending={remaining(x)>0}><button className="or-telemetry-label or-intel-drill-toggle" aria-expanded={open} aria-label={domainLabel(domain)+' 明细'} onClick={()=>toggleGroup(key)}><strong>{domainLabel(domain)}</strong><small>{remaining(x)?'待办 '+remaining(x):x.daily.total||x.weekly.total?'已清空':'无任务'} {open?'▴':'▾'}</small></button>{ReportCell(domainLabel(domain)+' 日常',x.daily,()=>onToday(domain,'daily'))}{ReportCell(domainLabel(domain)+' 周常',x.weekly,()=>onToday(domain,'weekly'))}</div>{open&&rowDetails(items,a=>onToday(domain,a.period==='weekly'?'weekly':'daily'))}</Fragment>})}
 </div>
 <div className="or-command-game-table or-telemetry-wing" aria-label="游戏分级统计"><div className="or-command-table-head or-telemetry-track-head"><span>游戏星域</span><span>日常</span><span>周常</span></div>
 {[1,2,3,4].map(t=>{const items=group(t),x=phaseProgress(items,false,now);if(t>=3&&!x.daily.total&&!x.weekly.total)return null;const go=(period:DeckPeriod)=>t===3||t===4?onPhaseGame('required',period,t):onGame(t,period);const key='tier:'+t,open=!!expanded[key];const fleetRows=data.games.filter(g=>g.play_tier===t).map(g=>({g,items:items.filter(a=>a.game===g.game_key)})).filter(({items})=>items.some(a=>a.period!=='limited'&&!a.optional)).sort((a,b)=>remaining(phaseProgress(b.items,false,now))-remaining(phaseProgress(a.items,false,now)));return <Fragment key={t}><div className="or-command-tier or-telemetry-track" data-tier={t} data-drill-pending={remaining(x)>0}><button className="or-command-tier-title or-telemetry-label or-intel-drill-toggle" title={tierFullLabel(t)+' · '+tierDescriptions[t]} aria-label={tierLabels[t]+' 战线明细'} aria-expanded={open} onClick={()=>toggleGroup(key)}><strong>{t===3?'γ 专项':tierLabels[t]}</strong><small>{remaining(x)?'待办 '+remaining(x):x.daily.total||x.weekly.total?'已清空':'无任务'} {open?'▴':'▾'}</small></button>{ReportCell(tierLabels[t]+(t===1?' 核心日常':t===2?' 次要日常':' 必要日常'),x.daily,()=>go('daily'))}{ReportCell(tierLabels[t]+' 周常',x.weekly,()=>go('weekly'))}</div>{open&&<div className="or-intel-drill-list">{fleetRows.map(({g,items})=>{const stats=phaseProgress(items,false,now),gameKey=key+':'+g.game_key,isOpen=!!expanded[gameKey];return <div className="or-intel-game-detail" key={g.game_key}><button type="button" aria-expanded={isOpen} onClick={()=>toggleGroup(gameKey)}><strong>{g.game_name}</strong><small>{remaining(stats)?'待办 '+remaining(stats):'已清空'} {isOpen?'▴':'▾'}</small></button><div className="or-intel-game-periods"><button onClick={()=>onPhaseGame('required','daily',t,g.game_key)}>日常 {progress(stats.daily)} ›</button><button onClick={()=>onPhaseGame('required','weekly',t,g.game_key)}>周常 {progress(stats.weekly)} ›</button></div>{isOpen&&rowDetails(items,a=>onPhaseGame('required',a.period==='weekly'?'weekly':'daily',t,g.game_key))}</div>})}{!fleetRows.length&&<p className="or-muted">此等级暂无游戏任务。</p>}</div>}</Fragment>})}
 </div></div>
 <button className="or-telemetry-fleet-link" onClick={()=>openFleet('required')}><span aria-hidden="true">✧</span><span>按游戏查看必要进度</span><small>游戏星图 ›</small></button>
 </section>
 <section className="or-telemetry-panel" data-phase="free" aria-label="第二阶段 自由任务">
 <header className="or-telemetry-heading"><span className="or-telemetry-index">Ⅱ</span><div><small>OPTIONAL ACTIONS</small><h2>可选行动分析</h2></div><span className="or-telemetry-status or-report-summary">无完成义务<small>已处理 {free.daily.done+free.weekly.done}/{free.daily.total+free.weekly.total} · 余 {remaining(free)}</small></span></header>
 <div className="or-telemetry-free"><div className="or-telemetry-free-tracks"><div className="or-telemetry-track-head"><span>范围 · 已处理/总量</span><span>日常</span><span>周常</span></div>{[{label:'个人可选',x:freePersonal,items:personal,go:(k:PersonalPeriod)=>onToday('全部',k,true)},{label:'游戏可选',x:freeGame,items:game,go:(k:PersonalPeriod)=>onPhaseGame('free',k)}].map(({label,x,items,go})=><div className="or-telemetry-track" key={label}><span className="or-telemetry-label">{label}<small className="or-free-remaining">剩余 {remaining(x)} 项</small></span>{ReportCell(label+' 日常',x.daily,()=>go('daily'))}{ReportCell(label+' 周常',x.weekly,()=>go('weekly'),optionalWeeklySkipped(items))}</div>)}</div></div>
 <button className="or-telemetry-fleet-link" onClick={()=>openFleet('free')}><span aria-hidden="true">✧</span><span>按游戏查看自由任务</span><small>游戏星图 ›</small></button>
 <p className="or-telemetry-note">周常已处理含完成及不做（灰蓝段），不影响今日星环。</p>
 </section>

 <section className="or-telemetry-panel" data-phase="limited" aria-label="第三阶段 限时周期"><header className="or-telemetry-heading"><span className="or-telemetry-index">Ⅲ</span><div><small>GAME EVENT HORIZON</small><h2>游戏时域分布</h2></div><span className="or-telemetry-status">自主选择</span></header><div className="or-event-dashboard-link"><div className="or-event-distribution" role="img" aria-label={'当前可做 '+free.limited.ready+' 项，未就绪 '+free.limited.waiting+' 项'}><span style={{flex:free.limited.ready}}/><span style={{flex:free.limited.waiting}}/></div>{[{n:'当前可做',v:free.limited.ready},{n:'未就绪',v:free.limited.waiting},{n:'全部待处理',v:free.limited.ready+free.limited.waiting}].map(x=><span key={x.n}><small>{x.n}</small><b>{x.v}</b></span>)}</div><button className="or-telemetry-fleet-link" onClick={()=>onPhaseGame('limited','limited')}><span aria-hidden="true">✧</span><span>查看游戏限时 / 周期</span><small>活动列表 ›</small></button><p className="or-telemetry-note">游戏专属 · 按期限自主选择；实际完成获得星辉，不影响主轨。</p></section>
 </details></>}
 {!aiOnly&&!!aiToday.length&&<section className="or-telemetry-panel or-ai-status-only" data-phase="free" data-dashboard-ai="true" aria-label="AI 协作状态"><header className="or-telemetry-heading"><span className="or-telemetry-index">{aiPending?'✦':'✓'}</span><div><small>AI COLLABORATION</small><h2>AI 协作状态</h2></div><span className="or-telemetry-status">{aiDone}/{aiToday.length} 已完成</span></header><button type="button" className="or-telemetry-fleet-link" onClick={onOpenAi}><span aria-hidden="true">✧</span><span>{aiPending?aiPending+' 项待执行':'全部完成'}</span><small>前往指挥台操作 ›</small></button></section>}
 {aiOnly&&!!aiToday.length&&<section className="or-telemetry-panel" data-phase="free" data-dashboard-ai="true" aria-label="今日 AI 协作" data-ai-cleared={!aiPending||undefined} style={!aiPending?{'--phase-tone':'#8190a0',background:'linear-gradient(135deg,#202a364d,#111c2a 65%)'} as CSSProperties:undefined}>
 <header className="or-telemetry-heading"><span className="or-telemetry-index" aria-hidden="true">{aiPending?'✦':'✓'}</span><div><small>AI COLLABORATION</small><h2>今日 AI 协作</h2></div><span className="or-telemetry-status" aria-live="polite">{aiPending?aiPending+' 待执行 · '+aiDone+'/'+aiToday.length+' 已完成':'全部完成 · '+aiDone+'/'+aiToday.length}</span></header>
 <div className="or-task-list">{aiToday.filter(a=>!aiOnly||showCompletedAi||!a.done).map(a=>{
 const toggle=(v:boolean,el:HTMLInputElement)=>onAiToggle?.(a,v,el)
 const check=<GuardedCheck label={a.title+' · AI 协作完成'} checked={a.done} disabled={!onAiToggle||canAiAct?.(a)===false} onChange={toggle}/>
 const allLinks=actionLinks(a),resources=allLinks.filter(l=>l.label.startsWith('对话入口')||l.label.startsWith('归档入口'))
 const otherLinks=allLinks.filter(l=>!resources.includes(l))
 return <article className="or-task-wrap or-ai-row" data-ai-status={a.done?'done':'pending'} key={a.id}>
 <div className={'or-task or-ai-task'+(a.done?' done':'')}>{check}<span className="or-task-copy"><strong title={a.title}>{a.title}</strong><small className="or-task-meta">{a.done?(a.period==='weekly'?'本周已完成':'本次已完成'):'待执行 · '+(a.optional?'可选协作':'必要协作')}</small></span>
 <div className="or-ai-actions" aria-label="AI 协作操作">
 {a.note&&<AiPromptCopy key={a.note} prompt={a.note}/>}
 {resources.map(l=><a className="or-ai-action" key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" title={l.label} aria-label={l.label==='对话入口'?'打开 Chat':l.label==='归档入口'?'查看归档':l.label}><AiActionIcon kind={l.label.startsWith('对话入口')?'chat':'archive'}/><span>{l.label==='对话入口'?'Chat':l.label==='归档入口'?'归档':l.label}</span></a>)}
 {(a.note||otherLinks.length>0)&&<TaskDetails action={{...a,links:otherLinks,url:undefined}} compact/>}
 </div></div></article>
 })}</div>
 {aiOnly&&aiDone>0&&<button className="or-ai-completed-toggle" aria-expanded={showCompletedAi} onClick={()=>setShowCompletedAi(v=>!v)}>{showCompletedAi?'收起已完成':'查看已完成 · '+aiDone+' 项'}</button>}
 <p className="or-telemetry-note">{aiPending?'独立统计 · 确认交付后勾选':'保留 Prompt、对话与归档入口'}</p>
 </section>}
 {!aiOnly&&<dialog ref={fleet} className="or-telemetry-dialog" aria-label="游戏星图明细" onClose={()=>setFleetOpen(false)} onClick={e=>{if(e.target===e.currentTarget)setFleetOpen(false)}}>
 <div className="or-telemetry-sheet"><header><div><small>FLEET / ORBITAL ATLAS</small><h2>游戏星图</h2></div><button aria-label="关闭游戏星图" onClick={()=>setFleetOpen(false)}>关闭 ×</button></header>
 <div className="or-telemetry-switch" role="group" aria-label="游戏星图阶段">{(['required','free'] as const).map(p=><button key={p} aria-pressed={p===fleetPhase} onClick={()=>setFleetPhase(p)}>{p==='required'?'Ⅰ 主轨行动':'Ⅱ 可选行动'}</button>)}</div>
 <div className="or-telemetry-planets">{gameRows.map(({g,x,items})=><article className="or-telemetry-planet" key={g.game_key} data-tier={g.play_tier}><button className="or-telemetry-planet-name" onClick={()=>jump(fleetPhase,x.daily.total?'daily':x.weekly.total?'weekly':'limited',g.play_tier,g.game_key)}><svg viewBox="0 0 76 60" aria-hidden="true"><circle cx="38" cy="30" r="22" fill="currentColor" fillOpacity=".09" stroke="currentColor" strokeOpacity=".75" strokeWidth=".8"/><circle cx="38" cy="30" r="27" fill="none" stroke="currentColor" strokeOpacity=".25" strokeDasharray="1 4"/><ellipse cx="38" cy="30" rx="35" ry="10" transform="rotate(-28 38 30)" fill="none" stroke="currentColor" strokeWidth="1"/><circle cx="63" cy="14" r="2" fill="currentColor"/><text x="38" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">{sigils[g.game_key]||g.game_key.slice(0,3).toUpperCase()}</text></svg><strong>{shortNames[g.game_key]||g.game_name}</strong></button><div className="or-telemetry-planet-meters">{(['daily','weekly'] as const).map(k=><div key={k}><small>{k==='daily'?'日常':'周常'}</small>{ReportCell(g.game_name+' '+(optional?'自由':'必要')+(k==='daily'?'日常':'周常'),x[k],()=>jump(fleetPhase,k,g.play_tier,g.game_key),optional&&k==='weekly'?optionalWeeklySkipped(items):0)}</div>)}</div>{optional&&<div className="or-intel-fleet-remaining"><small>{remaining(x)?'剩余 '+remaining(x)+' 项':'已处理'}</small>{rowDetails(items,a=>jump(fleetPhase,a.period==='weekly'?'weekly':'daily',g.play_tier,g.game_key),true)}</div>}</article>)}</div>
 {!gameRows.length&&<p className="or-muted">此阶段暂无游戏任务。</p>}
 </div></dialog>}
 </section>
}
