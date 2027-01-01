// @vitest-environment jsdom
import {useState} from 'react'
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import {render,fireEvent,screen,cleanup} from '@testing-library/react'
import {afterEach,describe,it,expect,vi} from 'vitest'
import {OrbitApp} from '../src/features/orbit/OrbitApp'
import {ResourcePanel} from '../src/features/orbit/GameOpsPanel'
import {demoOrbit} from '../src/features/orbit/orbitData'
import {readDeckPrefs,saveDeckPrefs,defaults} from '../src/features/orbit/deckPrefs'
afterEach(()=>{cleanup();vi.restoreAllMocks();localStorage.clear();window.history.replaceState(null,'',window.location.pathname+window.location.search)})
function setup(){window.scrollTo=vi.fn();return render(<QueryClientProvider client={new QueryClient()}><OrbitApp demo/></QueryClientProvider>)}
describe('ORBIT 2 command deck',()=>{
 const data=demoOrbit()
 function desk(){
   const apply=vi.fn()
   function Desk(){
    const [search,setSearch]=useState('')
    const [period,setPeriod]=useState<'daily'|'weekly'|'limited'>('daily')
    const [done,setDone]=useState(false)
    return <ResourcePanel embedded data={data} confirmed={data} tier={1} game="" period={period} search={search} showDone={done}
      onTier={()=>{}} onGame={()=>{}} onPeriod={setPeriod} onSearch={setSearch} onShowDone={setDone} onConfig={()=>{}}
      matches={a=>a.title.includes(search)} visible={rows=>rows.filter(a=>done||!a.done)} canAct={()=>true} apply={apply} rows={a=><span>{a.length} items</span>}/>
   }
   render(<Desk/>)
   return apply
 }
 it('opens the GUCC summary without a tier picker',()=>{
   setup()
   fireEvent.click(screen.getByRole('button',{name:'游戏'}))
   expect(screen.getByText(/游戏资源维护/)).toBeTruthy()
   expect(screen.queryByText(/α 核心/)).toBeNull()
 })
 it('completes only the selected game',()=>{
   const apply=desk()
   fireEvent.click(screen.getByRole('checkbox',{name:/绝区零 · 每日资源/}))
   expect(apply).toHaveBeenCalledTimes(1)
   expect(new Set(apply.mock.calls[0][0].map((a:{game:string})=>a.game))).toEqual(new Set(['zzz']))
 })
 it('respects cancellation of cross-game completion',()=>{
   const apply=desk(),confirm=vi.spyOn(window,'confirm').mockReturnValue(false)
   fireEvent.click(screen.getByRole('button',{name:/完成剩余/}))
   expect(confirm).toHaveBeenCalledOnce()
   expect(apply).not.toHaveBeenCalled()
 })
 it('limits batch completion to matching bundles',()=>{
   const apply=desk()
   vi.spyOn(window,'confirm').mockReturnValue(true)
   fireEvent.change(screen.getByPlaceholderText('搜索任务'),{target:{value:'每日常规挑战'}})
   fireEvent.click(screen.getByRole('button',{name:/完成剩余/}))
   expect(apply).toHaveBeenCalledOnce()
   expect(apply.mock.calls[0][0].every((a:{done:boolean})=>!a.done)).toBe(true)
 })
 it('shows games across previous tiers together',()=>{
   desk()
   expect(screen.getByRole('heading',{name:/绝区零/})).toBeTruthy()
   expect(screen.getByRole('heading',{name:/异环/})).toBeTruthy()
 })
 it('keeps recent games accessible without extra levels',()=>{
   desk()
   fireEvent.click(screen.getByText(/近期主玩/))
   expect(screen.getByText(/星标随账号保存/)).toBeTruthy()
 })
 it('clears active search on period changes',()=>{
   desk()
   fireEvent.change(screen.getByPlaceholderText('搜索任务'),{target:{value:'test'}})
   fireEvent.click(screen.getByRole('button',{name:'周常'}))
   expect((screen.getByPlaceholderText('搜索任务') as HTMLInputElement).value).toBe('')
 })
 it('lets users toggle processed rows on the resource desk',()=>{
   desk()
   const box=screen.getByRole('checkbox',{name:'显示已处理'}) as HTMLInputElement
   fireEvent.click(box)
   expect(box.checked).toBe(true)
 })
 it('stores preferences per account and isolates the demo',()=>{
  saveDeckPrefs('one',{...defaults,tier:2,gameByTier:{2:'hsr'},compact:false})
  expect(readDeckPrefs('one',false)).toMatchObject({tier:2,gameByTier:{2:'hsr'},compact:false})
  expect(readDeckPrefs('two',false)).toEqual(defaults)
  expect(readDeckPrefs('one',true)).toEqual(defaults)
 })
})
