// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest'
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import {Dashboard} from './Dashboard'
import type {Action,OrbitData} from './orbitData'

const now=Date.parse('2026-12-15T12:00:00+09:00')
const action=(id:string,extra:Partial<Action>):Action=>({id,title:id,domain:'游戏',game:'onmyoji',tier:3,period:'weekly',required:false,optional:true,done:false,...extra})
const data:OrbitData={date:'2026-12-15',revision:1,games:[{game_key:'onmyoji',game_name:'阴阳师',play_tier:3,sort_order:0}],actions:[
 action('completed-primary',{optional:false,done:true}),
 action('pending-primary',{optional:false}),
 action('skipped-free',{skipped:true}),
 action('event',{period:'limited',opsState:'ready',deadlineMs:now+3600000}),
 action('daily',{period:'daily',optional:false,required:true,lane:'must',done:true}),
 action('daily-detail',{period:'daily',optional:false,required:true,lane:'optional',done:false})
]}
const props={data,now,onToday:vi.fn(),onPhaseGame:vi.fn(),onGame:vi.fn(),radar:<section aria-label="测试临期雷达" id="or-deadline-radar"/>}
const report=()=>within(screen.getByRole('region',{name:'详细态势统计分析'}))
afterEach(()=>{cleanup();vi.clearAllMocks()})
describe('detailed analysis workspace',()=>{
 it('compares daily and weekly, counting daily cards once and skip separately',()=>{
  render(<Dashboard {...props}/>)
  const r=report()
  fireEvent.click(r.getByRole('button',{name:'按游戏'}))
  expect(r.getByRole('button',{name:'阴阳师 主轨日常 实际完成 1/1'})).toBeTruthy()
  expect(r.getByRole('button',{name:'阴阳师 主轨周常 实际完成 1/2'})).toBeTruthy()
  expect(r.getByRole('button',{name:'阴阳师 自由周常 实际完成 0/1 不做 1'})).toBeTruthy()
  fireEvent.change(r.getByRole('combobox',{name:'排序统计范围'}),{target:{value:'1'}})
  expect(r.getByRole('heading',{name:'02 / 剩余负载 · 主轨周常'})).toBeTruthy()
  expect(r.getByText(/前三分区占 100%（1\/1 项）/)).toBeTruthy()
  fireEvent.click(r.getByRole('button',{name:'阴阳师 主轨周常 实际完成 1/2'}))
  expect(props.onPhaseGame).toHaveBeenCalledWith('required','weekly',3,'onmyoji')
 })
 it('switches independent views without requiring a provider or inventing history',()=>{
  render(<Dashboard {...props}/>)
  const r=report()
  expect(r.queryByRole('region',{name:'测试临期雷达'})).toBeNull()
  fireEvent.click(r.getByRole('button',{name:'历史趋势'}))
  expect(r.queryByRole('heading',{name:'01 / 任务结构矩阵'})).toBeNull()
  expect(r.getByText(/历史暂不可读/)).toBeTruthy()
  expect(r.getAllByText('有效样本 0 日 · 不含今日')).toHaveLength(2)
  fireEvent.click(r.getByRole('button',{name:'游戏时域'}))
  expect(r.getByRole('region',{name:'测试临期雷达'})).toBeTruthy()
  expect(r.getByRole('button',{name:'绝对数量'}).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(r.getByRole('button',{name:'状态占比'}))
  expect(r.getByRole('button',{name:'状态占比'}).getAttribute('aria-pressed')).toBe('true')
  expect(r.queryByRole('heading',{name:'01 / 日常完成趋势'})).toBeNull()
 })
 it('accepts external radar navigation without leaving a duplicate radar mounted',()=>{
  const onAnalysisView=vi.fn()
  const {rerender}=render(<Dashboard {...props} analysisView="structure" onAnalysisView={onAnalysisView}/>)
  fireEvent.click(report().getByRole('button',{name:'游戏时域'}))
  expect(onAnalysisView).toHaveBeenCalledWith('events')
  rerender(<Dashboard {...props} analysisView="events" onAnalysisView={onAnalysisView}/>)
  expect(screen.getAllByRole('region',{name:'测试临期雷达'})).toHaveLength(1)
 })
})
