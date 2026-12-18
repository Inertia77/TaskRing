// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest'
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import {ResourceLibrary} from './OrbitTools'
import {demoOrbit} from './orbitData'

afterEach(cleanup)
const data=(size=23)=>({...demoOrbit(),refs:[{id:'news',title:'新闻专题',enabled:true,items:Array.from({length:size},(_,i)=>({id:'n'+i,title:'频道 '+(i+1),note:'检索 '+(i+1),url:'https://example.com/'+(i+1),enabled:true}))}]})
describe('resource group browser without pagination',()=>{
 it.each([7,8,10])('shows all %i small group entries without extra navigation',size=>{
  render(<ResourceLibrary data={data(size)}/>)
  fireEvent.click(screen.getByRole('button',{name:/新闻专题/}))
  expect(screen.getAllByRole('link')).toHaveLength(size)
  expect(screen.queryByRole('button',{name:/查看全部/})).toBeNull()
  expect(screen.queryByRole('button',{name:/下一页/})).toBeNull()
 })
 it('keeps long groups bounded and opens all entries in one searchable panel',()=>{
  render(<ResourceLibrary data={data()}/>)
  const library=screen.getByRole('region',{name:'资料目录'})
  fireEvent.click(within(library).getByRole('button',{name:/新闻专题/}))
  expect(within(library).getAllByRole('link')).toHaveLength(6)
  const open=within(library).getByRole('button',{name:'新闻专题 查看全部 23 项'})
  fireEvent.click(open)
  const dialog=screen.getByRole('dialog',{name:'新闻专题 全部资料'})
  expect(within(dialog).getAllByRole('link')).toHaveLength(23)
  expect(within(dialog).getByRole('link',{name:/^频道 23\s*检索 23$/}).getAttribute('href')).toBe('https://example.com/23')
  fireEvent.change(within(dialog).getByRole('searchbox',{name:'搜索当前分组'}),{target:{value:'检索 23'}})
  expect(within(dialog).getAllByRole('link')).toHaveLength(1)
  fireEvent.keyDown(dialog,{key:'Escape'})
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(within(library).getAllByRole('link')).toHaveLength(6)
  expect(document.activeElement).toBe(open)
 })
 it('searches all entries and restores the previous collapse state',()=>{
  render(<ResourceLibrary data={data()}/>)
  const heading=screen.getByRole('button',{name:/新闻专题\s*23/})
  expect(heading.getAttribute('aria-expanded')).toBe('false')
  fireEvent.change(screen.getByRole('searchbox',{name:'搜索资料'}),{target:{value:'检索 23'}})
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(screen.getByRole('link').getAttribute('href')).toBe('https://example.com/23')
  fireEvent.change(screen.getByRole('searchbox',{name:'搜索资料'}),{target:{value:''}})
  expect(screen.queryAllByRole('link')).toHaveLength(0)
 })
})
