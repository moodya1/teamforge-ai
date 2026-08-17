import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { login as apiLogin, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Sparkles, Loader2 } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      const data = await apiLogin({ email, password });
      signIn(data.token, data.user);
      nav("/", { replace: true });
    } catch (e2) { setErr(formatApiError(e2, "Could not sign in.")); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-primary text-primary-foreground overflow-hidden">
        <div className="absolute inset-0" style={{ background: "radial-gradient(900px circle at 20% 15%, rgba(31,166,160,0.28), transparent 55%), radial-gradient(700px circle at 85% 10%, rgba(200,241,105,0.22), transparent 50%)" }} />
        <div className="relative z-10 flex items-center gap-2 text-sm font-medium uppercase tracking-wide opacity-80"><Sparkles className="h-4 w-4" /> Digital Employee</div>
        <div className="relative z-10">
          <h1 className="text-4xl xl:text-5xl font-display font-semibold leading-tight">Welcome back.</h1>
          <p className="mt-4 max-w-md text-primary-foreground/75 leading-7">Sign in to your AI workforce — chat, memory, documents, tasks and your public front door, all in one place.</p>
        </div>
        <div className="relative z-10 text-sm text-primary-foreground/60">Multi-workspace · Client-ready</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-10 bg-background">
        <Card className="w-full max-w-md p-8 bg-card">
          <h2 className="text-2xl font-display font-semibold">Sign in</h2>
          <p className="text-sm text-muted-foreground mt-1">Enter your credentials to continue.</p>
          <form onSubmit={submit} className="mt-6 space-y-4" data-testid="login-form">
            <div>
              <label className="text-sm font-medium">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5" placeholder="you@company.com" data-testid="login-email" required />
            </div>
            <div>
              <label className="text-sm font-medium">Password</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5" placeholder="••••••••" data-testid="login-password" required />
            </div>
            {err && <p className="text-sm text-destructive" data-testid="login-error">{err}</p>}
            <Button type="submit" className="w-full h-11" disabled={loading} data-testid="login-submit">
              {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Sign in
            </Button>
          </form>
          <p className="text-sm text-muted-foreground mt-5 text-center">No account? <Link to="/register" className="font-medium text-foreground underline underline-offset-2">Create one</Link></p>
        </Card>
      </div>
    </div>
  );
}
