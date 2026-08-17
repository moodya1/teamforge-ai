import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getPublicMeta, submitPublicLead, streamPublicChat } from "@/lib/api";
import { applyBranding } from "@/lib/theme";
import { initials } from "@/lib/constants";
import { Send, Loader2, Building2, Sparkles, X } from "lucide-react";

function visitorId(slug) {
  const key = `de_visitor_${slug}`;
  let v = localStorage.getItem(key);
  if (!v) { v = "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(key, v); }
  return v;
}

export default function PublicChat() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const embed = params.get("embed") === "1";

  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ok | error
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadDone, setLeadDone] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");

  const scrollRef = useRef(null);
  const vid = visitorId(slug);

  useEffect(() => {
    (async () => {
      try {
        const m = await getPublicMeta(slug);
        setMeta(m);
        applyBranding(m.branding);
        setStatus("ok");
        if (m.greeting) setMessages([{ role: "assistant", text: m.greeting, id: "greet" }]);
        if (m.lead_capture_enabled && !localStorage.getItem(`de_lead_${slug}`)) setLeadOpen(true);
      } catch { setStatus("error"); }
    })();
  }, [slug]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, streamText]);

  const send = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");
    setMessages((p) => [...p, { role: "user", text, id: `u-${Date.now()}` }]);
    setStreaming(true); setStreamText("");
    let acc = "";
    await streamPublicChat({
      slug, visitorId: vid, message: text,
      onDelta: (c) => { acc += c; setStreamText(acc); },
      onDone: () => { setStreaming(false); if (acc.trim()) setMessages((p) => [...p, { role: "assistant", text: acc, id: `a-${Date.now()}` }]); setStreamText(""); },
      onError: () => { setStreaming(false); setMessages((p) => [...p, { role: "assistant", text: "Sorry, something went wrong. Please try again.", id: `e-${Date.now()}` }]); setStreamText(""); },
    });
  };

  const submitLead = async () => {
    try { await submitPublicLead(slug, { visitor_id: vid, name: leadName, email: leadEmail, message: "" }); localStorage.setItem(`de_lead_${slug}`, "1"); } catch {}
    setLeadDone(true); setLeadOpen(false);
  };

  if (status === "loading") return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (status === "error") return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6 text-center">
      <div><Building2 className="h-8 w-8 mx-auto text-muted-foreground" /><p className="mt-3 text-muted-foreground">This chat isn't available right now.</p></div>
    </div>
  );

  const emp = meta.employee;
  const logo = meta.branding?.logo_url;

  return (
    <div className={`${embed ? "h-screen" : "min-h-screen"} flex flex-col bg-background`}>
      {/* Header */}
      <header className="shrink-0 bg-primary text-primary-foreground px-4 py-3 flex items-center gap-3">
        {logo ? <img src={logo} alt={meta.name} className="h-9 w-9 rounded-lg bg-white/10 object-contain p-0.5" /> : <div className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center"><Sparkles className="h-4 w-4" /></div>}
        <div className="min-w-0">
          <div className="font-display font-semibold leading-tight truncate">{meta.name}</div>
          {emp && <div className="text-xs text-primary-foreground/70 truncate">{emp.name} · {emp.role}</div>}
        </div>
        <span className="ml-auto flex items-center gap-1.5 text-xs bg-white/10 rounded-full px-2 py-1"><span className="h-2 w-2 rounded-full bg-[color:#7CE0B0]" /> Online</span>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto thin-scroll px-4 py-4">
        <div className="mx-auto w-full max-w-2xl space-y-4">
          {messages.map((m) => (
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end"><div className="max-w-[85%] rounded-2xl rounded-tr-md bg-primary text-primary-foreground px-4 py-2.5"><div className="text-sm whitespace-pre-wrap">{m.text}</div></div></div>
            ) : (
              <div key={m.id} className="flex gap-2.5">
                <Avatar className="h-8 w-8 mt-0.5 shrink-0"><AvatarImage src={emp?.avatar} /><AvatarFallback>{initials(emp?.name || meta.name)}</AvatarFallback></Avatar>
                <div className="rounded-2xl rounded-tl-md bg-muted/70 border border-border px-4 py-2.5 max-w-[85%]"><div className="chat-md text-sm leading-6"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown></div></div>
              </div>
            )
          ))}
          {streaming && (
            <div className="flex gap-2.5">
              <Avatar className="h-8 w-8 mt-0.5 shrink-0"><AvatarImage src={emp?.avatar} /><AvatarFallback>{initials(emp?.name || meta.name)}</AvatarFallback></Avatar>
              <div className="rounded-2xl rounded-tl-md bg-muted/70 border border-border px-4 py-2.5 max-w-[85%]">
                {streamText ? <div className="chat-md text-sm leading-6"><ReactMarkdown remarkPlugins={[remarkGfm]}>{streamText}</ReactMarkdown><span className="stream-caret" /></div> : <div className="inline-flex items-center gap-1"><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" /></div>}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lead form */}
      {leadOpen && !leadDone && (
        <div className="shrink-0 border-t border-border bg-card px-4 py-3">
          <div className="mx-auto w-full max-w-2xl">
            <div className="flex items-center justify-between mb-2"><span className="text-sm font-medium">Introduce yourself (optional)</span><button onClick={() => { setLeadOpen(false); localStorage.setItem(`de_lead_${slug}`, "1"); }} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button></div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Name" data-testid="lead-name" />
              <Input value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)} placeholder="Email" type="email" data-testid="lead-email" />
              <Button onClick={submitLead} data-testid="lead-submit">Continue</Button>
            </div>
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="shrink-0 border-t border-border bg-background p-3">
        <div className="mx-auto w-full max-w-2xl flex items-end gap-2">
          <Textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Type your message…" className="min-h-[44px] max-h-32 resize-none" data-testid="public-composer" disabled={streaming} />
          <Button onClick={send} disabled={!input.trim() || streaming} className="h-11 gap-1.5" data-testid="public-send"><Send className="h-4 w-4" /></Button>
        </div>
        {!embed && <p className="text-center text-[11px] text-muted-foreground mt-2">Powered by Digital Employee</p>}
      </div>
    </div>
  );
}
