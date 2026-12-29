import { VentureEntry } from './features/orbit/VentureEntry'
import { resolveOrbitEntry } from './app/orbitEntry'
import { OrbitApp } from './features/orbit/OrbitApp'
import { AuthenticatedAppShell } from './app/AuthenticatedAppShell'
import { AuthScreen } from './components/AuthScreen'
import { useAuthSession, type AuthSessionState } from './hooks/useAuthSession'
import { useEffectiveConnectivity } from './hooks/useNetworkStatus'
import type { SupabaseHealth } from './lib/supabaseHealth'

export interface AppViewAuth extends AuthSessionState {
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export function AppView({ auth, supabaseHealth }: { auth: AppViewAuth; supabaseHealth: SupabaseHealth }) {
  const orbit = typeof window === 'undefined' ? 'legacy' : resolveOrbitEntry(window.location.pathname,window.location.search||'')
  if (orbit === 'demo') return <OrbitApp demo />
  if (auth.status === 'loading') {
    return (
      <main className="auth-page">
        <section className="auth-card" aria-live="polite">
          <p className="eyebrow">Session</p>
          <h1>TaskRing ORBIT</h1>
          <p className="system-status">Restoring session…</p>
        </section>
      </main>
    )
  }

  const venture=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('venture')
  if(venture==='creator'||venture==='economy'){
    if(window.top!==window){
      try{
        const host=venture==='creator'?'/GUCC/studio.html':'/OIKOS/'
        if(window.top!==window.parent||![host,host+'index.html'].includes(window.parent.location.pathname))return null
      }catch{return null}
      if(!auth.session)return <main className="venture-entry" data-kind={venture}>请先<a href={import.meta.env.BASE_URL} target="_blank" rel="noopener noreferrer" style={{color:'inherit'}}>登录 TaskRing</a>，然后刷新此页。</main>
    }
    if(auth.session)return <VentureEntry key={auth.session.user.id} uid={auth.session.user.id} online={supabaseHealth==='online'} kind={venture}/>
  }

  if (auth.status === 'signed-out' || !auth.session) {
    return (
      <AuthScreen
        busy={auth.busy}
        errorMessage={auth.errorMessage}
        notice={auth.notice}
        onSignIn={auth.signIn}
        onSignUp={auth.signUp}
      />
    )
  }

  if (orbit === 'orbit') return <OrbitApp key={auth.session.user.id} userId={auth.session.user.id} online={supabaseHealth === 'online'} onSignOut={() => void auth.signOut()} />

  return (
    <AuthenticatedAppShell
      userId={auth.session.user.id}
      online={supabaseHealth === 'online'}
      supabaseHealth={supabaseHealth}
      busy={auth.busy}
      authErrorMessage={auth.errorMessage}
      onSignOut={() => void auth.signOut()}
    />
  )
}

function App() {
  const connectivity = useEffectiveConnectivity()
  const auth = useAuthSession(connectivity.online)

  return <AppView auth={auth} supabaseHealth={connectivity.supabaseHealth} />
}

export default App
