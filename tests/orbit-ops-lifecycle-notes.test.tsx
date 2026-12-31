// @vitest-environment jsdom
import {afterEach,describe,it,expect} from 'vitest'
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import {projectOrbit} from '../src/features/orbit/orbitData'
import {resolveOpsTiming} from '../src/features/orbit/opsTiming'
import {gameProgress,limitedDisplayState,dueSoonActions} from '../src/features/orbit/orbitStats'
import {eventSummary} from '../src/features/orbit/eventDeckModel'
import {phaseProgress} from '../src/features/orbit/dashboardPhaseModel'
import {unifiedTasks} from '../src/features/orbit/unifiedTaskModel'
import {EventDeck} from '../src/features/orbit/EventDeck'
import {TaskDetails} from '../src/features/orbit/TaskDetails'
const now=Date.parse('2026-12-24T12:00:00+09:00')
const at=(ms:number)=>new Date(ms).toISOString()
const game={game_key:'zzz',game_name:'示例游戏',play_tier:1,sort_order:1}
const base={id:'sample',game:'ZZZ',task_name:'示例任务',user_action:'NONE',archived_at:null,updated_at:at(now),open_at:at(now-3600000),open_date:null,deadline_at:at(now+1000),deadline_date:null,claim_end_at:null,gameplay_end_at:null,lifecycle_status:'ACTIVE',verification:'CONFIRMED',source_url:null}
const projection=(rows:Parameters<typeof projectOrbit>[4],time=now)=>projectOrbit({}, {revision:0,state_meta:{}},[],[game],rows,time)
afterEach(cleanup)
describe('effective event lifecycle and full business notes',()=>{
 it('recomputes expiry from a stale projection, excludes all current counts and supports a corrected deadline',()=>{
  const data=projection([base])
  const later=now+1001
  expect(limitedDisplayState(data.actions[0],now)).toBe('ready')
  expect(limitedDisplayState(data.actions[0],later)).toBe('expired')
  expect(eventSummary(data.actions,later)).toEqual({ready:0,blocked:0,total:0,urgent:0})
  expect(gameProgress(data.actions,later)).toMatchObject({limited:0,blockedLimited:0})
  expect(phaseProgress(data.actions,true,later).limited).toEqual({ready:0,waiting:0})
  expect(dueSoonActions(data.actions,later)).toEqual([])
  expect(unifiedTasks(data,undefined,later)).toEqual([])
  expect(limitedDisplayState(projection([{...base,deadline_at:at(later+1000)}],later).actions[0],later)).toBe('ready')
 })
 it('retains claim windows, uncertain deadlines and user outcomes without writes',()=>{
  const claim={...base,gameplay_end_at:at(now-1000),deadline_at:at(now-1000),claim_end_at:at(now+1000)}
  expect(resolveOpsTiming(claim,now)).toMatchObject({state:'ready',claimable:true})
  expect(resolveOpsTiming({...claim,claim_end_at:null,deadline_at:null},now).state).toBe('verify')
  for(const verification of ['ESTIMATED','TO_VERIFY'])expect(resolveOpsTiming({...base,deadline_at:at(now-1),verification},now).state).toBe('verify')
  const rows=projection([{...base,lifecycle_status:'ARCHIVED',archive_reason:'EXPIRED',archived_at:at(now),deadline_at:at(now+1000)},{...base,id:'done',user_action:'DONE',deadline_at:at(now-1)},{...base,id:'skip',user_action:'SKIP',deadline_at:at(now-1)}]).actions
  expect(rows.map(a=>limitedDisplayState(a,now))).toEqual(['expired','done','skipped'])
  expect(eventSummary(rows,now)).toEqual({ready:0,blocked:0,total:0,urgent:0})
 })
 it('renders history separately even when switching grouping, and the entire multiline note with safe URLs',()=>{
  const note='活动说明\n\n1. 示例步骤 https://example.com/activity?q=1\n2. <script>unsafe</script>\n'+ '长备注'.repeat(800)+'\n结束'
  const data=projection([{...base,notes:note},{...base,id:'expired',task_name:'历史示例',deadline_at:at(now-1)}])
  expect(data.actions[0].businessNotes).toBe(note)
  const view=render(<EventDeck data={data} confirmed={data} now={now} game="" search="" showDone={false} onGame={()=>{}} onSearch={()=>{}} onShowDone={()=>{}} matches={()=>true} visible={a=>a} rows={items=>items.map(a=><div key={a.id}>{a.title}<TaskDetails action={a} compact/></div>)}/>)
  expect(screen.getByText('过期历史（最近7天） · 1 项')).toBeTruthy()
  expect(view.container.querySelector('.or-event-groups')?.textContent).not.toContain('历史示例')
  fireEvent.click(screen.getByRole('button',{name:'按游戏'}))
  expect(view.container.querySelector('.or-event-groups')?.textContent).not.toContain('历史示例')
  fireEvent.click(screen.getByRole('button',{name:'查看任务详情：示例任务'}))
  const dialog=screen.getByRole('dialog')
  expect(within(dialog).getByText('活动时间')).toBeTruthy()
  const content=dialog.querySelectorAll('.or-note-text')[1]
  expect(content.textContent).toBe(note)
  expect(content.querySelector('script')).toBeNull()
  expect(content.querySelector('a')?.getAttribute('href')).toBe('https://example.com/activity?q=1')
 })
 it('shows expired history only within seven days, including the exact boundary',()=>{
  const week=7*24*60*60*1000
  const data=projection([{...base,id:'recent',task_name:'近期过期',deadline_at:at(now-1)},{...base,id:'boundary',task_name:'七天边界',open_at:at(now-week-3600000),deadline_at:at(now-week)},{...base,id:'old',task_name:'超期历史',open_at:at(now-week-3600000),deadline_at:at(now-week-1)}])
  const props={data,confirmed:data,now,game:'',search:'',showDone:false,onGame:()=>{},onSearch:()=>{},onShowDone:()=>{},matches:()=>true,visible:(a:typeof data.actions)=>a,rows:(items:typeof data.actions)=>items.map(a=><div key={a.id}>{a.title}</div>)}
  const view=render(<EventDeck {...props}/>)
  expect(screen.getByText('过期历史（最近7天） · 2 项')).toBeTruthy()
  expect(view.container.querySelector('.or-expired-history')?.textContent).toContain('七天边界')
  expect(view.container.textContent).not.toContain('超期历史')
  view.rerender(<EventDeck {...props} now={now+week+1}/>)
  expect(view.container.querySelector('.or-expired-history')).toBeNull()
 })
})
