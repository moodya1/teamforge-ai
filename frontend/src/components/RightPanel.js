import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import TasksBoard from "@/components/TasksBoard";
import MemoryPanel from "@/components/MemoryPanel";
import DocumentsPanel from "@/components/DocumentsPanel";
import { CheckSquare, Brain, FileText } from "lucide-react";

export default function RightPanel({ thread, employee, onTasksChanged }) {
  return (
    <div className="h-full flex flex-col bg-muted/30">
      <Tabs defaultValue="tasks" className="flex flex-col h-full">
        <div className="px-3 pt-3 pb-2 bg-background/80 backdrop-blur border-b border-border">
          <TabsList className="w-full" data-testid="right-panel-tabs">
            <TabsTrigger value="tasks" data-testid="right-panel-tab-tasks" className="flex-1 gap-1.5">
              <CheckSquare className="h-4 w-4" /> Tasks
            </TabsTrigger>
            <TabsTrigger value="memory" data-testid="right-panel-tab-memory" className="flex-1 gap-1.5">
              <Brain className="h-4 w-4" /> Memory
            </TabsTrigger>
            <TabsTrigger value="documents" data-testid="right-panel-tab-documents" className="flex-1 gap-1.5">
              <FileText className="h-4 w-4" /> Docs
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="tasks" className="flex-1 min-h-0 mt-0">
          <TasksBoard thread={thread} employee={employee} onChanged={onTasksChanged} />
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
