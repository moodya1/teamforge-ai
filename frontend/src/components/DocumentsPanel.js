import { useEffect, useState, useCallback, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listDocuments, uploadDocument, deleteDocument } from "@/lib/api";
import { Upload, Trash2, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

function fmtSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const KIND_COLORS = {
  pdf: "bg-[color:rgba(180,35,24,0.12)] text-[color:#B42318]",
  docx: "bg-[color:rgba(31,166,160,0.14)] text-[color:#178B86]",
  txt: "bg-muted text-foreground",
};

export default function DocumentsPanel({ thread, employee }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    if (!thread) { setDocs([]); setLoading(false); return; }
    setLoading(true);
    try {
      setDocs(await listDocuments(thread.id));
    } catch { toast.error("Could not load documents"); }
    finally { setLoading(false); }
  }, [thread]);

  useEffect(() => { load(); }, [load]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !thread) return;
    setUploading(true);
    try {
      const doc = await uploadDocument(thread.id, file);
      setDocs((p) => [doc, ...p]);
      toast.success(`Added “${doc.name}”`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally { setUploading(false); }
  };

  const remove = async (doc) => {
    setDocs((p) => p.filter((d) => d.id !== doc.id));
    try { await deleteDocument(doc.id); } catch { toast.error("Could not delete"); load(); }
  };

  return (
    <div className="h-full flex flex-col" data-testid="documents-panel">
      <div className="px-3 py-2.5 flex items-center justify-between border-b border-border">
        <span className="text-sm font-medium">Documents</span>
        <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" onChange={handleUpload} />
        <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => fileRef.current?.click()} disabled={uploading || !thread} data-testid="documents-upload-button">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Upload
        </Button>
      </div>

      <ScrollArea className="flex-1 thin-scroll">
        <div className="p-3 space-y-2">
          {loading ? (
            <div className="space-y-2">{[0,1].map(i => <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />)}</div>
          ) : docs.length === 0 ? (
            <div className="text-center py-10">
              <FileText className="h-7 w-7 mx-auto text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground max-w-[220px] mx-auto">
                Upload a PDF, Word doc or text file so {employee.name} can answer questions from it.
              </p>
            </div>
          ) : (
            docs.map((doc) => (
              <div key={doc.id} className="rounded-xl border border-border bg-card p-3 flex items-center gap-3 group" data-testid="document-row">
                <div className={`rounded-lg p-2 ${KIND_COLORS[doc.kind] || "bg-muted"}`}>
                  <FileText className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{doc.name}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] uppercase">{doc.kind}</Badge>
                    <span>{fmtSize(doc.size)}</span>
                    <span>· {doc.char_count?.toLocaleString()} chars</span>
                  </div>
                </div>
                <button onClick={() => remove(doc)} className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition p-1" aria-label="Remove" data-testid="document-remove-button">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
