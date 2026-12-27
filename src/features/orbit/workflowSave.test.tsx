// @vitest-environment jsdom
import {expect,it,vi} from 'vitest'
import {render,fireEvent,screen,cleanup} from '@testing-library/react'
import {ResourceLibrary} from './OrbitTools'
import {applyConfigPatch} from './configPatch'

const item={id:'ref-ai-example',title:'Example',note:'x'.repeat(4534),url:'https://example.org/old'}
const refs=[{id:'group',title:'Examples',items:[item]}]
const patch=(set:Partial<typeof item>)=>applyConfigPatch({refs},{version:1,operations:[{type:'refItem',groupId:'group',id:item.id,set}]})

it('changes only the workflow URL with a long existing prompt',async()=>{
 const save=vi.fn().mockResolvedValue(undefined)
 render(<ResourceLibrary mode="ai" data={{actions:[],games:[],revision:1,date:'2026-01-01',refs}} onWorkflowEdit={save}/>)
 fireEvent.click(screen.getByText(/全部展开/))
 fireEvent.click(screen.getByText('编辑指令'))
 const url='https://example.org/new'
 fireEvent.change(screen.getByLabelText('Chat 链接'),{target:{value:url}})
 fireEvent.click(screen.getByText('保存指令'))
 await vi.waitFor(()=>expect(screen.queryByText('保存指令')).toBeNull())
 expect(save).toHaveBeenCalledWith('group',item.id,{url})
 expect(patch({url}).configuration.refs?.[0].items?.[0]).toEqual({...item,url})
 cleanup()
})

it('preserves Markdown whitespace and enforces the workflow limit',()=>{
 const note='  # Title\n'+ 'x'.repeat(99989)+'\n'
 expect(note.length).toBe(100000)
 expect(patch({note,title:'Changed'}).configuration.refs?.[0].items?.[0]?.note).toBe(note)
 expect(()=>patch({note:note+'x'})).toThrow(/100,000/)
})
