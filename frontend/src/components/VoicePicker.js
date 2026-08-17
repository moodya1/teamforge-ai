import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useSpeech } from "@/hooks/useSpeech";
import { Volume2 } from "lucide-react";

// Controlled voice-persona picker using the browser's Web Speech voices.
export default function VoicePicker({ name, voiceName, pitch = 1.0, rate = 1.0, onChange }) {
  const { supported, voices, speak } = useSpeech();

  if (!supported.tts) {
    return <p className="text-xs text-muted-foreground">Spoken voices aren’t supported in this browser.</p>;
  }

  const englishVoices = voices.filter((v) => /en(-|_)/i.test(v.lang) || v.lang.toLowerCase().startsWith("en"));
  const list = englishVoices.length ? englishVoices : voices;

  const preview = () => {
    speak(`Hi, I'm ${name || "your digital employee"}. This is how I sound.`, { voiceName, pitch, rate });
  };

  return (
    <div className="space-y-3">
      <Select value={voiceName || "__default__"} onValueChange={(v) => onChange({ voiceName: v === "__default__" ? "" : v, pitch, rate })}>
        <SelectTrigger data-testid="voice-select"><SelectValue placeholder="Default voice" /></SelectTrigger>
        <SelectContent className="max-h-64">
          <SelectItem value="__default__">System default</SelectItem>
          {list.map((v) => (
            <SelectItem key={v.name} value={v.name}>{v.name} · {v.lang}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="flex justify-between text-xs text-muted-foreground mb-1"><span>Pitch</span><span>{Number(pitch).toFixed(2)}</span></div>
          <input type="range" min="0.5" max="1.8" step="0.05" value={pitch} onChange={(e) => onChange({ voiceName, pitch: parseFloat(e.target.value), rate })} className="w-full accent-[color:var(--teal)]" data-testid="voice-pitch-range" />
        </div>
        <div>
          <div className="flex justify-between text-xs text-muted-foreground mb-1"><span>Rate</span><span>{Number(rate).toFixed(2)}</span></div>
          <input type="range" min="0.6" max="1.6" step="0.05" value={rate} onChange={(e) => onChange({ voiceName, pitch, rate: parseFloat(e.target.value) })} className="w-full accent-[color:var(--teal)]" data-testid="voice-rate-range" />
        </div>
      </div>

      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={preview} data-testid="voice-preview-button">
        <Volume2 className="h-4 w-4" /> Preview voice
      </Button>
    </div>
  );
}
