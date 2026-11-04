/**
 * SINGLE SOURCE OF TRUTH for all legal policies shown in the app:
 *   • App User Terms & Conditions            (staff)
 *   • Resource Partner & Subcontractor Agmt  (contractor)
 *   • Customer / Client Terms of Service     (customer)
 *
 * Used by: PoliciesScreen, SupportScreen, SignUpScreen, ReviewConfirmScreen.
 * Edit the wording HERE once – every screen picks it up.
 */

export type PolicyUserType = "staff" | "contractor" | "customer";

export type PolicyItem = { title?: string; body: string; bullets?: string[] };
export type PolicySection = { heading: string; items: PolicyItem[] };
export type PolicyDoc = {
  title: string;
  version: string;
  intro: string;
  sections: PolicySection[];
};

export const COMPANY = {
  name: "Capital Services Pty Ltd",
  abn: "48 613 317 838",
  registeredOffice: "21 Tanglewood Bvd, Truganina VIC 3029, Australia",
};

/* ────────────────────────────────────────────────
   POLICY CONTENT
──────────────────────────────────────────────── */
export const POLICY_CONTENT: Record<PolicyUserType, PolicyDoc> = {
  staff: {
    title: "App User Terms & Conditions",
    version: "Version 3.1 (2026 Legal Release)",
    intro:
      "Operated by Capital Services Pty Ltd (ABN 48 613 317 838). These terms apply to individual security guards and workforce personnel using the Staffoo mobile application.",
    sections: [
      {
        heading: "1. Account Security & Verification",
        items: [
          {
            title: "1.1 Intended Use",
            body: "The Staffoo mobile application is intended for use by individual security guards and workforce personnel (“Users”).",
          },
          {
            title: "1.2 Credential Integrity",
            body: "Users are required to log into their own individual account using their assigned credentials. Sharing logins, passwords, or devices with any other individual is strictly prohibited and constitutes a major security breach.",
          },
          {
            title: "1.3 Statutory Licensing",
            body: "Users must upload genuine, accurate, and unexpired licensing (e.g. State Security Licence, First Aid, RSA) and identity documents. Falsifying credentials is a breach of these terms, a violation of state security industry laws, and will result in immediate termination of access and mandatory reporting to state police or regulatory bodies.",
          },
        ],
      },
      {
        heading: "2. Employment Status",
        items: [
          {
            title: "2.1 Independence",
            body: "Accessing the Staffoo app does not create an employment or contractor relationship between the User and Capital Services Pty Ltd, unless the User is operating in a jurisdiction where Capital Services Pty Ltd acts as the licensed Principal Contractor and has executed a direct employment contract with the User.",
          },
          {
            title: "2.2 Resource Partner Engagement",
            body: "In all other instances, the User is employed or engaged exclusively by their respective Resource Partner, who remains solely responsible for payroll, entitlements, and workers’ compensation under the Fair Work Act 2009.",
          },
        ],
      },
      {
        heading: "3. Operational Standards & Uniforms",
        items: [
          {
            title: "3.1 Mandatory Uniform Code",
            body: "Unless explicitly instructed otherwise by a specific client site brief, Users must adhere to the standard security uniform code (black and white). This includes a clean white or black collared security shirt, black trousers, and enclosed black safety footwear. High-visibility (hi-vis) vests must be worn where mandated by site safety protocols.",
          },
          {
            title: "3.2 Professionalism",
            body: "Users must use the platform and conduct themselves on-site responsibly, professionally, and in full compliance with the private security code of conduct applicable in their state.",
          },
        ],
      },
      {
        heading: "4. Geofencing, Location Data & Timesheets",
        items: [
          {
            title: "4.1 Location Tracking & Consent",
            body: "The Staffoo platform utilizes location-based services to verify site attendance and ensure workplace safety. By clocking into a shift, the User explicitly consents to the app capturing GPS location coordinates during active shift hours.",
          },
          {
            title: "4.2 Device Tampering",
            body: "Users must not use GPS-spoofing software, VPNs, jailbroken devices, or location-masking tools to falsify their geographical data.",
          },
          {
            title: "4.3 Timesheet Accuracy",
            body: "Shift timesheets must accurately reflect the exact hours physically worked on-site. Deliberate time-theft or manipulation of the check-in/check-out system will result in permanent removal from the Staffoo network and forfeiture of disputed payments.",
          },
        ],
      },
      {
        heading: "5. Prohibited Conduct, Performance & App Termination",
        items: [
          {
            title: "5.1 Unlawful Acts",
            body: "Staffoo strictly prohibits any unlawful acts, including harassing or stalking other users, hacking or interfering with the app’s infrastructure, infecting the app with viruses, or circumventing the platform’s computer security systems. Users must not impersonate any person or misrepresent their association with any security firm or client site.",
          },
          {
            title: "5.2 Immediate Termination for Non-Compliance",
            body: "Staffoo reserves the right to suspend or permanently terminate a User’s access to the application and network without notice. Immediate closure of app usage will apply in the event of:",
            bullets: [
              "Verified client complaints regarding the User’s conduct, professionalism, or standard of service.",
              "Failure to follow proper site instructions, Standard Operating Procedures (SOPs), or Workplace Health and Safety (WHS) guidelines.",
              "Negligent performance of duties, abandoning a security post, or arriving on-site out of uniform.",
            ],
          },
        ],
      },
    ],
  },

  contractor: {
    title: "Resource Partner & Subcontractor Agreement",
    version: "Version 3.0 (2026 Legal Release)",
    intro:
      "This Agreement governs the commercial and operational relationship between Capital Services Pty Ltd (ABN 48 613 317 838, trading as “Staffoo”) and independent licensed security providers, vendors, and staffing agencies (“Resource Partner”) accepting shift allocations and providing security personnel through the Staffoo platform.",
    sections: [
      {
        heading: "1. Licensing, Statutory Warranties & Compliance",
        items: [
          {
            title: "1.1 Corporate Licensing & Registration",
            body: "The Resource Partner warrants that it holds and maintains at all times all necessary Master Security Licences, Labour Hire Licences (where mandated by state legislation, including Victoria, Queensland, and South Australia), and corporate registrations required to legally supply security personnel in all operating jurisdictions.",
          },
          {
            title: "1.2 Personnel Qualifications & VEVO Verification",
            body: "The Resource Partner warrants that all guards assigned to Staffoo shifts possess valid, current individual security licences, valid First Aid/CPR certifications, Responsible Service of Alcohol (RSA, where applicable), and legal Australian working rights verified via VEVO.",
          },
        ],
      },
      {
        heading: "2. Operational Standards, Uniforms & Shift Punctuality",
        items: [
          {
            title: "2.1 Standard Uniform & Presentation Requirements",
            body: "The Resource Partner must ensure that all deployed personnel arrive on site wearing a neat, professional standard black security uniform (black trousers, black collared security shirt or blazer, and clean black safety footwear). Personnel must wear a high-visibility (hi-vis) safety vest where required by site safety protocols, client briefs, or WHS laws.",
          },
          {
            title: "2.2 Mandatory 15-Minute Early Arrival",
            body: "To ensure proper site handover, safety briefings, and timely clock-in, the Resource Partner must ensure that all personnel arrive on site at least fifteen (15) minutes prior to the scheduled shift start time.",
          },
          {
            title: "2.3 App Usage & Attendance Logging",
            body: "All time, attendance, site check-ins, break logging, and duress checks must be completed exclusively through the Staffoo mobile application. Unauthorized sub-subcontracting or secondary outsourcing of assigned shifts is strictly prohibited.",
          },
        ],
      },
      {
        heading: "3. Employment Obligations, Fair Work & WHS Compliance",
        items: [
          {
            title: "3.1 Direct Employment Relationship",
            body: "The Resource Partner acknowledges that it is the sole employer or principal contractor of all personnel deployed. No employment, agency, or joint-venture relationship exists between Staffoo and the Resource Partner’s personnel.",
          },
          {
            title: "3.2 Modern Award & Fatigue Management",
            body: "The Resource Partner warrants strict compliance with the Security Services Industry Award 2020 [MA000016], the Fair Work Act 2009 (Cth), Superannuation Guarantee laws, and state Workers’ Compensation laws. This includes paying mandatory minimum hourly rates, penalty rates, and enforcing fatigue limits (including mandatory minimum 8-to-10 hour breaks between shifts).",
          },
        ],
      },
      {
        heading:
          "4. Client Deductions, Negligence Liability & Financial Set-Off",
        items: [
          {
            title: "4.1 Liability for Negligence & Client Deductions",
            body: "If a Client reduces, deducts, or refuses payment for shift hours due to late arrival, abandonment, uniform non-compliance, misconduct, breach of site instructions, or negligence by the Resource Partner or its personnel, the Resource Partner shall be held fully responsible for all resulting financial losses, damages, and administrative costs suffered by Staffoo.",
          },
          {
            title: "4.2 Right of Recovery & Set-Off",
            body: "The Resource Partner expressly authorizes Staffoo to deduct, withhold, or set off the amount of any client payment deductions or loss claims directly from current or future funds held in the Resource Partner’s Stripe account or pending payout ledger.",
          },
        ],
      },
      {
        heading: "5. Platform Fees, Automated Deductions & Insurance",
        items: [
          {
            title: "5.1 Platform Service Fee",
            body: "In consideration for access to the Staffoo marketplace, WFM tools, and automated billing engine, the Resource Partner agrees to pay Staffoo the agreed Platform Service Fee per shift.",
          },
          {
            title: "5.2 Automated Stripe Payout Deductions",
            body: "The Resource Partner authorizes Staffoo and its payment gateway provider (Stripe) to automatically deduct the Platform Service Fee from captured client funds upon job completion before remitting the net balance to the Resource Partner’s bank account.",
          },
        ],
      },
      {
        heading: "6. Mandatory Insurance Requirements",
        items: [
          {
            title: "6.1 Required Policies",
            body: "The Resource Partner must maintain at all times:",
            bullets: [
              "Public & Products Liability Insurance: Minimum coverage of $10,000,000 per claim (or $20,000,000 where specified by site brief).",
              "Workers’ Compensation Insurance: Statutory coverage for all employees in accordance with relevant state laws.",
            ],
          },
        ],
      },
      {
        heading: "7. Governing Law",
        items: [
          {
            body: "This Agreement is governed by the laws of the State of Victoria, Australia. Both parties submit to the exclusive jurisdiction of the courts operating in Victoria.",
          },
        ],
      },
    ],
  },

  customer: {
    title: "Customer / Client Terms of Service & Booking Agreement",
    version: "Version 3.0 (2026 Legal Release)",
    intro:
      "These Customer Terms of Service (“Terms”) govern the access to and use of the Staffoo web dashboard, mobile applications, and booking infrastructure (collectively, the “Platform”), operated by Capital Services Pty Ltd (ABN 48 613 317 838). By requesting, booking, or managing security personnel or workforce services through Staffoo, the user (“Client”) agrees to be bound by these Terms.",
    sections: [
      {
        heading: "1. Nature of Platform & Unrestricted Subcontracting Rights",
        items: [
          {
            title: "1.1 Technology Platform",
            body: "Staffoo provides specialized Workforce Management (WFM) and Customer Relationship Management (CRM) technology enabling Clients to book, schedule, and coordinate security guarding, crowd control, and asset protection services.",
          },
          {
            title: "1.2 Absolute Discretion to Fulfill via Resource Partners",
            body: "The Client acknowledges and agrees that Capital Services Pty Ltd reserves the absolute right and discretion at all times to fulfill any booking requirement either directly or by engaging, assigning, or subcontracting the shift to an independent, licensed third-party security provider or staffing agency (“Resource Partner”).",
          },
          {
            title: "1.3 Jurisdictional & Licence Capacity Disclaimer",
            body: "The existence or holding of a Master Security Licence or Labour Hire Licence by Capital Services Pty Ltd in any specific State or Territory shall not obligate Capital Services Pty Ltd to act as the principal direct service provider. In all jurisdictions and under all operational circumstances:",
            bullets: [
              "Capital Services Pty Ltd may assign bookings to an authorized, fully licensed Resource Partner.",
              "Where a booking is assigned to a Resource Partner, the legal obligation for on-site security execution sits with the Resource Partner, and Staffoo acts as the technology platform and billing agent.",
              "The Client shall not hold Capital Services Pty Ltd liable for exercising its commercial right to utilize Resource Partners to fulfill booking requests.",
            ],
          },
        ],
      },
      {
        heading: "2. Bookings, Payment Holds & Automatic Settlement",
        items: [
          {
            title: "2.1 Payment Authorization",
            body: "Upon requesting shift or roster coverage, the Client authorizes Staffoo to place an authorization hold or pre-charge on their designated payment method (processed securely via Stripe) for the full estimated booking total.",
          },
          {
            title: "2.2 Escrow-Style Payment Release",
            body: "Funds are held securely via the payment gateway upon shift completion. The Client is granted a twenty-four (24) hour review window post-shift to confirm digital timesheets or log an operational dispute via the Platform.",
          },
          {
            title: "2.3 Automatic Confirmation",
            body: "If no dispute or confirmation is lodged within twenty-four (24) hours post-shift, the shift timesheet is deemed automatically approved, and funds will be permanently released to the fulfilling provider.",
          },
          {
            title: "2.4 Invoicing & Billing Agency",
            body: "In instances where a Resource Partner fulfills the shift, invoices for the security guarding services are generated by or on behalf of the Resource Partner (under their Master Security Licence and ABN), with Staffoo acting as an authorized billing, collection, and technology intermediary agent.",
          },
        ],
      },
      {
        heading: "3. Client Workplace Health & Safety (WHS) Obligations",
        items: [
          {
            title: "3.1 Statutory Compliance",
            body: "The Client must maintain a safe work environment compliant with all applicable Commonwealth, State, and Territory Workplace Health and Safety (WHS / OHS) legislation (including model WHS laws and the Occupational Health and Safety Act 2004 (Vic)).",
          },
        ],
      },
      {
        heading: "4. Cancellations, Shift Modifications & Disputes",
        items: [
          {
            title: "4.1 Minimum Notice Cancellation Fees",
            body: "Cancellations made within the mandatory minimum notice window (as specified during the booking checkout flow) will attract a standardized cancellation fee to cover administrative overheads and guard mobilization costs.",
          },
          {
            title: "4.2 Dispute Resolution Protocol",
            body: "Operational disputes regarding guard attendance or performance must be submitted via the Platform within 24 hours post-shift, supported by time-stamped evidence. Staffoo will mediate disputes in good faith utilizing automated GPS geofencing, clock-in timestamps, and platform audit logs.",
          },
        ],
      },
      {
        heading: "5. Non-Solicitation & Anti-Poaching",
        items: [
          {
            title: "5.1 Non-Circumvention Period",
            body: "The Client agrees that during active platform usage and for a period of six (6) months following the completion of any booking, it will not directly or indirectly engage, employ, solicit, or contract with any Resource Partner or individual guard introduced to the Client via Staffoo, outside of the Platform.",
          },
        ],
      },
      {
        heading: "6. Limitation of Liability, Statutory Warranties & Indemnity",
        items: [
          {
            title: "6.1 Australian Consumer Law (ACL)",
            body: "Nothing in these Terms excludes, restricts, or modifies any statutory guarantee, right, or remedy implied by Schedule 2 of the Competition and Consumer Act 2010 (Cth) that cannot be lawfully excluded.",
          },
          {
            title: "6.2 Intermediary Liability Exclusion",
            body: "To the maximum extent permitted by Australian law, where a booking is fulfilled by a Resource Partner, Staffoo excludes all liability for property damage, theft, personal injury, or indirect/consequential losses arising from the acts or omissions of the Resource Partner or its personnel.",
          },
        ],
      },
      {
        heading: "7. Governing Law & Jurisdiction",
        items: [
          {
            title: "7.1 Governing Law",
            body: "These Terms are governed by and construed in accordance with the laws of the State of Victoria, Australia. The parties submit to the exclusive jurisdiction of the courts operating in Victoria.",
          },
        ],
      },
    ],
  },
};

/* ────────────────────────────────────────────────
   HELPERS – build each screen's format from the content above
   (so SignUp / Review & Confirm keep their current layout)
──────────────────────────────────────────────── */

/** Curly quotes → straight quotes (SignUp & Review screens use plain text) */
const straight = (s: string) =>
  s.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");

/** "Version 3.0 (2026 Legal Release)" → "3.0 (2026 Legal Release)" */
export const getPolicyVersionNumber = (type: PolicyUserType): string =>
  POLICY_CONTENT[type].version.replace(/^Version\s*/i, "");

/** "Version: 3.0 (2026 Legal Release)" */
export const getPolicyVersionLine = (type: PolicyUserType): string =>
  `Version: ${getPolicyVersionNumber(type)}`;

/** Sign-up screen only: header title / footer / intro wording per document */
const SIGNUP_FORMAT: Record<
  PolicyUserType,
  { headerTitle: string; footer: string; intro?: string | null }
> = {
  customer: {
    headerTitle: "CUSTOMER / CLIENT TERMS OF SERVICE & BOOKING AGREEMENT",
    footer: `Staffoo Customer Terms of Service • ${COMPANY.name} (ABN ${COMPANY.abn}) • End of Document`,
  },
  staff: {
    headerTitle: "APP USER TERMS & CONDITIONS (INTERNAL & EXTERNAL STAFF)",
    footer: `Staffoo App User Terms & Conditions • ${COMPANY.name} (ABN ${COMPANY.abn}) • End of Document`,
    intro: null, // "Operated by" is already printed in the header block
  },
  contractor: {
    headerTitle: "RESOURCE PARTNER & SUBCONTRACTOR AGREEMENT",
    footer: `Staffoo Resource Partner & Subcontractor Agreement • ${COMPANY.name} (ABN ${COMPANY.abn}) • End of Document`,
    intro: `This Resource Partner & Subcontractor Agreement ("Agreement") governs the commercial and operational relationship between ${COMPANY.name} (ABN ${COMPANY.abn}, trading as "Staffoo") and independent licensed security providers, vendors, and staffing agencies ("Resource Partner") accepting shift allocations and providing security personnel through the Staffoo platform.`,
  },
};

/** Full plain-text document used by the Sign-Up terms modal */
export const getSignUpPolicyText = (type: PolicyUserType): string => {
  const doc = POLICY_CONTENT[type];
  const fmt = SIGNUP_FORMAT[type];
  const intro = fmt.intro === undefined ? doc.intro : fmt.intro;

  const sections = doc.sections.map((s) => {
    const items = s.items.map((it) => {
      let t = (it.title ? `${it.title}: ` : "") + it.body;
      if (it.bullets && it.bullets.length) {
        t += "\n" + it.bullets.map((b) => `• ${b}`).join("\n");
      }
      return t;
    });
    return `${s.heading.toUpperCase()}\n\n${items.join("\n\n")}`;
  });

  return straight(
    `STAFFOO PLATFORM\n${fmt.headerTitle}\n\n` +
      `Operated by: ${COMPANY.name} (ABN ${COMPANY.abn})\n` +
      `${getPolicyVersionLine(type)}\n\n` +
      (intro ? `${intro}\n\n` : "") +
      `${sections.join("\n\n")}\n\n${fmt.footer}`,
  );
};

/** Client terms in the shape the Review & Confirm modal renders */
export const getClientTermsForReview = () => {
  const doc = POLICY_CONTENT.customer;
  return {
    meta: {
      title: doc.title,
      version: getPolicyVersionNumber("customer"),
      operatedBy: COMPANY.name,
      abn: COMPANY.abn,
      registeredOffice: COMPANY.registeredOffice,
    },
    intro: straight(doc.intro),
    sections: doc.sections.map((s) => {
      const m = s.heading.match(/^(\d+)\.\s+(.*)$/);
      return {
        number: m ? m[1] : "",
        title: m ? m[2] : s.heading,
        body: straight(
          s.items
            .map((it) => {
              let t = (it.title ? `${it.title}: ` : "") + it.body;
              if (it.bullets && it.bullets.length) {
                t += "\n" + it.bullets.map((b) => `• ${b}`).join("\n");
              }
              return t;
            })
            .join("\n\n"),
        ),
      };
    }),
  };
};