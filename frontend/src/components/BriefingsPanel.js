import { useEffect, useState, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listBriefings, runBriefing, deleteBriefing, markBriefingRead, updateEmployee, listThreads } from "@/lib/api";
import { Sun, Play, Trash2, Loader2, Settings2, ChevronDown, Clock, MessageSquare } from "lucide-react";
import { toast } from "sonner";

function fmtDate(iso) {
  try { return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return iso; }
}

export default function BriefingsPanel({ employee }) {
  const [briefings, setBriefings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [enabled, setEnabled] = useState(!!employee.briefing_enabled);
  const [time, setTime] = useState(employee.briefing_time || "08:00");
  const [instructions, setInstructions] = useState(employee.briefing_instructions || "");
  const [postEnabled, setPostEnabled] = useState(!!employee.briefing_post_enabled);
  const [postThreadId, setPostThreadId] = useState(employee.briefing_thread_id || "__auto__");
  const [threads, setThreads] = useState([]);
  const [savingCfg, setSavingCfg] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setBriefings(await listBriefings(employee.id)); } catch { toast.error("Could not load briefings"); }
    finally { setLoading(false); }
  }, [employee.id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    setEnabled(!!employee.briefing_enabled);
    setTime(employee.briefing_time || "08:00");
    setInstructions(employee.briefing_instructions || "");
    setPostEnabled(!!employee.briefing_post_enabled);
    setPostThreadId(employee.briefing_thread_id || "__auto__");
  }, [employee]);

  useEffect(() => {
    if (settingsOpen) {
      listThreads(employee.id).then(setThreads).catch(() => {});
    }
  }, [settingsOpen, employee.id]);

  const runNow = async () => {
    setRunning(true);
    try {
      const b = await runBriefing(employee.id);
      setBriefings((p) => [b, ...p]);
      toast.success(b.posted_thread_id ? `${employee.name} posted a briefing to a conversation.` : `${employee.name} prepared a briefing.`);
    } catch { toast.error("Could not generate briefing"); }
    finally { setRunning(false); }
  };

  const remove = async (b) => {
    setBriefings((p) => p.filter((x) => x.id !== b.id));
    try { await deleteBriefing(b.id); } catch { load(); }
  };

  const saveCfg = async () => {
    setSavingCfg(true);
    try {
      const payload = {
        briefing_enabled: enabled, briefing_time: time, briefing_instructions: instructions,
        briefing_post_enabled: postEnabled,
      };
      if (postThreadId && postThreadId !== "__auto__") payload.briefing_thread_id = postThreadId;
      await updateEmployee(employee.id, payload);
      Object.assign(employee, payload);
      toast.success("Briefing settings saved");
      setSettingsOpen(false);
    } catch { toast.error("Could not save settings"); }
    finally { setSavingCfg(false); }
  };

  return (
    <div className="h-full flex flex-col" data-testid="briefings-panel">
      <div className="px-3 py-2.5 flex items-center justify-between border-b border-border">
        <span className="text-sm font-medium">Daily briefings</span>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => setSettingsOpen((v) => !v)} data-testid="briefing-settings-button">
            <Settings2 className="h-4 w-4" /> <span className="hidden sm:inline">Schedule</span>
          </Button>
          <Button size="sm" className="gap-1.5 h-8" onClick={runNow} disabled={running} data-testid="briefing-run-button">
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Run now
          </Button>
        </div>
      </div>

      {settingsOpen && (
        <div className="p-3 border-b border-border bg-card/60 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium">Auto daily briefing</div>
            <Switch checked={enabled} onCheckedChange={setEnabled} data-testid="briefing-enabled-switch" />
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-9 w-32" data-testid="briefing-time-input" disabled={!enabled} />
            <span className="text-xs text-muted-foreground">server time</span>
          </div>
          <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="What should the briefing focus on? (e.g. summarize open tasks and top news in specialty coffee)" className="min-h-[64px] text-sm" />

          <div className="pt-1 border-t border-border">
            <div className="flex items-center justify-between mt-2">
              <div className="text-sm font-medium flex items-center gap-1.5"><MessageSquare className="h-4 w-4" /> Post to a conversation</div>
              <Switch checked={postEnabled} onCheckedChange={setPostEnabled} data-testid="briefing-post-switch" />
            </div>
            {postEnabled && (
              <div className="mt-2">
                <Select value={postThreadId} onValueChange={setPostThreadId}>
                  <SelectTrigger data-testid="briefing-thread-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__auto__">Auto — “☀️ Daily Briefings” thread</SelectItem>
                    {threads.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground mt-1">Each briefing is also dropped into this conversation.</p>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button size="sm" onClick={saveCfg} disabled={savingCfg} data-testid="briefing-save-schedule-button">{savingCfg && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save settings</Button>
          </div>
        </div>
      )}

      <ScrollArea className="flex-1 thin-scroll">
        <div className="p-3 space-y-2">
          {loading ? (
            <div className="space-y-2">{[0,1].map(i => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />)}</div>
          ) : briefings.length === 0 ? (
            <div className="text-center py-10">
              <Sun className="h-7 w-7 mx-auto text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground max-w-[240px] mx-auto">No briefings yet. Hit “Run now” to get one instantly, or set a daily schedule.</p>
            </div>
          ) : (
            briefings.map((b, idx) => (
              <Collapsible key={b.id} defaultOpen={idx === 0} className="rounded-xl border border-border bg-card" data-testid="briefing-item">
                <div className="flex items-center gap-2 p-3">
                  <div className="rounded-lg p-1.5 bg-[color:rgba(200,241,105,0.35)] text-[color:#0E1B16]"><Sun className="h-4 w-4" /></div>
                  <CollapsibleTrigger className="flex-1 flex items-center gap-2 text-left">
                    <span className="text-sm font-medium">Briefing</span>
                    <span className="text-xs text-muted-foreground">{fmtDate(b.created_at)}</span>
                    <ChevronDown className="h-4 w-4 ml-auto text-muted-foreground" />
                  </CollapsibleTrigger>
                  <button onClick={() => remove(b)} className="text-muted-foreground hover:text-destructive p-1" aria-label="Delete briefing"><Trash2 className="h-4 w-4" /></button>
                </div>
                <CollapsibleContent>
                  <div className="px-3 pb-3 chat-md text-sm leading-6 border-t border-border pt-3">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{b.content}</ReactMarkdown>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
