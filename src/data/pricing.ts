import type {
  ProposalQuotationMode,
  ServiceAddon,
  ServiceItem,
  ServicePricingTier,
} from './types';

export interface ClientQuoteEstimate {
  proposalMode: ProposalQuotationMode;
  lineItems: { label: string; amount: number }[];
  total: number;
  isInstantQuote: boolean;
  requiresOwnerReview: boolean;
  isOwnerManagedOnly: boolean;
  depositEligible: boolean;
  depositPercent: number;
  depositAmount: number | null;
  includedRevisions: number;
  revisionPolicy: string;
}

export function resolveServiceProposalMode(
  service: Pick<ServiceItem, 'quoteMode' | 'approvalRequired'>,
  complexity: 'Standard' | 'Complex' = 'Standard',
  pageCount = 1
): ProposalQuotationMode {
  if (service.quoteMode === 'Owner Quote') return 'Owner-Managed';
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

export function getServiceDefaults(service: ServiceItem) {
  const isPerPage = service.quoteMode === 'Per-Page';
  const perPagePrice =
    service.perPagePrice !== undefined ? service.perPagePrice : isPerPage ? 150 : 0;
  const complexSurcharge =
    service.complexSurcharge !== undefined
      ? service.complexSurcharge
      : service.id === 'srv-web-landing'
      ? 15000
      : service.id === 'srv-python-data'
      ? 5000
      : 2000;
  const allowDeposit =
    service.allowDeposit !== undefined
      ? service.allowDeposit
      : service.basePrice >= 10000;
  const depositPercent = service.depositPercent ?? 50;
  const includedRevisions = service.includedRevisions ?? 2;
  const revisionPolicy =
    service.revisionPolicy ||
    `Includes up to ${includedRevisions} round${includedRevisions === 1 ? '' : 's'} of reasonable adjustments aligned to your original brief.`;

  return {
    perPagePrice,
    complexSurcharge,
    allowDeposit,
    depositPercent,
    includedRevisions,
    revisionPolicy,
  };
}

export function calculateClientQuoteEstimate(params: {
  service: ServiceItem;
  selectedTier?: ServicePricingTier | null;
  speed: 'Standard' | 'Express';
  complexity: 'Standard' | 'Complex';
  pageCount: number;
  selectedAddons: ServiceAddon[];
}): ClientQuoteEstimate {
  const { service, selectedTier, speed, complexity, selectedAddons } = params;
  const safePages = Math.max(1, Math.min(500, Math.round(Number(params.pageCount) || 1)));
  const defaults = getServiceDefaults(service);
  const proposalMode = resolveServiceProposalMode(service, complexity, safePages);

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

  if (defaults.perPagePrice > 0 && safePages > 1) {
    const extraPages = safePages - 1;
    lineItems.push({
      label: `Document Volume (${safePages} pages · ₦${defaults.perPagePrice.toLocaleString('en-NG')}/extra page)`,
      amount: extraPages * defaults.perPagePrice,
    });
  }

  if (complexity === 'Complex' && defaults.complexSurcharge > 0) {
    lineItems.push({
      label: 'Complex Scope Adjustment',
      amount: defaults.complexSurcharge,
    });
  }

  for (const addon of selectedAddons) {
    lineItems.push({ label: addon.label, amount: Math.round(addon.price) });
  }

  if (speed === 'Express' && service.expressFee > 0) {
    lineItems.push({
      label: service.expressLabel || 'Express Priority Delivery',
      amount: Math.round(service.expressFee),
    });
  }

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const depositAmount = defaults.allowDeposit
    ? Math.round((total * defaults.depositPercent) / 100)
    : null;

  return {
    proposalMode,
    lineItems,
    total,
    isInstantQuote: proposalMode === 'Automatic',
    requiresOwnerReview: proposalMode === 'Requires Approval',
    isOwnerManagedOnly: proposalMode === 'Owner-Managed',
    depositEligible: defaults.allowDeposit,
    depositPercent: defaults.depositPercent,
    depositAmount,
    includedRevisions: defaults.includedRevisions,
    revisionPolicy: defaults.revisionPolicy,
  };
}

export const WHATSAPP_SUPPORT_PRIMARY = '2349113380413';
export const WHATSAPP_SUPPORT_SECONDARY = '2349039799238';
export const SUPPORT_EMAIL = 'ohisexceptionals@gmail.com';

export function buildWhatsAppSupportUrl(message: string, secondary = false): string {
  const num = secondary ? WHATSAPP_SUPPORT_SECONDARY : WHATSAPP_SUPPORT_PRIMARY;
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}

export function buildCustomServiceWhatsAppUrl(serviceName?: string, detail?: string): string {
  const trimmedService = serviceName?.trim();
  const trimmedDetail = detail?.trim();
  if (trimmedService && trimmedDetail) {
    return buildWhatsAppSupportUrl(
      `Hello OHIS Cyber Space, I would like a custom quote for "${trimmedService}" (${trimmedDetail}).`
    );
  }
  if (trimmedService) {
    return buildWhatsAppSupportUrl(
      `Hello OHIS Cyber Space, I would like a custom quote for "${trimmedService}".`
    );
  }
  if (trimmedDetail) {
    return buildWhatsAppSupportUrl(
      `Hello OHIS Cyber Space, I have a custom service enquiry regarding: ${trimmedDetail}`
    );
  }
  return buildWhatsAppSupportUrl(
    'Hello OHIS Cyber Space, I would like to make a custom service enquiry.'
  );
}
