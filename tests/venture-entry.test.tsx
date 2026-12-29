// @vitest-environment jsdom
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react'
import {expect,it,vi,afterEach} from 'vitest'
import {VentureEntry} from '../src/features/orbit/VentureEntry'
import {appendOrbitTime,changeOrbitTime,loadOrbit,demoOrbit,buildTimeLog} from '../src/features/orbit/orbitData'
import {developmentProgress} from '../src/features/orbit/developmentModel'

vi.mock('../src/features/orbit/orbitData',async importOriginal=>({
 ...await importOriginal<typeof import('../src/features/orbit/orbitData')>(),
 loadOrbit:vi.fn(),appendOrbitTime:vi.fn(),changeOrbitTime:vi.fn()
}))
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.clearAllMocks()})
it.each(['creator','economy'] as const)('records and retracts a %s outcome through the shared ledger',async kind=>{
 vi.spyOn(Date,'now').mockReturnValue(Date.parse('2026-12-16T00:00Z'))
 const data=demoOrbit()
 data.date='2026-12-15'
 data.logs=[]
 data.development=developmentProgress([],data.date)
 vi.mocked(loadOrbit).mockResolvedValue(data)
 vi.mocked(appendOrbitTime).mockImplementation(async(_,draft)=>{
  data.logs=[buildTimeLog(draft,Date.parse('2026-12-16T00:00Z'))]
  return data
 })
 vi.mocked(changeOrbitTime).mockResolvedValue(data)
 vi.spyOn(window,'confirm').mockReturnValue(true)
 const query=new QueryClient()
 render(<QueryClientProvider client={query}><VentureEntry uid="example" kind={kind} online/></QueryClientProvider>)
 const toggle=await screen.findByRole('checkbox')
 fireEvent.change(screen.getByPlaceholderText(/例如/),{target:{value:'示例成果记录'}})
 fireEvent.change(screen.getByLabelText(/结束时间/),{target:{value:'2026-12-15T12:00'}})
 fireEvent.change(screen.getByRole('spinbutton'),{target:{value:'5'}})
 fireEvent.click(toggle)
 fireEvent.click(screen.getByText('记入 TaskRing'))
 await waitFor(()=>expect(appendOrbitTime).toHaveBeenCalledTimes(1))
 expect(data.logs[0].category).toBe(kind)
 expect(data.logs[0].ended_at).toBe('2026-12-15T03:00:00.000Z')
 expect(developmentProgress(data.logs,data.date).ventureDone).toBe(true)
 fireEvent.click(await screen.findByText('撤销'))
 await waitFor(()=>expect(changeOrbitTime).toHaveBeenCalledTimes(1))
})
