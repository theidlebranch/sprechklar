"use client";

import * as Sentry from "@sentry/nextjs";
import type { Take } from "../../../lib/schemas/speaking";
import { IconButton } from "../../../components/ui/controls";
import { Cloud, Download, Keyboard, Mic, MicOff, Play, Square, Turtle, VolumeX } from "lucide-react";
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

function reportSpeech(failureCode: string) {
  Sentry.captureException(new Error(failureCode), { tags: { failureCode } });
}

const german = { langs: ["de-DE"], processLocally: true };
const recognitionErrors: Record<string, string> = {
  "not-allowed": "Allow microphone access to speak, or type here.",
  "audio-capture": "The microphone is unavailable. Check your input device or type your message.",
  "no-speech": "We didn’t catch that. Try again or type your message.",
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
    reportSpeech("DICTATION_CHECK_FAILED");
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

  useEffect(() => {
    if (pack !== "downloading") return;
    let mounted = true;
    const timer = window.setInterval(async () => {
      const next = await availability();
      if (mounted && next !== "downloading") setPack(next);
    }, voiceReadyMs);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [pack]);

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
      if (error !== "no-speech" && error !== "not-allowed") {
        reportSpeech(error === "audio-capture" ? "MICROPHONE_FAILED" : "DICTATION_FAILED");
      }
      failed = true;
      setStatus(recognitionErrors[error] ?? "Try speaking again or type your message.");
    };
    recognition.onend = () => {
      active.current = null;
      setPhase("idle");
      onBusy(false);
      if (failed) return;
      if (unfinished) {
        setStatus("We missed the last few words. Try again or type your message.");
      } else if (!transcript.trim()) {
        setStatus("We didn’t catch that. Try again or type your message.");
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
    setPack("installing");
    setStatus("");
    try {
      await browserRecognizer()?.install?.(german);
    } catch {
      // Check again in case another tab finished setup.
    }
    const next = await availability();
    if (next === "downloadable" || next === "unavailable") {
      reportSpeech("DICTATION_SETUP_FAILED");
      setStatus("German dictation isn’t ready. Try again later or type here.");
    }
    setPack(next);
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
      ) : pack === "downloadable" ? (
        <button type="button" className="secondary-button" disabled={disabled} onClick={() => void install()}>
          <Download size={16} aria-hidden /> Download German dictation
        </button>
      ) : pack === "installing" || pack === "downloading" ? (
        <small role="status" className="speech-note"><Download size={16} aria-hidden /> Getting dictation ready…</small>
      ) : pack === "unavailable" && !status ? (
        <small className="speech-note"><Keyboard size={16} aria-hidden /> Dictation isn’t available here. You can type instead.</small>
      ) : null}
      {status && <small role="status" className="speech-note"><MicOff size={16} aria-hidden />{status}</small>}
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

const onlineOffer = "Your browser sends the text you play to its online voice service.";
const playbackFailed = "Press play to try again.";

function germanVoices() {
  return window.speechSynthesis.getVoices().filter(voice => /^de(?:[-_]|$)/i.test(voice.lang));
}

function preferredVoice(allowOnline: boolean, exclude?: SpeechSynthesisVoice) {
  const voices = germanVoices().filter(voice => voice !== exclude);
  const local = voices.filter(voice => voice.localService);
  return local.find(({ name }) => name === "Anna") ?? local[0] ?? (allowOnline ? voices[0] ?? null : null);
}

function whenGermanVoice(allowOnline: boolean) {
  const ready = preferredVoice(allowOnline);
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
      const voice = preferredVoice(allowOnline);
      if (voice) finish(voice);
    };
    const timer = window.setTimeout(() => finish(preferredVoice(allowOnline)), voiceReadyMs);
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

function startSpeaking(token: number, id: string, text: string, voice: SpeechSynthesisVoice, allowOnline: boolean, onError?: (message: string) => void, onEnded?: () => void, slow = false) {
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
    const retry = (failureCode: string) => {
      if (retried || !current()) return;
      retried = true;
      if (attempt > 0) {
        finish();
        reportSpeech(failureCode);
        onError?.(!allowOnline && germanVoices().some(v => !v.localService) ? onlineOffer : playbackFailed);
        return;
      }
      if (watch) window.clearTimeout(watch);
      voice = preferredVoice(allowOnline, voice) ?? voice;
      finish();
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
    utterance.onerror = () => {
      if (!current() || retried) return;
      if (!started) {
        retry("PLAYBACK_START_FAILED");
        return;
      }
      finish();
      reportSpeech("PLAYBACK_INTERRUPTED");
      onError?.(playbackFailed);
    };
    setPlayback({ id, utterance });
    try {
      synth.speak(utterance);
      if (synth.paused) synth.resume();
    } catch {
      retry("PLAYBACK_START_FAILED");
      return;
    }
    if (started || retried) return;
    watch = window.setTimeout(() => {
      if (started || !current()) return;
      retry("PLAYBACK_TIMEOUT");
    }, voice.localService ? speakStartMs : voiceReadyMs);
  };

  // Chrome applies cancel() asynchronously and drops a speak() in the same turn.
  if (synth.speaking || synth.pending) {
    synth.cancel();
    window.setTimeout(() => begin(0), 0);
    return;
  }
  begin(0);
}

export function speakGerman(id: string, text: string, onError?: (message: string) => void, onEnded?: () => void, slow = false, allowOnline = false) {
  if (typeof window === "undefined" || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
    reportSpeech("PLAYBACK_UNAVAILABLE");
    onError?.("Playback isn’t available in this browser.");
    return false;
  }
  const token = ++playbackToken;
  const speak = (voice: SpeechSynthesisVoice) => {
    if (token !== playbackToken) return;
    startSpeaking(token, id, text, voice, allowOnline, onError, onEnded, slow);
  };
  const ready = preferredVoice(allowOnline);
  if (ready) {
    speak(ready);
    return true;
  }
  void whenGermanVoice(allowOnline).then((voice) => {
    if (token !== playbackToken) return;
    if (!voice) {
      if (preferredVoice(true)) onError?.(onlineOffer);
      else {
        reportSpeech("GERMAN_VOICE_MISSING");
        onError?.("Add a German voice in your device settings to hear replies.");
      }
      return;
    }
    speak(voice);
  });
  return true;
}

export function PlaybackNotice({ message, enable, once }: { once?: boolean; message: string; enable: () => void }) {
  const online = message === onlineOffer;
  const Icon = online ? Cloud : VolumeX;
  return <small role="status" className="speech-note playback-note">
    <Icon size={17} aria-hidden />
    <span>
      {message}
      {online && <button type="button" onClick={enable}>
        <Play size={14} aria-hidden />{once ? "Play online once" : "Allow and play for this chat"}
      </button>}
    </span>
  </small>;
}

export function PlayGerman({ id, text, onEnded, allowOnline = false, onAllow }: { allowOnline?: boolean; onAllow?: () => void; id: string; text: string; onEnded?: () => void }) {
  const [error, setError] = useState("");
  const [lastSlow, setLastSlow] = useState(false);
  function play(slow: boolean, online: boolean) {
    setError("");
    setLastSlow(slow);
    speakGerman(slow ? id + ":slow" : id, text, setError, onEnded, slow, online);
  }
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
            play(slow, allowOnline);
          }}><Icon size={16} aria-hidden /></IconButton>;
      })}
      {error && !(allowOnline && error === onlineOffer) && <PlaybackNotice once={!onAllow} message={error} enable={() => {
        onAllow?.();
        play(lastSlow, true);
      }} />}
    </div>
  );
}
