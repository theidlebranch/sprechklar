"use client";

import { IconButton } from "../../../components/ui/controls";
import { Mic, Play, Square } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  processLocally: boolean;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type Recognizer = {
  new(): Recognition;
  available?(options: { langs: string[]; processLocally: boolean }): Promise<string>;
  install?(options: { langs: string[]; processLocally: boolean }): Promise<boolean>;
};

const german = { langs: ["de-DE"], processLocally: true };
const recognitionErrors: Record<string, string> = {
  "not-allowed": "Microphone permission was denied. Allow it in your browser or type your message.",
  "audio-capture": "The microphone is unavailable. Check your input device or type your message.",
  "no-speech": "No speech was recognized. Try again or type your message.",
};

function browserRecognizer() {
  const browser = window as Window & { SpeechRecognition?: Recognizer; webkitSpeechRecognition?: Recognizer };
  const recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  return recognizer?.available && "processLocally" in new recognizer() ? recognizer : null;
}

async function availability() {
  try {
    return await browserRecognizer()?.available?.(german) ?? "unavailable";
  } catch {
    return "unavailable";
  }
}

export function VoiceInput({ disabled, onTranscript, onPreview, onBusy }: {
  disabled: boolean;
  onTranscript: (value: string) => void;
  onPreview: (value: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const active = useRef<Recognition | null>(null);
  const stopping = useRef(false);
  const [pack, setPack] = useState("checking");
  const [phase, setPhase] = useState<"idle" | "listening" | "finishing">("idle");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let mounted = true;
    void availability().then((value) => { if (mounted) setPack(value); });
    return () => {
      mounted = false;
      const recognition = active.current;
      if (recognition) {
        active.current = null;
        recognition.onend = recognition.onerror = recognition.onresult = null;
        recognition.abort();
      }
    };
  }, []);

  function start() {
    if (active.current || disabled || pack !== "available") return;
    const Recognizer = browserRecognizer();
    if (!Recognizer) return;
    const recognition = new Recognizer();
    recognition.lang = "de-DE";
    recognition.processLocally = true;
    recognition.continuous = true;
    recognition.interimResults = true;
    active.current = recognition;
    stopping.current = false;
    let transcript = "";
    let unfinished = false;
    let failed = false;
    setStatus("");
    onPreview("");
    setPhase("listening");
    onBusy(true);

    recognition.onresult = ({ results }) => {
      const segments = Array.from(results);
      unfinished = segments.some((result) => !result.isFinal && result[0].transcript.trim());
      transcript = segments.filter((result) => result.isFinal).map((result) => result[0].transcript).join("");
      onPreview(segments.map((result) => result[0].transcript).join(""));
    };
    recognition.onerror = ({ error }) => {
      failed = true;
      setStatus(recognitionErrors[error] ?? "On-device transcription failed. Try again or type your message.");
    };
    recognition.onend = () => {
      active.current = null;
      setPhase("idle");
      onBusy(false);
      if (failed) return;
      if (unfinished) {
        setStatus("The browser did not finalize the last words. Try again or type your message.");
      } else if (!transcript.trim()) {
        setStatus("The browser returned no final transcript. Try again or type your message.");
      } else if (transcript.length > 2000) {
        setStatus("That transcript is too long. Try a shorter message.");
      } else {
        onTranscript(transcript);
      }
    };
    try {
      recognition.start();
    } catch {
      recognition.onerror({ error: "audio-capture" });
      recognition.onend();
    }
  }

  function stop() {
    const recognition = active.current;
    if (!recognition || stopping.current) return;
    stopping.current = true;
    setPhase("finishing");
    try {
      recognition.stop();
    } catch {
      recognition.onerror?.({ error: "audio-capture" });
      recognition.onend?.();
    }
  }

  async function install() {
    setPack("checking");
    try {
      await browserRecognizer()?.install?.(german);
    } catch {
      setStatus("The browser could not install the German speech pack.");
    }
    setPack(await availability());
  }

  return (
    <div className="practice-voice">
      {pack === "available" ? (
        <>
          <button type="button" className="voice-toggle" aria-label={phase === "idle" ? "Start recording" : "Stop recording"}
            aria-pressed={phase !== "idle"} title={phase === "idle" ? "Start recording" : "Stop recording"}
            disabled={disabled || phase === "finishing"} onClick={() => active.current ? stop() : start()}>
            {phase === "idle" ? <Mic size={18} aria-hidden="true" /> : <Square size={16} aria-hidden="true" />}
            {phase === "idle" ? "Speak" : phase === "finishing" ? "Finishing…" : "Stop"}
          </button>
        </>
      ) : (pack === "downloadable" || pack === "downloading") ? (
        <button type="button" className="secondary-button" disabled={disabled} onClick={() => void install()}>Install German speech pack</button>
      ) : pack === "unavailable" ? <small>On-device German speech is unavailable in this browser. You can type here.</small> : null}
      {status && <p role="status" className="practice-error">{status}</p>}
    </div>
  );
}

let playback: { id: string; utterance: SpeechSynthesisUtterance } | null = null;
const playbackListeners = new Set<() => void>();

function setPlayback(value: typeof playback) {
  playback = value;
  playbackListeners.forEach((listener) => listener());
}

function subscribePlayback(listener: () => void) {
  playbackListeners.add(listener);
  return () => { playbackListeners.delete(listener); };
}

export function speakGerman(id: string, text: string, onError?: () => void) {
  if (!("speechSynthesis" in window)) return false;
  const voices = window.speechSynthesis.getVoices().filter((voice) => voice.localService && /^de(?:[-_]|$)/i.test(voice.lang));
  const voice = voices.find(({ name }) => name === "Anna") ?? voices[0];
  if (!voice) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  function finish() {
    if (playback?.utterance === utterance) setPlayback(null);
  }
  utterance.onend = finish;
  utterance.onerror = (event) => {
    finish();
    if (event.error !== "interrupted" && event.error !== "canceled") onError?.();
  };
  window.speechSynthesis.cancel();
  setPlayback({ id, utterance });
  window.speechSynthesis.speak(utterance);
  return true;
}

export function PlayGerman({ id, text }: { id: string; text: string }) {
  const [error, setError] = useState("");
  const playing = useSyncExternalStore(subscribePlayback, () => playback?.id === id, () => false);
  const label = playing ? "Stop playback" : "Play reply";

  return (
    <div>
      <IconButton label={label} onClick={() => {
        if (playing) {
          window.speechSynthesis.cancel();
          setPlayback(null);
          return;
        }
        setError("");
        const showError = () => setError("Local German playback is unavailable.");
        if (!speakGerman(id, text, showError)) showError();
      }}>{playing ? <Square size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}</IconButton>
      {error && <small role="status" className="practice-error">{error}</small>}
    </div>
  );
}
