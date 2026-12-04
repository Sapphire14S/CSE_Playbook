
import { useState, type FormEvent } from "react";
import { Terminal, LockKeyhole, UserRound, Mail } from "lucide-react";

type Props = {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (
    name: string,
    email: string,
    password: string
  ) => Promise<void>;
};

export default function AuthScreen({ onLogin, onRegister }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "register") {
        await onRegister(name.trim(), email.trim(), password);
      } else {
        await onLogin(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand-icon"><Terminal size={25} /></div>
        <div className="auth-brand">CSE_PLAYBOOK</div>
        <div className="auth-kicker">PERSONAL KNOWLEDGE SYSTEM · v0.1.0</div>

        <div className="auth-divider" />

        <h1>{mode === "login" ? "Welcome back." : "Create your workspace."}</h1>
        <p className="auth-description">
          {mode === "login"
            ? "Sign in to access your collections and resources."
            : "Create an account to start organising your knowledge."}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === "register" && (
            <label>
              <span>FULL NAME</span>
              <div className="auth-input">
                <UserRound size={16} />
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </div>
            </label>
          )}

          <label>
            <span>EMAIL ADDRESS</span>
            <div className="auth-input">
              <Mail size={16} />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                maxLength={254}
                autoComplete="email"
                required
              />
            </div>
          </label>

          <label>
            <span>PASSWORD</span>
            <div className="auth-input">
              <LockKeyhole size={16} />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
                minLength={mode === "register" ? 8 : 1}
                maxLength={72}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                required
              />
            </div>
          </label>

          {error && <div className="auth-error" role="alert">{error}</div>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading
              ? "PLEASE WAIT..."
              : mode === "login"
                ? "SIGN IN →"
                : "CREATE ACCOUNT →"}
          </button>
        </form>

        <div className="auth-switch">
          {mode === "login" ? "NEW TO CSE_PLAYBOOK?" : "ALREADY HAVE AN ACCOUNT?"}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "CREATE ACCOUNT" : "SIGN IN"}
          </button>
        </div>

        <div className="auth-footer">
          <span><i /> SECURE SESSION</span>
          <span>LOCAL DEVELOPMENT</span>
        </div>
      </section>
    </main>
  );
}
