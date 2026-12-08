import { useEffect, useState } from 'react';
import { api } from './api/client';
import type { UserSession } from './api/client';
import { AuthScreen } from './components/AuthScreen';
import { RegistrationForm } from './components/RegistrationForm';
import { Dashboard } from './components/Dashboard';

export default function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const savedAuth = localStorage.getItem('fh_basic_auth');
    if (!savedAuth) {
      setCheckingSession(false);
      return;
    }

    api
      .get<UserSession>('/auth/me')
      .then((res) => setSession(res.data))
      .catch(() => localStorage.removeItem('fh_basic_auth'))
      .finally(() => setCheckingSession(false));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('fh_basic_auth');
    setSession(null);
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading Family Health Vault...
      </div>
    );
  }

  // Screen 1: Not logged in -> Show Login & Sign Up
  if (!session) {
    return <AuthScreen onAuthenticated={(userSession) => setSession(userSession)} />;
  }

  // Screen 2: Logged in, but hasn't filled Registration Form yet
  if (!session.onboardingCompleted) {
    return (
      <RegistrationForm
        session={session}
        onCompleted={(familyId, familyName) =>
          setSession({
            ...session,
            onboardingCompleted: true,
            familyId,
            familyName,
          })
        }
        onLogout={handleLogout}
      />
    );
  }

  // Screen 3: Registration complete -> Show Main Dashboard & Sections
  return <Dashboard session={session} onLogout={handleLogout} />;
}