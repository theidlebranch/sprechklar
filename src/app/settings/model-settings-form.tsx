"use client";

import { CheckCircle2, ArrowUpRight, ArrowRight, KeyRound } from "lucide-react";
import { Field, FieldLabel, FieldDescription, Input, Select, ButtonGroup } from "../../components/ui/controls";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ModelProvider, ModelReasoning, ModelSettingsResponse } from "../../lib/schemas/model-settings";
import type { ModelSettingsRequest, PublicModelSettings } from "../../lib/schemas/model-settings";
import { type ModelRole, modelOptions, modelPreset } from "../../lib/settings/model-options";
import { postPractice } from "../practice-request";

type Selection = Pick<PublicModelSettings, "model" | "reasoning" | "decisionModel" | "decisionReasoning"> & {
  reportModel?: string;
};

function selection(settings: PublicModelSettings): Selection {
  if (settings.provider === "compatible") {
    const { model, reasoning, decisionModel, decisionReasoning } = settings;
    return { model, reasoning, decisionModel, decisionReasoning };
  }
  const chat = modelPreset("conversation", settings.model) ?? modelOptions.conversation[0];
  const goals = modelPreset("goals", settings.decisionModel) ?? modelOptions.goals[0];
  const report = modelPreset("report", settings.reportModel) ?? modelOptions.report[0];
  return { model: chat.id, reasoning: chat.reasoning, decisionModel: goals.id, decisionReasoning: goals.reasoning, reportModel: report.id };
}

const labels = {
  conversation: "Conversation",
  goals: "Goal checks",
  report: "Corrections and memory",
};

function ModelChoice({ role, value, disabled, onChange }: {
  role: ModelRole;
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
}) {
  const options = modelOptions[role];
  return <div className="settings-field">
    <span>{labels[role]}</span>
    <Select label={labels[role]} value={value} disabled={disabled} onChange={onChange}
      options={options.map((option, index) => ({
        value: option.id, label: option.label,
        badge: <small className={index === 0 ? "model-badge" : "model-badge model-alternative"}>
          {index === 0 ? "Recommended" : "Alternative"}
        </small>,
      }))} />
  </div>;
}

function CompatibleModel({ label, value, reasoning, disabled, change }: {
  label: string;
  value: string;
  reasoning: PublicModelSettings["reasoning"];
  disabled: boolean;
  change: (id: string, effort: PublicModelSettings["reasoning"]) => void;
}) {
  return <>
    <Field className="settings-field">
      <FieldLabel>{label}</FieldLabel>
      <Input value={value} required maxLength={200} spellCheck={false}
        onChange={event => change(event.target.value, reasoning)} />
    </Field>
    <div className="settings-field">
      <span>Reasoning</span>
      <Select label={label + " reasoning"} value={reasoning ?? "default"} disabled={disabled}
        onChange={next => change(value, next === "default" ? null : ModelReasoning.parse(next))}
        options={Object.entries({ default: "Provider default", none: "Off", minimal: "Minimal", low: "Low", medium: "Medium", high: "High" })
          .map(([value, label]) => ({ value, label }))} />
    </div>
  </>;
}

function revealFeedback(element: HTMLElement | null) {
  element?.scrollIntoView({ block: "nearest" });
}

export function ModelSettingsForm({ initialSettings, beta }: { beta: boolean; initialSettings: PublicModelSettings }) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [provider, setProvider] = useState(settings.provider);
  const [models, setModels] = useState(() => selection(settings));
  const [key, setKey] = useState("");
  const [removeKey, setRemoveKey] = useState(false);
  const [busy, setBusy] = useState<ModelSettingsRequest["action"] | null>(null);
  const [notice, setNotice] = useState("");
  const [test, setTest] = useState<{ reply: string; latencyMs: number } | null>(null);
  const [error, setError] = useState("");
  const activeKey = settings.provider === provider && settings.keyConfigured;
  const openRouter = provider === "openrouter";
  const verify = openRouter && !removeKey;
  const changedPreset = openRouter && settings.provider === provider && settings.source !== "unconfigured" &&
    (settings.model !== models.model || settings.reasoning !== models.reasoning ||
      settings.decisionModel !== models.decisionModel || settings.decisionReasoning !== models.decisionReasoning ||
      settings.reportModel !== models.reportModel);
  const canSend = Boolean((openRouter ? key.trim() || activeKey : settings.compatibleAvailable) &&
    models.model.trim() && models.decisionModel.trim());
  const canSave = settings.savingEnabled && canSend && (!key.trim() || settings.encryptionAvailable);

  function clearFeedback() {
    setError("");
    setNotice("");
    setTest(null);
  }

  function changeProvider(value: string) {
    const next = ModelProvider.parse(value);
    setProvider(next);
    setModels(next === settings.provider ? selection(settings) : selection({
      ...settings, provider: next, model: "", reasoning: null, decisionModel: "", decisionReasoning: null,
    }));
    setKey("");
    setRemoveKey(false);
    clearFeedback();
  }

  function changeModel(model: string, reasoning: Selection["reasoning"] = modelPreset("conversation", model)?.reasoning ?? null) {
    setModels({ ...models, model, reasoning });
    clearFeedback();
  }

  function changeGoals(decisionModel: string, decisionReasoning: Selection["reasoning"] = modelPreset("goals", decisionModel)?.reasoning ?? null) {
    setModels({ ...models, decisionModel, decisionReasoning });
    clearFeedback();
  }

  async function send(input: ModelSettingsRequest) {
    if (busy) return;
    clearFeedback();
    setBusy(input.action);
    try {
      const result = await postPractice("/api/settings/model", input, ModelSettingsResponse);
      if (result.action === "tested") {
        setTest(result);
      } else {
        const updated = result.settings;
        setSettings(updated);
        router.refresh();
        setProvider(updated.provider);
        setModels(selection(updated));
        setKey("");
        setRemoveKey(false);
        if (result.action === "saved") {
          setTest(result.test ?? null);
          setNotice(result.test ? "Connected and saved" : removeKey ? "API key removed." : "Model settings saved.");
        } else {
          setNotice(beta ? "Saved settings cleared." : "Deployment defaults restored.");
        }
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The request failed. Try again.");
    } finally {
      setBusy(null);
    }
  }

  function change(action: "save" | "test") {
    const credential = key.trim() ? { action: "replace", key } as const
      : removeKey ? { action: "remove" } as const : { action: "keep" } as const;
    void send({ action, provider, ...models, credential, revision: settings.revision });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSave) change("save");
  }

  return (
    <form className="settings-form" onSubmit={save} autoComplete="off">
      <fieldset disabled={busy !== null}>
        {!beta && <div className="settings-field">
          <span>Provider</span>
          <Select label="Provider" value={provider} onChange={changeProvider} disabled={busy !== null}
            options={[{ value: "openrouter", label: "OpenRouter" }, { value: "compatible", label: "Compatible endpoint" }]} />
          {!openRouter && <p className="settings-help">{settings.compatibleAvailable ? "Uses the endpoint approved for this deployment."
            : "Set MODEL_BASE_URL on the server to enable a compatible endpoint."}</p>}
        </div>}
        {openRouter && <p className="settings-help">OpenRouter receives your conversation text and charges for model usage.
          {" "}<a href="https://openrouter.ai/settings/credits" target="_blank" rel="noreferrer">Check your credits<ArrowUpRight size={14} aria-hidden /></a></p>}
        <Field className="settings-field">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <FieldLabel>{openRouter ? "OpenRouter API key" : "API key"}</FieldLabel>
            {openRouter && <a href="https://openrouter.ai/settings/keys" target="_blank" rel="noreferrer">Create a key<ArrowUpRight size={14} aria-hidden /></a>}
          </div>
          <Input type="password" value={key} maxLength={4096} autoComplete="new-password"
            placeholder={activeKey ? "Leave blank to keep your key" : openRouter ? "Paste your key here" : "Optional"}
            onChange={event => {
              setKey(event.target.value);
              setRemoveKey(false);
              clearFeedback();
            }} />
          {activeKey && !key && <div className="flex items-center flex-wrap gap-2">
            <FieldDescription className="settings-help">{removeKey ? "Save to remove this key." : "Key configured"}</FieldDescription>
            <button type="button" className="simpler-button" onClick={() => { setRemoveKey(!removeKey); clearFeedback(); }}>
              {removeKey ? "Keep key" : "Remove key"}
            </button>
          </div>}
        </Field>
        {openRouter ? <>
          <div className="settings-models">
            <ModelChoice role="conversation" value={models.model} onChange={changeModel} disabled={!!busy} />
            <ModelChoice role="goals" value={models.decisionModel} onChange={changeGoals} disabled={!!busy} />
            <ModelChoice role="report" value={models.reportModel ?? ""} disabled={!!busy} onChange={reportModel => {
              setModels({ ...models, reportModel });
              clearFeedback();
            }} />
            <p className="settings-help">Goals are checked after each turn. Corrections and memory share one report at the end.</p>
          </div>
          {changedPreset && <p className="settings-help mt-3">Your current models stay active until you save these choices.</p>}
        </> : <>
          <CompatibleModel label="Model ID" value={models.model} reasoning={models.reasoning} disabled={!!busy} change={changeModel} />
          <CompatibleModel label="Goal check model" value={models.decisionModel} reasoning={models.decisionReasoning} disabled={!!busy} change={changeGoals} />
        </>}
        {verify && <p className="settings-help mt-4">We’ll use a small amount of credit to test your selected models before saving.</p>}
        <ButtonGroup label="Model actions">
          <button type="submit" disabled={!canSave}>
            {verify && <KeyRound size={16} aria-hidden />}
            {busy === "save" ? verify ? "Testing…" : "Saving…" : verify ? "Test and save" : "Save"}
          </button>
          {(!openRouter || !settings.savingEnabled) && <button type="button" className="secondary-button" disabled={!canSend || removeKey} onClick={() => change("test")}>
            {busy === "test" ? "Testing…" : "Test connection"}
          </button>}
          {settings.revision && (
            <button type="button" className="secondary-button" onClick={() => {
              if (settings.revision) void send({ action: "reset", revision: settings.revision });
            }}>{busy === "reset" ? "Restoring…" : beta ? "Clear saved settings" : "Use deployment defaults"}</button>
          )}
        </ButtonGroup>
      </fieldset>
      {!settings.savingEnabled && <p className="settings-help">Set MODEL_SETTINGS_ID on the server to enable saving.</p>}
      {settings.savingEnabled && !settings.encryptionAvailable && (
        <p className="settings-help">Set MODEL_SETTINGS_ENCRYPTION_KEY on the server to save a new API key.</p>
      )}
      {(notice || test) && <div ref={revealFeedback} className="settings-test" role="status">
        <strong className="flex items-center gap-2 text-sage"><CheckCircle2 size={17} aria-hidden />{notice || "Connected"}
          {test && <small>{test.latencyMs.toLocaleString()} ms</small>}</strong>
        {test && <p lang="de" className="mt-1">{test.reply}</p>}
        {beta && settings.keyConfigured && notice && <Link href="/" className="mt-3 font-semibold">Start practising <ArrowRight size={16} aria-hidden /></Link>}
      </div>}
      {error && <p ref={revealFeedback} className="practice-error" role="alert">{error}</p>}
    </form>
  );
}
