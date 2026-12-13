import { expect, test } from "vitest";
import { decryptCredential, encryptCredential, encryptionKey } from "./credentials";

const key = Buffer.alloc(32, 1);
const binding = JSON.stringify(["local", "openrouter", "https://openrouter.ai/api/v1"]);

test("encrypts a credential with a fresh nonce and authenticates its deployment and endpoint", () => {
  const credential = "test-provider-key";
  const first = encryptCredential(key, credential, binding);
  const second = encryptCredential(key, credential, binding);
  expect(first).not.toContain(credential);
  expect(first).not.toBe(second);
  expect(decryptCredential(key, first, binding)).toBe(credential);
  expect(() => decryptCredential(key, first, binding.replace("local", "preview"))).toThrow(/cannot be decrypted/);
  expect(() => decryptCredential(key, first, binding.replace("openrouter.ai", "example.com"))).toThrow(/cannot be decrypted/);
  expect(() => decryptCredential(Buffer.alloc(32, 2), first, binding)).toThrow(/cannot be decrypted/);
  expect(() => decryptCredential(null, first, binding)).toThrow(/MODEL_SETTINGS_ENCRYPTION_KEY/);
  expect(() => decryptCredential(key, first + ".tampered", binding)).toThrow(/cannot be decrypted/);
  expect(encryptionKey("not-hex")).toBeNull();
});
