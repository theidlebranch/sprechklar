import { afterEach, expect, test, vi } from "vitest";
import { speakGerman } from "./browser-speech";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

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

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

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

const online = { ...anna, localService: false };

test("offers an online-only German voice without sending text by default", async () => {
  vi.useFakeTimers();
  const synth = install({ voices: [online] });
  const error = vi.fn();
  speakGerman("reply", "Hallo", error);
  await vi.runAllTimersAsync();
  expect(error).toHaveBeenCalledWith(expect.stringContaining("online"));
  expect(synth.calls).toEqual([]);
});

test("plays online with permission and still prefers installed German voices", () => {
  const local = { ...anna, name: "Stefan" };
  const synth = install({ voices: [online] });
  speakGerman("reply", "Hallo", undefined, undefined, false, true);
  expect(synth.utterances[0]?.voice).toBe(online);
  const mixed = install({ voices: [online, local] });
  speakGerman("reply", "Hallo", undefined, undefined, false, true);
  expect(mixed.utterances[0]?.voice).toBe(local);
});

test("suggests installing a voice instead of playing in another language", async () => {
  vi.useFakeTimers();
  const synth = install({ voices: [{ ...anna, lang: "en-US" }] });
  const error = vi.fn();
  speakGerman("reply", "Hallo", error, undefined, false, true);
  await vi.runAllTimersAsync();
  expect(error).toHaveBeenCalledWith(expect.stringContaining("Add a German voice"));
  expect(synth.calls).toEqual([]);
});

test("uses a late installed voice without asking for online permission", async () => {
  vi.useFakeTimers();
  const synth = install({ voices: [online] });
  const error = vi.fn();
  speakGerman("reply", "Hallo", error);
  synth.setVoices([online, anna]);
  await vi.runAllTimersAsync();
  expect(synth.utterances[0]?.voice).toBe(anna);
  expect(error).not.toHaveBeenCalled();
});

test("retries with a second installed voice before asking the learner", async () => {
  vi.useFakeTimers();
  const other = { ...anna, name: "Other" };
  const synth = install({ voices: [online, anna, other] });
  vi.spyOn(window.speechSynthesis, "speak").mockImplementationOnce(() => { throw new Error(); });
  speakGerman("reply", "Hallo");
  await vi.runAllTimersAsync();
  expect(synth.utterances[0]?.voice).toBe(other);
});

test("failed local attempts never switch online or send reply content to monitoring", async () => {
  vi.useFakeTimers();
  const sentry = await import("@sentry/nextjs");
  const capture = vi.mocked(sentry.captureException).mockClear();
  install({ voices: [online, anna] });
  const speak = vi.spyOn(window.speechSynthesis, "speak").mockImplementation(utterance => {
    throw new Error(utterance.text);
  });
  const error = vi.fn();
  speakGerman("reply", "Private words", error);
  await vi.runAllTimersAsync();
  expect(speak).toHaveBeenCalledTimes(2);
  expect(error).toHaveBeenCalledWith(expect.stringContaining("online"));
  expect(capture).toHaveBeenCalledWith(new Error("PLAYBACK_START_FAILED"), { tags: { failureCode: "PLAYBACK_START_FAILED" } });
  expect(speak.mock.calls.map(([u]) => u.voice)).toEqual([anna, anna]);
});
