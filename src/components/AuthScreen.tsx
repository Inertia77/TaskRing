import { useState, type FormEvent } from 'react'

interface AuthScreenProps {
  busy: boolean
  errorMessage: string | null
  notice: string | null
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp: (email: string, password: string) => Promise<void>
}

const messages = new Map([
  ['Invalid email or password.', '邮箱或密码不正确，请检查后重试。'],
  ['Confirm your email before signing in.', '请先打开验证邮件，确认邮箱后再登录。'],
  ['That email is already registered.', '该邮箱已注册，请直接登录。'],
  ['Authentication failed. Please try again.', '登录失败，请稍后重试。'],
  ['Check your email to complete sign up.', '请查收验证邮件，完成注册。'],
])

export function AuthScreen({
  busy,
  errorMessage,
  notice,
  onSignIn,
  onSignUp,
}: AuthScreenProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submitSignIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void onSignIn(email.trim(), password)
  }

  return (
    <main className="health-page">
      <section className="health-card auth-card" aria-labelledby="product-name">
        <div className="orbit-login-brand">
          <img src={import.meta.env.BASE_URL + 'orbit-icon-v6.svg'} alt="" width="40" height="40" />
          <span>星环指挥中心</span>
        </div>
        <h1 id="product-name">TaskRing ORBIT</h1>
        <p className="system-status">登录个人工作区</p>

        <form className="auth-form" onSubmit={submitSignIn}>
          <label>
            邮箱
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={busy}
            />
          </label>
          <label>
            密码
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
              disabled={busy}
            />
          </label>

          {errorMessage ? <p className="auth-message error" role="alert">{messages.get(errorMessage) ?? errorMessage}</p> : null}
          {notice ? <p className="auth-message" role="status">{messages.get(notice) ?? notice}</p> : null}

          <button type="submit" disabled={busy}>
            {busy ? '正在登录…' : '登录'}
          </button>

          {import.meta.env.DEV ? (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void onSignUp(email.trim(), password)}
            >
              Bootstrap / Development Sign Up
            </button>
          ) : null}
        </form>
        <a className="auth-iap" href="https://inertia77.github.io/IAP/">
          <span aria-hidden="true">←</span> 返回 IAP 应用中心
        </a>
      </section>
    </main>
  )
}
