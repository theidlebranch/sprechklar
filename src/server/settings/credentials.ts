import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { PracticeError } from "../errors";

export function encryptionKey(value: string | undefined) {
  if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) return null;
  return Buffer.from(value, "hex");
}

export function encryptCredential(key: Buffer, secret: string, binding: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(binding));
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptCredential(key: Buffer | null, envelope: string, binding: string) {
  if (!key) throw new PracticeError(503, "MODEL_ENCRYPTION_MISSING", "Set MODEL_SETTINGS_ENCRYPTION_KEY on the server to use the saved API key.");
  try {
    const [version, nonce, tag, ciphertext, extra] = envelope.split(".");
    if (version !== "v1" || !nonce || !tag || !ciphertext || extra !== undefined) throw new Error();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(nonce, "base64url"), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(binding));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new PracticeError(503, "MODEL_CREDENTIAL_UNREADABLE", "The saved API key cannot be decrypted. Restore the server encryption key or replace the API key in Settings.");
  }
}
