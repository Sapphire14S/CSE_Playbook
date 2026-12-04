
import { useEffect, useState } from "react";
import { Terminal } from "lucide-react";
import AuthScreen from "./components/AuthScreen";
import Workspace from "./Workspace";
import {
  getCurrentUser,
  login,
  logout,
  register,
  type CurrentUser,
} from "./lib/api";

export default function App() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(email: string, password: string) {
    const result = await login(email, password);
    setUser(result.user);
  }

  async function handleRegister(
    name: string,
    email: string,
    password: string
  ) {
    const result = await register(name, email, password);
    setUser(result.user);
  }

  async function handleLogout() {
    try {
      await logout();
    } finally {
      setUser(null);
    }
  }

  if (checkingSession) {
    return (
      <main className="session-loading">
        <Terminal size={27} />
        <p>INITIALISING WORKSPACE...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  return <Workspace onLogout={handleLogout} />;
}
