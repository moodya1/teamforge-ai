import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { initials, findModelOption } from "@/lib/constants";
import { Globe, Copy, Check, Volume2, ListPlus } from "lucide-react";

export default function MessageBubble({ message, ownerEmployee, onSpeak, onCreateTask }) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const [tasked, setTasked] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(message.text || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const createTask = () => {
    onCreateTask?.(message);
    setTasked(true);
    setTimeout(() => setTasked(false), 1500);
  };

  if (isUser) {
    return (
      <div className="flex justify-end group">
        <div className="max-w-[85%]">
          <div className="rounded-2xl rounded-tr-md bg-primary text-primary-foreground px-4 py-3">
            <div className="chat-md text-sm leading-6 whitespace-pre-wrap">{message.text}</div>
          </div>
          <div className="mt-1 flex items-center justify-end">
            <button onClick={createTask} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:text-foreground" data-testid="message-create-task-button">
              {tasked ? <Check className="h-3 w-3" /> : <ListPlus className="h-3 w-3" />}
              {tasked ? "Added" : "Task"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const name = message.employee_name || ownerEmployee?.name;
  const avatar = message.employee_avatar || ownerEmployee?.avatar;
  const usedWeb = (message.tools_used || []).length > 0;
  const modelBadge = message.ai_model ? findModelOption(message.ai_provider, message.ai_model).short : null;

  return (
    <div className="flex gap-3 group">
      <Avatar className="h-8 w-8 mt-0.5 shrink-0">
        <AvatarImage src={avatar} alt={name} />
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs text-muted-foreground">{name}</span>
          {modelBadge && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal text-muted-foreground" data-testid="message-model-badge">
              {modelBadge}
            </Badge>
          )}
          {usedWeb && (
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground rounded-full bg-muted px-1.5 py-0.5">
              <Globe className="h-3 w-3" /> web search
            </span>
          )}
        </div>
        <div className="rounded-2xl rounded-tl-md bg-muted/60 border border-border border-l-2 border-l-[color:var(--teal)] px-4 py-3">
          <div className="chat-md text-sm leading-6">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.text || ""}</ReactMarkdown>
          </div>
        </div>
        <div className="mt-1 flex items-center gap-3">
          <button onClick={copy} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:text-foreground">
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
          {"speechSynthesis" in window && (
            <button onClick={() => onSpeak?.(message)} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:text-foreground" data-testid="message-speak-button">
              <Volume2 className="h-3 w-3" /> Speak
            </button>
          )}
          <button onClick={createTask} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:text-foreground" data-testid="message-create-task-button">
            {tasked ? <Check className="h-3 w-3" /> : <ListPlus className="h-3 w-3" />}
            {tasked ? "Added" : "Task"}
          </button>
        </div>
      </div>
    </div>
  );
}
