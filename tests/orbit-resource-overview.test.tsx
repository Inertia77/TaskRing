import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {demoOrbit} from '../src/features/orbit/orbitData'
import {StarDial} from '../src/features/orbit/StarDial'
import {CommandOverview} from '../src/features/orbit/CommandOverview'
import {Dashboard} from '../src/features/orbit/Dashboard'
import {ascensionProgress} from '../src/features/orbit/ascensionModel'

const noop=()=>{}
const data=demoOrbit()
const common={data,now:Date.now(),onToday:noop,onGame:noop}
it('isolates game resources and avoids rank labels in the personal overview',()=>{
 const dial=<StarDial data={data} compact uid="" demo pending={0} urgent={0} onToday={noop} onGame={noop} onTime={noop}/>
 const html=renderToStaticMarkup(<CommandOverview {...common} dial={dial} ai={null} urgent={[]} onOpen={noop} onDeadline={noop} pending={0} onDetails={noop} chronicleStatus="idle"/>)
 expect(html).toContain('游戏资源')
 expect(html).toContain('GUCC/#resources')
 expect(html).toContain('个人发展')
 expect(html).not.toMatch(/分级|α 核心|β 伴随|游戏可选|γ 专项/)
 expect(ascensionProgress(data)).toEqual(ascensionProgress({...data,actions:data.actions.filter(a=>a.domain!=='游戏')}))
})
it('renders personal analytics without legacy game groups',()=>{
 const html=renderToStaticMarkup(<Dashboard {...common} onPhaseGame={noop} onOpenAi={noop}/>)
 expect(html).not.toMatch(/分级|α 核心|β 伴随|游戏可选|γ 专项/)
 expect(html).toContain('个人发展')
})
