import type { ActorType, TaskStatus } from "./enums.js";
import type { CreateTaskInput, TransitionTaskInput } from "./schemas.js";
import type { ISODateTime, Page, PageRequest, PaymentSummary, PriceBreakdown, ProofSubmission, Result, Task, TaskEvent, TaskId, UserId } from "./types.js";

export interface RequestContext { requestId: string; actorType: ActorType; actorId: string; roles?: readonly string[]; idempotencyKey?: string; traceId?: string }
export interface TaskService {
  create(context: RequestContext, customerId: UserId, input: CreateTaskInput): Promise<Result<Task>>;
  get(context: RequestContext, taskId: TaskId): Promise<Result<Task, "NOT_FOUND" | "FORBIDDEN">>;
  transition(context: RequestContext, taskId: TaskId, input: TransitionTaskInput): Promise<Result<Task, "NOT_FOUND" | "CONFLICT" | "TRANSITION_NOT_ALLOWED">>;
  history(context: RequestContext, taskId: TaskId, page: PageRequest): Promise<Result<Page<TaskEvent>>>;
}
export interface PricingService { quote(context: RequestContext, task: CreateTaskInput): Promise<Result<PriceBreakdown>> }
export interface MatchingService { requestMatch(context: RequestContext, taskId: TaskId): Promise<Result<{ matchRequestId: string }>>; assign(context: RequestContext, taskId: TaskId, heroId: UserId, expectedStatus: TaskStatus): Promise<Result<Task, "CONFLICT" | "HERO_UNAVAILABLE">> }
export interface PaymentService { authorize(context: RequestContext, taskId: TaskId, amountMinor: number): Promise<Result<PaymentSummary>>; capture(context: RequestContext, taskId: TaskId, amountMinor: number): Promise<Result<PaymentSummary>>; refund(context: RequestContext, taskId: TaskId, amountMinor: number, reasonCode: string): Promise<Result<PaymentSummary>> }
export interface ProofService { createUpload(context: RequestContext, taskId: TaskId, contentType: string): Promise<Result<{ objectKey: string; uploadUrl: string; expiresAt: ISODateTime }>>; submit(context: RequestContext, proof: Omit<ProofSubmission, "id">): Promise<Result<ProofSubmission>> }
export interface LocationService { publish(context: RequestContext, taskId: TaskId, heroId: UserId, latitude: number, longitude: number, recordedAt: ISODateTime): Promise<Result<void>> }
export interface NotificationPort { publish(event: { type: string; recipientId: UserId; taskId?: TaskId; locale: string; data: Record<string, unknown> }): Promise<Result<void>> }
export interface AuditPort { append(event: { action: string; actorId: string; targetType: string; targetId: string; before?: unknown; after?: unknown; occurredAt: ISODateTime; requestId: string }): Promise<void> }
