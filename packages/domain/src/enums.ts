export enum ActorType {
  CUSTOMER = "customer",
  TASK_HERO = "task_hero",
  ADMIN = "admin",
  SYSTEM = "system",
  SERVICE = "service",
}

export enum AccountStatus { PENDING = "pending", ACTIVE = "active", SUSPENDED = "suspended", BLOCKED = "blocked", DELETED = "deleted" }
export enum TaskCategory { PICKUP_DROP = "pickup_drop", SHOPPING_DROP = "shopping_drop", PERSONAL_ASSISTANT = "personal_assistant", CUSTOM = "custom" }
export enum BookingMode { INSTANT = "instant", CUSTOM_QUOTE = "custom_quote" }
export enum TaskStatus {
  DRAFT = "draft", PAYMENT_PENDING = "payment_pending", REQUESTED = "requested", FINDING_HERO = "finding_hero",
  HERO_ASSIGNED = "hero_assigned", HERO_ACCEPTED = "hero_accepted", EN_ROUTE = "en_route", ARRIVED = "arrived",
  STARTED = "started", IN_PROGRESS = "in_progress", PROOF_SUBMITTED = "proof_submitted",
  AWAITING_CUSTOMER_CONFIRMATION = "awaiting_customer_confirmation", COMPLETED = "completed",
  PAYMENT_RELEASED = "payment_released", RATED = "rated", CANCELLED = "cancelled", EXPIRED = "expired",
  FAILED = "failed", DISPUTED = "disputed", REFUND_PENDING = "refund_pending", REFUNDED = "refunded",
}
export enum PaymentStatus { CREATED = "created", AUTHORIZATION_PENDING = "authorization_pending", AUTHORIZED = "authorized", CAPTURED = "captured", RELEASED = "released", FAILED = "failed", CANCELLED = "cancelled", REFUND_PENDING = "refund_pending", PARTIALLY_REFUNDED = "partially_refunded", REFUNDED = "refunded" }
export enum PaymentMethod { UPI = "upi", CARD = "card", NET_BANKING = "net_banking", WALLET = "wallet", CREDITS = "credits" }
export enum ProofType { PHOTO = "photo", VIDEO = "video", DOCUMENT = "document", RECEIPT = "receipt", OTP = "otp", SIGNATURE = "signature", RECIPIENT_NAME = "recipient_name", GPS_TIMESTAMP = "gps_timestamp" }
export enum KycStatus { NOT_SUBMITTED = "not_submitted", PENDING = "pending", APPROVED = "approved", REJECTED = "rejected", EXPIRED = "expired" }
export enum DisputeStatus { OPEN = "open", UNDER_REVIEW = "under_review", AWAITING_EVIDENCE = "awaiting_evidence", RESOLVED_CUSTOMER = "resolved_customer", RESOLVED_HERO = "resolved_hero", CLOSED = "closed" }
export enum TicketStatus { OPEN = "open", UNDER_REVIEW = "under_review", WAITING_ON_CUSTOMER = "waiting_on_customer", WAITING_ON_HERO = "waiting_on_hero", RESOLVED = "resolved", CLOSED = "closed" }
export enum QuoteStatus { SUBMITTED = "submitted", ACCEPTED = "accepted", REJECTED = "rejected", WITHDRAWN = "withdrawn", EXPIRED = "expired" }
export enum PayoutStatus { PENDING = "pending", PROCESSING = "processing", PAID = "paid", FAILED = "failed", REVERSED = "reversed" }
export enum AdminRole { SUPER_ADMIN = "super_admin", OPERATIONS = "operations", FINANCE = "finance", SUPPORT = "support", KYC = "kyc", ANALYTICS = "analytics" }
