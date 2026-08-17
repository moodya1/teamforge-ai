import { useEffect, useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { updateWorkspace, listLeads, formatApiError } from "@/lib/api";
import { Globe, Loader2, Copy, Check, Code, ExternalLink, Users } from "lucide-react";
import { toast } from "sonner";

export default function FrontDoorDialog({ open, onOpenChange, workspace, employees = [], onSaved }) {
  const [enabled, setEnabled] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [greeting, setGreeting] = useState("");
  const [leadCapture, setLeadCapture] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState("");
  const [leads, setLeads] = useState([]);

  const origin = window.location.origin;
  const shareUrl = `${origin}/c/${workspace?.slug}`;
  const embedSnippet = `<script>\n(function(){var d=document,s=d.createElement('iframe');\ns.src='${origin}/c/${workspace?.slug}?embed=1';\ns.style.cssText='position:fixed;bottom:20px;right:20px;width:390px;height:600px;max-width:92vw;max-height:80vh;border:0;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.18);z-index:2147483000;';\ns.title='Chat with us';d.body.appendChild(s);})();\n</script>`;

  const loadLeads = useCallback(async () => {
    try { setLeads(await listLeads()); } catch {}
  }, []);

  useEffect(() => {
    if (workspace) {
      setEnabled(!!workspace.public_enabled);
      setEmployeeId(workspace.public_employee_id || employees[0]?.id || "");
      setGreeting(workspace.greeting || "Hi! How can I help you today?");
      setLeadCapture(workspace.lead_capture_enabled !== false);
    }
    if (open) loadLeads();
  }, [workspace, open, employees, loadLeads]);

  const save = async () => {
    setSaving(true);
    try {
      const ws = await updateWorkspace(workspace.id, {
        public_enabled: enabled, public_employee_id: employeeId, greeting, lead_capture_enabled: leadCapture,
      });
      onSaved?.(ws);
      toast.success("Front door updated");
    } catch (e) { toast.error(formatApiError(e, "Could not save")); }
    finally { setSaving(false); }
  };

  const copy = (text, key) => { navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 1500); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto" data-testid="frontdoor-settings">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Globe className="h-5 w-5" /> Public front door</DialogTitle>
          <DialogDescription>A branded chat your website visitors can use without logging in.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div><div className="text-sm font-medium">Enable public chat</div><div className="text-xs text-muted-foreground">Turn your front door on or off.</div></div>
            <Switch checked={enabled} onCheckedChange={setEnabled} data-testid="frontdoor-enable-switch" />
          </div>
          <div>
            <label className="text-sm font-medium">Public-facing employee</label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger className="mt-1.5" data-testid="frontdoor-employee-select"><SelectValue placeholder="Choose an employee" /></SelectTrigger>
              <SelectContent>{employees.map((e) => <SelectItem key={e.id} value={e.id}>{e.name} · {e.role}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><label className="text-sm font-medium">Welcome greeting</label><Textarea value={greeting} onChange={(e) => setGreeting(e.target.value)} className="mt-1.5 min-h-[56px]" data-testid="frontdoor-greeting" /></div>
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div><div className="text-sm font-medium">Capture leads</div><div className="text-xs text-muted-foreground">Ask visitors for name/email and save chats.</div></div>
            <Switch checked={leadCapture} onCheckedChange={setLeadCapture} data-testid="frontdoor-lead-switch" />
          </div>

          <div className="flex justify-end"><Button onClick={save} disabled={saving} data-testid="frontdoor-save-button">{saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save front door</Button></div>

          {enabled && (
            <div className="space-y-3 pt-1 border-t border-border">
              <div>
                <label className="text-sm font-medium">Shareable link</label>
                <div className="mt-1.5 flex gap-2">
                  <Input readOnly value={shareUrl} className="font-mono text-xs" data-testid="frontdoor-share-url" />
                  <Button variant="outline" size="icon" onClick={() => copy(shareUrl, "url")}>{copied === "url" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</Button>
                  <Button variant="outline" size="icon" asChild><a href={shareUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a></Button>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium flex items-center gap-1.5"><Code className="h-4 w-4" /> Embed widget</label>
                <Textarea readOnly value={embedSnippet} className="mt-1.5 font-mono text-[11px] min-h-[110px]" data-testid="frontdoor-embed-snippet" />
                <Button variant="outline" size="sm" className="mt-2 gap-1.5" onClick={() => copy(embedSnippet, "embed")}>{copied === "embed" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy snippet</Button>
              </div>
            </div>
          )}

          <div className="pt-1 border-t border-border">
            <div className="text-sm font-medium flex items-center gap-1.5 mb-2"><Users className="h-4 w-4" /> Leads ({leads.length})</div>
            {leads.length === 0 ? (
              <p className="text-xs text-muted-foreground">No leads captured yet.</p>
            ) : (
              <ScrollArea className="max-h-40"><div className="space-y-2 pr-2">
                {leads.map((l) => (
                  <div key={l.id} className="rounded-lg border border-border p-2 text-sm" data-testid="lead-row">
                    <div className="font-medium">{l.name || "Anonymous"} {l.email && <span className="text-muted-foreground font-normal">· {l.email}</span>}</div>
                    {l.message && <div className="text-xs text-muted-foreground mt-0.5">{l.message}</div>}
                  </div>
                ))}
              </div></ScrollArea>
            )}
          </div>
        </div>
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
