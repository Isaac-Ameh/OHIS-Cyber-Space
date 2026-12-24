/**
 * Authoritative rule-bound pricing and 3-mode quotation engine for OHIS Cyber Space.
 * OHIS AI NEVER invents prices — every Naira estimate and quotation follows the
 * owner-configured service rules calculated here.
 */

export type ProposalQuotationMode = 'Automatic' | 'Requires Approval' | 'Owner-Managed';

export interface PricingRuleService {
  name: string;
  quoteMode: string;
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
}

export interface PricingTierOption {
  id: string;
  name: string;
  price: number;
  turnaround?: string;
  summary?: string;
  features?: string[];
  isPopular?: boolean;
}

export interface PricingCalculationInput {
  service: PricingRuleService;
  selectedTier?: PricingTierOption | null;
  speed: 'Standard' | 'Express';
  complexity: 'Standard' | 'Complex';
  pageCount: number;
  selectedAddons: { label: string; price: number }[];
}

export interface PricingCalculationResult {
  proposalMode: ProposalQuotationMode;
  lineItems: { label: string; amount: number }[];
  total: number;
  isInstantQuote: boolean;
  requiresOwnerReview: boolean;
  isOwnerManagedOnly: boolean;
  depositEligible: boolean;
  depositAmount: number | null;
}

export function resolveProposalQuotationMode(
  service: Pick<PricingRuleService, 'quoteMode' | 'approvalRequired'>,
  complexity: 'Standard' | 'Complex',
  pageCount: number
): ProposalQuotationMode {
  if (service.quoteMode === 'Owner Quote') {
    return 'Owner-Managed';
  }
  if (
    service.quoteMode === 'Per-Page' ||
    service.approvalRequired ||
    complexity === 'Complex' ||
    pageCount > 25
  ) {
    return 'Requires Approval';
  }
  return 'Automatic';
}

export function calculateAuthoritativeQuote(
  input: PricingCalculationInput
): PricingCalculationResult {
  const { service, selectedTier, speed, complexity, selectedAddons } = input;
  const safePages = Math.max(1, Math.min(500, Math.round(Number(input.pageCount) || 1)));

  const proposalMode = resolveProposalQuotationMode(service, complexity, safePages);
  const effectiveBasePrice =
    selectedTier && Number.isFinite(selectedTier.price) && selectedTier.price >= 100
      ? Math.round(selectedTier.price)
      : Math.round(service.basePrice);
  const baseLineLabel =
    selectedTier && selectedTier.name
      ? `${service.name} (${selectedTier.name} Package)`
      : service.name;

  const lineItems: { label: string; amount: number }[] = [
    { label: baseLineLabel, amount: effectiveBasePrice },
  ];

  const perPageRate = Math.max(0, Math.round(Number(service.perPagePrice) || 0));
  if (perPageRate > 0 && safePages > 1) {
    const extraPages = safePages - 1;
    lineItems.push({
      label: `Document Volume (${safePages} pages · ₦${perPageRate.toLocaleString('en-NG')}/extra page)`,
      amount: extraPages * perPageRate,
    });
  }

  const complexSurcharge = Math.max(0, Math.round(Number(service.complexSurcharge) || 0));
  if (complexity === 'Complex' && complexSurcharge > 0) {
    lineItems.push({
      label: 'Complex Scope Adjustment',
      amount: complexSurcharge,
    });
  }

  for (const addon of selectedAddons) {
    lineItems.push({
      label: addon.label,
      amount: Math.round(addon.price),
    });
  }

  if (speed === 'Express' && service.expressFee > 0) {
    lineItems.push({
      label: service.expressLabel || 'Express Priority Delivery',
      amount: Math.round(service.expressFee),
    });
  }

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const depositPercent = Math.max(10, Math.min(90, Math.round(Number(service.depositPercent) || 50)));
  const depositEligible = Boolean(service.allowDeposit);
  const depositAmount = depositEligible ? Math.round((total * depositPercent) / 100) : null;

  return {
    proposalMode,
    lineItems,
    total,
    isInstantQuote: proposalMode === 'Automatic',
    requiresOwnerReview: proposalMode === 'Requires Approval',
    isOwnerManagedOnly: proposalMode === 'Owner-Managed',
    depositEligible,
    depositAmount,
  };
}
