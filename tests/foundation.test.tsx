import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AppView } from '../src/App'

const idle = async () => undefined

describe('RoomSync frontend foundation', () => {
  it('renders a real sign-in form for unauthenticated users', () => {
    const html = renderToStaticMarkup(<AppView auth={{ status: 'unauthenticated' }} loginAttempted={false} onSignIn={idle} onSignOut={idle} />)
    expect(html).toContain('Sign in to RoomSync')
    expect(html).toContain('Email address')
    expect(html).toContain('type="password"')
    expect(html).not.toContain('Your workspace')
  })

  it('shows restoration before the login form and reports recoverable errors', () => {
    const restoring = renderToStaticMarkup(<AppView auth={{ status: 'loading' }} loginAttempted={false} onSignIn={idle} onSignOut={idle} />)
    expect(restoring).toContain('Restoring your session')
    expect(restoring).not.toContain('Email address')
    const failed = renderToStaticMarkup(<AppView auth={{ status: 'unauthenticated', error: 'invalid_credentials' }} loginAttempted={true} onSignIn={idle} onSignOut={idle} />)
    expect(failed).toContain('The email or password is incorrect')
    expect(failed).toContain('role="alert"')
  })
})
