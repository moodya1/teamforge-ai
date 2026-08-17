import { useEffect, useState, useCallback } from "react";
import Sidebar from "@/components/Sidebar";
import ChatArea from "@/components/ChatArea";
import RightPanel from "@/components/RightPanel";
import SettingsDialog from "@/components/SettingsDialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/constants";
import { listThreads, createThread, listTasks } from "@/lib/api";
import { PanelRight, Menu, Settings, Sparkles } from "lucide-react";
import { toast } from "sonner";

export default function Workspace({ employee, onEmployeeChange }) {
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [rightOpen, setRightOpen] = useState(false); // mobile/tablet sheet
  const [leftOpen, setLeftOpen] = useState(false); // mobile sheet
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [presence, setPresence] = useState("online"); // online | thinking
  const [taskCount, setTaskCount] = useState(0);
  const [rightRefreshKey, setRightRefreshKey] = useState(0);

  const loadThreads = useCallback(async () => {
    const t = await listThreads();
    setThreads(t);
    if (t.length && !activeThread) setActiveThread(t[0]);
    if (!t.length) {
      const created = await createThread();
      setThreads([created]);
      setActiveThread(created);
    }
  }, [activeThread]);

  const refreshTaskCount = useCallback(async () => {
    try {
      const tasks = await listTasks();
      setTaskCount(tasks.filter((t) => t.status !== "done").length);
    } catch (e) {}
  }, []);

  useEffect(() => {
    loadThreads();
    refreshTaskCount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNewThread = async () => {
    const created = await createThread();
    setThreads((prev) => [created, ...prev]);
    setActiveThread(created);
    setLeftOpen(false);
  };

  const handleThreadUpdated = (updated) => {
    setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (activeThread?.id === updated.id) setActiveThread(updated);
  };

  const handleThreadDeleted = (id) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeThread?.id === id) setActiveThread(next[0] || null);
      return next;
    });
  };

  const sidebar = (
    <Sidebar
      employee={employee}
      threads={threads}
      activeThread={activeThread}
      onSelect={(t) => {
        setActiveThread(t);
        setLeftOpen(false);
      }}
      onNewThread={handleNewThread}
      onThreadUpdated={handleThreadUpdated}
      onThreadDeleted={handleThreadDeleted}
      onOpenSettings={() => setSettingsOpen(true)}
      taskCount={taskCount}
    />
  );

  const rightPanel = (
    <RightPanel
      key={rightRefreshKey}
      thread={activeThread}
      employee={employee}
      onTasksChanged={refreshTaskCount}
    />
  );

  return (
    <div className="h-screen w-full flex flex-col bg-background overflow-hidden">
      {/* Top bar */}
      <header className="h-14 shrink-0 border-b border-border flex items-center gap-2 px-3 sm:px-4 bg-background/80 backdrop-blur z-20">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setLeftOpen(true)} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2 font-display font-semibold tracking-tight">
          <Sparkles className="h-4 w-4 text-[color:var(--teal)]" />
          <span className="hidden sm:inline">{employee.name}</span>
          <span className="text-muted-foreground font-body font-normal text-sm hidden md:inline">/ {employee.role}</span>
        </div>
        <div className="ml-2 hidden sm:flex">
          <PresencePill presence={presence} />
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(true)} aria-label="Settings" data-testid="open-settings-button">
            <Settings className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="xl:hidden" data-testid="right-panel-toggle" onClick={() => setRightOpen(true)} aria-label="Open panel">
            <PanelRight className="h-5 w-5" />
          </Button>
          <Avatar className="h-8 w-8 ml-1">
            <AvatarImage src={employee.avatar} alt={employee.name} />
            <AvatarFallback>{initials(employee.name)}</AvatarFallback>
          </Avatar>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_400px]">
        <aside className="hidden lg:block border-r border-border min-h-0 overflow-hidden">{sidebar}</aside>
        <main className="min-h-0 flex flex-col overflow-hidden">
          <ChatArea
            thread={activeThread}
            employee={employee}
            onThinkingChange={(v) => setPresence(v ? "thinking" : "online")}
            onThreadTitleMaybeChanged={loadThreads}
            onDocsOrTasksMaybeChanged={() => setRightRefreshKey((k) => k + 1)}
          />
        </main>
        <aside className="hidden xl:block border-l border-border min-h-0 overflow-hidden">{rightPanel}</aside>
      </div>

      {/* Mobile left sheet */}
      <Sheet open={leftOpen} onOpenChange={setLeftOpen}>
        <SheetContent side="left" className="p-0 w-[300px]">{sidebar}</SheetContent>
      </Sheet>
      {/* Mobile/tablet right sheet */}
      <Sheet open={rightOpen} onOpenChange={setRightOpen}>
        <SheetContent side="right" className="p-0 w-[380px] max-w-[90vw]">{rightPanel}</SheetContent>
      </Sheet>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        employee={employee}
        onSaved={onEmployeeChange}
      />
    </div>
  );
}

function PresencePill({ presence }) {
  const thinking = presence === "thinking";
  return (
    <div
      data-testid="presence-pill"
      className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium"
    >
      <span className={`h-2 w-2 rounded-full ${thinking ? "bg-[color:var(--teal)] animate-pulse" : "bg-[color:#1F7A4D]"}`} />
      {thinking ? "Thinking…" : "Online"}
    </div>
  );
}
