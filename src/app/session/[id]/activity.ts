import type { Speaking } from "../../../lib/schemas/speaking";

const idleGapMs = 3000;

export class Activity {
  private lastTyped: number | null = null;
  data: Speaking = { takes: [], firstTypedAt: null, typingMs: 0, partnerTtsEndedAt: null, hintTierUsed: 0 };

  typed(now: number) {
    this.data.firstTypedAt ??= new Date(now).toISOString();
    if (this.lastTyped !== null) {
      const gap = now - this.lastTyped;
      if (gap > 0 && gap <= idleGapMs) this.data.typingMs += gap;
    }
    this.lastTyped = now;
  }

  pause() {
    this.lastTyped = null;
  }

  simplified() {
    this.data.hintTierUsed = 1;
  }

  heard() {
    if (!this.data.firstTypedAt && !this.data.takes.length) this.data.partnerTtsEndedAt = new Date().toISOString();
  }
}
