import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { updateWorkspace, resetDemo, formatApiError } from "@/lib/api";
import { Loader2, Building2, Upload, RotateCcw } from "lucide-react";
import { toast } from "sonner";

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
