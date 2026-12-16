// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import {ReportCell} from './ReportCell'
afterEach(cleanup)
describe('report cells',()=>{
 it('uses linear completed, skipped and remaining units without changing processed totals',()=>{
  const go=vi.fn()
  const {container}=render(ReportCell('游戏可选 周常',{done:18,total:21},go,2))
  const cell=screen.getByRole('button',{name:'游戏可选 周常'})
  expect(cell.querySelector('b')?.textContent).toBe('18/21')
  expect(cell.querySelector('.or-report-remaining')?.textContent).toBe('余 3')
  expect(cell.getAttribute('title')).toContain('其中不做 2')
  expect(container.querySelector('[data-state=completed]')?.getAttribute('style')).toContain('16')
  expect(container.querySelector('[data-state=skipped]')?.getAttribute('style')).toContain('2')
  expect(container.querySelector('[data-state=remaining]')?.getAttribute('style')).toContain('3')
  expect(container.querySelector('svg')).toBeNull()
  fireEvent.click(cell)
  expect(go).toHaveBeenCalledTimes(1)
 })
 it('distinguishes no tasks from completed work',()=>{
  render(ReportCell('个人可选 日常',{done:0,total:0},vi.fn()))
  const cell=screen.getByRole('button',{name:'个人可选 日常'})
  expect(cell.textContent).toBe('—')
  expect(cell.getAttribute('data-empty')).toBe('true')
  expect(cell.querySelector('.or-report-bar')).toBeNull()
 })
})
