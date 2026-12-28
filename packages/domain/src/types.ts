import type { ActorType, BookingMode, PaymentStatus, ProofType, TaskCategory, TaskStatus } from "./enums.js";

export type Brand<T, B extends string> = T & { readonly __brand: B };
export type UserId = Brand<string, "UserId">;
export type TaskId = Brand<string, "TaskId">;
export type MoneyMinor = Brand<number, "MoneyMinor">;
export type ISODateTime = Brand<string, "ISODateTime">;

export interface Money { amountMinor: MoneyMinor; currency: "INR" | "USD" }
export interface GeoPoint { latitude: number; longitude: number; accuracyMeters?: number; recordedAt?: ISODateTime }
export interface Address { label?: string; line1: string; line2?: string; city: string; region: string; postalCode: string; countryCode: string; location?: GeoPoint }
export interface Contact { name: string; phone: string }
export interface TaskStop { id: string; sequence: number; kind: "pickup" | "waypoint" | "dropoff"; address: Address; contact?: Contact; instructions?: string }
export interface TaskItem { description: string; quantity: number; approximateWeightKg?: number; fragile?: boolean; valuable?: boolean; photoUrls?: string[] }
export interface Task {
  id: TaskId; customerId: UserId; heroId?: UserId; category: TaskCategory; bookingMode: BookingMode;
  status: TaskStatus; title: string; description: string; stops: TaskStop[]; items?: TaskItem[];
  scheduledFor?: ISODateTime; purchaseBudget?: Money; quotedServiceFee?: Money; authorizedTotal?: Money;
  requiredProof: ProofType[]; createdAt: ISODateTime; updatedAt: ISODateTime; version: number;
}
export interface TaskEvent { id: string; taskId: TaskId; from?: TaskStatus; to: TaskStatus; actorType: ActorType; actorId?: string; reasonCode?: string; metadata?: Record<string, unknown>; occurredAt: ISODateTime; idempotencyKey: string }
export interface PriceComponent { code: "base" | "distance" | "time" | "waiting" | "shopping" | "additional_stop" | "surge" | "platform" | "tax" | "coupon" | "cancellation" | "night" | "long_distance"; amount: Money; ruleId?: string }
export interface PriceBreakdown { components: PriceComponent[]; customerTotal: Money; heroEarnings: Money; platformRevenue: Money; purchaseBudget?: Money; validUntil: ISODateTime }
export interface PaymentSummary { taskId: TaskId; status: PaymentStatus; authorized: Money; captured: Money; refunded: Money; providerReference?: string }
export interface ProofSubmission { id: string; taskId: TaskId; heroId: UserId; type: ProofType; objectKey?: string; otpVerified?: boolean; location?: GeoPoint; capturedAt: ISODateTime; sha256?: string }
export interface PageRequest { cursor?: string; limit?: number }
export interface Page<T> { items: T[]; nextCursor?: string }
export interface Result<T, E extends string = string> { ok: boolean; value?: T; error?: { code: E; message: string; retryable: boolean; details?: Record<string, unknown> } }
