import { useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { renameThread, deleteThread } from "@/lib/api";
import { initials } from "@/lib/constants";
import { Plus, MoreHorizontal, Pencil, Trash2, MessageSquare, Settings, CheckSquare } from "lucide-react";
import { toast } from "sonner";

export default function Sidebar({
  employee,
  threads,
  activeThread,
  onSelect,
  onNewThread,
  onThreadUpdated,
  onThreadDeleted,
  onOpenSettings,
  taskCount,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const startEdit = (t) => {
    setEditingId(t.id);
    setEditValue(t.title);
  };
  const commitEdit = async (t) => {
    const title = editValue.trim() || t.title;
    setEditingId(null);
    if (title !== t.title) {
      try {
        const updated = await renameThread(t.id, title);
        onThreadUpdated(updated);
      } catch {
        toast.error("Could not rename");
      }
    }
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteThread(deleteTarget.id);
      onThreadDeleted(deleteTarget.id);
      toast.success("Conversation deleted");
    } catch {
      toast.error("Could not delete");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="h-full flex flex-col bg-muted/40">
      {/* Employee mini profile */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center gap-3 rounded-xl bg-card border border-border p-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={employee.avatar} alt={employee.name} />
            <AvatarFallback>{initials(employee.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="font-display font-semibold text-sm truncate">{employee.name}</div>
            <div className="text-xs text-muted-foreground truncate">{employee.role}</div>
          </div>
          <Button variant="ghost" size="icon" className="ml-auto h-8 w-8" onClick={onOpenSettings} aria-label="Edit employee">
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="px-3 pt-3">
        <Button onClick={onNewThread} className="w-full h-10 justify-start gap-2" data-testid="new-thread-button">
          <Plus className="h-4 w-4" /> New conversation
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

      <ScrollArea className="flex-1 px-3 pb-3">
        <div className="space-y-1" data-testid="thread-list">
          {threads.length === 0 && (
            <div className="text-sm text-muted-foreground px-2 py-6 text-center">No conversations yet.</div>
          )}
          {threads.map((t) => {
            const active = activeThread?.id === t.id;
            return (
              <div
                key={t.id}
                data-testid="thread-list-item"
                onClick={() => onSelect(t)}
                className={`group flex items-center gap-2 rounded-lg px-3 py-2 cursor-pointer transition-colors ${
                  active ? "bg-card border border-border" : "hover:bg-muted border border-transparent"
                }`}
              >
                <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                {editingId === t.id ? (
                  <Input
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={() => commitEdit(t)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitEdit(t);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    className="h-7 text-sm"
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span className="text-sm font-medium truncate flex-1">{t.title}</span>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); startEdit(t); }}>
                      <Pencil className="h-4 w-4 mr-2" /> Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); setDeleteTarget(t); }}>
                      <Trash2 className="h-4 w-4 mr-2" /> Delete
                    </DropdownMenuItem>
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
            <AlertDialogDescription>
              This removes all messages and documents in “{deleteTarget?.title}”. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
