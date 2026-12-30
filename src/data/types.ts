export type RouteName =
  | 'home'
  | 'catalogue'
  | 'service-details'
  | 'how-it-works'
  | 'about'
  | 'policies'
  | 'privacy'
  | 'terms'
  | 'contact-support'
  | 'request'
  | 'customer-dashboard'
  | 'order-tracking'
  | 'my-files'
  | 'quotations'
  | 'payments'
  | 'messaging'
  | 'admin-dashboard';

export interface LegalSection {
  id: string;
  heading: string;
  body: string;
}

export interface LegalDocumentContent {
  title: string;
  subtitle: string;
  effectiveDate: string;
  contactEmail: string;
  contactPhone: string;
  sections: LegalSection[];
}

export interface LegalDocumentsBundle {
  privacy: LegalDocumentContent;
  terms: LegalDocumentContent;
  updatedAt?: string;
}

export type ServiceCategory = string;

export type ServiceIconKey =
  | 'how_to_reg'
  | 'description'
  | 'code'
  | 'school'
  | 'palette'
  | 'laptop'
  | 'globe'
  | 'analytics'
  | 'mail';

export type QuoteMode = 'Automatic' | 'Per-Page' | 'Owner Quote';
export type ProposalQuotationMode = 'Automatic' | 'Requires Approval' | 'Owner-Managed';

export interface CategoryPricingDefaults {
  quoteMode: QuoteMode;
  basePrice: number;
  expressFee: number;
  perPagePrice: number;
  complexSurcharge: number;
  approvalRequired: boolean;
  allowDeposit: boolean;
  depositPercent: number;
  includedRevisions: number;
  turnaround: string;
}

export interface ServiceCategoryItem {
  id: string;
  name: string;
  displayTitle: string;
  description: string;
  image: string;
  imageAlt: string;
  iconKey: ServiceIconKey;
  sortOrder?: number;
  isActive?: boolean;
  pricingDefaults?: CategoryPricingDefaults;
}

export interface ServiceAddon {
  id: string;
  label: string;
  price: number;
}

export interface ServicePricingTier {
  id: string;
  name: string;
  price: number;
  turnaround?: string;
  summary?: string;
  features: string[];
  isPopular?: boolean;
}

export interface ServiceItem {
  id: string;
  slug: string;
  name: string;
  shortSubtitle: string;
  category: ServiceCategory;
  quoteMode: QuoteMode;
  turnaround: string;
  turnaroundHours: number;
  basePrice: number;
  expressFee: number;
  expressLabel: string;
  perPagePrice?: number;
  complexSurcharge?: number;
  approvalRequired?: boolean;
  allowDeposit?: boolean;
  depositPercent?: number;
  includedRevisions?: number;
  revisionPolicy?: string;
  pricingTiers?: ServicePricingTier[];
  description: string;
  included: { title: string; detail: string }[];
  requiredDocs: string[];
  addons: ServiceAddon[];
  popularity: number;
  featured?: boolean;
  isActive?: boolean;
  iconKey: ServiceIconKey;
  imageUrl?: string;
}

export interface BulkImportServiceRow {
  category: string;
  name: string;
  shortSubtitle?: string;
  quoteMode: QuoteMode;
  basePrice: number;
  perPagePrice?: number;
  expressFee?: number;
  turnaround?: string;
  description?: string;
  pricingTiers?: ServicePricingTier[];
  addons?: { label: string; price: number }[];
}

export interface BulkImportSummary {
  ok: boolean;
  categoriesCreated: number;
  servicesCreated: number;
  servicesUpdated: number;
  servicesSkipped: number;
  tiersSchemaPending?: boolean;
  error?: string;
}

export const ORDER_STAGES = [
  'Request Received',
  'Under Review',
  'Quotation Issued',
  'Awaiting Payment',
  'Payment Confirmed',
  'Work in Progress',
  'Awaiting Customer Review',
  'Revision Requested',
  'Ready for Delivery',
  'Completed',
] as const;

export type OrderStage = (typeof ORDER_STAGES)[number];

export interface OrderFile {
  id: string;
  name: string;
  sizeLabel: string;
  uploadedAt: string;
  uploadedBy: 'customer' | 'admin';
  kind: 'input' | 'deliverable';
  storagePath?: string;
}

export interface OrderTimelineEvent {
  stage: number; // 1..10
  title: string;
  detail: string;
  timestamp: string;
}

export interface OrderItem {
  id: string; // e.g. OHIS-2026-0842
  customerId?: string;
  customerName: string;
  serviceId: string;
  serviceTitle: string;
  amount: number | null; // null if awaiting quote
  paidAmount: number;
  stageIndex: number; // 1..10
  statusLabel: string;
  expectedDelivery: string;
  paystackRef?: string;
  notes: string;
  speed: 'Standard' | 'Express';
  pageCount?: number;
  complexityTier?: 'Standard' | 'Complex';
  actionRequiredBy?: 'none' | 'customer' | 'admin';
  actionRequiredNote?: string;
  declineReason?: string;
  revisionsUsed?: number;
  includedRevisions?: number;
  revisionPolicy?: string;
  quotationModeSnapshot?: ProposalQuotationMode;
  addonsSelected: string[];
  files: OrderFile[];
  timeline: OrderTimelineEvent[];
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  assignedAt?: string;
  createdAt: string;
}

export interface QuotationLineItem {
  label: string;
  amount: number;
}

export interface QuotationItem {
  id: string; // e.g. QT-2026-0194
  orderId: string;
  customerId?: string;
  customerName: string;
  serviceTitle: string;
  type: 'Automatic' | 'Owner-Reviewed';
  amount: number;
  validDays: number;
  status: 'Awaiting Approval' | 'Approved & Paid' | 'Revision Requested' | 'Declined';
  lineItems: QuotationLineItem[];
  createdAt: string;
}

export interface PaymentReceipt {
  ref: string; // e.g. PSK-994821
  orderId: string;
  customerId?: string;
  quoteId?: string;
  serviceTitle: string;
  method: 'Paystack Card' | 'Bank Transfer' | 'USSD' | 'Demo Payment (Test Mode)';
  provider?: 'paystack' | 'manual';
  paymentType?: 'full' | 'deposit' | 'balance';
  amount: number;
  status: 'Confirmed';
  date: string;
}

export interface CustomerReview {
  id: string;
  orderId: string;
  serviceId?: string;
  serviceTitle: string;
  customerId?: string;
  customerName: string;
  customerRole?: string;
  rating: number; // 1..5
  comment: string;
  photoUrl?: string;
  allowPublicTestimonial: boolean;
  approvedForPublic: boolean;
  createdAt: string;
  reviewedAt?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'assistant' | 'specialist';
  senderLabel: string;
  text: string;
  timestamp: string;
  createdAtIso?: string;
  attachmentName?: string;
}

export interface MessageThread {
  id: string;
  orderId?: string;
  customerId?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  assignedTo: string;
  assignedToUserId?: string | null;
  unreadCount: number;
  lastUpdated: string;
  isAiThread?: boolean;
  messages: ChatMessage[];
}

export interface EscalationItem {
  id: string;
  customerId?: string;
  customerName: string;
  contactEmail?: string;
  contactPhone?: string;
  ticketRef?: string;
  urgency?: 'Normal' | 'Urgent';
  topic: string;
  summary: string;
  ohisSummary?: string;
  status: 'Open' | 'Replied' | 'Resolved';
  adminRead?: boolean;
  threadId?: string;
  createdAt: string;
}

export interface SupportContactContext {
  topic?: string;
  ohisSummary?: string;
}

export interface RequestHandoffContext {
  mode?: 'browse' | 'describe';
  serviceId?: string;
  tierId?: string;
  descriptionPrompt?: string;
  notes?: string;
  speed?: 'Standard' | 'Express';
  complexity?: 'Standard' | 'Complex';
  pageCount?: number;
  followUpQuestions?: string[];
  requiredDocs?: string[];
  assistantSummary?: string;
}

export type UserRole = 'customer' | 'staff' | 'owner';

export interface UserProfile {
  clerkUserId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
  isPrimaryOwner?: boolean;
  specialties?: string[];
}

export interface CustomerSummary {
  clerkUserId: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  ordersCount: number;
  totalSpent: number;
  joinedAt: string;
}

export interface TeamMember {
  clerkUserId: string;
  fullName: string;
  email: string;
  role: UserRole;
  specialties: string[];
  isProtectedOwner: boolean;
  joinedAt: string;
}

export interface StaffInvite {
  id: string;
  email: string;
  fullName: string;
  role: 'staff' | 'owner';
  specialties: string[];
  createdAt: string;
}
