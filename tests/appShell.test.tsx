import { canonicalOrbitPath, resolveOrbitEntry } from '../src/app/orbitEntry'
import type { Session } from '@supabase/supabase-js'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AppView, type AppViewAuth } from '../src/App'
import { AuthenticatedAppShellView } from '../src/app/AuthenticatedAppShell'
import { createTaskRingQueryClient } from '../src/app/queryClient'
import { legacyRouteHref, PRIMARY_ROUTES, resolveAppRoute } from '../src/app/router'

const noopAsync = async () => undefined
const fakeSession = { user: { id: 'synthetic-user' } } as Session

function authState(status: AppViewAuth['status']): AppViewAuth {
  return {
    status,
    session: status === 'authenticated' ? fakeSession : null,
    busy: false,
    errorMessage: null,
    notice: null,
    signIn: noopAsync,
    signUp: noopAsync,
    signOut: noopAsync,
  }
}

function withQueryClient(node: React.ReactNode) {
  return <QueryClientProvider client={createTaskRingQueryClient()}>{node}</QueryClientProvider>
}

function shellMarkup(pathname: string) {
  return renderToStaticMarkup(withQueryClient(
    <AuthenticatedAppShellView
      pathname={pathname}
      userId="synthetic-user"
      online
      supabaseHealth="online"
      busy={false}
      authErrorMessage={null}
      onNavigate={() => undefined}
      onSignOut={() => undefined}
    />,
  ))
}

describe('mobile application shell', () => {
  it('defaults to ORBIT for all regular routes and requires explicit legacy mode',()=>{
    expect(resolveOrbitEntry('/TaskRing/','','/TaskRing/')).toBe('orbit')
    expect(resolveOrbitEntry('/TaskRing','?orbit=0','/TaskRing/')).toBe('legacy')
    expect(resolveOrbitEntry('/TaskRing/today','','/TaskRing/')).toBe('orbit')
    expect(resolveOrbitEntry('/TaskRing/today','?orbit=0','/TaskRing/')).toBe('legacy')
    expect(resolveOrbitEntry('/TaskRing/inbox','','/TaskRing/')).toBe('orbit')
    expect(canonicalOrbitPath('/TaskRing/today','?utm_source=bookmark','#orbit/games','/TaskRing/')).toBe('/TaskRing/?utm_source=bookmark#orbit/games')
    expect(canonicalOrbitPath('/TaskRing/today','?orbit=0','','/TaskRing/')).toBeNull()
    expect(canonicalOrbitPath('/TaskRing/','','#orbit/games','/TaskRing/')).toBeNull()
    expect(legacyRouteHref('/history')).toBe('/history?orbit=0')
    expect(resolveOrbitEntry('/TaskRing/today','?orbit=1','/TaskRing/')).toBe('orbit')
    expect(resolveOrbitEntry('/TaskRing/','?orbit=demo','/TaskRing/')).toBe('demo')
  })
  it('signed-out state still renders the AuthScreen', () => {
    const markup = renderToStaticMarkup(<AppView auth={authState('signed-out')} supabaseHealth="online" />)
    expect(markup).toContain('登录个人工作区')
    expect(markup).toContain('邮箱')
    expect(markup).toContain('密码')
    expect(markup).toContain('autoComplete="current-password"')
    expect(markup).toContain('TaskRing ORBIT')
    expect(markup).not.toContain('aria-label="Primary"')
  })

  it('authenticated AppView enters the application shell only in explicit legacy mode', () => {
    vi.stubGlobal('window', {
      location: { pathname: '/today', search: '?orbit=0' },
      history: { replaceState: vi.fn(), pushState: vi.fn() },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
    vi.stubGlobal('navigator', { onLine: true })

    try {
      const markup = renderToStaticMarkup(withQueryClient(<AppView auth={authState('authenticated')} supabaseHealth="online" />))
      expect(markup).toContain('aria-label="Primary"')
      expect(markup).toContain('<h1 id="today-title">Today</h1>')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('authenticated shell exposes exactly five primary surfaces', () => {
    const markup = shellMarkup('/today')
    expect(markup).toContain('AI Secretary')
    expect(PRIMARY_ROUTES).toHaveLength(5)
    expect((markup.match(/data-primary-nav-item/g) ?? [])).toHaveLength(5)
    expect(PRIMARY_ROUTES.map((route) => route.key)).not.toContain('projects')
  })

  it('root redirects to /today', () => {
    expect(resolveAppRoute('/')).toEqual({ key: 'today', path: '/today', redirectTo: '/today' })
  })

  it.each([
    ['/today', '<h1 id="today-title">Today</h1>'],
    ['/inbox', '<h1 id="inbox-title">Inbox</h1>'],
    ['/tasks', '<h1 id="tasks-title">Tasks</h1>'],
    ['/history', '<h1 id="history-title">History</h1>'],
    ['/settings', '<h1 id="settings-title">Settings</h1>'],
  ])('renders route %s', (path, heading) => {
    expect(shellMarkup(path)).toContain(heading)
  })

  it('marks only the active primary route with aria-current', () => {
    const markup = shellMarkup('/history')
    expect((markup.match(/aria-current="page"/g) ?? [])).toHaveLength(1)
    expect(markup).toContain('href="/history?orbit=0" aria-current="page"')
  })

  it('keeps Sign Out reachable in Settings', () => {
    const markup = shellMarkup('/settings')
    expect(markup).toContain('>Sign Out</button>')
  })

  it('unknown authenticated routes resolve safely to Today', () => {
    expect(resolveAppRoute('/does-not-exist')).toEqual({ key: 'today', path: '/today', redirectTo: '/today' })
    expect(shellMarkup('/does-not-exist')).toContain('<h1 id="today-title">Today</h1>')
  })
})
