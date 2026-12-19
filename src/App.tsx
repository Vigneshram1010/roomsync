import { useState } from 'react'
import { getAuthService, useAuth } from './auth/useAuth'
import type { AuthenticationState } from './auth/types'
import { AppShell } from './ui/AppShell'
import { LoginScreen } from './ui/LoginScreen'

type AppViewProps = {
  auth: AuthenticationState
  loginAttempted: boolean
  onSignIn: (email: string, password: string) => Promise<void>
  onSignOut: () => Promise<void>
}

export function AppView({ auth, loginAttempted, onSignIn, onSignOut }: AppViewProps) {
  if (auth.status === 'authenticated') {
    return <AppShell user={auth.user} onSignOut={onSignOut} />
  }
  return <LoginScreen
    initializing={auth.status === 'loading' && !loginAttempted}
    busy={auth.status === 'loading' && loginAttempted}
    error={auth.status === 'unauthenticated' ? auth.error : undefined}
    onSignIn={onSignIn}
  />
}

function App() {
  const auth = useAuth()
  const [loginAttempted, setLoginAttempted] = useState(false)

  const signIn = async (email: string, password: string) => {
    setLoginAttempted(true)
    await getAuthService()?.signIn(email, password)
  }
  const signOut = async () => {
    await getAuthService()?.signOut()
    setLoginAttempted(false)
  }

  return <AppView auth={auth} loginAttempted={loginAttempted} onSignIn={signIn} onSignOut={signOut} />
}

export default App
