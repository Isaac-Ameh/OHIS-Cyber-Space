import type { QuoteMode, ServiceItem } from './types';

export interface SmartServiceContent {
  shortSubtitle: string;
  description: string;
  included: { title: string; detail: string }[];
  requiredDocs: string[];
}

export interface ServiceSuggestionPreset extends SmartServiceContent {
  name: string;
  price: number;
  mode: QuoteMode;
  turnaround: string;
}

const GENERIC_PLACEHOLDER_DOC = 'Brief description and any supporting reference files';

interface ContentRule {
  keywords: string[];
  content: SmartServiceContent;
}

const SMART_CONTENT_RULES: ContentRule[] = [
  {
    keywords: ['jamb', 'utme', 'direct entry'],
    content: {
      shortSubtitle: 'UTME / DE profile, institution choices & slip',
      description:
        'Accurate JAMB UTME and Direct Entry registration guidance, bio-data and subject combination verification, institution/course entry, and clean confirmation slip delivery in your portal.',
      included: [
        {
          title: 'Bio-Data & NIN Check',
          detail: 'Full name, date of birth, and NIN details cross-checked before submission to prevent costly correction fees.',
        },
        {
          title: 'Subject & Course Verification',
          detail: 'Confirms your 4 UTME subjects match your chosen institution and course requirements.',
        },
        {
          title: 'Passport Optimisation',
          detail: 'Passport photo resized cleanly to exact JAMB portal specifications.',
        },
        {
          title: 'Printable Confirmation Slip',
          detail: 'High-resolution PDF slip uploaded directly to your Customer Portal.',
        },
      ],
      requiredDocs: [
        '11-digit National Identification Number (NIN)',
        'Active personal phone number (for JAMB profile code) and working email address',
        "O'Level results (WAEC, NECO, or NABTEB) or 'Awaiting Result' confirmation",
        '4 preferred institutions (1st–4th choice) and your desired course of study',
        'Recent passport photograph on a plain white background',
      ],
    },
  },
  {
    keywords: ['result checker', 'result print', 'scratch card'],
    content: {
      shortSubtitle: 'Official WAEC / NECO result verification PDF',
      description:
        'Fast official WAEC, NECO, or NABTEB result checking using verified checker PINs, delivered as a clean print-ready PDF inside your OHIS Cyber Space portal.',
      included: [
        {
          title: 'Official Portal Verification',
          detail: 'Result pulled directly from the official examination board portal.',
        },
        {
          title: 'Print-Ready PDF Slip',
          detail: 'Crisp, legible A4 PDF ready for school screening, clearance, or printing.',
        },
        {
          title: 'Same-Day Portal Delivery',
          detail: 'Uploaded straight to your private portal files shortly after confirmation.',
        },
      ],
      requiredDocs: [
        'Candidate Examination Number and Examination Year',
        'Examination Type (WAEC May/June, WAEC GCE, NECO Internal, or NECO External)',
        'Candidate full name (for accuracy verification)',
      ],
    },
  },
  {
    keywords: ['waec', 'neco', 'gce', 'ssce'],
    content: {
      shortSubtitle: 'Exam registration, subject entry & photocard',
      description:
        'Error-free WAEC, NECO, or GCE candidate registration with careful bio-data verification, complete subject registration, and printable photocard delivery.',
      included: [
        {
          title: 'Bio-Data & Subject Entry Audit',
          detail: 'Names, date of birth, and all 8–9 exam subjects double-checked before final lock.',
        },
        {
          title: 'Passport Photo Formatting',
          detail: 'Image background and dimensions formatted to official exam portal standards.',
        },
        {
          title: 'Photocard & Registration Slip',
          detail: 'Clean PDF copy delivered privately to your portal for printing.',
        },
      ],
      requiredDocs: [
        'Recent passport photograph on a plain white background',
        'Full name (matching birth certificate or NIN), date of birth, state & LGA of origin',
        'Complete list of 8–9 subjects to register',
        'Active phone number, email address, and parent/guardian contact number',
        'National Identification Number (NIN) if available',
      ],
    },
  },
  {
    keywords: ['post-utme', 'post utme', 'screening'],
    content: {
      shortSubtitle: 'University & polytechnic screening portal filing',
      description:
        "Complete Post-UTME screening registration for Nigerian universities, polytechnics, and colleges of education—including O'Level entry, document resizing, and screening slip delivery.",
      included: [
        {
          title: 'Complete Screening Portal Filing',
          detail: "UTME scores, O'Level grades, and personal bio-data entered accurately.",
        },
        {
          title: 'Document Resizing & Upload',
          detail: 'Passport photo and result scans compressed to each school portal limit.',
        },
        {
          title: 'Acknowledgement Slip PDF',
          detail: 'Official screening slip and exam date details uploaded to your portal.',
        },
      ],
      requiredDocs: [
        'JAMB Registration Number and UTME Result Slip (showing subject breakdown)',
        "O'Level Result(s) — WAEC, NECO, or NABTEB (up to 2 sittings if applicable)",
        'Recent passport photograph (plain white or red background as required by the school)',
        'Active email address, phone number, and state/LGA of origin',
        'Remita (RRR) / screening fee receipt if already paid, or note if you need us to generate it',
      ],
    },
  },
  {
    keywords: ['postgraduate', 'pgd', 'msc', 'masters', 'phd'],
    content: {
      shortSubtitle: 'PGD, MSc, MBA & PhD portal application',
      description:
        'Structured online application filing for Nigerian and international Postgraduate (PGD, MSc, MBA, PhD) portals, referee setup, and clean academic document packaging.',
      included: [
        {
          title: 'Full Academic History Entry',
          detail: 'Degree details, grades, and work history entered cleanly without omissions.',
        },
        {
          title: 'Document Packaging & Merging',
          detail: 'Transcripts, certificates, and CV resized and merged into portal-ready PDFs.',
        },
        {
          title: 'Referee & Submission Checklist',
          detail: 'Application slip plus confirmation of referee email notifications.',
        },
      ],
      requiredDocs: [
        'First degree certificate or Statement of Result (and academic transcript if available)',
        "O'Level results (WAEC/NECO) and NYSC Discharge or Exemption Certificate",
        'Updated CV / Resume and Statement of Purpose or brief research proposal',
        'Full name, institutional email, and phone number of 2–3 academic referees',
        'Passport photograph and valid ID (NIN or International Passport)',
      ],
    },
  },
  {
    keywords: ['nysc', 'call-up', 'mobilisation', 'mobilization', 'green card'],
    content: {
      shortSubtitle: 'NYSC portal registration, Green Card & Call-Up',
      description:
        'Fast, accurate NYSC online mobilisation registration, Green Card generation, and Call-Up Letter printout delivered directly inside your portal.',
      included: [
        {
          title: 'Senate List & Bio-Data Check',
          detail: 'Verifies matric number, JAMB number, and name consistency before registration.',
        },
        {
          title: 'Photo & Signature Prep',
          detail: 'Passport photo and digital signature cropped cleanly to NYSC portal standards.',
        },
        {
          title: 'Green Card & Call-Up PDFs',
          detail: 'Print-ready slips delivered directly to your portal files.',
        },
      ],
      requiredDocs: [
        'JAMB Registration Number and Institution Matriculation Number',
        '11-digit NIN, active personal email address, and phone number',
        'Recent passport photograph on a white background and clear signature on plain paper',
        '4 preferred states of deployment (for state selection)',
        'Medical or marital documents (only if applying for concessional posting)',
      ],
    },
  },
  {
    keywords: ['project', 'thesis', 'dissertation', 'siwes', 'apa', 'mla'],
    content: {
      shortSubtitle: 'Project formatting, TOC, APA/MLA & PDF export',
      description:
        'Complete academic project formatting and compilation for final-year projects, theses, and SIWES reports—including automated Table of Contents, page numbering, APA/MLA referencing, and print-ready PDF export.',
      included: [
        {
          title: 'Automated TOC & Preliminaries',
          detail: 'Roman numeral preliminary pages, Arabic chapter numbering, and clickable headings.',
        },
        {
          title: 'APA / MLA / Harvard Citations',
          detail: 'Consistent in-text citations and properly ordered reference list across all chapters.',
        },
        {
          title: 'University Guideline Layout',
          detail: 'Verified margins, 1.5 or double line spacing, and clean table/figure captions.',
        },
        {
          title: 'Editable Word + Print PDF',
          detail: 'Both .docx source and locked print-ready PDF delivered in your portal.',
        },
      ],
      requiredDocs: [
        'Approved project topic and school/department formatting guide (if available)',
        'Draft chapters (Word/PDF), questionnaires, or supervisor correction notes',
        'Preliminary page details: full name, matric number, department, supervisor name & year',
        'Preferred citation style (APA 7th, MLA, or Harvard)',
      ],
    },
  },
  {
    keywords: ['nin', 'nimc'],
    content: {
      shortSubtitle: 'Verified NIN slip layout & print-ready PDF',
      description:
        'Fast verification and high-resolution NIN slip / Improved Digital NIN layout prepared cleanly for official submissions, printing, and lamination.',
      included: [
        {
          title: 'High-Resolution Slip PDF',
          detail: 'Sharp, barcode/QR-clear PDF sized accurately for printing or lamination.',
        },
        {
          title: 'Private Zero-Retention Handling',
          detail: 'Identity details are used solely for your request and never shared.',
        },
        {
          title: 'Same-Day Portal Delivery',
          detail: 'Download securely anytime from your Customer Portal.',
        },
      ],
      requiredDocs: [
        '11-digit National Identification Number (NIN) or NIMC Tracking ID',
        'Registered phone number (or full name & date of birth for verification)',
        'Preferred slip type (Regular Slip, Standard Slip, or Improved Digital Slip)',
      ],
    },
  },
  {
    keywords: ['bvn', 'linkage'],
    content: {
      shortSubtitle: 'Bank & telecom NIN–BVN linkage support',
      description:
        'Guided support for linking your NIN and BVN across banks and telecom providers, resolving minor formatting discrepancies, and saving your confirmation proof.',
      included: [
        {
          title: 'Bio-Data Comparison Check',
          detail: 'Identifies name or date-of-birth mismatches before portal submission.',
        },
        {
          title: 'Guided Submission Support',
          detail: 'Step-by-step completion on the official bank or network linkage portal.',
        },
        {
          title: 'Confirmation Proof',
          detail: 'Reference receipt saved cleanly in your order thread.',
        },
      ],
      requiredDocs: [
        '11-digit NIN and the Bank(s) or Mobile Network(s) you need to link',
        'Full name and date of birth as recorded on your NIN vs your bank account',
        'Screenshot of any error message you received (if applicable)',
      ],
    },
  },
  {
    keywords: ['cac', 'business name', 'company'],
    content: {
      shortSubtitle: 'Name search, CAC filing & official certificate',
      description:
        'End-to-end CAC Business Name registration—from public name availability search and reservation to portal filing, status tracking, and delivery of your official CAC Certificate & Status Report.',
      included: [
        {
          title: 'Name Search & Reservation',
          detail: 'Checks availability and reserves your preferred business name on the CAC portal.',
        },
        {
          title: 'Complete CAC Filing',
          detail: 'Accurate entry of proprietor details, business address, and nature of business.',
        },
        {
          title: 'Certificate & Status Report',
          detail: 'Official CAC Certificate and Certified Status Report PDFs uploaded to your portal.',
        },
      ],
      requiredDocs: [
        '2 proposed business names (listed in order of preference)',
        "Valid government ID (NIN slip, Voter's Card, Driver's Licence, or International Passport)",
        'Clear passport photograph and signature written neatly on plain white paper',
        'Proprietor details: full name, DOB, phone, email, home address, business address & business activity',
      ],
    },
  },
  {
    keywords: ['passport', 'immigration', 'nis'],
    content: {
      shortSubtitle: 'NIS fresh / renewal form & appointment slip',
      description:
        'Accurate Nigeria Immigration Service (NIS) online passport application for fresh booklets or renewals, bio-data verification against NIN, and clean appointment slip delivery.',
      included: [
        {
          title: 'NIN-Matched Bio-Data Audit',
          detail: 'Ensures every field matches your NIMC record to prevent capture delays.',
        },
        {
          title: 'Booklet & Capture Office Setup',
          detail: 'Correct selection of 32-page (5-year) or 64-page (10-year) booklet and centre.',
        },
        {
          title: 'Appointment & Checklist PDF',
          detail: 'Application slip plus a clear checklist of originals to bring on capture day.',
        },
      ],
      requiredDocs: [
        '11-digit NIN (must match bio-data exactly) and Birth Certificate or Age Declaration',
        'Local Government Certificate of Origin',
        'Bio-data page of existing passport (for renewals only)',
        'Preferred booklet type (32-page 5-year or 64-page 10-year) and preferred capture office',
        'Guarantor details (required for fresh applications)',
      ],
    },
  },
  {
    keywords: ['police', 'character', 'tin', 'tax'],
    content: {
      shortSubtitle: 'Government portal filing & acknowledgement slip',
      description:
        'Accurate official portal registration for Police Character Certificates, TIN, or Tax Clearance filings, including clean document uploads and acknowledgement slip delivery.',
      included: [
        {
          title: 'Verified Portal Filing',
          detail: 'All personal and reference details double-checked prior to submission.',
        },
        {
          title: 'Document Resizing',
          detail: 'ID cards, passports, and supporting PDFs formatted to portal limits.',
        },
        {
          title: 'Official Slip Delivery',
          detail: 'Confirmation receipt and next-step instructions saved in your portal.',
        },
      ],
      requiredDocs: [
        'Valid government ID (NIN slip or International Passport bio-data page)',
        'Active phone number, email address, and current residential address',
        'Purpose of application and any existing reference or RC/BN number',
      ],
    },
  },
  {
    keywords: ['cv', 'resume', 'cover letter'],
    content: {
      shortSubtitle: 'ATS-ready CV formatting & tailored cover letter',
      description:
        'Clean, recruiter-ready CV and cover letter writing tailored for graduate roles, NYSC placements, scholarships, and experienced professionals.',
      included: [
        {
          title: 'ATS-Friendly Structure',
          detail: 'Clear hierarchy and action-oriented bullet points that pass screening tools.',
        },
        {
          title: 'PDF & Editable Word Files',
          detail: 'Delivered in both formats so you can update easily anytime.',
        },
        {
          title: '2 Rounds of Revisions',
          detail: 'Request refinements directly in your order portal before approving.',
        },
      ],
      requiredDocs: [
        'Your current CV, rough draft, or bullet notes of education and work experience',
        'Target job role, industry, or scholarship description (helps tailor keywords)',
        'Contact details, certifications, and key skills you want highlighted',
      ],
    },
  },
  {
    keywords: ['statement of purpose', 'sop', 'admission essay'],
    content: {
      shortSubtitle: 'Structured academic SOP editing & refinement',
      description:
        'Clear, persuasive Statement of Purpose (SOP) and personal statement editing tailored for undergraduate, Master’s, PhD, and scholarship applications.',
      included: [
        {
          title: 'Narrative & Flow Editing',
          detail: 'Connects your academic background, career goals, and target programme cleanly.',
        },
        {
          title: 'Grammar & Word-Count Fit',
          detail: 'Polished academic tone aligned to exact institutional word limits.',
        },
        {
          title: 'Editable Word + Clean PDF',
          detail: 'Delivered privately to your portal with up to 2 revision rounds.',
        },
      ],
      requiredDocs: [
        'Target school, course/programme name, and any essay prompt or word limit',
        'Your draft notes or CV summarising academic history, projects, and career goals',
      ],
    },
  },
  {
    keywords: ['typeset', 'document', 'pdf', 'powerpoint', 'presentation', 'slide'],
    content: {
      shortSubtitle: 'Clean typing, formatting, slides & PDF prep',
      description:
        'Fast, accurate document typesetting, clean Word/PowerPoint formatting, and PDF merging or compression—ready for school submissions, meetings, or printing.',
      included: [
        {
          title: 'Error-Free Formatting',
          detail: 'Consistent fonts, headings, margins, tables, and page numbering.',
        },
        {
          title: 'Print & Screen Exports',
          detail: 'Editable source file plus cleanly compressed PDF.',
        },
        {
          title: 'Quality Review',
          detail: 'Proof-checked against your uploaded notes before delivery.',
        },
      ],
      requiredDocs: [
        'Handwritten photos, scanned pages, voice-typed notes, or rough draft file',
        'Any preferred layout style, slide count, or deadline notes',
      ],
    },
  },
  {
    keywords: ['flyer', 'poster', 'logo', 'brand', 'business card', 'id card', 'booklet'],
    content: {
      shortSubtitle: 'Print-ready & social graphics design',
      description:
        'Sharp, custom-designed flyers, logos, business cards, ID cards, or programme layouts delivered in crisp print-ready PDF and social-media PNG formats.',
      included: [
        {
          title: 'Custom Brand Layout',
          detail: 'Balanced typography and colours matched to your event or business identity.',
        },
        {
          title: 'Print + Social Formats',
          detail: 'High-DPI PDF for printing plus crisp PNG exports for online sharing.',
        },
        {
          title: '2 Revision Rounds',
          detail: 'Quick copy, colour, or layout tweaks right inside your portal.',
        },
      ],
      requiredDocs: [
        'Exact wording/text copy (headline, date, venue, phone, or services)',
        'Preferred brand colours, logo file, and any photos you want included',
        'Intended use (WhatsApp/Instagram post, A5/A4 print flyer, banner, or ID card)',
      ],
    },
  },
  {
    keywords: ['website', 'portfolio', 'landing page', 'google business', 'domain', 'email'],
    content: {
      shortSubtitle: 'Modern web setup, business profile & domain',
      description:
        'Clean, mobile-responsive websites, personal portfolios, Google Business Profile verification, or custom domain/email configuration built for reliability.',
      included: [
        {
          title: 'Mobile & Desktop Ready',
          detail: 'Fast-loading layout tested cleanly across phones, tablets, and laptops.',
        },
        {
          title: 'Clean Brand Integration',
          detail: 'Configured with your logo, services, contact details, and search metadata.',
        },
        {
          title: 'Handover Walkthrough',
          detail: 'Clear login & management notes delivered in your portal upon completion.',
        },
      ],
      requiredDocs: [
        'Business or personal overview, list of services/projects, and contact details',
        'Brand logo, preferred colours, and any sample websites or photos you like',
        'Preferred domain name or existing hosting/Google account details (if applicable)',
      ],
    },
  },
];

export function getSmartServiceContent(
  serviceName: string,
  categoryName?: string
): SmartServiceContent {
  const haystack = `${serviceName} ${categoryName ?? ''}`.toLowerCase();
  const matched = SMART_CONTENT_RULES.find((rule) =>
    rule.keywords.some((kw) => haystack.includes(kw))
  );
  if (matched) {
    return matched.content;
  }

  const cleanName = serviceName.trim() || 'Digital Service';
  const cleanCat = categoryName?.trim() || 'OHIS Cyber Space';
  return {
    shortSubtitle: `${cleanCat} · Portal-managed delivery`,
    description: `Professionally handled ${cleanName.toLowerCase()} with clear pricing, step-by-step status updates, and secure file delivery inside your OHIS Cyber Space portal.`,
    included: [
      {
        title: 'Specialist Review & Execution',
        detail: 'Checked carefully against your instructions before final submission or delivery.',
      },
      {
        title: 'Direct Portal Delivery',
        detail: 'Completed slips, documents, or files saved securely to your order vault.',
      },
    ],
    requiredDocs: [
      'Clear instructions describing what you need completed',
      'Any supporting documents, IDs, or reference files relevant to this request',
    ],
  };
}

/**
 * Enhances a service with authentic required documents, included items, and description
 * ONLY when its stored fields are empty or still using the old generic quick-add placeholder.
 * Never overrides custom content edited by the Owner.
 */
export function resolveDisplayServiceContent(service: ServiceItem): SmartServiceContent {
  const smart = getSmartServiceContent(service.name, service.category);

  const isGenericDescription =
    !service.description?.trim() ||
    service.description.startsWith('Fast, professionally handled ');

  const isGenericDocs =
    !Array.isArray(service.requiredDocs) ||
    service.requiredDocs.length === 0 ||
    (service.requiredDocs.length === 1 &&
      service.requiredDocs[0].trim() === GENERIC_PLACEHOLDER_DOC);

  const isGenericIncluded =
    !Array.isArray(service.included) ||
    service.included.length === 0 ||
    (service.included.length === 2 &&
      service.included[0]?.title === 'Verified Quality Check' &&
      service.included[1]?.title === 'Private Portal Delivery');

  return {
    shortSubtitle: service.shortSubtitle?.trim() || smart.shortSubtitle,
    description: isGenericDescription ? smart.description : service.description,
    requiredDocs: isGenericDocs ? smart.requiredDocs : service.requiredDocs,
    included: isGenericIncluded ? smart.included : service.included,
  };
}

interface SuggestionSeed {
  name: string;
  price: number;
  mode: QuoteMode;
  turnaround: string;
}

const RAW_SUGGESTION_GROUPS: { keywords: string[]; items: SuggestionSeed[] }[] = [
  {
    keywords: ['educat', 'exam', 'school', 'academic', 'project', 'jamb', 'waec', 'neco'],
    items: [
      { name: 'JAMB UTME / Direct Entry Registration', price: 8500, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'NECO / WAEC Registration & Pin', price: 7500, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'Post-UTME Screening Registration', price: 4500, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'Postgraduate Application Portal Filing', price: 12000, mode: 'Owner Quote', turnaround: '24h Turnaround' },
      { name: 'WAEC / NECO Result Checker & Printout', price: 2500, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'NYSC Mobilisation & Call-Up Letter', price: 4000, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'Final Year Project Formatting (APA / MLA)', price: 10000, mode: 'Per-Page', turnaround: '48h Turnaround' },
    ],
  },
  {
    keywords: ['registrat', 'applicat', 'online', 'portal', 'govt', 'government', 'cac', 'nin'],
    items: [
      { name: 'NIN Slip Reprint & Verification', price: 2500, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'BVN & NIN Linkage Support', price: 3000, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'CAC Business Name Registration', price: 28000, mode: 'Owner Quote', turnaround: '3–5 Days' },
      { name: 'International Passport Online Application', price: 10000, mode: 'Owner Quote', turnaround: '24h Turnaround' },
      { name: 'Police Character Certificate Filing', price: 8000, mode: 'Owner Quote', turnaround: '24h Turnaround' },
      { name: 'TIN & Tax Clearance Portal Registration', price: 6500, mode: 'Automatic', turnaround: '24h Turnaround' },
    ],
  },
  {
    keywords: ['typing', 'document', 'cv', 'resume', 'edit', 'write', 'word', 'pdf'],
    items: [
      { name: 'Document Typesetting & Formatting', price: 2500, mode: 'Per-Page', turnaround: '24h Turnaround' },
      { name: 'ATS-Ready CV & Tailored Cover Letter', price: 6500, mode: 'Automatic', turnaround: '24h Turnaround' },
      { name: 'Statement of Purpose (SOP) Editing', price: 9500, mode: 'Owner Quote', turnaround: '48h Turnaround' },
      { name: 'PDF Conversion, Merging & Compression', price: 1500, mode: 'Automatic', turnaround: 'Same Day' },
      { name: 'PowerPoint Presentation Deck Design', price: 8000, mode: 'Per-Page', turnaround: '24h Turnaround' },
    ],
  },
  {
    keywords: ['graphic', 'design', 'brand', 'flyer', 'logo', 'poster', 'print'],
    items: [
      { name: 'Event Flyer / Social Media Poster', price: 5000, mode: 'Automatic', turnaround: '24h Turnaround' },
      { name: 'Business Logo & Brand Identity Kit', price: 20000, mode: 'Owner Quote', turnaround: '48h Turnaround' },
      { name: 'Business Card & Staff ID Card Design', price: 4500, mode: 'Automatic', turnaround: '24h Turnaround' },
      { name: 'Church / Programme Booklet Layout', price: 15000, mode: 'Owner Quote', turnaround: '48h Turnaround' },
    ],
  },
  {
    keywords: ['web', 'tech', 'digital', 'software', 'site', 'it'],
    items: [
      { name: 'Personal Portfolio Website', price: 45000, mode: 'Owner Quote', turnaround: '5–7 Days' },
      { name: 'Business Landing Page Setup', price: 60000, mode: 'Owner Quote', turnaround: '5–7 Days' },
      { name: 'Google Business Profile Verification', price: 12000, mode: 'Automatic', turnaround: '48h Turnaround' },
      { name: 'Domain & Business Email Configuration', price: 10000, mode: 'Automatic', turnaround: '24h Turnaround' },
    ],
  },
];

const FALLBACK_SEEDS: SuggestionSeed[] = [
  { name: 'JAMB UTME / Direct Entry Registration', price: 8500, mode: 'Automatic', turnaround: 'Same Day' },
  { name: 'Post-UTME Screening Registration', price: 4500, mode: 'Automatic', turnaround: 'Same Day' },
  { name: 'NIN Slip Reprint & Verification', price: 2500, mode: 'Automatic', turnaround: 'Same Day' },
  { name: 'CAC Business Name Registration', price: 28000, mode: 'Owner Quote', turnaround: '3–5 Days' },
  { name: 'Final Year Project Formatting (APA / MLA)', price: 10000, mode: 'Per-Page', turnaround: '48h Turnaround' },
];

export function getCategorySuggestionPresets(
  categoryName: string,
  existingServices: ServiceItem[]
): ServiceSuggestionPreset[] {
  const lowerCat = categoryName.toLowerCase();
  const matched =
    RAW_SUGGESTION_GROUPS.find((group) =>
      group.keywords.some((kw) => lowerCat.includes(kw))
    )?.items ?? FALLBACK_SEEDS;
  const existingNames = new Set(existingServices.map((s) => s.name.trim().toLowerCase()));
  return matched
    .filter((item) => !existingNames.has(item.name.trim().toLowerCase()))
    .slice(0, 5)
    .map((item) => ({
      ...item,
      ...getSmartServiceContent(item.name, categoryName),
    }));
}
