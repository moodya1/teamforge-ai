import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { register as apiRegister, formatApiError, workspaceStore } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Sparkles, Loader2 } from "lucide-react";

export default function Register() {
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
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
      const data = await apiRegister({ name, business_name: businessName, email, password });
      if (data.workspace?.id) workspaceStore.set(data.workspace.id);
      signIn(data.token, data.user);
      nav("/", { replace: true });
    } catch (e2) { setErr(formatApiError(e2, "Could not create account.")); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-primary text-primary-foreground overflow-hidden">
        <div className="absolute inset-0" style={{ background: "radial-gradient(900px circle at 20% 15%, rgba(31,166,160,0.28), transparent 55%), radial-gradient(700px circle at 85% 10%, rgba(200,241,105,0.22), transparent 50%)" }} />
        <div className="relative z-10 flex items-center gap-2 text-sm font-medium uppercase tracking-wide opacity-80"><Sparkles className="h-4 w-4" /> Digital Employee</div>
        <div className="relative z-10">
          <h1 className="text-4xl xl:text-5xl font-display font-semibold leading-tight">Build your<br/>AI workforce.</h1>
          <p className="mt-4 max-w-md text-primary-foreground/75 leading-7">Create your workspace, brand it to your business, and put an AI colleague on your website's front door.</p>
        </div>
        <div className="relative z-10 text-sm text-primary-foreground/60">Free to start</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-10 bg-background overflow-y-auto">
        <Card className="w-full max-w-md p-8 bg-card">
          <h2 className="text-2xl font-display font-semibold">Create your account</h2>
          <p className="text-sm text-muted-foreground mt-1">Sets up your first workspace automatically.</p>
          <form onSubmit={submit} className="mt-6 space-y-4" data-testid="register-form">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-sm font-medium">Your name</label><Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5" placeholder="Jordan" data-testid="register-name" /></div>
              <div><label className="text-sm font-medium">Business</label><Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="mt-1.5" placeholder="Bean Box" data-testid="register-business" /></div>
            </div>
            <div><label className="text-sm font-medium">Email</label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5" placeholder="you@company.com" data-testid="register-email" required /></div>
            <div><label className="text-sm font-medium">Password</label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5" placeholder="At least 6 characters" data-testid="register-password" required /></div>
            {err && <p className="text-sm text-destructive" data-testid="register-error">{err}</p>}
            <Button type="submit" className="w-full h-11" disabled={loading} data-testid="register-submit">{loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Create account</Button>
          </form>
          <p className="text-sm text-muted-foreground mt-5 text-center">Already have an account? <Link to="/login" className="font-medium text-foreground underline underline-offset-2">Sign in</Link></p>
        </Card>
      </div>
    </div>
  );
}
