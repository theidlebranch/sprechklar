"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { BookOpen, MessagesSquare, SpellCheck } from "lucide-react";
import { targetLimit } from "../../lib/schemas/manual-targets";
import { Button, StatusMessage } from "./controls";
import { Chip } from "./foundations";
import { Popover } from "./popover";
import { initialSetup, setupKey, setupSchema, wordKey, wordLimit, type SessionSetup } from "./setup";

type Options = { id: string; label: string }[];
type Props = {
  initialWords?: string[];
  userId: string;
  scenarioId: string;
  myWords: string[];
  grammar: Options;
  onStart: (setup: SessionSetup) => void;
  busy?: boolean;
  startLabel?: string;
  lessonActions?: (editor: {
    setup: SessionSetup; words: React.ReactNode; remember: React.ReactNode;
    update: (change: Partial<SessionSetup>) => void;
    start: React.ReactNode; warning: React.ReactNode;
  }) => React.ReactNode;
};

type Disclosure = Pick<React.ComponentProps<"button">, "onClick" | "aria-expanded" | "aria-controls">;

export function SetupChips({ setup, grammar, target, actions, fixedFocus }: {
  setup: SessionSetup; grammar: Options; target?: string; fixedFocus?: boolean;
  actions?: { words: Disclosure; grammar: Disclosure; speaker: Disclosure };
}) {
  const topic = grammar.find(item => item.id === setup.grammarId);
  if (actions) return <div className="ui-row flex-wrap">
    <Chip {...actions.words}><BookOpen size={14} aria-hidden />
      {setup.manualTargets.length ? "Words: " + setup.manualTargets.length : "Words"}
    </Chip>
    <Chip {...actions.grammar}><SpellCheck size={14} aria-hidden />{fixedFocus ? "Rule and examples" : topic?.label ?? "Grammar focus"}</Chip>
    <Chip {...actions.speaker}>
      <MessagesSquare size={14} aria-hidden />{setup.partnerFirst ? "Partner starts" : "You start"}
    </Chip>
  </div>;
  const labels = [
    setup.manualTargets.length && "Words: " + setup.manualTargets.length,
    topic && "Grammar: " + topic.label,
    setup.partnerFirst && "Partner starts",
  ].filter(Boolean);
  return <div className="ui-row flex-wrap" data-popover-anchor>
    {(labels.length ? labels : ["Customise"]).map((label, index) => {
      return <Chip key={index} popoverTarget={target} aria-haspopup="dialog">
        {label}
      </Chip>;
    })}
  </div>;
}

export function restore(key: string, grammar: Options) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { setup: initialSetup, remember: false };
    const setup = setupSchema.parse(JSON.parse(raw));
    if (setup.grammarId && !grammar.some(item => item.id === setup.grammarId)) {
      return { setup: { ...setup, grammarId: undefined }, remember: true, warning: "Saved grammar focus is unavailable." };
    }
    return { setup, remember: true };
  } catch {
    return { setup: initialSetup, remember: false, warning: "Could not read the saved setup on this device." };
  }
}

const subscribe = () => () => {};

export function StartSetup(props: Props) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const storageKey = setupKey(props.userId, props.scenarioId);
  return ready ? <Editor key={storageKey} {...props} storageKey={storageKey} /> : null;
}

function Editor({ initialWords, storageKey, grammar, myWords, onStart, busy, startLabel, lessonActions }: Props & { storageKey: string }) {
  const [saved] = useState(() => initialWords
    ? { setup: { ...initialSetup, manualTargets: initialWords }, remember: false, warning: undefined }
    : restore(storageKey, grammar));
  const [setup, setSetup] = useState<SessionSetup>(saved.setup);
  const [remember, setRemember] = useState(saved.remember);
  const [warning, setWarning] = useState(saved.warning);
  const [input, setInput] = useState("");
  const list = useId();
  const words = setup.manualTargets;
  const limit = lessonActions && !initialWords ? targetLimit : wordLimit;
  const full = words.length >= limit;
  const pending = input.trim();
  const result = setupSchema.safeParse(pending ? { ...setup, manualTargets: [...words, pending] } : setup);

  function update(change: Partial<SessionSetup>, persist = remember) {
    const next = { ...setup, ...change };
    setSetup(next);
    if (!persist && !remember) return;
    try {
      if (persist) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setRemember(persist);
      setWarning(undefined);
    } catch {
      setWarning("Could not update the saved setup on this device.");
    }
  }

  function add() {
    if (!result.success || !pending) return;
    update(result.data);
    setInput("");
  }

  const wordEditor = <>
    <div className="ui-header flex-wrap justify-between"><h3>Words to practise</h3><small>{words.length} / {limit}</small></div>
    {!!words.length && <div className="ui-row flex-wrap">{words.map(word =>
      <Chip key={word} aria-label={"Remove " + word} onClick={() =>
        update({ manualTargets: words.filter(item => item !== word) })}>
        <span lang="de">{word}</span> ×
      </Chip>)}</div>}
    {!full && <div className="ui-input">
      <input aria-label="Words to practise" lang="de" list={lessonActions && !initialWords ? "lesson-words" : list} placeholder="German word or phrase"
        value={input} onChange={event => setInput(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); add(); }
        }} />
      <datalist id={list}>{myWords.filter(item => !words.some(word => wordKey(word) === wordKey(item)))
        .map(item => <option key={item} value={item} />)}</datalist>
      <button type="button" disabled={!pending || !result.success} onClick={add}>Add</button>
    </div>}
    {!result.success && <StatusMessage>{result.error.issues[0]?.message}</StatusMessage>}
  </>;
  const rememberField = <label><input type="checkbox" checked={remember}
    onChange={event => update({}, event.target.checked)} />Remember for this scenario</label>;
  const start = <Button type="button" disabled={busy || words.length > limit || (!!initialWords && (!words.length || !!pending))}
    onClick={() => onStart(setup)}>{busy ? "Starting…" : startLabel ?? "Start"}</Button>;
  const notice = warning && <StatusMessage>{warning}</StatusMessage>;
  if (lessonActions) return lessonActions({ setup, words: wordEditor, remember: rememberField, update, start, warning: notice });

  return <div className="ui-row flex-wrap">
    <Popover label="Session setup" onDismiss={() => setInput("")} trigger={target =>
      <SetupChips setup={setup} grammar={grammar} target={target} />}>
      {close => <div className="grid content-start gap-3">
        {wordEditor}
        <label><input type="checkbox" checked={setup.saveToMyWords}
          onChange={event => update({ saveToMyWords: event.target.checked })} />Also save to My words</label>
        <label className="ui-field">Grammar focus
          <select value={setup.grammarId ?? ""} onChange={event => update({ grammarId: event.target.value || undefined })}>
            <option value="">No focus</option>
            {grammar.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label>Partner speaks first<input type="checkbox" role="switch" checked={setup.partnerFirst}
          onChange={event => update({ partnerFirst: event.target.checked })} /></label>
        {rememberField}
        <Button type="button" disabled={!result.success} onClick={() => { add(); close(); }}>Done</Button>
      </div>}
    </Popover>
    {start}
    {notice}
  </div>;
}
