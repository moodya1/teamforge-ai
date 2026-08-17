import { useEffect, useState } from "react";
import "@/App.css";
import { Toaster } from "@/components/ui/sonner";
import { listEmployees } from "@/lib/api";
import Onboarding from "@/components/Onboarding";
import Workspace from "@/components/Workspace";
import { Loader2 } from "lucide-react";

function App() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const list = await listEmployees();
      setEmployees(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  if (loading) {
    return (
      <div className="App flex items-center justify-center min-h-screen">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="App">
      {employees.length === 0 ? (
        <Onboarding onHired={(emp) => setEmployees([emp])} />
      ) : (
        <Workspace employees={employees} setEmployees={setEmployees} />
      )}
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
