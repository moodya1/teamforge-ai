import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { updateWorkspace, resetDemo, setWorkspaceKey, deleteWorkspaceKey, formatApiError } from "@/lib/api";
import { Loader2, Building2, Upload, RotateCcw, KeyRound, Check, Trash2 } from "lucide-react";
import { toast } from "sonner";

const BYOK_PROVIDERS = [
  { id: "anthropic", label: "Anthropic (Claude)", placeholder: "sk-ant-..." },
  { id: "openai", label: "OpenAI (GPT)", placeholder: "sk-..." },
];

export default function BusinessSettingsDialog({ open, onOpenChange, workspace, onSaved, onReset }) {
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primary, setPrimary] = useState("#12463A");
  const [accent, setAccent] = useState("#C8F169");
  const [mission, setMission] = useState("");
  const [vision, setVision] = useState("");
  const [values, setValues] = useState("");
  const [services, setServices] = useState("");
  const [about, setAbout] = useState("");
  const [industry, setIndustry] = useState("");
  const [saving, setSaving] = useState(false);
  const [keyInputs, setKeyInputs] = useState({ anthropic: "", openai: "" });
  const [keyBusy, setKeyBusy] = useState({ anthropic: false, openai: false });

  useEffect(() => {
    if (workspace) {
      setName(workspace.name || "");
      const b = workspace.branding || {};
      setLogoUrl(b.logo_url || ""); setPrimary(b.primary_color || "#12463A"); setAccent(b.accent_color || "#C8F169");
      const bp = workspace.business_profile || {};
      setMission(bp.mission || ""); setVision(bp.vision || "");
      setValues((bp.values || []).join(", ")); setServices((bp.services || []).join(", "));
      setAbout(bp.about || ""); setIndustry(bp.industry || "");
    }
  }, [workspace, open]);

  const onLogoFile = (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    if (file.size > 800 * 1024) { toast.error("Logo too large (max ~800KB). Use a URL instead."); return; }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const save = async () => {
    setSaving(true);
    try {
      const ws = await updateWorkspace(workspace.id, {
        name: name.trim(),
        branding: { logo_url: logoUrl, primary_color: primary, accent_color: accent },
        business_profile: {
          mission, vision, about, industry,
          values: values.split(",").map((s) => s.trim()).filter(Boolean),
          services: services.split(",").map((s) => s.trim()).filter(Boolean),
        },
      });
      onSaved?.(ws);
      toast.success("Business profile saved");
      onOpenChange(false);
    } catch (e) { toast.error(formatApiError(e, "Could not save")); }
    finally { setSaving(false); }
  };

  const doReset = async () => {
    try { await resetDemo(workspace.id); toast.success("Demo data cleared"); onOpenChange(false); onReset?.(); }
    catch (e) { toast.error(formatApiError(e, "Could not reset")); }
  };

  const saveKey = async (provider) => {
    const val = (keyInputs[provider] || "").trim();
    if (!val) { toast.error("Enter an API key first."); return; }
    setKeyBusy((p) => ({ ...p, [provider]: true }));
    try {
      const updated = await setWorkspaceKey(workspace.id, provider, val);
      onSaved?.(updated);
      setKeyInputs((p) => ({ ...p, [provider]: "" }));
      toast.success(`${provider === "anthropic" ? "Anthropic" : "OpenAI"} key connected`);
    } catch (e) { toast.error(formatApiError(e, "Could not save key")); }
    finally { setKeyBusy((p) => ({ ...p, [provider]: false })); }
  };

  const removeKey = async (provider) => {
    setKeyBusy((p) => ({ ...p, [provider]: true }));
    try {
      const updated = await deleteWorkspaceKey(workspace.id, provider);
      onSaved?.(updated);
      toast.success("Key removed — usage will fall back to the shared key");
    } catch (e) { toast.error(formatApiError(e, "Could not remove key")); }
    finally { setKeyBusy((p) => ({ ...p, [provider]: false })); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto" data-testid="business-settings">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Business & branding</DialogTitle>
          <DialogDescription>Customize how the app looks and how every employee represents your business.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div><label className="text-sm font-medium">Business name</label><Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5" data-testid="business-name-input" /></div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="sm:col-span-1">
              <label className="text-sm font-medium">Logo</label>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-12 w-12 rounded-lg border border-border bg-muted overflow-hidden flex items-center justify-center">
                  {logoUrl ? <img src={logoUrl} alt="logo" className="h-full w-full object-contain" /> : <Building2 className="h-5 w-5 text-muted-foreground" />}
                </div>
                <label className="cursor-pointer"><input type="file" accept="image/*" className="hidden" onChange={onLogoFile} data-testid="logo-upload" /><span className="inline-flex items-center gap-1 text-xs rounded-md border border-border px-2 py-1.5 hover:bg-muted"><Upload className="h-3.5 w-3.5" /> Upload</span></label>
              </div>
            </div>
            <div><label className="text-sm font-medium">Logo URL</label><Input value={logoUrl?.startsWith("data:") ? "" : logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..." className="mt-1.5" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-sm font-medium">Primary</label><input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-border" data-testid="primary-color" /></div>
              <div><label className="text-sm font-medium">Accent</label><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-border" /></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-sm font-medium">Industry</label><Input value={industry} onChange={(e) => setIndustry(e.target.value)} className="mt-1.5" placeholder="e.g. Specialty coffee" /></div>
            <div><label className="text-sm font-medium">Values (comma separated)</label><Input value={values} onChange={(e) => setValues(e.target.value)} className="mt-1.5" placeholder="Quality, Sustainability" /></div>
          </div>
          <div><label className="text-sm font-medium">Services (comma separated)</label><Input value={services} onChange={(e) => setServices(e.target.value)} className="mt-1.5" placeholder="Subscriptions, Wholesale, Gifting" data-testid="services-input" /></div>
          <div><label className="text-sm font-medium">About</label><Textarea value={about} onChange={(e) => setAbout(e.target.value)} className="mt-1.5 min-h-[60px]" placeholder="A short description of the business" /></div>
          <div className="grid grid-cols-1 gap-4">
            <div><label className="text-sm font-medium">Mission</label><Textarea value={mission} onChange={(e) => setMission(e.target.value)} className="mt-1.5 min-h-[50px]" /></div>
            <div><label className="text-sm font-medium">Vision</label><Textarea value={vision} onChange={(e) => setVision(e.target.value)} className="mt-1.5 min-h-[50px]" /></div>
          </div>

          <div className="rounded-lg border border-border p-3 space-y-3" data-testid="byok-section">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">Bring your own API key</div>
                <div className="text-xs text-muted-foreground">Optional. Connect your own Anthropic or OpenAI key so this workspace's usage runs on your own account instead of shared credits.</div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BYOK_PROVIDERS.map((p) => {
                const info = workspace?.byok_keys?.[p.id];
                const busy = keyBusy[p.id];
                return (
                  <div key={p.id} className="rounded-md border border-border p-2.5" data-testid={`byok-${p.id}-card`}>
                    <div className="text-xs font-medium mb-1.5">{p.label}</div>
                    {info?.connected ? (
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="gap-1 text-xs font-mono" data-testid={`byok-${p.id}-masked`}>
                          <Check className="h-3 w-3 text-[color:var(--teal)]" /> {info.masked}
                        </Badge>
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-destructive hover:text-destructive"
                          onClick={() => removeKey(p.id)} disabled={busy} data-testid={`byok-${p.id}-remove-button`}>
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="password"
                          value={keyInputs[p.id]}
                          onChange={(e) => setKeyInputs((s) => ({ ...s, [p.id]: e.target.value }))}
                          placeholder={p.placeholder}
                          className="h-8 text-xs"
                          data-testid={`byok-${p.id}-input`}
                        />
                        <Button size="sm" className="h-8 shrink-0" onClick={() => saveKey(p.id)} disabled={busy} data-testid={`byok-${p.id}-save-button`}>
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 flex items-center justify-between">
            <div><div className="text-sm font-medium">Reset demo data</div><div className="text-xs text-muted-foreground">Clears sample employees, chats, tasks & docs in this workspace. Keeps branding.</div></div>
            <AlertDialog>
              <AlertDialogTrigger asChild><Button variant="outline" size="sm" className="gap-1.5 text-destructive border-destructive/40" data-testid="reset-demo-button"><RotateCcw className="h-4 w-4" /> Reset</Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>Reset this workspace?</AlertDialogTitle><AlertDialogDescription>This permanently deletes all employees, conversations, tasks, briefings and documents in “{workspace?.name}”. Branding and business profile are kept.</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={doReset} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Reset data</AlertDialogAction></AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving} data-testid="business-save-button">{saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
