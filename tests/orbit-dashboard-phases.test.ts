import {describe,it,expect} from 'vitest'
import {phaseProgress,dashboardDecision,dashboardQueue} from '../src/features/orbit/dashboardPhaseModel'
import type {Action,OrbitData} from '../src/features/orbit/orbitData'
const now=Date.parse('2026-12-06T15:00:00+09:00')
const a=(id:string,patch:Partial<Action>={}):Action=>({id,title:id,domain:'游戏',period:'daily',required:true,optional:false,done:false,tier:1,...patch})
describe('dashboard phases',()=>{
 it('keeps all limited activities free even with legacy necessary flags; excludes settled events',()=>{
  const actions=[a('daily',{done:true}),a('week',{period:'weekly',required:false}),a('guild',{tier:3}),a('free',{tier:3,optional:true,required:false}),a('optional week',{optional:true,period:'weekly',done:true}),a('event',{period:'limited',required:false,deadlineMs:now+3600000}),a('future',{period:'limited',required:false,disabled:true,opsState:'upcoming'}),a('free event',{period:'limited',required:false,optional:true}),a('done event',{period:'limited',required:false,done:true}),a('skipped',{period:'limited',required:false,optional:true,skipped:true}),a('sleep',{tier:5})]
  expect(phaseProgress(actions,false,now)).toMatchObject({daily:{done:1,total:2},weekly:{done:0,total:1},limited:{ready:0,waiting:0}})
  expect(phaseProgress(actions,true,now)).toMatchObject({daily:{done:0,total:1},weekly:{done:1,total:1},limited:{ready:2,waiting:1}})
  const data:OrbitData={actions,games:[],date:'2026-12-06',revision:1}
  expect(dashboardDecision(data,now).kind).toBe('games')
  data.actions=actions.filter(x=>x.id!=='event').map(x=>x.required&&!x.optional?{...x,done:true}:x)
  expect(dashboardDecision(data,now).kind).toBe('weekly-games')
  expect(dashboardDecision({...data,date:'2026-12-07'},now).kind).toBe('clear')
  expect(dashboardDecision(data,now).necessary.weekly.total).toBe(1)
 })
})

it('keeps weekly work outside the daily recommendation and exposes nested extras once',()=>{
 const actions=[a('week',{period:'weekly'}),a('event',{period:'limited'}),a('base',{game:'demo',lane:'must',done:true}),a('extra',{game:'demo',lane:'optional'}),a('skipped',{period:'weekly',optional:true,skipped:true}),a('language',{domain:'成长',period:'sequence',done:true})]
 const q=dashboardQueue(actions)
 expect(q.daily).toHaveLength(0)
 expect(q.weekly.map(x=>x.id)).toEqual(['week'])
 expect(q.optional).toHaveLength(0)
 expect(q.extras.map(x=>x.id)).toEqual(['extra'])
 const data={actions,games:[],revision:0,date:'2026-12-06'}
 expect(dashboardDecision(data,now)).toMatchObject({games:0,kind:'weekly-games'})
})
