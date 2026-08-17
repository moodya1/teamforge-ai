import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { createEmployee } from "@/lib/api";
import { TONES, EXPERTISE_OPTIONS, ROLE_PRESETS, AVATAR_PRESETS, initials } from "@/lib/constants";
import { toast } from "sonner";
import { Loader2, Check, Sparkles, Brain, FileText, Globe } from "lucide-react";

export default function Onboarding({ onHired, businessName }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [tone, setTone] = useState(TONES[0]);
  const [expertise, setExpertise] = useState([]);
  const [company, setCompany] = useState(businessName || "");
  const [instructions, setInstructions] = useState("");
  const [avatar, setAvatar] = useState(AVATAR_PRESETS[0]);
  const [saving, setSaving] = useState(false);

  const toggleExpertise = (item) => {
    setExpertise((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !role.trim()) {
      toast.error("Please give your employee a name and a role.");
      return;
    }
    setSaving(true);
    try {
      const emp = await createEmployee({
        name: name.trim(),
        role: role.trim(),
        tone,
        expertise,
        company: company.trim(),
        instructions: instructions.trim(),
        avatar,
      });
      toast.success(`${emp.name} has joined your team!`);
      onHired(emp);
    } catch (err) {
      toast.error("Could not hire employee. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2">
      {/* Brand side */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-primary text-primary-foreground overflow-hidden">
        <div
          className="absolute inset-0 opacity-100"
          style={{
            background:
              "radial-gradient(900px circle at 20% 15%, rgba(31,166,160,0.28), transparent 55%), radial-gradient(700px circle at 85% 10%, rgba(200,241,105,0.22), transparent 50%)",
          }}
        />
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-sm font-medium tracking-wide uppercase opacity-80">
            <Sparkles className="h-4 w-4" /> Digital Employee
          </div>
          <h1 className="mt-8 text-4xl xl:text-5xl font-display font-semibold tracking-tight leading-tight">
            Hire your first<br />AI colleague.
          </h1>
          <p className="mt-5 max-w-md text-primary-foreground/75 leading-7">
            Configure a digital employee with a role, personality and expertise.
            They remember your business, read your documents, research the web,
            and manage tasks — like a real teammate.
          </p>
        </div>
        <div className="relative z-10 space-y-4">
          <Feature icon={<Brain className="h-4 w-4" />} title="Long-term memory" desc="Remembers you across every conversation." />
          <Feature icon={<FileText className="h-4 w-4" />} title="Reads documents" desc="Upload PDFs, Word docs & notes to ground answers." />
          <Feature icon={<Globe className="h-4 w-4" />} title="Web research" desc="Looks up real-time information when needed." />
        </div>
      </div>

      {/* Form side */}
      <div className="flex items-center justify-center p-6 sm:p-10 bg-background overflow-y-auto">
        <Card className="w-full max-w-lg p-6 sm:p-8 border-border shadow-sm bg-card">
          <div className="lg:hidden flex items-center gap-2 text-sm font-medium tracking-wide uppercase text-muted-foreground mb-4">
            <Sparkles className="h-4 w-4" /> Digital Employee
          </div>
          <h2 className="text-2xl font-display font-semibold tracking-tight">Onboard your employee</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Set them up in under a minute. You can edit everything later.
          </p>

          <form onSubmit={submit} data-testid="hire-form" className="mt-6 space-y-5">
            {/* Avatar */}
            <div>
              <label className="text-sm font-medium">Avatar</label>
              <div className="mt-2 flex items-center gap-3" data-testid="employee-avatar-picker">
                {AVATAR_PRESETS.map((url) => (
                  <button
                    type="button"
                    key={url}
                    onClick={() => setAvatar(url)}
                    className={`relative rounded-full ring-offset-2 ring-offset-card transition ${
                      avatar === url ? "ring-2 ring-ring" : "ring-0 opacity-80 hover:opacity-100"
                    }`}
                  >
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={url} alt="avatar option" />
                      <AvatarFallback>{initials(name)}</AvatarFallback>
                    </Avatar>
                    {avatar === url && (
                      <span className="absolute -bottom-1 -right-1 bg-primary text-primary-foreground rounded-full p-0.5">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Name</label>
                <Input
                  data-testid="employee-name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ava"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Company (optional)</label>
                <Input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Bean Box"
                  className="mt-1.5"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Role / Title</label>
              <Input
                data-testid="employee-role-input"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Executive Assistant"
                className="mt-1.5"
                list="role-presets"
              />
              <datalist id="role-presets">
                {ROLE_PRESETS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-sm font-medium">Personality / Tone</label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger data-testid="employee-tone-select" className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TONES.map((t) => (
                    <SelectItem key={t} value={t} className="capitalize">
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium">Areas of expertise</label>
              <div className="mt-2 flex flex-wrap gap-2" data-testid="employee-expertise-command">
                {EXPERTISE_OPTIONS.map((item) => {
                  const active = expertise.includes(item);
                  return (
                    <button
                      type="button"
                      key={item}
                      onClick={() => toggleExpertise(item)}
                    >
                      <Badge
                        variant={active ? "default" : "outline"}
                        className={`cursor-pointer select-none px-3 py-1 ${
                          active ? "" : "hover:bg-muted"
                        }`}
                      >
                        {active && <Check className="h-3 w-3 mr-1" />}
                        {item}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Memory seed / instructions (optional)</label>
              <Textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Anything they should always know about you or how you like to work..."
                className="mt-1.5 min-h-[80px]"
              />
            </div>

            <Button
              type="submit"
              data-testid="hire-form-submit-button"
              disabled={saving}
              className="w-full h-11"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Hire employee
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Everything stays in your private workspace.
            </p>
          </form>
        </Card>
      </div>
    </div>
  );
}

function Feature({ icon, title, desc }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 rounded-lg bg-primary-foreground/10 p-2 text-primary-foreground">
        {icon}
      </div>
      <div>
        <div className="font-medium text-sm">{title}</div>
        <div className="text-sm text-primary-foreground/70">{desc}</div>
      </div>
    </div>
  );
}
