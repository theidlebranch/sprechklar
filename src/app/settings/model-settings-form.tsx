"use client";

import { Field, FieldLabel, FieldDescription, Input, Select, ButtonGroup } from "../../components/ui/controls";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ModelProvider, ModelReasoning, ModelSettingsResponse } from "../../lib/schemas/model-settings";
import type { ModelSettingsRequest, PublicModelSettings } from "../../lib/schemas/model-settings";
import { OPENROUTER_BASE_URL, decisionModel, recommendedModel } from "../../lib/settings/model-options";
import { postPractice } from "../practice-request";

const sourceLabels = {
  saved: "Saved settings are active",
  deployment: "Using deployment defaults",
  unconfigured: "Model setup required",
};

export function ModelSettingsForm({ initialSettings, beta }: { beta: boolean; initialSettings: PublicModelSettings }) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [provider, setProvider] = useState(settings.provider);
  const [model, setModel] = useState(settings.model);
  const [reasoning, setReasoning] = useState(settings.reasoning);
  const [goalModel, setGoalModel] = useState(settings.decisionModel);
  const [goalReasoning, setGoalReasoning] = useState(settings.decisionReasoning);
  const [key, setKey] = useState("");
  const [removeKey, setRemoveKey] = useState(false);
  const [busy, setBusy] = useState<ModelSettingsRequest["action"] | null>(null);
  const [notice, setNotice] = useState("");
  const [test, setTest] = useState<{ reply: string; latencyMs: number } | null>(null);
  const [error, setError] = useState("");
  const activeKey = settings.provider === provider && settings.keyConfigured;
  const endpointAvailable = provider === "openrouter" || settings.compatibleAvailable;
  const credentialReady = provider !== "openrouter" || !!key.trim() || activeKey;
  const canSend = Boolean(credentialReady && endpointAvailable && model.trim() && goalModel.trim());
  const canSave = settings.savingEnabled && canSend && (!key.trim() || settings.encryptionAvailable);

  function clearFeedback() {
    setError("");
    setNotice("");
    setTest(null);
  }

  function changeProvider(value: string) {
    const next = ModelProvider.parse(value);
    setProvider(next);
    const same = next === settings.provider;
    setModel(same ? settings.model : next === "openrouter" ? recommendedModel.id : "");
    setReasoning(same ? settings.reasoning : next === "openrouter" ? recommendedModel.reasoning : null);
    setGoalModel(same ? settings.decisionModel : next === "openrouter" ? decisionModel.id : "");
    setGoalReasoning(same ? settings.decisionReasoning : next === "openrouter" ? decisionModel.reasoning : null);
    setKey("");
    setRemoveKey(false);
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
        setModel(updated.model);
        setReasoning(updated.reasoning);
        setGoalModel(updated.decisionModel);
        setGoalReasoning(updated.decisionReasoning);
        setKey("");
        setRemoveKey(false);
        setNotice(result.action === "saved" ? "Model settings saved." : beta ? "Saved settings cleared." : "Deployment defaults restored.");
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
    void send({
      action, provider, model, reasoning, decisionModel: goalModel, decisionReasoning: goalReasoning,
      credential, revision: settings.revision,
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSave) change("save");
  }

  return (
    <>
      <p className="settings-status">{settings.source === "saved" && settings.provider === "openrouter" && !settings.keyConfigured
        ? "Saved settings require an API key" : sourceLabels[settings.source]}</p>
      <form className="settings-form" onSubmit={save} autoComplete="off">
        <fieldset disabled={busy !== null}>
          {!beta && <div className="settings-field">
            <span>Provider</span>
            <Select label="Provider" value={provider} onChange={changeProvider} disabled={busy !== null}
              options={[{ value: "openrouter", label: "OpenRouter" }, { value: "compatible", label: "Compatible endpoint" }]} />
            <p className="settings-help">{provider === "openrouter" ? OPENROUTER_BASE_URL
              : settings.compatibleAvailable ? "Uses the endpoint approved for this deployment."
                : "Set MODEL_BASE_URL on the server to enable a compatible endpoint."}</p>
          </div>}
          <Field className="settings-field">
            <FieldLabel>API key</FieldLabel>
            <Input type="password" value={key} maxLength={4096} autoComplete="new-password"
              onChange={(event) => {
                setKey(event.target.value);
                setRemoveKey(false);
                clearFeedback();
              }} />
            <FieldDescription className="settings-help">
              {removeKey ? "Key will be removed when you save." : activeKey
                ? "Key configured. Leave blank to keep it."
                : provider === "openrouter" ? "Paste your OpenRouter key, then choose Save." : "Optional for endpoints such as local Ollama."}
            </FieldDescription>
            {activeKey && !key && (
              <button type="button" className="simpler-button" onClick={() => { setRemoveKey(!removeKey); clearFeedback(); }}>
                {removeKey ? "Keep key" : "Remove key"}
              </button>
            )}
          </Field>
          <details open={!beta}>
            <summary>Model options</summary>
          <Field className="settings-field">
            <FieldLabel>Model ID</FieldLabel>
            <Input value={model} required maxLength={200} spellCheck={false}
              onChange={(event) => { setModel(event.target.value); clearFeedback(); }} />
            {provider === "openrouter" && model !== recommendedModel.id && (
              <button type="button" className="simpler-button" onClick={() => {
                setModel(recommendedModel.id);
                setReasoning(recommendedModel.reasoning);
                clearFeedback();
              }}>Try {recommendedModel.label}</button>
            )}
          </Field>
          <div className="settings-field">
            <span>Reasoning</span>
            <Select label="Reasoning" value={reasoning ?? "default"} disabled={busy !== null}
              onChange={value => {
                setReasoning(value === "default" ? null : ModelReasoning.parse(value));
                clearFeedback();
              }} options={Object.entries({ default: "Provider default", none: "Off", minimal: "Minimal", low: "Low", medium: "Medium", high: "High" })
                .map(([value, label]) => ({ value, label }))} />
          </div>
          <Field className="settings-field">
            <FieldLabel>Goal check model</FieldLabel>
            <Input value={goalModel} required maxLength={200} spellCheck={false}
              onChange={(event) => { setGoalModel(event.target.value); clearFeedback(); }} />
            <FieldDescription className="settings-help">Cheap model that only marks goals. It uses the same provider and API key.</FieldDescription>
            {provider === "openrouter" && goalModel !== decisionModel.id && (
              <button type="button" className="simpler-button" onClick={() => {
                setGoalModel(decisionModel.id);
                setGoalReasoning(decisionModel.reasoning);
                clearFeedback();
              }}>Try {decisionModel.label}</button>
            )}
          </Field>
          <div className="settings-field">
            <span>Goal check reasoning</span>
            <Select label="Goal check reasoning" value={goalReasoning ?? "default"} disabled={busy !== null}
              onChange={value => {
                setGoalReasoning(value === "default" ? null : ModelReasoning.parse(value));
                clearFeedback();
              }} options={Object.entries({ default: "Provider default", none: "Off", minimal: "Minimal", low: "Low", medium: "Medium", high: "High" })
                .map(([value, label]) => ({ value, label }))} />
          </div>
          </details>
          <ButtonGroup label="Model actions">
            <button type="submit" disabled={!canSave}>{busy === "save" ? "Saving…" : "Save"}</button>
            <button type="button" className="secondary-button" disabled={!canSend || removeKey} onClick={() => change("test")}>
              {busy === "test" ? "Testing…" : "Test connection"}
            </button>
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
        {notice && <p role="status">{notice} {beta && settings.keyConfigured && <Link href="/">Start practising →</Link>}</p>}
        {test && (
          <div className="settings-test" role="status">
            <strong>Connected in {test.latencyMs.toLocaleString()} ms</strong>
            <p lang="de">{test.reply}</p>{key && <p>Choose Save to keep this key.</p>}
          </div>
        )}
        {error && <p className="practice-error" role="alert">{error}</p>}
      </form>
    </>
  );
}
