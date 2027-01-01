import {supabase} from '../../lib/supabaseClient'
import type {SupabaseClient} from '@supabase/supabase-js'
import {useEffect,useState,type ReactNode} from 'react'
import {tierLabels,tierDescriptions,tierSymbols,tierGreekNames,tierFullLabel,type GamePhase} from './gameConfigModel'
import {DailyBundleCard} from './DailyBundleCard'
import {isSettled} from './limitedOutcome'
import {dailyBundles,bundleComplete,bundleSkipped,bundleChanges,bundleTargets,matchingDailyRows} from './dailyBundleModel'
import {MasonryGrid} from './MasonryGrid'
import {EventDeck} from './EventDeck'
import {GroupWindow} from './GroupWindow'
import {gameProgress,limitedGroup,isExpiredLimited,executionStats,processedStats} from './orbitStats'
import type {Action,OrbitData} from './orbitData'
import type {DeckPeriod} from './deckPrefs'
type Props={focusUid?:string;phase?:GamePhase;onPhase?:(phase:GamePhase)=>void;now?:number;data:OrbitData;confirmed:OrbitData;tier:number;game:string;period:DeckPeriod;search:string;showDone:boolean;onTier:(v:number)=>void;onGame:(v:string)=>void;onPeriod:(v:DeckPeriod)=>void;onSearch:(v:string)=>void;onShowDone:(v:boolean)=>void;onConfig:()=>void;matches:(a:Action)=>boolean;visible:(rows:Action[])=>Action[];canAct:(a:Action)=>boolean;apply:(a:Action[],v:boolean)=>void;onSkipDaily?:(rows:Action[],skip:boolean)=>void;rows:(a:Action[])=>ReactNode}
const periods:Record<DeckPeriod,string>={daily:'日常',weekly:'周常',limited:'限时'}
export function GameOpsPanel(p:Props){
 const embedded=typeof window!=='undefined'&&window.top!==window&&new URLSearchParams(window.location.search).get('desk')==='games'
 return <ResourcePanel {...p} embedded={embedded}/>
}
export function ResourcePanel(p:Props & {embedded:boolean}){
 const embedded=p.embedded
 const uid=p.focusUid
 const db=supabase as unknown as SupabaseClient|null
 const [focus,setFocus]=useState<string[]>([])
 const [notice,setNotice]=useState('')
 const [saving,setSaving]=useState(false)
 useEffect(()=>{
   if(!embedded||!db||!uid)return
   let active=true
   async function refresh(){
     if(!db||!uid)return
     const {data,error}=await db.from('gucc_game_focus').select('game_key').eq('user_id',uid).eq('starred',true)
     if(!active)return
     if(error){setNotice('星标读取失败，请重新打开');return}
     setFocus((data||[]).map(row=>String(row.game_key)))
     setNotice('')
   }
   if(!saving)void refresh()
   const resume=()=>{if(!saving)void refresh()}
   window.addEventListener('focus',resume)
   return ()=>{active=false;window.removeEventListener('focus',resume)}
 },[uid,db,embedded,saving])
 async function star(id:string){
   if(!db||!uid||saving)return
   setSaving(true)
   try{
     const starred=!focus.includes(id)
     const {data,error}=await db.from('gucc_game_focus').upsert({user_id:uid,game_key:id,starred},{onConflict:'user_id,game_key'}).select('starred').single()
     if(error||data?.starred!==starred)throw new Error()
     setFocus(old=>starred?[...old,id]:old.filter(k=>k!==id))
   }catch{window.alert('星标未确认保存，请检查连接后重试')}
   finally{setSaving(false)}
 }
 const now=p.now??Date.now()
 const all=p.confirmed.actions.filter(a=>a.domain==='游戏'&&!isExpiredLimited(a,now))
 const tabs=['daily','weekly','limited'] as const
 if(!embedded)return <section className="or-panel or-queue">
 <h2>GUCC · 游戏资源维护</h2>
 {tabs.map(period=>{
 const rows=all.filter(a=>a.period===period)
 return <p key={period}>{periods[period]}　已处理 {rows.filter(a=>isSettled(a)).length} / {rows.length} 项</p>
 })}
 <a href="https://inertia77.github.io/GUCC/#resources">进入 GUCC 管理游戏任务 →</a>
 </section>
 const games=p.data.games.filter(g=>p.data.actions.some(a=>a.domain==='游戏'&&a.game===g.game_key))
 .sort((a,b)=>Number(focus.includes(b.game_key))-Number(focus.includes(a.game_key))||a.game_name.localeCompare(b.game_name,'zh'))
 const phaseBar=<div className="or-phase-bar" style={{display:'flex',flexWrap:'wrap',gap:8}}>
 {tabs.map(t=><button key={t} aria-pressed={t===p.period} onClick={()=>{p.onGame('');p.onSearch('');p.onPeriod(t)}}>{periods[t]}</button>)}
 <button onClick={p.onConfig}>游戏配置</button></div>
 if(p.period==='limited')return <section className="or-games or-event-page">{phaseBar}<EventDeck {...p} now={now}/></section>
 const hasSearch=!!p.search.trim()
 const periodScope=p.data.actions.filter(a=>a.domain==='游戏'&&a.period===p.period)
 const current=p.period==='daily'?matchingDailyRows(periodScope,p.matches):periodScope.filter(p.matches)
 const shown=p.period==='daily'?dailyBundles(current).filter(g=>p.showDone||(!bundleSkipped(g)&&(!bundleComplete(g)||p.visible(bundleTargets(g)).length>0))).flatMap(g=>g.items):p.visible(current)
  const batch=dailyBundles(current).filter(g=>!bundleComplete(g)&&!bundleSkipped(g)&&bundleChanges(g,true).every(p.canAct)).flatMap(g=>bundleChanges(g,true).filter(a=>!isSettled(a)))
 const batchCount=dailyBundles(batch).length
 const bulk=(items:Action[],title:string)=>{if(!items.length)return;const gamesInBatch=[...new Set(items.map(a=>p.data.games.find(g=>g.game_key===a.game)?.game_name||a.game))];if(gamesInBatch.length<=1||window.confirm('确认完成 '+title+' 的 '+dailyBundles(items).length+' 项日常？\n'+gamesInBatch.join('、')+'\n仅处理当前游戏、筛选范围内的未完成任务（包括手动收起的任务）。'))p.apply(items,true)}
 return <section className="or-games or-ops-v2">{phaseBar}
 <div className="or-panel">
 <strong style={{color:'#eba933'}}>默认零氪 · 满意才买小月卡</strong>
 <p>不买大月卡，不补抽。特别喜欢的皮肤可例外。</p>
 <details><summary>近期主玩 · {games.filter(g=>focus.includes(g.game_key)).map(g=>g.game_name).join('、')||'点星置顶'}</summary>
 {games.map(g=><button key={g.game_key} disabled={saving||!uid} aria-pressed={focus.includes(g.game_key)} onClick={()=>star(g.game_key)}>{focus.includes(g.game_key)?'★':'☆'} {g.game_name}</button>)}
 <small>星标随账号保存，仅影响排序。</small>{notice}</details>
 <div className="or-search"><input placeholder="搜索任务" aria-label="搜索任务" value={p.search} onChange={e=>p.onSearch(e.target.value)}/></div>
 {p.period==='daily'&&<button disabled={!batch.length} onClick={()=>bulk(batch,'当前范围')}>完成剩余 {batchCount} 组日常</button>}
 <label><input type="checkbox" checked={p.showDone} onChange={e=>p.onShowDone(e.target.checked)}/> 显示已处理</label>
 </div>
 {!shown.length&&<p>当前没有符合条件的任务</p>}
 <MasonryGrid className="or-game-groups">{games.map(g=>{
 const rr=shown.filter(a=>a.game===g.game_key)
 if(!rr.length)return null
 return <section className="or-panel or-fleet-card or-ops-card" key={g.game_key}>
 <h3>{focus.includes(g.game_key)?'★ ':''}{g.game_name}</h3>
 {p.period==='daily'?dailyBundles(rr).map(group=><DailyBundleCard key={group.key} group={group} name={g.game_name} canAct={p.canAct} apply={p.apply} onSkip={p.onSkipDaily} forceExpanded={hasSearch}/>):p.rows(rr)}
 </section>
 })}</MasonryGrid></section>
}