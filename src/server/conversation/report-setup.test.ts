import { expect, test, vi } from "vitest";
import { prepareReport } from "./store";
import { catalogue } from "../memory";
import { usingDatabase } from "../db/client";

vi.mock("../db/client", () => ({ usingDatabase: vi.fn() }));
vi.mock("../memory", () => ({ catalogue: vi.fn() }));
vi.mock("../settings/model-settings", () => ({ activeModel: vi.fn() }));
vi.mock("../monitoring", () => ({ reportLearningFailure: vi.fn() }));

test("catalogue lookup starts while model setup is pending and can fail independently", async () => {
  const generate = vi.fn();
  const model = Promise.withResolvers<typeof generate>();
  vi.mocked(usingDatabase).mockReturnValueOnce(model.promise);
  vi.mocked(catalogue).mockRejectedValueOnce(new Error("offline"));
  const setup = prepareReport("learner", "session");
  expect(usingDatabase).toHaveBeenCalledOnce();
  expect(catalogue).toHaveBeenCalledWith("learner");
  model.resolve(generate);
  expect(await setup).toMatchObject({ generate });
  expect(generate).not.toHaveBeenCalled();
});
