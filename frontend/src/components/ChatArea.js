import { useEffect, useRef, useState, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import MessageBubble from "@/components/MessageBubble";
import { getMessages, streamChat, uploadDocument, createTask } from "@/lib/api";
import { initials } from "@/lib/constants";
import { useSpeech } from "@/hooks/useSpeech";
import { toast } from "sonner";
import {
  Send, Square, Paperclip, Globe, ArrowDown, Loader2, Sparkles,
  AlertCircle, Wrench, Mic, Volume2, VolumeX, Users, X,
} from "lucide-react";

export default function ChatArea({ thread, employee, employees = [], onThinkingChange, onThreadTitleMaybeChanged, onDocsOrTasksMaybeChanged }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [toolActive, setToolActive] = useState(null);
  const [webSearch, setWebSearch] = useState(true);
  const [error, setError] = useState(null);
  const [showJump, setShowJump] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [responder, setResponder] = useState(null); // teammate handoff for next message

  const { supported, listening, speaking, startListening, stopListening, speak, stopSpeaking } = useSpeech();

  const scrollRef = useRef(null);
  const viewportRef = useRef(null);
  const abortRef = useRef(null);
  const fileRef = useRef(null);
  const autoScrollRef = useRef(true);

  const teammates = employees.filter((e) => e.id !== employee?.id);

  const employeeById = useCallback((id) => employees.find((e) => e.id === id), [employees]);

  const speakMessage = useCallback((msg) => {
    const emp = employeeById(msg.employee_id) || employee;
    speak(msg.text, { voiceName: emp?.voice_name, pitch: emp?.voice_pitch, rate: emp?.voice_rate });
  }, [employeeById, employee, speak]);

  const loadMessages = useCallback(async () => {
    if (!thread) { setMessages([]); return; }
    setLoading(true);
    setError(null);
    try { setMessages(await getMessages(thread.id)); }
    catch { setError("Could not load messages."); }
    finally { setLoading(false); }
  }, [thread]);

  useEffect(() => { setResponder(null); loadMessages(); }, [loadMessages]);

  const scrollToBottom = useCallback((smooth = true) => {
    const vp = viewportRef.current;
    if (vp) vp.scrollTo({ top: vp.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  useEffect(() => { if (autoScrollRef.current) scrollToBottom(false); }, [messages, scrollToBottom]);
  useEffect(() => { if (autoScrollRef.current && streaming) scrollToBottom(false); }, [streamText, streaming, scrollToBottom]);

  const onScroll = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const nearBottom = vp.scrollHeight - vp.scrollTop - vp.clientHeight < 80;
    autoScrollRef.current = nearBottom;
    setShowJump(!nearBottom);
  };

  useEffect(() => {
    const root = scrollRef.current;
    const vp = root?.querySelector("[data-radix-scroll-area-viewport]");
    viewportRef.current = vp;
    if (vp) vp.addEventListener("scroll", onScroll);
    return () => vp && vp.removeEventListener("scroll", onScroll);
  }, [thread, loading]);

  const send = async () => {
    const text = input.trim();
    if (!text || streaming || !thread) return;
    stopSpeaking();
    if (listening) stopListening();
    setError(null);
    setInput("");
    const isFirst = messages.length === 0;
    const activeResponder = responder || employee;
    const userMsg = { id: `tmp-${Date.now()}`, role: "user", text, created_at: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    setStreaming(true);
    setStreamText("");
    setToolActive(null);
    onThinkingChange?.(true);
    autoScrollRef.current = true;

    const controller = new AbortController();
    abortRef.current = controller;

    let acc = "";
    await streamChat({
      threadId: thread.id,
      message: text,
      webSearch,
      responderEmployeeId: responder?.id || null,
      signal: controller.signal,
      onDelta: (c) => { acc += c; setStreamText(acc); },
      onTool: (name) => setToolActive(name),
      onDone: async (evt) => {
        setStreaming(false);
        onThinkingChange?.(false);
        setToolActive(null);
        if (acc.trim()) {
          const msg = {
            id: evt?.message_id || `a-${Date.now()}`,
            role: "assistant",
            text: acc,
            tools_used: evt?.tools_used || [],
            employee_id: evt?.employee_id || activeResponder?.id,
            employee_name: evt?.employee_name || activeResponder?.name,
            employee_avatar: evt?.employee_avatar || activeResponder?.avatar,
          };
          setMessages((prev) => [...prev, msg]);
          if (autoSpeak && !evt?.aborted) {
            const emp = employeeById(msg.employee_id) || activeResponder;
            speak(acc, { voiceName: emp?.voice_name, pitch: emp?.voice_pitch, rate: emp?.voice_rate });
          }
        }
        setStreamText("");
        setResponder(null);
        if (isFirst) onThreadTitleMaybeChanged?.();
      },
      onError: (e) => {
        setStreaming(false);
        onThinkingChange?.(false);
        setToolActive(null);
        setError(e.message || "Something went wrong while generating a reply.");
        setStreamText("");
      },
    });
    abortRef.current = null;
  };

  const stop = () => abortRef.current?.abort();

  const toggleMic = () => {
    if (listening) { stopListening(); return; }
    stopSpeaking();
    startListening((transcript) => setInput(transcript));
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !thread) return;
    setUploading(true);
    try {
      const doc = await uploadDocument(thread.id, file);
      toast.success(`Added “${doc.name}” — ${employee.name} can read it now.`);
      onDocsOrTasksMaybeChanged?.();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Upload failed.");
    } finally { setUploading(false); }
  };

  const handleCreateTask = async (msg) => {
    const raw = (msg.text || "").trim();
    const firstLine = raw.split("\n").find((l) => l.trim()) || raw;
    const title = firstLine.replace(/[#*`>_-]/g, "").trim().slice(0, 90) || "New task";
    const owner = employeeById(msg.employee_id) || employee;
    try {
      await createTask({
        title,
        description: raw.slice(0, 1500),
        status: "todo",
        employee_id: owner?.id || employee?.id,
        thread_id: thread?.id || null,
      });
      toast.success(`Task added for ${owner?.name || employee?.name}`);
      onDocsOrTasksMaybeChanged?.();
    } catch {
      toast.error("Could not create task");
    }
  };

  const streamingResponder = responder || employee;

  if (!thread) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="text-center">
          <Sparkles className="h-8 w-8 mx-auto text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">Pick a conversation to start working.</p>
        </div>
      </div>
    );
  }

  const empty = !loading && messages.length === 0 && !streaming;

  return (
    <div className="flex-1 min-h-0 flex flex-col relative">
      <ScrollArea className="flex-1 thin-scroll" ref={scrollRef}>
        <div className="mx-auto w-full max-w-3xl px-4 md:px-6 py-6" data-testid="chat-message-list">
          {loading && (
            <div className="space-y-4" data-testid="loading-skeleton">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-3">
                  <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
                  <div className="flex-1 h-16 rounded-2xl bg-muted animate-pulse" />
                </div>
              ))}
            </div>
          )}

          {empty && (
            <div className="text-center py-16">
              <Avatar className="h-14 w-14 mx-auto">
                <AvatarImage src={employee.avatar} alt={employee.name} />
                <AvatarFallback>{initials(employee.name)}</AvatarFallback>
              </Avatar>
              <h3 className="mt-4 text-lg font-display font-semibold">Hi, I’m {employee.name}.</h3>
              <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                Your {employee.role}. Ask me anything, upload a document, or give me a task to get started.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 justify-center">
                {["Draft a plan for this week", "Summarize a document I’ll upload", "Research a topic for me"].map((s) => (
                  <button key={s} onClick={() => setInput(s)} className="text-xs rounded-full border border-border bg-card px-3 py-1.5 hover:bg-muted transition-colors">{s}</button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-5">
            {messages.map((m) => (
              <MessageBubble key={m.id} message={m} ownerEmployee={employee} onSpeak={speakMessage} onCreateTask={handleCreateTask} />
            ))}

            {streaming && (
              <div className="flex gap-3">
                <Avatar className="h-8 w-8 mt-0.5 shrink-0">
                  <AvatarImage src={streamingResponder?.avatar} alt={streamingResponder?.name} />
                  <AvatarFallback>{initials(streamingResponder?.name)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground mb-1">{streamingResponder?.name}</div>
                  {toolActive && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground mb-1.5 rounded-full bg-muted px-2 py-0.5">
                      <Wrench className="h-3 w-3" /> using {toolActive}…
                    </div>
                  )}
                  <div className="rounded-2xl rounded-tl-md bg-muted/60 border border-border border-l-2 border-l-[color:var(--teal)] px-4 py-3">
                    {streamText ? (
                      <div className="chat-md text-sm leading-6">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamText}</ReactMarkdown>
                        <span className="stream-caret" />
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1" data-testid="typing-indicator">
                        <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {error && (
            <Alert variant="destructive" className="mt-4" data-testid="error-alert">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Something went wrong</AlertTitle>
              <AlertDescription className="flex items-center justify-between gap-3">
                <span>{error}</span>
                <Button size="sm" variant="outline" data-testid="retry-button" onClick={send}>Retry</Button>
              </AlertDescription>
            </Alert>
          )}
        </div>
      </ScrollArea>

      {showJump && (
        <button data-testid="jump-to-latest" onClick={() => { autoScrollRef.current = true; scrollToBottom(true); setShowJump(false); }}
          className="absolute bottom-32 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-full border border-border bg-card shadow-sm px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors">
          <ArrowDown className="h-3.5 w-3.5" /> Jump to latest
        </button>
      )}

      {/* Composer */}
      <div className="shrink-0 border-t border-border bg-background p-3 md:p-4">
        <div className="mx-auto w-full max-w-3xl">
          {responder && (
            <div className="mb-2 flex items-center gap-2 text-xs" data-testid="handoff-banner">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:rgba(31,166,160,0.14)] text-[color:#178B86] px-2.5 py-1 font-medium">
                <Users className="h-3.5 w-3.5" /> {responder.name} ({responder.role}) will reply next
                <button onClick={() => setResponder(null)} className="ml-1 hover:text-foreground"><X className="h-3 w-3" /></button>
              </span>
            </div>
          )}
          <div className="rounded-2xl border border-border bg-card p-2" data-testid="chat-composer">
            <Textarea
              data-testid="composer-textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={`Message ${streamingResponder?.name}…  (Enter to send, Shift+Enter for newline)`}
              className="min-h-[48px] max-h-40 resize-none border-0 focus-visible:ring-0 shadow-none bg-transparent"
              disabled={streaming}
            />
            <div className="flex items-center gap-1.5 px-1 pt-1 flex-wrap">
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" onChange={handleUpload} />
              <Button type="button" variant="ghost" size="sm" className="gap-1.5 h-8 text-muted-foreground" data-testid="doc-upload-button" onClick={() => fileRef.current?.click()} disabled={uploading || streaming}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
                <span className="hidden sm:inline">Attach</span>
              </Button>

              {teammates.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="gap-1.5 h-8 text-muted-foreground" data-testid="handoff-button" disabled={streaming}>
                      <Users className="h-4 w-4" />
                      <span className="hidden sm:inline">Bring in teammate</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-[240px]">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Ask a teammate to reply next</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {teammates.map((t) => (
                      <DropdownMenuItem key={t.id} onClick={() => setResponder(t)} className="gap-2" data-testid="handoff-teammate-option">
                        <Avatar className="h-6 w-6"><AvatarImage src={t.avatar} /><AvatarFallback className="text-[10px]">{initials(t.name)}</AvatarFallback></Avatar>
                        <div className="min-w-0"><div className="text-sm font-medium truncate">{t.name}</div><div className="text-[11px] text-muted-foreground truncate">{t.role}</div></div>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                <Globe className="h-4 w-4" />
                <span className="hidden sm:inline">Web</span>
                <Switch checked={webSearch} onCheckedChange={setWebSearch} data-testid="web-search-toggle" className="scale-90" />
              </label>

              {supported.stt && (
                <Button type="button" variant={listening ? "default" : "ghost"} size="sm" className={`gap-1.5 h-8 ${listening ? "" : "text-muted-foreground"}`} data-testid="mic-button" onClick={toggleMic} disabled={streaming} aria-label="Dictate with voice">
                  <Mic className={`h-4 w-4 ${listening ? "animate-pulse" : ""}`} />
                  <span className="hidden sm:inline">{listening ? "Listening…" : "Speak"}</span>
                </Button>
              )}
              {supported.tts && (
                <Button type="button" variant="ghost" size="sm" className={`gap-1.5 h-8 ${autoSpeak ? "text-[color:var(--teal)]" : "text-muted-foreground"}`} data-testid="speak-toggle-button" onClick={() => { if (speaking) stopSpeaking(); setAutoSpeak((v) => !v); }} aria-label="Toggle spoken replies">
                  {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  <span className="hidden sm:inline">{speaking ? "Speaking…" : "Voice"}</span>
                </Button>
              )}

              <div className="ml-auto">
                {streaming ? (
                  <Button type="button" variant="secondary" size="sm" className="gap-1.5 h-9" data-testid="chat-stop-button" onClick={stop}>
                    <Square className="h-3.5 w-3.5" /> Stop
                  </Button>
                ) : (
                  <Button type="button" size="sm" className="gap-1.5 h-9" data-testid="chat-send-button" onClick={send} disabled={!input.trim()}>
                    <Send className="h-4 w-4" /> Send
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
