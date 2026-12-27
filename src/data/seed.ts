import type {
  EscalationItem,
  MessageThread,
  OrderItem,
  PaymentReceipt,
  QuotationItem,
  ServiceCategoryItem,
  ServiceItem,
} from './types';

export const ASSETS = {
  // Verified Unsplash License (Annie Spratt, https://unsplash.com/photos/QckxruozjRg) — welcoming modern shared laptop workspace
  heroWorkspace:
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=2000&q=85',
  // Verified Unsplash License — sunlit laptop and notebook desk for Online Registrations
  featuredRegistrations:
    'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1400&q=80',
  // Verified Unsplash License — structured career & document desk for CV & Resume
  featuredCv:
    'https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=1200&q=80',
  // Verified Unsplash License (Lukas Blazek) — analytics dashboard screen for Python & Data
  featuredPython:
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
  // Verified Unsplash License (NESA by Makers) — professionals collaborating over laptops
  whyOhisTeam:
    'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1400&q=80',
  portalPreview: '/src/assets/images/portal_preview_1797875963846.jpg',
  avatarAmina: '/src/assets/images/avatar_amina_1797875965952.jpg',
  aboutHero: '/src/assets/images/about_studio_hero_1798057961453.jpg',
  howItWorksHero: '/src/assets/images/how_it_works_hero_1798058924673.jpg',
};

export const CATEGORY_SUMMARIES: ServiceCategoryItem[] = [
  {
    id: 'cat-school',
    name: 'School & Educational',
    displayTitle: 'School and Educational Services',
    description:
      'JAMB, WAEC, NECO, Post-UTME, and NYSC registrations, plus final-year project formatting, citations, and print-ready school submissions.',
    image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Students studying and working together on laptops in a bright workspace',
    iconKey: 'school',
    sortOrder: 0,
    isActive: true,
  },
  {
    id: 'cat-applications',
    name: 'Online Applications',
    displayTitle: 'Online Applications and Registrations',
    description: 'Accurate exam portals, university forms, scholarships, and job applications.',
    image: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Clean laptop and desk setup for completing online applications and registrations',
    iconKey: 'how_to_reg',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'cat-documents',
    name: 'Typing & Documents',
    displayTitle: 'Typing and Document Services',
    description: 'ATS-ready CVs, cover letters, clean typesetting, and formatted reports.',
    image: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Professional workspace with documents and writing tools for document services',
    iconKey: 'description',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'cat-graphics',
    name: 'Graphics & Design',
    displayTitle: 'Graphics and Design',
    description: 'Event flyers, promotional banners, brand kits, and presentation visuals.',
    image: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Creative graphic design workstation and layout planning desk',
    iconKey: 'palette',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'cat-web',
    name: 'Web & Technology',
    displayTitle: 'Web Development and Technology',
    description: 'Responsive personal, school, and business websites built for modern browsers.',
    image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Modern web development laptop workstation displaying clean code',
    iconKey: 'globe',
    sortOrder: 4,
    isActive: true,
  },
  {
    id: 'cat-data',
    name: 'Data & Research',
    displayTitle: 'Data and Research Services',
    description: 'Dataset cleaning, Python and Excel analysis, visual charts, and clear summaries.',
    image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Laptop displaying data charts and research analytics',
    iconKey: 'analytics',
    sortOrder: 5,
    isActive: true,
  },
  {
    id: 'cat-computer',
    name: 'Computer Assistance',
    displayTitle: 'Computer Assistance',
    description: 'Guided remote troubleshooting, safe software installation, and system checkups.',
    image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Specialist providing computer setup and software assistance on a laptop',
    iconKey: 'laptop',
    sortOrder: 6,
    isActive: true,
  },
  {
    id: 'cat-other',
    name: 'Other Digital Services',
    displayTitle: 'Other Digital Services',
    description: 'Professional email configuration, PDF conversion, and everyday online errands.',
    image: 'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1000&q=80',
    imageAlt: 'Minimalist modern laptop desk representing everyday online digital assistance',
    iconKey: 'mail',
    sortOrder: 7,
    isActive: true,
  },
];

export const INITIAL_SERVICES: ServiceItem[] = [
  {
    id: 'srv-registrations',
    slug: 'exam-school-registrations',
    name: 'Online Registrations',
    shortSubtitle: 'School, job, military & portal forms',
    category: 'Online Applications',
    quoteMode: 'Automatic',
    turnaround: 'Same-Day',
    turnaroundHours: 4,
    basePrice: 3500,
    expressFee: 1500,
    expressLabel: 'Express 2-Hour Priority',
    description:
      'Accurate form completion for JAMB, WAEC, NECO, university post-UTME, scholarship portals, and job applications with clean confirmation slip delivery.',
    included: [
      {
        title: 'Verified Form Submission',
        detail: 'Every field double-checked against your uploaded credentials before submission.',
      },
      {
        title: 'Confirmation Slip & Receipt',
        detail: 'High-resolution PDF confirmation slip saved directly in your portal files.',
      },
      {
        title: 'Document Scanning & Resizing',
        detail: 'Passport photographs and PDFs optimised to exact portal upload limits.',
      },
      {
        title: 'Same-Day Completion',
        detail: 'Most registrations are finalised within 4 hours of payment confirmation.',
      },
    ],
    requiredDocs: [
      'Valid ID, birth certificate, or previous exam registration slip',
      'Passport photograph (white or plain background) and active email address',
    ],
    addons: [
      { id: 'addon-passport-edit', label: 'Passport Photo Background Clean-Up', price: 1000 },
      { id: 'addon-print-pack', label: 'Print-Ready A4 PDF Bundle', price: 500 },
    ],
    popularity: 99,
    featured: true,
    iconKey: 'how_to_reg',
  },
  {
    id: 'srv-cv',
    slug: 'professional-cv-resume',
    name: 'Professional CV & Resume Creation',
    shortSubtitle: 'ATS-ready formatting & cover letter',
    category: 'Typing & Documents',
    quoteMode: 'Automatic',
    turnaround: '24h Turnaround',
    turnaroundHours: 24,
    basePrice: 5000,
    expressFee: 2000,
    expressLabel: 'Express 6-Hour Delivery',
    description:
      'We craft clean, ATS-compatible CVs and tailored cover letters designed for graduate roles, NYSC applications, scholarships, and experienced professionals.',
    included: [
      {
        title: 'ATS-Optimised Layout',
        detail: 'Structured headings and clean typography that pass recruiter screening tools.',
      },
      {
        title: 'PDF & Editable Word Files',
        detail: "Delivered directly to your portal's file vault for easy future updates.",
      },
      {
        title: '2 Rounds of Revisions',
        detail: 'Request edits directly on your order page before confirming completion.',
      },
      {
        title: '24-Hour Standard Delivery',
        detail: 'Optional 6-hour express turnaround available during request submission.',
      },
    ],
    requiredDocs: [
      'Your current CV, draft notes, or a list of education and work history',
      'Target job role or scholarship description (optional, helps us tailor keywords)',
    ],
    addons: [
      { id: 'addon-cover-letter', label: 'Add Tailored Cover Letter', price: 2500 },
      { id: 'addon-linkedin', label: 'LinkedIn Headline & Summary Rewrite', price: 2000 },
    ],
    popularity: 96,
    featured: true,
    iconKey: 'description',
  },
  {
    id: 'srv-python-data',
    slug: 'python-data-analysis',
    name: 'Python & Data Analysis',
    shortSubtitle: 'Beginner-friendly & academic support',
    category: 'Data & Research',
    quoteMode: 'Owner Quote',
    turnaround: '48h Turnaround',
    turnaroundHours: 48,
    basePrice: 10000,
    expressFee: 3500,
    expressLabel: 'Express 18-Hour Delivery',
    description:
      'Clean Python or Excel scripts, dataset cleaning, visual charts, and guided walkthrough notes tailored for final-year projects or small business reporting.',
    included: [
      {
        title: 'Clean, Commented Scripts',
        detail: 'Readable Jupyter notebook or Python script with reproducible steps.',
      },
      {
        title: 'Visual Charts & Tables',
        detail: 'High-DPI Matplotlib, Seaborn, or Excel charts ready for slides and chapters.',
      },
      {
        title: 'Plain-English Summary',
        detail: 'Clear written explanation of findings so you can present confidently.',
      },
      {
        title: 'Owner-Reviewed Scope',
        detail: 'Every dataset is checked before quoting so you only pay for what you need.',
      },
    ],
    requiredDocs: [
      'Dataset file (CSV, XLSX, or survey export) and research questions',
      'Any supervisor rubric or preferred chart formatting notes',
    ],
    addons: [
      { id: 'addon-charts-pack', label: '3 Custom Matplotlib / Seaborn Charts + Notes', price: 2500 },
      { id: 'addon-slides', label: 'Presentation Summary Slides (6–8 slides)', price: 3000 },
    ],
    popularity: 90,
    featured: true,
    iconKey: 'code',
  },
  {
    id: 'srv-project-compilation',
    slug: 'project-compilation-formatting',
    name: 'Project Compilation & Formatting',
    shortSubtitle: 'Chapters, TOC, citations & PDF export',
    category: 'School & Educational',
    quoteMode: 'Per-Page',
    turnaround: '24h Turnaround',
    turnaroundHours: 24,
    basePrice: 6000,
    expressFee: 2500,
    expressLabel: 'Express Overnight Turnaround',
    description:
      'Complete academic formatting for final-year projects, theses, and SIWES reports including automated table of contents, list of figures, APA/MLA citations, and print-ready PDF export.',
    included: [
      {
        title: 'Automated TOC & Numbering',
        detail: 'Dynamic page numbering, roman numerals for preliminaries, and clickable headings.',
      },
      {
        title: 'Reference Consistency',
        detail: 'APA 7th, Harvard, or MLA bibliography cleanup across all chapters.',
      },
      {
        title: 'Print & Binding Ready',
        detail: 'Margin, line spacing, and typography verified to Nigerian university guidelines.',
      },
      {
        title: 'DOCX + Locked PDF',
        detail: 'Editable source file plus layout-locked PDF for safe printing.',
      },
    ],
    requiredDocs: [
      'Draft chapters (DOCX or PDF) and university formatting guide if available',
      'Preliminary details: matric number, supervisor name, and submission date',
    ],
    addons: [
      { id: 'addon-proofread', label: 'Grammar & Formatting Proofread Pass', price: 2500 },
      { id: 'addon-defence-deck', label: 'Defence PowerPoint Deck (10 slides)', price: 4000 },
    ],
    popularity: 88,
    iconKey: 'school',
  },
  {
    id: 'srv-graphics',
    slug: 'business-flyers-brand-graphics',
    name: 'Business Flyers & Brand Graphics',
    shortSubtitle: 'Event flyers, banners & pitch decks',
    category: 'Graphics & Design',
    quoteMode: 'Automatic',
    turnaround: '48h Turnaround',
    turnaroundHours: 48,
    basePrice: 7500,
    expressFee: 2500,
    expressLabel: 'Express 12-Hour Delivery',
    description:
      'Sharp event flyers, social media promotional banners, church/campus posters, and presentation slides delivered in both web-optimised and print-ready formats.',
    included: [
      {
        title: '2 Design Directions',
        detail: 'Initial layout concepts tailored to your brand colours and audience.',
      },
      {
        title: 'Print & Social Exports',
        detail: 'High-DPI CMYK PDF for printing plus crisp PNGs for WhatsApp and Instagram.',
      },
      {
        title: '2 Revision Rounds',
        detail: 'Quick text, colour, or image adjustments right in your order thread.',
      },
      {
        title: 'Editable Source File',
        detail: 'Canva or layered export included upon final approval.',
      },
    ],
    requiredDocs: [
      'Text copy, event date/venue, contact info, and preferred colours',
      'Logo or product photos you want featured in the layout',
    ],
    addons: [
      { id: 'addon-story-sizes', label: 'Extra WhatsApp & Instagram Story Resizes', price: 1500 },
      { id: 'addon-source', label: 'Priority Source File Pack (PNG/PDF/Editable)', price: 1000 },
    ],
    popularity: 82,
    iconKey: 'palette',
  },
  {
    id: 'srv-laptop-support',
    slug: 'laptop-support-software-setup',
    name: 'Laptop Support & Software Setup',
    shortSubtitle: 'Remote troubleshooting & installs',
    category: 'Computer Assistance',
    quoteMode: 'Automatic',
    turnaround: 'Same-Day',
    turnaroundHours: 6,
    basePrice: 4000,
    expressFee: 1500,
    expressLabel: 'Express Live Session (1 Hour)',
    description:
      'Guided remote troubleshooting, essential productivity app setup, browser/driver fixes, Windows or macOS updates, and safe system clean-up from anywhere.',
    included: [
      {
        title: 'Guided Remote Session',
        detail: 'Step-by-step live support via AnyDesk or Google Meet screen share.',
      },
      {
        title: 'Safe Software Setup',
        detail: 'Install Python, Office suites, PDF tools, or exam proctoring software cleanly.',
      },
      {
        title: 'Performance Checkup',
        detail: 'Startup clean-up, storage check, and basic malware/update verification.',
      },
      {
        title: 'Follow-Up Notes',
        detail: 'Short checklist saved in your portal so you stay up to date.',
      },
    ],
    requiredDocs: [
      'Brief description of the issue or screenshot of any error message',
      'Laptop OS version (Windows 10/11 or macOS) and preferred session window',
    ],
    addons: [
      { id: 'addon-dev-env', label: 'Developer Environment Setup (VS Code + Git)', price: 2500 },
    ],
    popularity: 79,
    iconKey: 'laptop',
  },
  {
    id: 'srv-web-landing',
    slug: 'business-website-landing-page',
    name: 'Business Website & Landing Page',
    shortSubtitle: 'Responsive sites & portfolio hubs',
    category: 'Web & Technology',
    quoteMode: 'Owner Quote',
    turnaround: '5 Days',
    turnaroundHours: 120,
    basePrice: 35000,
    expressFee: 10000,
    expressLabel: 'Express 48-Hour Launch',
    description:
      'Fast, mobile-ready personal portfolios, school portals, and small-business landing pages with clean WhatsApp enquiry links and SEO setup.',
    included: [
      {
        title: 'Responsive Design',
        detail: 'Looks sharp on phones, tablets, and desktop browsers.',
      },
      {
        title: 'Contact & WhatsApp Integration',
        detail: 'Direct lead capture form and instant WhatsApp chat routing.',
      },
      {
        title: 'Basic SEO & Speed Tuning',
        detail: 'Clean page metadata, fast load times, and custom domain readiness.',
      },
      {
        title: 'Handover Guide',
        detail: 'Walkthrough video showing how to update copy and images.',
      },
    ],
    requiredDocs: [
      'Business overview, service list, and contact details',
      'Brand logo, colours, and any example websites you like',
    ],
    addons: [
      { id: 'addon-domain-help', label: 'Domain & DNS Connection Assistance', price: 5000 },
      { id: 'addon-copywriting', label: 'Landing Page Copywriting', price: 7500 },
    ],
    popularity: 85,
    iconKey: 'globe',
  },
  {
    id: 'srv-account-recovery',
    slug: 'email-setup-digital-tasks',
    name: 'Email Setup & Digital Tasks',
    shortSubtitle: 'Accounts, verification & custom requests',
    category: 'Other Digital Services',
    quoteMode: 'Automatic',
    turnaround: 'Same-Day',
    turnaroundHours: 3,
    basePrice: 2500,
    expressFee: 1000,
    expressLabel: 'Express 1-Hour Support',
    description:
      'Professional email configuration, Google Workspace setup, account recovery guidance, PDF merging/splitting, and everyday digital errands handled privately.',
    included: [
      {
        title: 'Private Guided Setup',
        detail: 'Step-by-step security setup with recovery options and 2FA guidance.',
      },
      {
        title: 'Document Conversion',
        detail: 'Scan clean-up, PDF compression, merging, or format conversion.',
      },
      {
        title: 'Zero Credential Storage',
        detail: 'Passwords are never kept after task completion.',
      },
    ],
    requiredDocs: [
      'Task summary and any reference document needing conversion or setup',
    ],
    addons: [{ id: 'addon-signature', label: 'Custom Email Signature Card', price: 1500 }],
    popularity: 74,
    iconKey: 'mail',
  },
];

export const INITIAL_ORDERS: OrderItem[] = [
  {
    id: 'OHIS-2026-0842',
    customerName: 'Amina Bello',
    serviceId: 'srv-cv',
    serviceTitle: 'Professional CV & Cover Letter',
    amount: 7500,
    paidAmount: 7500,
    stageIndex: 6,
    statusLabel: 'Work in Progress',
    expectedDelivery: 'Today, 6:00 PM',
    paystackRef: 'PSK-994821',
    notes: 'Targeting Junior Data Analyst roles in Lagos. Please highlight my Python, SQL, and NYSC internship experience.',
    speed: 'Standard',
    addonsSelected: ['Add Tailored Cover Letter'],
    createdAt: 'Yesterday, 8:14 PM',
    files: [
      {
        id: 'file-1',
        name: 'Amina_Bello_Draft_CV.docx',
        sizeLabel: '420 KB',
        uploadedAt: 'Yesterday, 8:14 PM',
        uploadedBy: 'customer',
        kind: 'input',
      },
    ],
    timeline: [
      { stage: 1, title: 'Request Received', detail: 'Uploaded draft CV and role notes.', timestamp: 'Yesterday, 8:14 PM' },
      { stage: 2, title: 'Under Review', detail: 'Checked draft completeness and requirements.', timestamp: 'Yesterday, 8:20 PM' },
      { stage: 3, title: 'Quotation Issued', detail: '₦7,500 automatic quotation (QT-2026-0188).', timestamp: 'Yesterday, 8:21 PM' },
      { stage: 4, title: 'Quotation Approved', detail: 'Approved by Amina Bello.', timestamp: 'Yesterday, 8:24 PM' },
      { stage: 5, title: 'Payment Confirmed', detail: 'Paystack Ref: PSK-994821 (₦7,500).', timestamp: 'Yesterday, 8:26 PM' },
      { stage: 6, title: 'Work in Progress', detail: 'Formatting ATS layout and drafting tailored cover letter.', timestamp: 'Today, 10:15 AM' },
    ],
  },
  {
    id: 'OHIS-2026-0839',
    customerName: 'Amina Bello',
    serviceId: 'srv-python-data',
    serviceTitle: 'Python Data Analysis Script',
    amount: 12500,
    paidAmount: 0,
    stageIndex: 3,
    statusLabel: 'Awaiting Payment',
    expectedDelivery: '48 hours after payment',
    notes: 'Need cleaning and 3 visual charts for my final-year survey dataset (240 responses).',
    speed: 'Standard',
    addonsSelected: ['3 Custom Matplotlib / Seaborn Charts + Notes'],
    createdAt: '2 days ago',
    files: [
      {
        id: 'file-2',
        name: 'Survey_Responses_2026.xlsx',
        sizeLabel: '1.2 MB',
        uploadedAt: '2 days ago',
        uploadedBy: 'customer',
        kind: 'input',
      },
    ],
    timeline: [
      { stage: 1, title: 'Request Received', detail: 'Survey dataset attached for review.', timestamp: '2 days ago' },
      { stage: 2, title: 'Under Review', detail: 'Owner reviewed dataset columns and chart scope.', timestamp: 'Yesterday, 1:10 PM' },
      { stage: 3, title: 'Quotation Issued', detail: '₦12,500 owner-reviewed quotation (QT-2026-0194).', timestamp: 'Yesterday, 4:05 PM' },
    ],
  },
  {
    id: 'OHIS-2026-0811',
    customerName: 'Amina Bello',
    serviceId: 'srv-project-compilation',
    serviceTitle: 'Final Year Project Compilation',
    amount: 8500,
    paidAmount: 8500,
    stageIndex: 10,
    statusLabel: 'Completed',
    expectedDelivery: 'Delivered',
    paystackRef: 'PSK-991044',
    notes: 'UNILAG format guidelines, APA 7th citations, Chapters 1–5 plus preliminary pages.',
    speed: 'Standard',
    addonsSelected: ['Grammar & Formatting Proofread Pass'],
    createdAt: 'Last week',
    files: [
      {
        id: 'file-3',
        name: 'Project_Chapters_Raw.docx',
        sizeLabel: '2.8 MB',
        uploadedAt: 'Last week',
        uploadedBy: 'customer',
        kind: 'input',
      },
      {
        id: 'file-4',
        name: 'Amina_Bello_Final_Project_PrintReady.pdf',
        sizeLabel: '3.1 MB',
        uploadedAt: '4 days ago',
        uploadedBy: 'admin',
        kind: 'deliverable',
      },
    ],
    timeline: [
      { stage: 1, title: 'Request Received', detail: 'Chapters 1–5 uploaded.', timestamp: 'Last week' },
      { stage: 5, title: 'Payment Confirmed', detail: 'Bank Transfer Ref: PSK-991044 (₦8,500).', timestamp: 'Last week' },
      { stage: 7, title: 'Awaiting Customer Review', detail: 'Formatted PDF uploaded for inspection.', timestamp: '4 days ago' },
      { stage: 10, title: 'Completed', detail: 'Customer confirmed delivery and downloaded final PDF.', timestamp: '3 days ago' },
    ],
  },
  {
    id: 'OHIS-2026-0845',
    customerName: 'Tunde Bakare',
    serviceId: 'srv-web-landing',
    serviceTitle: 'Business Website Landing Page',
    amount: null,
    paidAmount: 0,
    stageIndex: 2,
    statusLabel: 'Under Review',
    expectedDelivery: 'Pending quote',
    notes: 'Need a clean 1-page website for a catering business in Surulere with WhatsApp ordering link.',
    speed: 'Standard',
    addonsSelected: [],
    createdAt: 'Today, 9:05 AM',
    files: [],
    timeline: [
      { stage: 1, title: 'Request Received', detail: 'Catering landing page brief received.', timestamp: 'Today, 9:05 AM' },
      { stage: 2, title: 'Under Review', detail: 'Pending owner pricing estimate.', timestamp: 'Today, 9:12 AM' },
    ],
  },
];

export const INITIAL_QUOTATIONS: QuotationItem[] = [
  {
    id: 'QT-2026-0194',
    orderId: 'OHIS-2026-0839',
    customerName: 'Amina Bello',
    serviceTitle: 'Python & Data Analysis Script',
    type: 'Owner-Reviewed',
    amount: 12500,
    validDays: 7,
    status: 'Awaiting Approval',
    createdAt: 'Yesterday, 4:05 PM',
    lineItems: [
      { label: 'Base Python Data Cleaning & Analysis', amount: 10000 },
      { label: '3 Custom Matplotlib / Seaborn Charts + Explanation Notes', amount: 2500 },
    ],
  },
  {
    id: 'QT-2026-0188',
    orderId: 'OHIS-2026-0842',
    customerName: 'Amina Bello',
    serviceTitle: 'Professional CV & Cover Letter',
    type: 'Automatic',
    amount: 7500,
    validDays: 7,
    status: 'Approved & Paid',
    createdAt: 'Yesterday, 8:21 PM',
    lineItems: [
      { label: 'CV & Resume Creation (ATS Layout)', amount: 5000 },
      { label: 'Tailored Cover Letter', amount: 2500 },
    ],
  },
];

export const INITIAL_RECEIPTS: PaymentReceipt[] = [
  {
    ref: 'PSK-994821',
    orderId: 'OHIS-2026-0842',
    quoteId: 'QT-2026-0188',
    serviceTitle: 'Professional CV',
    method: 'Paystack Card',
    amount: 7500,
    status: 'Confirmed',
    date: 'Yesterday, 8:26 PM',
  },
  {
    ref: 'PSK-991044',
    orderId: 'OHIS-2026-0811',
    serviceTitle: 'Project Compilation',
    method: 'Bank Transfer',
    amount: 8500,
    status: 'Confirmed',
    date: 'Last week',
  },
];

export const INITIAL_THREADS: MessageThread[] = [
  {
    id: 'thread-0842',
    orderId: 'OHIS-2026-0842',
    eyebrow: 'OHIS-2026-0842',
    title: 'Professional CV & Cover Letter',
    subtitle: 'Assigned to OHIS Cyber Space Specialist · Direct Order Thread',
    assignedTo: 'OHIS Cyber Space Specialist',
    unreadCount: 1,
    lastUpdated: '10:15 AM',
    messages: [
      {
        id: 'm-1',
        sender: 'assistant',
        senderLabel: 'OHIS',
        text: 'Hello Amina! Your draft CV and requirements for Junior Data Analyst roles have been received.',
        timestamp: '9:02 AM',
      },
      {
        id: 'm-2',
        sender: 'customer',
        senderLabel: 'Amina Bello',
        text: 'Thank you! Please make sure my NYSC Lagos placement is highlighted at the top.',
        timestamp: '9:14 AM',
      },
      {
        id: 'm-3',
        sender: 'specialist',
        senderLabel: 'OHIS Cyber Space Specialist (Human Support)',
        text: 'Noted! We have placed your NYSC Data Analytics experience right under your summary. Draft will be ready by 5:30 PM.',
        timestamp: '10:15 AM',
      },
    ],
  },
  {
    id: 'thread-ai-data',
    orderId: 'OHIS-2026-0839',
    eyebrow: 'AI + Human Support',
    title: 'Python Data Analysis Enquiry',
    subtitle: 'Instant guidance with seamless owner escalation',
    assignedTo: 'OHIS',
    unreadCount: 1,
    lastUpdated: 'Yesterday',
    isAiThread: true,
    messages: [
      {
        id: 'm-4',
        sender: 'customer',
        senderLabel: 'Amina Bello',
        text: 'Can you include 3 charts explaining my survey findings in Python?',
        timestamp: 'Yesterday, 2:10 PM',
      },
      {
        id: 'm-5',
        sender: 'assistant',
        senderLabel: 'OHIS',
        text: 'Yes! That falls under our Python & Data Analysis package (from ₦10,000) plus ₦2,500 for 3 custom charts with explanation notes. I have escalated this to the owner for a formal quotation.',
        timestamp: 'Yesterday, 2:11 PM',
      },
      {
        id: 'm-6',
        sender: 'specialist',
        senderLabel: 'OHIS Cyber Space Owner',
        text: 'Quotation QT-2026-0194 for ₦12,500 is now ready in your Quotations tab. Let me know if you need any adjustment.',
        timestamp: 'Yesterday, 4:06 PM',
      },
    ],
  },
];

export const INITIAL_ESCALATIONS: EscalationItem[] = [
  {
    id: 'esc-1',
    customerName: 'Chinedu Okafor',
    topic: 'Custom Web App Quote',
    summary: 'Assistant collected 4 requirements; needs owner pricing approval.',
    status: 'Open',
    threadId: 'thread-ai-data',
    createdAt: 'Today, 9:30 AM',
  },
  {
    id: 'esc-2',
    customerName: 'Folake Adeyemi',
    topic: 'Bulk Document Scanning',
    summary: 'Requested instalment arrangement for 45-page compilation.',
    status: 'Open',
    threadId: 'thread-0842',
    createdAt: 'Yesterday, 6:40 PM',
  },
];

export function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}
