"use client";

import type { Take } from "../../../lib/schemas/speaking";
import { IconButton } from "../../../components/ui/controls";
import { Mic, Play, Square, Turtle } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type RecognitionResult = { isFinal: boolean; 0: { transcript: string; confidence?: number } };
type Recognition = {
  lang: string;
  processLocally: boolean;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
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
  onTranscript: (value: string, take: Take) => void;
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

    let started: string | null = null;
    let confidence: number | null = null;
    recognition.onstart = () => { started = new Date().toISOString(); };
    recognition.onresult = ({ results }) => {
      const segments = Array.from(results);
      const scores = segments.flatMap(result => {
        const score = result[0].confidence;
        return result.isFinal && score !== undefined && score >= 0 && score <= 1 ? [score] : [];
      });
      confidence = scores.length ? scores.reduce((a, b) => a + b) / scores.length : null;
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
        onTranscript(transcript, { text: transcript, start: started, end: new Date().toISOString(), confidence });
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
          {phase === "listening" && <span role="status" className="listening"><Mic size={15} aria-hidden /> Listening…</span>}
        </>
      ) : (pack === "downloadable" || pack === "downloading") ? (
        <button type="button" className="secondary-button" disabled={disabled} onClick={() => void install()}>Install German speech pack</button>
      ) : pack === "unavailable" ? <small>On-device German speech is unavailable in this browser. You can type here.</small> : null}
      {status && <p role="status" className="practice-error">{status}</p>}
    </div>
  );
}

const voiceReadyMs = 1500;
const speakStartMs = 300;

let playback: { id: string; utterance: SpeechSynthesisUtterance } | null = null;
let playbackToken = 0;
const playbackListeners = new Set<() => void>();

function setPlayback(value: typeof playback) {
  playback = value;
  playbackListeners.forEach((listener) => listener());
}

function subscribePlayback(listener: () => void) {
  playbackListeners.add(listener);
  return () => { playbackListeners.delete(listener); };
}

function preferredVoice() {
  const voices = window.speechSynthesis.getVoices().filter((voice) => voice.localService && /^de(?:[-_]|$)/i.test(voice.lang));
  return voices.find(({ name }) => name === "Anna") ?? voices[0] ?? null;
}

function whenGermanVoice() {
  const ready = preferredVoice();
  if (ready) return Promise.resolve(ready);
  const synth = window.speechSynthesis;
  return new Promise<SpeechSynthesisVoice | null>((resolve) => {
    let settled = false;
    const finish = (voice: SpeechSynthesisVoice | null) => {
      if (settled) return;
      settled = true;
      synth.removeEventListener("voiceschanged", onChange);
      window.clearTimeout(timer);
      resolve(voice);
    };
    const onChange = () => {
      const voice = preferredVoice();
      if (voice) finish(voice);
    };
    const timer = window.setTimeout(() => finish(preferredVoice()), voiceReadyMs);
    synth.addEventListener("voiceschanged", onChange);
    onChange();
  });
}

function primeGermanVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  const refresh = () => { synth.getVoices(); };
  if (typeof synth.addEventListener === "function") synth.addEventListener("voiceschanged", refresh);
  refresh();
}

primeGermanVoices();

function stopGermanPlayback() {
  playbackToken += 1;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  setPlayback(null);
}

const slowReplayRate = 0.75;

function startSpeaking(token: number, id: string, text: string, voice: SpeechSynthesisVoice, onError?: () => void, onEnded?: () => void, slow = false) {
  const synth = window.speechSynthesis;
  const begin = (attempt: number) => {
    if (token !== playbackToken) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    if (slow) utterance.rate = slowReplayRate;
    utterance.lang = voice.lang;
    let started = false;
    let retried = false;
    let watch = 0;
    const current = () => token === playbackToken && playback?.utterance === utterance;
    const finish = () => {
      if (watch) window.clearTimeout(watch);
      if (playback?.utterance === utterance) setPlayback(null);
    };
    const retry = () => {
      if (retried || !current()) return;
      retried = true;
      if (attempt > 0) {
        finish();
        onError?.();
        return;
      }
      if (watch) window.clearTimeout(watch);
      synth.cancel();
      window.setTimeout(() => begin(attempt + 1), 0);
    };
    utterance.onstart = () => {
      started = true;
      if (watch) window.clearTimeout(watch);
    };
    utterance.onend = () => {
      if (current() && !retried) onEnded?.();
      finish();
    };
    utterance.onerror = (event) => {
      if (!current()) return;
      const dropped = event.error === "interrupted" || event.error === "canceled";
      if (dropped) {
        retry();
        return;
      }
      retried = true;
      finish();
      onError?.();
    };
    setPlayback({ id, utterance });
    synth.speak(utterance);
    if (synth.paused) synth.resume();
    if (started) return;
    watch = window.setTimeout(() => {
      if (started || !current()) return;
      retry();
    }, speakStartMs);
  };

  // Chrome applies cancel() asynchronously and drops a speak() in the same turn.
  if (synth.speaking || synth.pending) {
    synth.cancel();
    window.setTimeout(() => begin(0), 0);
    return;
  }
  begin(0);
}

export function speakGerman(id: string, text: string, onError?: () => void, onEnded?: () => void, slow = false) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onError?.();
    return false;
  }
  const token = ++playbackToken;
  const speak = (voice: SpeechSynthesisVoice) => {
    if (token !== playbackToken) return;
    startSpeaking(token, id, text, voice, onError, onEnded, slow);
  };
  const ready = preferredVoice();
  if (ready) {
    speak(ready);
    return true;
  }
  void whenGermanVoice().then((voice) => {
    if (token !== playbackToken) return;
    if (!voice) {
      onError?.();
      return;
    }
    speak(voice);
  });
  return true;
}

export function PlayGerman({ id, text, onEnded }: { id: string; text: string; onEnded?: () => void }) {
  const [error, setError] = useState("");
  const active = useSyncExternalStore(subscribePlayback, () => playback?.id, () => undefined);
  return (
    <div>
      {[false, true].map(slow => {
        const key = slow ? id + ":slow" : id;
        const playing = active === key;
        const Icon = playing ? Square : slow ? Turtle : Play;
        return <IconButton key={key} aria-pressed={playing}
          label={playing ? "Stop playback" : slow ? "Play reply slowly" : "Play reply"}
          onClick={() => {
            if (playing) return stopGermanPlayback();
            setError("");
            speakGerman(key, text, () => setError("Local German playback is unavailable."), onEnded, slow);
          }}><Icon size={16} aria-hidden /></IconButton>;
      })}
      {error && <small role="status" className="practice-error">{error}</small>}
    </div>
  );
}
