import { useEffect, useState } from "react";
import "@/App.css";
import { Toaster } from "@/components/ui/sonner";
import { getEmployee } from "@/lib/api";
import Onboarding from "@/components/Onboarding";
import Workspace from "@/components/Workspace";
import { Loader2 } from "lucide-react";

function App() {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const emp = await getEmployee();
      setEmployee(emp);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  if (loading) {
    return (
      <div className="App flex items-center justify-center min-h-screen">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="App">
      {!employee ? (
        <Onboarding onHired={(emp) => setEmployee(emp)} />
      ) : (
        <Workspace employee={employee} onEmployeeChange={setEmployee} />
      )}
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
