import { useEffect, useState, useCallback } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { listTasks, createTask, updateTask, deleteTask } from "@/lib/api";
import { Plus, Trash2, GripVertical, Loader2 } from "lucide-react";
import { toast } from "sonner";

const COLUMNS = [
  { key: "todo", label: "To do" },
  { key: "in_progress", label: "In progress" },
  { key: "done", label: "Done" },
];

const STATUS_BADGE = {
  todo: "bg-muted text-foreground",
  in_progress: "bg-[color:rgba(31,166,160,0.14)] text-[color:#178B86]",
  done: "bg-[color:rgba(31,122,77,0.14)] text-[color:#1F7A4D]",
};

export default function TasksBoard({ thread, employee, onChanged }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [status, setStatus] = useState("todo");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const t = await listTasks(employee?.id);
      setTasks(t);
    } catch {
      toast.error("Could not load tasks");
    } finally {
      setLoading(false);
    }
  }, [employee?.id]);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const task = await createTask({ title: title.trim(), description: desc.trim(), status, employee_id: employee?.id || null, thread_id: thread?.id || null });
      setTasks((p) => [task, ...p]);
      setTitle(""); setDesc(""); setStatus("todo"); setOpen(false);
      onChanged?.();
      toast.success("Task added");
    } catch {
      toast.error("Could not add task");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (task, newStatus) => {
    setTasks((p) => p.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)));
    try {
      await updateTask(task.id, { status: newStatus });
      onChanged?.();
    } catch {
      toast.error("Could not update task");
      load();
    }
  };

  const remove = async (task) => {
    setTasks((p) => p.filter((t) => t.id !== task.id));
    try {
      await deleteTask(task.id);
      onChanged?.();
    } catch {
      toast.error("Could not delete task");
      load();
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-3 py-2.5 flex items-center justify-between border-b border-border">
        <span className="text-sm font-medium">Task board</span>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" className="gap-1.5 h-8" data-testid="task-create-button">
              <Plus className="h-4 w-4" /> Add
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New task</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="task-title-input" autoFocus />
              <Textarea placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {COLUMNS.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button onClick={add} disabled={saving || !title.trim()} data-testid="task-save-button">
                {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Add task
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <ScrollArea className="flex-1 thin-scroll">
        <div className="p-3 space-y-4" data-testid="task-board">
          {loading ? (
            <div className="space-y-2">{[0,1,2].map(i => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />)}</div>
          ) : (
            COLUMNS.map((col) => {
              const items = tasks.filter((t) => t.status === col.key);
              return (
                <div key={col.key}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[col.key]}`}>{col.label}</span>
                    <span className="text-xs text-muted-foreground">{items.length}</span>
                  </div>
                  {items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground text-center">No tasks</div>
                  ) : (
                    <div className="space-y-2">
                      {items.map((task) => (
                        <div key={task.id} className="rounded-xl bg-card border border-border p-3 hover:border-foreground/20 transition-colors group" data-testid="task-card">
                          <div className="flex items-start gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium">{task.title}</div>
                              {task.description && <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</div>}
                            </div>
                            <button onClick={() => remove(task)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition" aria-label="Delete task">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="mt-2">
                            <Select value={task.status} onValueChange={(v) => changeStatus(task, v)}>
                              <SelectTrigger className="h-7 text-xs" data-testid="task-status-select"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {COLUMNS.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
