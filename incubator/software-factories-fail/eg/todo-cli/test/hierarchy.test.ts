import { expect, test } from "bun:test";
import { capsuleKinds, validateHierarchy } from "../contract.ts";
import { hierarchy, policies } from "../hierarchy.ts";

test("every branch realizes the full hierarchy", () => {
  expect(() => validateHierarchy(hierarchy, policies)).not.toThrow();

  for (const operation of ["add", "list", "complete", "rename"]) {
    const branch = [
      "product.todo-cli",
      "capability.manage-todos",
      `operation.${operation}`,
      `module.${operation}-flow`,
      `implementation.${operation}`,
      `code.${operation}`,
    ].map((id) => hierarchy.find((capsule) => capsule.id === id));
    expect(branch.every(Boolean)).toBe(true);
    expect(branch.map((capsule) => capsule?.kind)).toEqual(capsuleKinds);
  }
});
