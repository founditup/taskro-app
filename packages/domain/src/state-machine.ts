import { ActorType, TaskStatus } from "./enums.js";

const terminal = new Set([TaskStatus.RATED, TaskStatus.CANCELLED, TaskStatus.EXPIRED, TaskStatus.FAILED, TaskStatus.REFUNDED]);

export const TASK_TRANSITIONS: Readonly<Record<TaskStatus, readonly TaskStatus[]>> = {
  [TaskStatus.DRAFT]: [TaskStatus.PAYMENT_PENDING, TaskStatus.REQUESTED, TaskStatus.CANCELLED],
  [TaskStatus.PAYMENT_PENDING]: [TaskStatus.REQUESTED, TaskStatus.CANCELLED, TaskStatus.FAILED],
  [TaskStatus.REQUESTED]: [TaskStatus.FINDING_HERO, TaskStatus.HERO_ASSIGNED, TaskStatus.CANCELLED, TaskStatus.EXPIRED],
  [TaskStatus.FINDING_HERO]: [TaskStatus.HERO_ASSIGNED, TaskStatus.CANCELLED, TaskStatus.EXPIRED],
  [TaskStatus.HERO_ASSIGNED]: [TaskStatus.HERO_ACCEPTED, TaskStatus.FINDING_HERO, TaskStatus.CANCELLED, TaskStatus.EXPIRED],
  [TaskStatus.HERO_ACCEPTED]: [TaskStatus.EN_ROUTE, TaskStatus.CANCELLED, TaskStatus.DISPUTED],
  [TaskStatus.EN_ROUTE]: [TaskStatus.ARRIVED, TaskStatus.CANCELLED, TaskStatus.FAILED, TaskStatus.DISPUTED],
  [TaskStatus.ARRIVED]: [TaskStatus.STARTED, TaskStatus.CANCELLED, TaskStatus.DISPUTED],
  [TaskStatus.STARTED]: [TaskStatus.IN_PROGRESS, TaskStatus.PROOF_SUBMITTED, TaskStatus.FAILED, TaskStatus.DISPUTED],
  [TaskStatus.IN_PROGRESS]: [TaskStatus.PROOF_SUBMITTED, TaskStatus.FAILED, TaskStatus.DISPUTED],
  [TaskStatus.PROOF_SUBMITTED]: [TaskStatus.AWAITING_CUSTOMER_CONFIRMATION, TaskStatus.IN_PROGRESS, TaskStatus.DISPUTED],
  [TaskStatus.AWAITING_CUSTOMER_CONFIRMATION]: [TaskStatus.COMPLETED, TaskStatus.IN_PROGRESS, TaskStatus.DISPUTED],
  [TaskStatus.COMPLETED]: [TaskStatus.PAYMENT_RELEASED, TaskStatus.DISPUTED, TaskStatus.REFUND_PENDING],
  [TaskStatus.PAYMENT_RELEASED]: [TaskStatus.RATED, TaskStatus.DISPUTED, TaskStatus.REFUND_PENDING],
  [TaskStatus.RATED]: [], [TaskStatus.CANCELLED]: [TaskStatus.REFUND_PENDING, TaskStatus.REFUNDED],
  [TaskStatus.EXPIRED]: [TaskStatus.REFUND_PENDING, TaskStatus.REFUNDED], [TaskStatus.FAILED]: [TaskStatus.REFUND_PENDING, TaskStatus.DISPUTED],
  [TaskStatus.DISPUTED]: [TaskStatus.COMPLETED, TaskStatus.PAYMENT_RELEASED, TaskStatus.REFUND_PENDING, TaskStatus.REFUNDED],
  [TaskStatus.REFUND_PENDING]: [TaskStatus.REFUNDED, TaskStatus.FAILED], [TaskStatus.REFUNDED]: [],
};

const actorAllowed: Partial<Record<TaskStatus, readonly ActorType[]>> = {
  [TaskStatus.HERO_ACCEPTED]: [ActorType.TASK_HERO, ActorType.ADMIN, ActorType.SYSTEM],
  [TaskStatus.EN_ROUTE]: [ActorType.TASK_HERO, ActorType.ADMIN], [TaskStatus.ARRIVED]: [ActorType.TASK_HERO, ActorType.ADMIN],
  [TaskStatus.STARTED]: [ActorType.TASK_HERO, ActorType.ADMIN], [TaskStatus.PROOF_SUBMITTED]: [ActorType.TASK_HERO],
  [TaskStatus.COMPLETED]: [ActorType.CUSTOMER, ActorType.ADMIN, ActorType.SYSTEM],
  [TaskStatus.PAYMENT_RELEASED]: [ActorType.SERVICE, ActorType.ADMIN, ActorType.SYSTEM],
  [TaskStatus.RATED]: [ActorType.CUSTOMER, ActorType.TASK_HERO],
  [TaskStatus.REFUNDED]: [ActorType.SERVICE, ActorType.ADMIN],
};

export function canTransition(from: TaskStatus, to: TaskStatus, actor?: ActorType): boolean {
  if (!TASK_TRANSITIONS[from].includes(to)) return false;
  const allowed = actorAllowed[to];
  return !actor || !allowed || allowed.includes(actor);
}
export function assertTransition(from: TaskStatus, to: TaskStatus, actor?: ActorType): void {
  if (!canTransition(from, to, actor)) throw new Error(`TASK_TRANSITION_NOT_ALLOWED:${from}->${to}${actor ? `:${actor}` : ""}`);
}
export function isTerminalTaskStatus(status: TaskStatus): boolean { return terminal.has(status); }
