import { useEffect, useState, useCallback } from "react";
import Sidebar from "@/components/Sidebar";
import ChatArea from "@/components/ChatArea";
import RightPanel from "@/components/RightPanel";
import SettingsDialog from "@/components/SettingsDialog";
import HireDialog from "@/components/HireDialog";
import LibraryDialog from "@/components/LibraryDialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/constants";
import { listThreads, createThread, listTasks, updateEmployee, deleteEmployee } from "@/lib/api";
import { PanelRight, Menu, Settings, Sparkles, Library, ChevronsUpDown, Plus, Building2, Globe, LogOut, Check } from "lucide-react";
import { toast } from "sonner";

export default function Workspace({ employees, setEmployees, user, onLogout, workspaces = [], activeWorkspace, onSwitchWorkspace, onCreateWorkspace, onOpenBusiness, onOpenFrontDoor }) {
  const [activeEmployeeId, setActiveEmployeeId] = useState(employees[0]?.id);
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [rightOpen, setRightOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hireOpen, setHireOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [presence, setPresence] = useState("online");
  const [taskCount, setTaskCount] = useState(0);
  const [rightRefreshKey, setRightRefreshKey] = useState(0);

  const activeEmployee = employees.find((e) => e.id === activeEmployeeId) || employees[0];

  const loadThreads = useCallback(async (empId) => {
    const id = empId || activeEmployeeId;
    if (!id) return;
    const t = await listThreads(id);
    setThreads(t);
    if (t.length) {
      setActiveThread((cur) => (cur && t.find((x) => x.id === cur.id) ? cur : t[0]));
    } else {
      const created = await createThread(id);
      setThreads([created]);
      setActiveThread(created);
    }
  }, [activeEmployeeId]);

  const refreshTaskCount = useCallback(async () => {
    if (!activeEmployeeId) return;
    try {
      const tasks = await listTasks(activeEmployeeId);
      setTaskCount(tasks.filter((t) => t.status !== "done").length);
    } catch {}
  }, [activeEmployeeId]);

  useEffect(() => {
    setActiveThread(null);
    loadThreads(activeEmployeeId);
    refreshTaskCount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEmployeeId]);

  const handleNewThread = async () => {
    const created = await createThread(activeEmployeeId);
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

  const handleEmployeeSaved = (emp) => {
    setEmployees((prev) => prev.map((e) => (e.id === emp.id ? emp : e)));
  };

  const handleHired = (emp) => {
    setEmployees((prev) => [...prev, emp]);
    setActiveEmployeeId(emp.id);
    setHireOpen(false);
    toast.success(`${emp.name} joined your team!`);
  };

  const handleFire = async (emp) => {
    try {
      await deleteEmployee(emp.id);
      setEmployees((prev) => {
        const next = prev.filter((e) => e.id !== emp.id);
        if (activeEmployeeId === emp.id) setActiveEmployeeId(next[0]?.id);
        return next;
      });
      toast.success(`${emp.name} was removed.`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not remove employee.");
    }
  };

  const sidebar = (
    <Sidebar
      employees={employees}
      activeEmployee={activeEmployee}
      onSwitchEmployee={(id) => { setActiveEmployeeId(id); setLeftOpen(false); }}
      onHireNew={() => setHireOpen(true)}
      onFire={handleFire}
      threads={threads}
      activeThread={activeThread}
      onSelect={(t) => { setActiveThread(t); setLeftOpen(false); }}
      onNewThread={handleNewThread}
      onThreadUpdated={handleThreadUpdated}
      onThreadDeleted={handleThreadDeleted}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenLibrary={() => setLibraryOpen(true)}
      taskCount={taskCount}
    />
  );

  const rightPanel = (
    <RightPanel
      key={`${activeEmployeeId}-${rightRefreshKey}`}
      thread={activeThread}
      employee={activeEmployee}
      onTasksChanged={refreshTaskCount}
    />
  );

  if (!activeEmployee) return null;

  return (
    <div className="h-screen w-full flex flex-col bg-background overflow-hidden">
      <header className="h-14 shrink-0 border-b border-border flex items-center gap-2 px-3 sm:px-4 bg-background/80 backdrop-blur z-20">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setLeftOpen(true)} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2 font-display font-semibold tracking-tight">
          <Sparkles className="h-4 w-4 text-[color:var(--teal)]" />
          <span className="hidden sm:inline">{activeWorkspace?.name || "Workspace"}</span>
        </div>
        {/* Workspace switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1 h-8 px-2 text-muted-foreground" data-testid="workspace-switcher">
              <ChevronsUpDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[260px]">
            <DropdownMenuLabel className="flex items-center gap-2 text-xs text-muted-foreground"><Building2 className="h-3.5 w-3.5" /> Workspaces</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {workspaces.map((w) => (
              <DropdownMenuItem key={w.id} onClick={() => onSwitchWorkspace?.(w.id)} className="gap-2" data-testid="workspace-option">
                <span className="truncate flex-1">{w.name}</span>
                {w.id === activeWorkspace?.id && <Check className="h-4 w-4 text-[color:var(--teal)]" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 text-[color:var(--teal)]" data-testid="create-workspace-item"
              onClick={async () => { const name = window.prompt("New workspace / client name:"); if (name) { try { await onCreateWorkspace?.(name); toast.success("Workspace created"); } catch { toast.error("Could not create"); } } }}>
              <Plus className="h-4 w-4" /> New workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="ml-1 hidden sm:flex">
          <PresencePill presence={presence} />
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="ghost" size="sm" className="gap-1.5 hidden md:flex" onClick={onOpenFrontDoor} data-testid="open-frontdoor-button">
            <Globe className="h-4 w-4" /> Front Door
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 hidden sm:flex" onClick={() => setLibraryOpen(true)} data-testid="open-library-button">
            <Library className="h-4 w-4" /> Library
          </Button>
          <Button variant="ghost" size="icon" className="xl:hidden" data-testid="right-panel-toggle" onClick={() => setRightOpen(true)} aria-label="Open panel">
            <PanelRight className="h-5 w-5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="ml-1 rounded-full" data-testid="user-menu-trigger">
                <Avatar className="h-8 w-8"><AvatarFallback>{initials(user?.name || user?.email || "U")}</AvatarFallback></Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[220px]">
              <DropdownMenuLabel className="truncate">{user?.name || user?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onOpenBusiness} className="gap-2" data-testid="business-settings-item"><Building2 className="h-4 w-4" /> Business & branding</DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenFrontDoor} className="gap-2"><Globe className="h-4 w-4" /> Public front door</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLogout} className="gap-2 text-destructive" data-testid="logout-item"><LogOut className="h-4 w-4" /> Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_400px]">
        <aside className="hidden lg:block border-r border-border min-h-0 overflow-hidden">{sidebar}</aside>
        <main className="min-h-0 flex flex-col overflow-hidden">
          <ChatArea
            thread={activeThread}
            employee={activeEmployee}
            employees={employees}
            onThinkingChange={(v) => setPresence(v ? "thinking" : "online")}
            onThreadTitleMaybeChanged={() => loadThreads(activeEmployeeId)}
            onDocsOrTasksMaybeChanged={() => setRightRefreshKey((k) => k + 1)}
          />
        </main>
        <aside className="hidden xl:block border-l border-border min-h-0 overflow-hidden">{rightPanel}</aside>
      </div>

      <Sheet open={leftOpen} onOpenChange={setLeftOpen}>
        <SheetContent side="left" className="p-0 w-[300px]">{sidebar}</SheetContent>
      </Sheet>
      <Sheet open={rightOpen} onOpenChange={setRightOpen}>
        <SheetContent side="right" className="p-0 w-[380px] max-w-[90vw]">{rightPanel}</SheetContent>
      </Sheet>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} employee={activeEmployee} onSaved={handleEmployeeSaved} />
      <HireDialog open={hireOpen} onOpenChange={setHireOpen} onHired={handleHired} />
      <LibraryDialog open={libraryOpen} onOpenChange={setLibraryOpen} />
    </div>
  );
}

function PresencePill({ presence }) {
  const thinking = presence === "thinking";
  return (
    <div data-testid="presence-pill" className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium">
      <span className={`h-2 w-2 rounded-full ${thinking ? "bg-[color:var(--teal)] animate-pulse" : "bg-[color:#1F7A4D]"}`} />
      {thinking ? "Thinking…" : "Online"}
    </div>
  );
}
