import { z } from "zod";
import { BookingMode, PaymentMethod, ProofType, TaskCategory, TaskStatus } from "./enums.js";

export const moneySchema = z.object({ amountMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), currency: z.enum(["INR", "USD"]) }).strict();
export const geoPointSchema = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), accuracyMeters: z.number().nonnegative().optional(), recordedAt: z.string().datetime({ offset: true }).optional() }).strict();
export const addressSchema = z.object({ label: z.string().max(80).optional(), line1: z.string().trim().min(1).max(200), line2: z.string().trim().max(200).optional(), city: z.string().trim().min(1).max(100), region: z.string().trim().min(1).max(100), postalCode: z.string().regex(/^[A-Za-z0-9 -]{3,12}$/), countryCode: z.string().length(2).toUpperCase(), location: geoPointSchema.optional() }).strict();
const contactSchema = z.object({ name: z.string().trim().min(1).max(100), phone: z.string().regex(/^\+[1-9]\d{7,14}$/) }).strict();
export const taskStopSchema = z.object({ id: z.string().uuid(), sequence: z.number().int().nonnegative(), kind: z.enum(["pickup", "waypoint", "dropoff"]), address: addressSchema, contact: contactSchema.optional(), instructions: z.string().max(1000).optional() }).strict();
export const createTaskSchema = z.object({
  category: z.nativeEnum(TaskCategory), bookingMode: z.nativeEnum(BookingMode), title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(3).max(5000), stops: z.array(taskStopSchema).min(1).max(12), scheduledFor: z.string().datetime({ offset: true }).optional(),
  purchaseBudget: moneySchema.optional(), requiredProof: z.array(z.nativeEnum(ProofType)).max(8).default([]), clientRequestId: z.string().uuid(),
}).strict().superRefine((value, context) => {
  if (value.category === TaskCategory.SHOPPING_DROP && !value.purchaseBudget) context.addIssue({ code: z.ZodIssueCode.custom, path: ["purchaseBudget"], message: "Shopping tasks require a separate purchase budget" });
  const sequences = value.stops.map((s) => s.sequence);
  if (new Set(sequences).size !== sequences.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ["stops"], message: "Stop sequences must be unique" });
});
export const transitionTaskSchema = z.object({ expectedStatus: z.nativeEnum(TaskStatus), nextStatus: z.nativeEnum(TaskStatus), expectedVersion: z.number().int().nonnegative(), reasonCode: z.string().max(100).optional(), idempotencyKey: z.string().min(8).max(200) }).strict();
export const authorizePaymentSchema = z.object({ taskId: z.string().regex(/^TK-\d{4}-[A-Z0-9]{6,}$/), amount: moneySchema, method: z.nativeEnum(PaymentMethod), idempotencyKey: z.string().min(8).max(200), returnUrl: z.string().url().optional() }).strict();
export const submitProofSchema = z.object({ taskId: z.string(), type: z.nativeEnum(ProofType), objectKey: z.string().max(500).optional(), otp: z.string().regex(/^\d{4,8}$/).optional(), location: geoPointSchema.optional(), capturedAt: z.string().datetime({ offset: true }), sha256: z.string().regex(/^[a-f0-9]{64}$/).optional() }).strict().superRefine((v, c) => { if (!v.objectKey && !v.otp && !v.location) c.addIssue({ code: z.ZodIssueCode.custom, message: "Proof requires an object, OTP, or location" }); });
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type TransitionTaskInput = z.infer<typeof transitionTaskSchema>;
