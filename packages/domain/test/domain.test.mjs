import assert from "node:assert/strict";
import test from "node:test";
import { ActorType, AdminRole, canTransition, createTaskSchema, hasPermission, Permission, TaskStatus } from "../dist/index.js";

test("permits the happy-path lifecycle and rejects skipping proof", () => {
  assert.equal(canTransition(TaskStatus.IN_PROGRESS, TaskStatus.PROOF_SUBMITTED, ActorType.TASK_HERO), true);
  assert.equal(canTransition(TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, ActorType.TASK_HERO), false);
});
test("enforces least privilege", () => {
  assert.equal(hasPermission([AdminRole.KYC], Permission.KYC_DECIDE), true);
  assert.equal(hasPermission([AdminRole.KYC], Permission.PAYMENT_REFUND), false);
});
test("shopping tasks require a separate purchase budget", () => {
  const parsed = createTaskSchema.safeParse({ category: "shopping_drop", bookingMode: "instant", title: "Buy groceries", description: "Buy listed groceries", stops: [{ id: crypto.randomUUID(), sequence: 0, kind: "dropoff", address: { line1: "1 Main Rd", city: "Chennai", region: "Tamil Nadu", postalCode: "600001", countryCode: "IN" } }], clientRequestId: crypto.randomUUID() });
  assert.equal(parsed.success, false);
});
