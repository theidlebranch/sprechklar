import { afterEach, expect, test, vi } from "vitest";
import { speakGerman } from "./browser-speech";

type Voice = { localService: boolean; lang: string; name: string };
type FakeUtterance = {
  text: string;
  voice: Voice | null;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
};

const anna: Voice = { localService: true, lang: "de-DE", name: "Anna" };

function install(options: { voices: Voice[]; speaking?: boolean; pending?: boolean }) {
  const listeners = new Set<() => void>();
  let voices = options.voices;
  const calls: string[] = [];
  const utterances: FakeUtterance[] = [];
  const synth = {
    speaking: options.speaking ?? false,
    pending: options.pending ?? false,
    paused: false,
    getVoices: () => voices,
    addEventListener(_type: string, listener: () => void) { listeners.add(listener); },
    removeEventListener(_type: string, listener: () => void) { listeners.delete(listener); },
    cancel() {
      calls.push("cancel");
      this.speaking = false;
      this.pending = false;
    },
    speak(utterance: FakeUtterance) {
      utterances.push(utterance);
      calls.push("speak");
      this.speaking = true;
      utterance.onstart?.();
    },
    resume() {
      calls.push("resume");
      this.paused = false;
    },
  };
  vi.stubGlobal("window", {
    speechSynthesis: synth,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  });
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    voice: Voice | null = null;
    lang = "";
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    constructor(public text: string) {}
  });
  return {
    calls, utterances,
    setVoices(next: Voice[]) {
      voices = next;
      listeners.forEach((listener) => listener());
    },
  };
}

afterEach(() => { vi.unstubAllGlobals(); });

test("speaks after voiceschanged when the voice list starts empty", async () => {
  const synth = install({ voices: [] });
  expect(speakGerman("line", "Hallo")).toBe(true);
  expect(synth.calls).toEqual([]);
  synth.setVoices([anna]);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(synth.calls).toEqual(["speak"]);
});

test("does not cancel before speaking when idle", () => {
  const synth = install({ voices: [anna] });
  expect(speakGerman("line", "Hallo")).toBe(true);
  expect(synth.calls[0]).toBe("speak");
  expect(synth.calls).not.toContain("cancel");
});

test("cancels active speech, then speaks on a later turn", async () => {
  const synth = install({ voices: [anna], speaking: true });
  expect(speakGerman("line", "Hallo")).toBe(true);
  expect(synth.calls).toEqual(["cancel"]);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(synth.calls).toEqual(["cancel", "speak"]);
});

test("only completion of the current utterance starts the response clock", async () => {
  const synth = install({ voices: [anna] });
  const ended = vi.fn();
  speakGerman("first", "Hallo", undefined, ended);
  speakGerman("second", "Guten Tag", undefined, ended);
  await new Promise(resolve => setTimeout(resolve, 0));
  synth.utterances[0]?.onend?.();
  expect(ended).not.toHaveBeenCalled();
  synth.utterances[1]?.onend?.();
  expect(ended).toHaveBeenCalledOnce();
});

test("slow replay uses the same local voice at a reduced rate", () => {
  const synth = install({ voices: [anna] });
  speakGerman("slow", "Hallo", undefined, undefined, true);
  expect(synth.utterances[0]).toMatchObject({ voice: anna, rate: 0.75 });
  synth.utterances[0]?.onend?.();
});
