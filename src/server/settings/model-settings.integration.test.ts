import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterEach, describe, expect, test, vi } from "vitest";
import { OPENROUTER_BASE_URL } from "../../lib/settings/model-options";
import { usingDatabase } from "../db/client";
import { modelSettings } from "../db/schema";
import { activeModel, changeModelSettings, readModelSettings } from "./model-settings";

vi.mock("varlock/env", () => ({ ENV: process.env }));

const auth = vi.hoisted(() => vi.fn());
vi.mock("../auth", () => ({ auth }));

const withDatabase = process.env.RUN_DATABASE_TESTS === "1";
const key = "test-openrouter-secret";
const compatibleKey = "test-compatible-secret";
const deploymentKey = "test-environment-secret";
const baseUrl = "http://host.docker.internal:11434/v1";
const model = "test-model";
const assistant = (content: string) => Response.json({ choices: [{ message: { content } }] });
const replace = { action: "replace", key } as const;

describe.skipIf(!withDatabase)("deployment-scoped model settings in Postgres", () => {
  const deploymentIds: string[] = [];
  const draft = {
    provider: "openrouter", model, decisionModel: "decision-test", credential: replace,
    reasoning: "none", decisionReasoning: "none", revision: null,
  } as const;

  function useDeployment() {
    vi.stubEnv("APP_MODE", "local");
    const id = randomUUID();
    deploymentIds.push(id);
    vi.stubEnv("MODEL_SETTINGS_ID", id);
    vi.stubEnv("MODEL_SETTINGS_ENCRYPTION_KEY", "01".repeat(32));
    vi.stubEnv("MODEL_BASE_URL", baseUrl);
    vi.stubEnv("MODEL_ENDPOINT_NETWORK", "local");
    vi.stubEnv("MODEL_NAME", model);
    vi.stubEnv("MODEL_API_KEY", deploymentKey);
    return id;
  }

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    if (deploymentIds.length) {
      await usingDatabase(async (db) => {
        await db.delete(modelSettings).where(inArray(modelSettings.deploymentId, deploymentIds.splice(0)));
      });
    }
  });

  test("hosted accounts never share credentials or inherit environment keys", async () => {
    useDeployment();
    const first = randomUUID();
    deploymentIds.push(JSON.stringify(["default", "google:" + first]));
    vi.stubEnv("APP_MODE", "hosted").stubEnv("MODEL_SETTINGS_ID", undefined);
    const login = (id: string) => auth.mockResolvedValue({ user: { id, email: id + "@example.org" } });
    await usingDatabase(async db => {
      login(first);
      await changeModelSettings(db, { ...draft, action: "save" });
      login("two");
      expect(await readModelSettings(db)).toMatchObject({ keyConfigured: false, compatibleAvailable: false });
      await expect(activeModel(db)).rejects.toMatchObject({ code: "MODEL_NOT_CONFIGURED" });
      login(first);
      expect(await readModelSettings(db)).toMatchObject({ keyConfigured: true });
    });
  });

  test("tests unsaved input, saves ciphertext, isolates deployments and restores defaults", async () => {
    const id = useDeployment();
    const fetch = vi.fn().mockResolvedValueOnce(assistant(`Hallo! ${key}`)).mockResolvedValueOnce(assistant("Guten Tag!"));
    vi.stubGlobal("fetch", fetch);

    await usingDatabase(async (db) => {
      const tested = await changeModelSettings(db, { ...draft, action: "test" });
      expect(tested).toMatchObject({ action: "tested", reply: "Hallo! [redacted]", latencyMs: expect.any(Number) });
      expect(await readModelSettings(db)).toMatchObject({ source: "deployment", provider: "compatible" });
      expect(fetch).toHaveBeenCalledTimes(1);

      const saved = await changeModelSettings(db, { ...draft, action: "save" });
      expect(saved).toMatchObject({ action: "saved", settings: { source: "saved", keyConfigured: true } });
      expect(JSON.stringify(saved)).not.toContain(key);
      const [row] = await db.select().from(modelSettings).where(eq(modelSettings.deploymentId, id));
      expect(row?.encryptedKey).toMatch(/^v1\./);
      expect(JSON.stringify(row)).not.toContain(key);
      await expect(changeModelSettings(db, { ...draft, action: "save" })).rejects.toMatchObject({ status: 409 });

      const generate = await activeModel(db);
      expect(await generate([])).toBe("Guten Tag!");
      expect(fetch).toHaveBeenLastCalledWith(`${OPENROUTER_BASE_URL}/chat/completions`, expect.objectContaining({
        headers: expect.objectContaining({ Authorization: `Bearer ${key}` }),
        redirect: "error",
      }));

      useDeployment();
      expect(await readModelSettings(db)).toMatchObject({ source: "deployment", provider: "compatible" });
      vi.stubEnv("MODEL_SETTINGS_ID", id);
      vi.stubEnv("MODEL_SETTINGS_ENCRYPTION_KEY", "02".repeat(32));
      await expect(activeModel(db)).rejects.toMatchObject({ code: "MODEL_CREDENTIAL_UNREADABLE" });
      vi.stubEnv("MODEL_SETTINGS_ENCRYPTION_KEY", undefined);
      await expect(activeModel(db)).rejects.toMatchObject({ code: "MODEL_ENCRYPTION_MISSING" });
      if (saved.action !== "saved" || !saved.settings.revision) throw new Error("Missing saved revision");
      const reset = await changeModelSettings(db, { action: "reset", revision: saved.settings.revision });
      expect(reset).toMatchObject({ action: "reset", settings: { source: "deployment", keyConfigured: true } });
    });
  });

  test("does not send an old credential to a newly approved endpoint", async () => {
    useDeployment();
    await usingDatabase(async (db) => {
      const saved = await changeModelSettings(db, {
        ...draft, provider: "compatible", action: "save", credential: { action: "replace", key: compatibleKey },
      });
      if (saved.action !== "saved" || !saved.settings.revision) throw new Error("Missing saved revision");
      vi.stubEnv("MODEL_BASE_URL", "https://new.example.test/v1");
      vi.stubEnv("MODEL_API_KEY", undefined);
      await expect(activeModel(db)).rejects.toMatchObject({ code: "MODEL_ENDPOINT_CHANGED" });

      const fetch = vi.fn().mockResolvedValue(assistant("Guten Tag!"));
      vi.stubGlobal("fetch", fetch);
      await changeModelSettings(db, {
        ...draft, provider: "compatible", action: "test", revision: saved.settings.revision, credential: { action: "keep" },
      });
      expect(fetch).toHaveBeenCalledWith("https://new.example.test/v1/chat/completions", expect.objectContaining({
        headers: { "Content-Type": "application/json" },
      }));
    });
  });
});
