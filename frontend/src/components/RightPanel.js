import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import TasksBoard from "@/components/TasksBoard";
import MemoryPanel from "@/components/MemoryPanel";
import DocumentsPanel from "@/components/DocumentsPanel";
import BriefingsPanel from "@/components/BriefingsPanel";
import { CheckSquare, Brain, FileText, Sun } from "lucide-react";

export default function RightPanel({ thread, employee, onTasksChanged }) {
  return (
    <div className="h-full flex flex-col bg-muted/30">
      <Tabs defaultValue="tasks" className="flex flex-col h-full">
        <div className="px-3 pt-3 pb-2 bg-background/80 backdrop-blur border-b border-border">
          <TabsList className="w-full" data-testid="right-panel-tabs">
            <TabsTrigger value="tasks" data-testid="right-panel-tab-tasks" className="flex-1 gap-1 px-2">
              <CheckSquare className="h-4 w-4" /> <span className="hidden sm:inline">Tasks</span>
            </TabsTrigger>
            <TabsTrigger value="briefings" data-testid="right-panel-tab-briefings" className="flex-1 gap-1 px-2">
              <Sun className="h-4 w-4" /> <span className="hidden sm:inline">Briefings</span>
            </TabsTrigger>
            <TabsTrigger value="memory" data-testid="right-panel-tab-memory" className="flex-1 gap-1 px-2">
              <Brain className="h-4 w-4" /> <span className="hidden sm:inline">Memory</span>
            </TabsTrigger>
            <TabsTrigger value="documents" data-testid="right-panel-tab-documents" className="flex-1 gap-1 px-2">
              <FileText className="h-4 w-4" /> <span className="hidden sm:inline">Docs</span>
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="tasks" className="flex-1 min-h-0 mt-0">
          <TasksBoard thread={thread} employee={employee} onChanged={onTasksChanged} />
        </TabsContent>
        <TabsContent value="briefings" className="flex-1 min-h-0 mt-0">
          <BriefingsPanel employee={employee} />
        </TabsContent>
        <TabsContent value="memory" className="flex-1 min-h-0 mt-0">
          <MemoryPanel thread={thread} employee={employee} />
        </TabsContent>
        <TabsContent value="documents" className="flex-1 min-h-0 mt-0">
          <DocumentsPanel thread={thread} employee={employee} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
