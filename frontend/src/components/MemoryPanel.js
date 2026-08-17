import { useEffect, useState, useCallback } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { listMemories, createMemory, updateMemory, deleteMemory, extractMemory } from "@/lib/api";
import { Plus, Trash2, Pencil, Check, X, Sparkles, Loader2, Brain } from "lucide-react";
import { toast } from "sonner";

export default function MemoryPanel({ thread, employee }) {
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [learning, setLearning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMemories(await listMemories());
    } catch {
      toast.error("Could not load memory");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!newContent.trim()) return;
    try {
      const m = await createMemory(newContent.trim());
      setMemories((p) => [m, ...p]);
      setNewContent(""); setAdding(false);
      toast.success("Memory saved");
    } catch { toast.error("Could not save"); }
  };

  const saveEdit = async (m) => {
    const content = editValue.trim();
    setEditingId(null);
    if (content && content !== m.content) {
      try {
        const updated = await updateMemory(m.id, { content });
        setMemories((p) => p.map((x) => (x.id === m.id ? updated : x)));
      } catch { toast.error("Could not update"); }
    }
  };

  const remove = async (m) => {
    setMemories((p) => p.filter((x) => x.id !== m.id));
    try { await deleteMemory(m.id); } catch { toast.error("Could not delete"); load(); }
  };

  const learn = async () => {
    if (!thread) return;
    setLearning(true);
    try {
      const res = await extractMemory(thread.id);
      if (res.added?.length) {
        setMemories((p) => [...res.added, ...p]);
        toast.success(res.message);
      } else {
        toast.info(res.message || "Nothing new to remember yet.");
      }
    } catch { toast.error("Could not learn from conversation"); }
    finally { setLearning(false); }
  };

  return (
    <div className="h-full flex flex-col" data-testid="memory-panel">
      <div className="px-3 py-2.5 flex items-center justify-between border-b border-border">
        <span className="text-sm font-medium">What {employee.name} remembers</span>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={learn} disabled={learning} data-testid="learn-memory-button">
            {learning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span className="hidden sm:inline">Learn</span>
          </Button>
          <Button size="sm" variant="outline" className="h-8 w-8 p-0" onClick={() => setAdding((v) => !v)} aria-label="Add memory" data-testid="add-memory-button">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 thin-scroll">
        <div className="p-3 space-y-2">
          {adding && (
            <div className="rounded-xl border border-border bg-card p-2">
              <Textarea autoFocus value={newContent} onChange={(e) => setNewContent(e.target.value)} placeholder="e.g. My business focuses on specialty coffee subscriptions." className="min-h-[60px] text-sm" data-testid="memory-input" />
              <div className="flex justify-end gap-1.5 mt-2">
                <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setNewContent(""); }}>Cancel</Button>
                <Button size="sm" onClick={add} data-testid="memory-save-new-button">Save</Button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-2">{[0,1,2].map(i => <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />)}</div>
          ) : memories.length === 0 && !adding ? (
            <div className="text-center py-10">
              <Brain className="h-7 w-7 mx-auto text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground max-w-[220px] mx-auto">
                Nothing remembered yet. Add facts manually or hit “Learn” to extract them from your chat.
              </p>
            </div>
          ) : (
            memories.map((m) => (
              <div key={m.id} className="rounded-xl border border-border bg-card p-3 group" data-testid="memory-item">
                {editingId === m.id ? (
                  <div>
                    <Textarea value={editValue} onChange={(e) => setEditValue(e.target.value)} className="min-h-[60px] text-sm" autoFocus />
                    <div className="flex justify-end gap-1.5 mt-2">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingId(null)}><X className="h-4 w-4" /></Button>
                      <Button size="icon" className="h-7 w-7" onClick={() => saveEdit(m)} data-testid="memory-item-save-button"><Check className="h-4 w-4" /></Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm leading-6">{m.content}</p>
                      {m.category && <Badge variant="outline" className="mt-1.5 text-[10px]">{m.category}</Badge>}
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                      <button onClick={() => { setEditingId(m.id); setEditValue(m.content); }} className="text-muted-foreground hover:text-foreground p-1" data-testid="memory-item-edit-button" aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                      <button onClick={() => remove(m)} className="text-muted-foreground hover:text-destructive p-1" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
