import type { ModelDiagnostics } from "../lib/settings/model-failures";

export class PracticeError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

export class ModelTestError extends PracticeError {
  constructor(public readonly diagnostics: ModelDiagnostics, message: string) {
    super(502, diagnostics.modelReason === "empty" ? "MODEL_TEST_EMPTY" : "MODEL_TEST_FAILED", message);
  }
}
