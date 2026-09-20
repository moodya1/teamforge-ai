import { useEffect, useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import VoicePicker from "@/components/VoicePicker";
import { updateEmployee } from "@/lib/api";
import { TONES, EXPERTISE_OPTIONS, AVATAR_PRESETS, MODEL_OPTIONS, modelKey, initials } from "@/lib/constants";
import { Check, Loader2, BrainCircuit } from "lucide-react";
import { toast } from "sonner";

export default function SettingsDialog({ open, onOpenChange, employee, onSaved }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [tone, setTone] = useState(TONES[0]);
  const [expertise, setExpertise] = useState([]);
  const [company, setCompany] = useState("");
  const [instructions, setInstructions] = useState("");
  const [avatar, setAvatar] = useState(AVATAR_PRESETS[0]);
  const [voice, setVoice] = useState({ voiceName: "", pitch: 1.0, rate: 1.0 });
  const [modelChoice, setModelChoice] = useState(modelKey(MODEL_OPTIONS[0].provider, MODEL_OPTIONS[0].model));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (employee) {
      setName(employee.name || "");
      setRole(employee.role || "");
      setTone(employee.tone || TONES[0]);
      setExpertise(employee.expertise || []);
      setCompany(employee.company || "");
      setInstructions(employee.instructions || "");
      setAvatar(employee.avatar || AVATAR_PRESETS[0]);
      setVoice({ voiceName: employee.voice_name || "", pitch: employee.voice_pitch ?? 1.0, rate: employee.voice_rate ?? 1.0 });
      setModelChoice(modelKey(employee.ai_provider || MODEL_OPTIONS[0].provider, employee.ai_model || MODEL_OPTIONS[0].model));
    }
  }, [employee, open]);

  const toggle = (item) =>
    setExpertise((p) => (p.includes(item) ? p.filter((x) => x !== item) : [...p, item]));

  const save = async () => {
    if (!name.trim() || !role.trim()) {
      toast.error("Name and role are required.");
      return;
    }
    setSaving(true);
    try {
      const selected = MODEL_OPTIONS.find((m) => modelKey(m.provider, m.model) === modelChoice) || MODEL_OPTIONS[0];
      const emp = await updateEmployee(employee.id, {
        name: name.trim(), role: role.trim(), tone, expertise,
        company: company.trim(), instructions: instructions.trim(), avatar,
        voice_name: voice.voiceName, voice_pitch: voice.pitch, voice_rate: voice.rate,
        ai_provider: selected.provider, ai_model: selected.model,
      });
      onSaved(emp);
      toast.success("Saved");
      onOpenChange(false);
    } catch {
      toast.error("Could not save changes");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto" data-testid="employee-settings">
        <DialogHeader>
          <DialogTitle>Edit employee</DialogTitle>
          <DialogDescription>Update your digital employee's profile and personality.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <label className="text-sm font-medium">Avatar</label>
            <div className="mt-2 flex items-center gap-3">
              {AVATAR_PRESETS.map((url) => (
                <button type="button" key={url} onClick={() => setAvatar(url)}
                  className={`relative rounded-full ring-offset-2 ring-offset-card transition ${avatar === url ? "ring-2 ring-ring" : "opacity-80 hover:opacity-100"}`}>
                  <Avatar className="h-11 w-11">
                    <AvatarImage src={url} />
                    <AvatarFallback>{initials(name)}</AvatarFallback>
                  </Avatar>
                  {avatar === url && <span className="absolute -bottom-1 -right-1 bg-primary text-primary-foreground rounded-full p-0.5"><Check className="h-3 w-3" /></span>}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5" data-testid="settings-name-input" />
            </div>
            <div>
              <label className="text-sm font-medium">Company</label>
              <Input value={company} onChange={(e) => setCompany(e.target.value)} className="mt-1.5" />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium">Role / Title</label>
            <Input value={role} onChange={(e) => setRole(e.target.value)} className="mt-1.5" />
          </div>

          <div>
            <label className="text-sm font-medium">Personality / Tone</label>
            <Select value={tone} onValueChange={setTone}>
              <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TONES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm font-medium flex items-center gap-1.5"><BrainCircuit className="h-3.5 w-3.5 text-muted-foreground" /> AI Model</label>
            <p className="text-xs text-muted-foreground mt-0.5 mb-1.5">The language model that powers {name || "this employee"}'s replies.</p>
            <Select value={modelChoice} onValueChange={setModelChoice}>
              <SelectTrigger className="mt-1.5" data-testid="settings-model-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MODEL_OPTIONS.map((m) => (
                  <SelectItem key={modelKey(m.provider, m.model)} value={modelKey(m.provider, m.model)}>
                    {m.label} <span className="text-muted-foreground">· {m.vendor}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1.5" data-testid="settings-model-hint">
              {(MODEL_OPTIONS.find((m) => modelKey(m.provider, m.model) === modelChoice) || MODEL_OPTIONS[0]).hint}
            </p>
          </div>

          <div>
            <label className="text-sm font-medium">Areas of expertise</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXPERTISE_OPTIONS.map((item) => {
                const active = expertise.includes(item);
                return (
                  <button type="button" key={item} onClick={() => toggle(item)}>
                    <Badge variant={active ? "default" : "outline"} className={`cursor-pointer px-3 py-1 ${active ? "" : "hover:bg-muted"}`}>
                      {active && <Check className="h-3 w-3 mr-1" />}{item}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium">Speaking voice</label>
            <p className="text-xs text-muted-foreground mt-0.5 mb-2">How {name || "this employee"} sounds when replies are read aloud.</p>
            <VoicePicker name={name} voiceName={voice.voiceName} pitch={voice.pitch} rate={voice.rate} onChange={setVoice} />
          </div>

          <div>
            <label className="text-sm font-medium">Instructions</label>
            <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} className="mt-1.5 min-h-[70px]" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving} data-testid="employee-settings-save-button">
            {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
