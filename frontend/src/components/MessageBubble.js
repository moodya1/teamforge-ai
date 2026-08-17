import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/constants";
import { Globe, Copy, Check } from "lucide-react";

export default function MessageBubble({ message, employee }) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(message.text || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%]">
          <div className="rounded-2xl rounded-tr-md bg-primary text-primary-foreground px-4 py-3">
            <div className="chat-md text-sm leading-6 whitespace-pre-wrap">{message.text}</div>
          </div>
        </div>
      </div>
    );
  }

  const usedWeb = (message.tools_used || []).length > 0;

  return (
    <div className="flex gap-3 group">
      <Avatar className="h-8 w-8 mt-0.5 shrink-0">
        <AvatarImage src={employee.avatar} alt={employee.name} />
        <AvatarFallback>{initials(employee.name)}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs text-muted-foreground">{employee.name}</span>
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
        <button onClick={copy} className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:text-foreground">
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
