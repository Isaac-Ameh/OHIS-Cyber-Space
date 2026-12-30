import type { LegalDocumentContent, LegalDocumentsBundle, LegalSection } from './types';

export const DEFAULT_LEGAL_DOCUMENTS: LegalDocumentsBundle = {
  privacy: {
    title: 'Privacy Policy',
    subtitle:
      'How OHIS Cyber Space collects, uses, safeguards, and disposes of your personal information and uploaded documents under the Nigeria Data Protection Act (NDPA) 2023.',
    effectiveDate: 'January 2026',
    contactEmail: 'ohisexceptionals@gmail.com',
    contactPhone: '0911 338 0413 / 0903 979 9238',
    sections: [
      {
        id: 'priv-1',
        heading: '1. Who We Are & Scope of This Policy',
        body: 'OHIS Cyber Space ("OHIS Cyber Space", "we", "our", or "us") operates an online cyber café and digital services platform at https://ohiscyberspace.com.ng. This Privacy Policy explains how we collect, process, store, and protect personal information when you browse our website, sign in to your Customer Portal, submit service requests, upload supporting documents, communicate with our team or our AI assistant (OHIS), or complete payments.',
      },
      {
        id: 'priv-2',
        heading: '2. Information We Collect',
        body: 'We collect only the information reasonably necessary to deliver your requested services:\n\n• Account & Identity Data: Your full name, email address, profile avatar, and authentication identifier provided when you register or sign in via email/password, one-time verification code, or Google Sign-In.\n• Service & Contact Details: Phone numbers, WhatsApp contact numbers, delivery preferences, order briefs, and messages exchanged inside your order thread or support form.\n• Uploaded Documents & Academic/Registration Records: Files you voluntarily upload to complete an order—such as JAMB/WAEC/NECO slips, transcripts, passport photographs, CVs, academic drafts, datasets, brand assets, or identification details required by third-party registration portals.\n• Payment & Transaction Records: Payment references, amounts paid, payment channel (card, bank transfer, or USSD), and digital receipts generated via Paystack. OHIS Cyber Space never collects, views, or stores your full debit/credit card numbers, CVV, or bank PINs.',
      },
      {
        id: 'priv-3',
        heading: '3. Google Sign-In & Third-Party Authentication Data',
        body: 'When you choose "Continue with Google" to access OHIS Cyber Space, our authentication provider (Clerk) requests only your basic Google profile information (name, email address, and profile photo). We use this information strictly to create and authenticate your private OHIS Cyber Space account, associate your orders and files with you, and send order status updates. We never access your Gmail messages, Google Drive, contacts, or calendar, and we never sell or share Google user data with advertisers or data brokers.',
      },
      {
        id: 'priv-4',
        heading: '4. How We Use Your Information',
        body: 'We process your personal information solely for legitimate operational and contractual purposes:\n\n• Preparing transparent quotations and executing the digital, academic, registration, design, or technical services you commission.\n• Maintaining strict per-account isolation so only you and authorized OHIS Cyber Space personnel assigned to your order can access your uploaded files and deliverables.\n• Processing verified payments, issuing official digital receipts, and reconciling balances.\n• Sending essential order notifications, quotation alerts, clarification requests, and support responses.\n• Preventing fraud, abuse, unauthorized access, and unlawful document requests.',
      },
      {
        id: 'priv-5',
        heading: '5. Document Security, Access Control & Confidentiality',
        body: 'Every customer workspace on OHIS Cyber Space is strictly isolated. No customer can view another customer’s orders, uploaded files, messages, or receipts. Uploaded documents and finished deliverables are stored in encrypted, private cloud storage and served exclusively through short-lived, authenticated download links. Internal access is restricted to the OHIS Cyber Space Primary Owner and authorized staff specialists who require access to fulfill your specific request.',
      },
      {
        id: 'priv-6',
        heading: '6. Trusted Service Providers (Data Processors)',
        body: 'To operate reliably, OHIS Cyber Space relies on vetted infrastructure providers under strict security standards:\n\n• Clerk — Account authentication and session security.\n• Paystack — PCI-DSS compliant Nigerian payment processing.\n• Supabase — Encrypted database and private document storage.\n• Resend — Transactional email notifications for orders, receipts, and support.\n• Google Gemini (OHIS AI Assistant) — Answering general service enquiries and guiding customers through catalogue pricing rules.\n\nWe do not sell, rent, or trade your personal data to any third party. Where you commission an official third-party portal submission (such as JAMB, WAEC, NECO, university, or government registration portals), you authorize us to enter only the details you provide on that portal strictly to complete your service.',
      },
      {
        id: 'priv-7',
        heading: '7. Data Retention & File Deletion',
        body: 'We retain order records, digital receipts, and delivered files in your portal so you can re-download completed work and verify payment history. Sensitive registration slips or personal identification documents are kept only as long as necessary to complete your order, handle revisions, or meet legal and accounting obligations. You may request permanent deletion of specific uploaded files or closure of your account at any time by contacting our support desk.',
      },
      {
        id: 'priv-8',
        heading: '8. Your Rights Under the Nigeria Data Protection Act (NDPA) 2023',
        body: 'As a data subject, you have the right to:\n\n• Request confirmation and access to the personal data we hold about you.\n• Request correction of inaccurate or incomplete personal information.\n• Request erasure of personal documents or account data where no overriding legal obligation requires retention.\n• Withdraw consent for optional communications at any time.\n• Lodge a complaint with the Nigeria Data Protection Commission (NDPC) if you believe your data rights have been infringed.',
      },
      {
        id: 'priv-9',
        heading: '9. Cookies, Children’s Privacy & Policy Updates',
        body: 'OHIS Cyber Space uses essential authentication cookies and local browser storage strictly to keep you signed in securely and preserve your portal experience. Where services involve minors (such as secondary school examination registrations), requests should be submitted by or with the consent of a parent, guardian, or authorized adult. We may update this Privacy Policy periodically; any changes take effect once published on this page with an updated effective date.',
      },
      {
        id: 'priv-10',
        heading: '10. Contact Our Data Protection Desk',
        body: 'For privacy enquiries, file deletion requests, or NDPA data rights requests, please contact OHIS Cyber Space directly via email at ohisexceptionals@gmail.com, via WhatsApp/Phone on 0911 338 0413 or 0903 979 9238, or through the Contact Support page on https://ohiscyberspace.com.ng/contact-support.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    subtitle:
      'Clear, binding terms governing service requests, quotations, Paystack payments, revisions, document confidentiality, and delivery on OHIS Cyber Space.',
    effectiveDate: 'January 2026',
    contactEmail: 'ohisexceptionals@gmail.com',
    contactPhone: '0911 338 0413 / 0903 979 9238',
    sections: [
      {
        id: 'terms-1',
        heading: '1. Acceptance of These Terms',
        body: 'By accessing https://ohiscyberspace.com.ng, creating an account, approving a quotation, or commissioning any digital service from OHIS Cyber Space, you agree to be bound by these Terms of Service and our Privacy Policy. If you are placing an order on behalf of a student, organization, or business, you confirm that you have authority to bind that person or entity to these terms.',
      },
      {
        id: 'terms-2',
        heading: '2. Scope of Digital Services',
        body: 'OHIS Cyber Space provides online cyber café and digital fulfillment services including, without limitation: educational and examination portal registrations (JAMB, WAEC, NECO, Post-UTME, scholarship portals), CV and career document preparation, document typing, academic formatting and project compilation, graphic design and branding, web and software support, Python/data analysis, and related remote digital tasks listed in our Service Catalogue.',
      },
      {
        id: 'terms-3',
        heading: '3. Transparent Quotations & Customer Approval',
        body: 'OHIS Cyber Space operates three quotation modes: Automatic Instant Quotations, Quotations Requiring Approval (rule-based estimates verified by our team), and Owner-Managed Custom Quotations.\n\n• You are never billed automatically without approving your quotation first.\n• OHIS (our AI assistant) provides guidance strictly based on owner-approved catalogue pricing rules; final custom or complex project quotes are issued or confirmed by OHIS Cyber Space.\n• Quotations remain valid for 7 days unless an external portal fee or urgent deadline changes sooner.',
      },
      {
        id: 'terms-4',
        heading: '4. Payments, Deposits & Official Digital Receipts',
        body: 'All online payments are processed securely in Nigerian Naira (₦) via Paystack (Debit Card, Bank Transfer, or USSD). Work commences once payment confirmation is recorded and all required documents have been supplied.\n\n• Full Payment Services: Standard registrations, fixed-scope documents, and quick turnaround tasks require 100% upfront payment upon quotation approval.\n• Deposit-Eligible Projects: Selected higher-value projects allow an upfront deposit (typically 50% or as stated on the quotation). Preview or milestone progress may be shared, and final clean/source deliverables are released upon settlement of the remaining balance.\n• Official digital receipts are generated automatically inside your Customer Portal for every verified payment.',
      },
      {
        id: 'terms-5',
        heading: '5. Turnaround Timelines & Client Cooperation',
        body: 'Estimated turnaround windows (Standard or Express) start only after both (a) confirmed payment and (b) receipt of complete, legible source files, login/portal credentials (where applicable), and clear instructions. If we request missing details or clarification ("Action Needed"), the turnaround clock pauses fairly until you respond. OHIS Cyber Space is not liable for delays caused by third-party government, bank, or examination portal downtime (such as JAMB, WAEC, NIMC, or university server outages).',
      },
      {
        id: 'terms-6',
        heading: '6. Revisions & Scope Changes',
        body: 'Each service clearly states its included number of revision rounds on the service detail and quotation screens.\n\n• Brief-Aligned Revisions: Corrections that align with your originally approved brief are completed at no extra fee within your included revision rounds, provided you submit feedback within 7 days of delivery.\n• New Scope Requests: Adding new pages, redesigning from scratch after approval, changing project topics, or requesting extra deliverables outside the approved brief requires a supplementary quotation approved by you before additional work begins.',
      },
      {
        id: 'terms-7',
        heading: '7. Cancellations & Refund Policy',
        body: 'We strive for fair, transparent outcomes on every order:\n\n• Before Work Starts: If you cancel an order before processing has begun and no third-party fees have been paid, you are eligible for a full refund (minus any non-recoverable payment gateway processing charges).\n• Third-Party Portal & PIN Fees: Official examination PINs, registration charges, government portal remittances, domain registrations, or third-party subscriptions purchased on your behalf are strictly non-refundable once executed.\n• Work In Progress: Where substantial work has already been completed before cancellation, refunds—if any—are prorated fairly to reflect completed effort and delivered drafts.\n• Completed & Approved Work: Once final deliverables have been supplied in accordance with your brief or approved in the portal, payments are non-refundable, though your included revision rounds remain available.',
      },
      {
        id: 'terms-8',
        heading: '8. Accuracy of Information & Lawful Use Policy',
        body: 'You are solely responsible for verifying the accuracy of all names, dates of birth, registration numbers, email addresses, and documents you submit. OHIS Cyber Space strictly refuses unlawful, fraudulent, or unethical requests—including document forgery, falsifying certificates, identity impersonation, unauthorized hacking, or copyright infringement. We reserve the right to decline or terminate any order suspected of violating Nigerian law.',
      },
      {
        id: 'terms-9',
        heading: '9. Intellectual Property Rights',
        body: 'You retain 100% ownership of all source documents, drafts, data, and logos you upload. Upon full settlement of all fees due for an order, ownership of the final custom deliverables created specifically for you (such as your CV, formatted report, custom graphic design, or analysis output) transfers to you. Working templates, reusable scripts, and OHIS Cyber Space platform branding remain the property of OHIS Cyber Space.',
      },
      {
        id: 'terms-10',
        heading: '10. Limitation of Liability & Governing Law',
        body: 'OHIS Cyber Space delivers every order with professional care and quality review, but we cannot guarantee third-party outcomes outside our control (such as admission decisions, job interview outcomes, or external portal uptime). To the maximum extent permitted by law, our total liability for any claim relating to an order is limited to the service fee actually paid by you to OHIS Cyber Space for that specific order. These Terms of Service are governed by and construed in accordance with the laws of the Federal Republic of Nigeria, and any disputes shall be resolved amicably first through our support desk (ohisexceptionals@gmail.com or 0911 338 0413) before recourse to courts of competent jurisdiction in Nigeria.',
      },
    ],
  },
};

export function sanitizeLegalDocument(
  raw: unknown,
  fallback: LegalDocumentContent
): LegalDocumentContent {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const title =
    typeof obj.title === 'string' && obj.title.trim().length >= 2
      ? obj.title.trim().slice(0, 120)
      : fallback.title;
  const subtitle =
    typeof obj.subtitle === 'string' && obj.subtitle.trim().length >= 4
      ? obj.subtitle.trim().slice(0, 500)
      : fallback.subtitle;
  const effectiveDate =
    typeof obj.effectiveDate === 'string' && obj.effectiveDate.trim().length >= 2
      ? obj.effectiveDate.trim().slice(0, 60)
      : fallback.effectiveDate;
  const contactEmail =
    typeof obj.contactEmail === 'string' && obj.contactEmail.trim().length >= 3
      ? obj.contactEmail.trim().slice(0, 120)
      : fallback.contactEmail;
  const contactPhone =
    typeof obj.contactPhone === 'string' && obj.contactPhone.trim().length >= 3
      ? obj.contactPhone.trim().slice(0, 120)
      : fallback.contactPhone;

  let sections: LegalSection[] = fallback.sections;
  if (Array.isArray(obj.sections)) {
    const cleaned = obj.sections
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .map((s, idx) => ({
        id:
          typeof s.id === 'string' && s.id.trim()
            ? s.id.trim().slice(0, 60)
            : `sec-${idx + 1}`,
        heading:
          typeof s.heading === 'string' ? s.heading.trim().slice(0, 200) : '',
        body: typeof s.body === 'string' ? s.body.trim().slice(0, 8000) : '',
      }))
      .filter((s) => s.heading.length > 0 && s.body.length > 0)
      .slice(0, 30);

    if (cleaned.length > 0) {
      sections = cleaned;
    }
  }

  return {
    title,
    subtitle,
    effectiveDate,
    contactEmail,
    contactPhone,
    sections,
  };
}

export function sanitizeLegalDocumentsBundle(raw: unknown): LegalDocumentsBundle {
  if (!raw || typeof raw !== 'object') return DEFAULT_LEGAL_DOCUMENTS;
  const obj = raw as Record<string, unknown>;
  return {
    privacy: sanitizeLegalDocument(obj.privacy, DEFAULT_LEGAL_DOCUMENTS.privacy),
    terms: sanitizeLegalDocument(obj.terms, DEFAULT_LEGAL_DOCUMENTS.terms),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}
