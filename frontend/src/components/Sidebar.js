import { useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { renameThread, deleteThread } from "@/lib/api";
import { initials, modelLabelFor } from "@/lib/constants";
import {
  Plus, MoreHorizontal, Pencil, Trash2, MessageSquare, Settings,
  CheckSquare, ChevronsUpDown, UserPlus, Check, Library, Users,
} from "lucide-react";
import { toast } from "sonner";

export default function Sidebar({
  employees, activeEmployee, onSwitchEmployee, onHireNew, onFire,
  threads, activeThread, onSelect, onNewThread, onThreadUpdated, onThreadDeleted,
  onOpenSettings, onOpenLibrary, taskCount,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [fireTarget, setFireTarget] = useState(null);

  const startEdit = (t) => { setEditingId(t.id); setEditValue(t.title); };
  const commitEdit = async (t) => {
    const title = editValue.trim() || t.title;
    setEditingId(null);
    if (title !== t.title) {
      try { onThreadUpdated(await renameThread(t.id, title)); } catch { toast.error("Could not rename"); }
    }
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try { await deleteThread(deleteTarget.id); onThreadDeleted(deleteTarget.id); toast.success("Conversation deleted"); }
    catch { toast.error("Could not delete"); }
    finally { setDeleteTarget(null); }
  };

  return (
    <div className="h-full flex flex-col bg-muted/40">
      {/* Employee switcher */}
      <div className="p-3 border-b border-border">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center gap-3 rounded-xl bg-card border border-border p-3 hover:border-foreground/20 transition-colors text-left" data-testid="employee-switcher">
              <Avatar className="h-10 w-10">
                <AvatarImage src={activeEmployee.avatar} alt={activeEmployee.name} />
                <AvatarFallback>{initials(activeEmployee.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="font-display font-semibold text-sm truncate">{activeEmployee.name}</div>
                <div className="text-xs text-muted-foreground truncate flex items-center gap-1.5">
                  <span className="truncate">{activeEmployee.role}</span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 shrink-0" data-testid="active-employee-model-badge">{modelLabelFor(activeEmployee)}</Badge>
                </div>
              </div>
              <ChevronsUpDown className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-[260px]" align="start">
            <DropdownMenuLabel className="flex items-center gap-2 text-xs text-muted-foreground">
              <Users className="h-3.5 w-3.5" /> Your team ({employees.length})
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {employees.map((e) => (
              <DropdownMenuItem key={e.id} onClick={() => onSwitchEmployee(e.id)} className="gap-2" data-testid="employee-option">
                <Avatar className="h-7 w-7">
                  <AvatarImage src={e.avatar} alt={e.name} />
                  <AvatarFallback className="text-[10px]">{initials(e.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{e.name}</div>
                  <div className="text-[11px] text-muted-foreground truncate flex items-center gap-1.5">
                    <span className="truncate">{e.role}</span>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5 shrink-0">{modelLabelFor(e)}</Badge>
                  </div>
                </div>
                {e.id === activeEmployee.id && <Check className="h-4 w-4 text-[color:var(--teal)]" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onHireNew} className="gap-2 text-[color:var(--teal)]" data-testid="hire-new-menu-item">
              <UserPlus className="h-4 w-4" /> Hire new employee
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenSettings} className="gap-2">
              <Settings className="h-4 w-4" /> Edit {activeEmployee.name}
            </DropdownMenuItem>
            {employees.length > 1 && (
              <DropdownMenuItem onClick={() => setFireTarget(activeEmployee)} className="gap-2 text-destructive">
                <Trash2 className="h-4 w-4" /> Remove {activeEmployee.name}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="px-3 pt-3 flex gap-2">
        <Button onClick={onNewThread} className="flex-1 h-10 justify-start gap-2" data-testid="new-thread-button">
          <Plus className="h-4 w-4" /> New conversation
        </Button>
      </div>
      <div className="px-3 pt-2">
        <Button variant="outline" onClick={onOpenLibrary} className="w-full h-9 justify-start gap-2" data-testid="open-library-sidebar-button">
          <Library className="h-4 w-4" /> Document Library
        </Button>
      </div>

      <div className="px-3 pt-4 pb-2 flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Conversations</span>
        {taskCount > 0 && (
          <Badge variant="outline" className="gap-1 text-xs">
            <CheckSquare className="h-3 w-3" /> {taskCount} open
          </Badge>
        )}
      </div>

      <ScrollArea className="flex-1 px-3 pb-3 thin-scroll">
        <div className="space-y-1" data-testid="thread-list">
          {threads.length === 0 && (
            <div className="text-sm text-muted-foreground px-2 py-6 text-center">No conversations yet.</div>
          )}
          {threads.map((t) => {
            const active = activeThread?.id === t.id;
            return (
              <div key={t.id} data-testid="thread-list-item" onClick={() => onSelect(t)}
                className={`group flex items-center gap-2 rounded-lg px-3 py-2 cursor-pointer transition-colors ${active ? "bg-card border border-border" : "hover:bg-muted border border-transparent"}`}>
                <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                {editingId === t.id ? (
                  <Input autoFocus value={editValue} onChange={(e) => setEditValue(e.target.value)}
                    onBlur={() => commitEdit(t)}
                    onKeyDown={(e) => { if (e.key === "Enter") commitEdit(t); if (e.key === "Escape") setEditingId(null); }}
                    className="h-7 text-sm" onClick={(e) => e.stopPropagation()} />
                ) : (
                  <span className="text-sm font-medium truncate flex-1">{t.title}</span>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100"><MoreHorizontal className="h-4 w-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); startEdit(t); }}><Pencil className="h-4 w-4 mr-2" /> Rename</DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); setDeleteTarget(t); }}><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      </ScrollArea>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>This removes all messages and documents in “{deleteTarget?.title}”. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!fireTarget} onOpenChange={(o) => !o && setFireTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {fireTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>This permanently deletes {fireTarget?.name}'s conversations, tasks and briefings. Shared memory and the document library are kept.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { onFire(fireTarget); setFireTarget(null); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
