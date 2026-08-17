import { useEffect, useState, useCallback } from "react";
import { listWorkspaces, createWorkspace, listEmployees, workspaceStore, updateWorkspace } from "@/lib/api";
import { applyBranding } from "@/lib/theme";
import { useAuth } from "@/context/AuthContext";
import Onboarding from "@/components/Onboarding";
import Workspace from "@/components/Workspace";
import BusinessSettingsDialog from "@/components/BusinessSettingsDialog";
import FrontDoorDialog from "@/components/FrontDoorDialog";
import { Loader2 } from "lucide-react";

export default function Shell() {
  const { user, signOut } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWsId, setActiveWsId] = useState(workspaceStore.get());
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [businessOpen, setBusinessOpen] = useState(false);
  const [frontDoorOpen, setFrontDoorOpen] = useState(false);

  const activeWs = workspaces.find((w) => w.id === activeWsId) || workspaces[0];

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try { setEmployees(await listEmployees()); }
    catch { setEmployees([]); }
    finally { setLoading(false); }
  }, []);

  const loadWorkspaces = useCallback(async () => {
    const ws = await listWorkspaces();
    setWorkspaces(ws);
    let active = workspaceStore.get();
    if (!active || !ws.find((w) => w.id === active)) {
      active = ws[0]?.id;
      if (active) workspaceStore.set(active);
    }
    setActiveWsId(active);
    return ws;
  }, []);

  useEffect(() => {
    (async () => {
      await loadWorkspaces();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeWs) applyBranding(activeWs.branding);
  }, [activeWs]);

  useEffect(() => {
    if (activeWsId) { workspaceStore.set(activeWsId); loadEmployees(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWsId]);

  const switchWorkspace = (id) => {
    workspaceStore.set(id);
    setActiveWsId(id);
    setEmployees([]);
  };

  const handleCreateWorkspace = async (name) => {
    const ws = await createWorkspace(name);
    setWorkspaces((p) => [...p, ws]);
    switchWorkspace(ws.id);
    return ws;
  };

  const handleWorkspaceUpdated = (ws) => {
    setWorkspaces((p) => p.map((w) => (w.id === ws.id ? ws : w)));
    if (ws.id === activeWsId) applyBranding(ws.branding);
  };

  if (loading && workspaces.length === 0) {
    return <div className="flex items-center justify-center min-h-screen"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!activeWs) {
    return <div className="flex items-center justify-center min-h-screen text-muted-foreground">No workspace found.</div>;
  }

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (employees.length === 0) {
    return <Onboarding onHired={() => loadEmployees()} businessName={activeWs.name} />;
  }

  return (
    <>
      <Workspace
        employees={employees}
        setEmployees={setEmployees}
        user={user}
        onLogout={signOut}
        workspaces={workspaces}
        activeWorkspace={activeWs}
        onSwitchWorkspace={switchWorkspace}
        onCreateWorkspace={handleCreateWorkspace}
        onOpenBusiness={() => setBusinessOpen(true)}
        onOpenFrontDoor={() => setFrontDoorOpen(true)}
      />
      <BusinessSettingsDialog
        open={businessOpen}
        onOpenChange={setBusinessOpen}
        workspace={activeWs}
        onSaved={handleWorkspaceUpdated}
        onReset={loadEmployees}
      />
      <FrontDoorDialog
        open={frontDoorOpen}
        onOpenChange={setFrontDoorOpen}
        workspace={activeWs}
        employees={employees}
        onSaved={handleWorkspaceUpdated}
      />
    </>
  );
}
