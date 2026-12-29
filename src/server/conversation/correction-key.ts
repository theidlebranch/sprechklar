import { createHash } from "node:crypto";

export function correctionKey(item: { said: string; better: string }) {
  return createHash("sha256")
    .update(JSON.stringify([item.said, item.better]))
    .digest("hex");
}
