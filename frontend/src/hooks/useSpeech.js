import { useEffect, useRef, useState, useCallback } from "react";

// Browser Web Speech API helpers (no API keys needed).
export function useSpeech() {
  const [supported, setSupported] = useState({ stt: false, tts: false });
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState([]);
  const recognitionRef = useRef(null);
  const onResultRef = useRef(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const ttsOk = typeof window !== "undefined" && "speechSynthesis" in window;
    setSupported({ stt: !!SR, tts: ttsOk });

    if (ttsOk) {
      const loadVoices = () => {
        const v = window.speechSynthesis.getVoices() || [];
        if (v.length) setVoices(v);
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    if (SR) {
      const rec = new SR();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (e) => {
        let transcript = "";
        for (let i = 0; i < e.results.length; i++) transcript += e.results[i][0].transcript;
        onResultRef.current?.(transcript, e.results[e.results.length - 1].isFinal);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      recognitionRef.current = rec;
    }
    return () => {
      try { recognitionRef.current?.abort(); } catch {}
      try { window.speechSynthesis?.cancel(); } catch {}
    };
  }, []);

  const startListening = useCallback((onResult) => {
    if (!recognitionRef.current) return;
    onResultRef.current = onResult;
    try { recognitionRef.current.start(); setListening(true); } catch {}
  }, []);

  const stopListening = useCallback(() => {
    try { recognitionRef.current?.stop(); } catch {}
    setListening(false);
  }, []);

  const speak = useCallback((text, opts = {}) => {
    if (!("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/[#*`_>~]/g, "")
      .replace(/\[(.*?)\]\(.*?\)/g, "$1")
      .replace(/\n{2,}/g, ". ");
    const u = new SpeechSynthesisUtterance(clean);
    u.rate = opts.rate ?? 1.02;
    u.pitch = opts.pitch ?? 1.0;
    if (opts.voiceName) {
      const all = window.speechSynthesis.getVoices() || [];
      const match = all.find((v) => v.name === opts.voiceName);
      if (match) u.voice = match;
    }
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }, []);

  const stopSpeaking = useCallback(() => {
    try { window.speechSynthesis.cancel(); } catch {}
    setSpeaking(false);
  }, []);

  return { supported, listening, speaking, voices, startListening, stopListening, speak, stopSpeaking };
}
