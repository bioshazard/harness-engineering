import { expect, test } from "bun:test";
import { capsuleKinds, validateHierarchy } from "../contract.ts";
import { hierarchy, policies } from "../hierarchy.ts";

test("the contract DAG realizes every branch and shares persistence", () => {
  expect(validateHierarchy(hierarchy, policies)).toBe("product.todo-cli");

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
    expect(branch.at(-1)?.dependsOn).toContain("code.persistence");
  }
  expect(
    hierarchy.filter((capsule) => capsule.id === "code.persistence"),
  ).toHaveLength(1);
});
