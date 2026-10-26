/**
 * Resource Partner (contractor) document screening.
 *
 * Reads the text found inside a picked photo / PDF and checks it against
 * keyword rules for the selected document category (Public Liability, ASIC
 * Report, Security Industry Membership Certificate, Security Master Licence,
 * Workcover, Labour Hire) and, for the state documents, against the selected
 * state / territory.
 *
 * This is a front-end SCREENING aid only – it is not proof that a document is
 * genuine, and it does not stop someone who sends files straight to the API.
 *
 * ALL wording lives in the two config tables below, so it is easy to adjust:
 *   DOCUMENT_RULES   – keywords per category
 *   STATE_PROFILES   – names / abbreviations used to recognise a state
 */

export type DocumentRuleKey =
  | "public_liability"
  | "asic_report"
  | "security_membership"
  | "security_master_license"
  | "workcover"
  | "labour_hire";

type DocumentRule = {
  /** Name shown in the error message */
  label: string;
  /** Phrases that are specific to this document type (worth 2 points each) */
  strong: string[];
  /** Phrases that usually appear on it but also on other documents (1 point) */
  supporting: string[];
  /** At least this many DIFFERENT strong phrases must be found */
  minStrong: number;
  /** Total points needed (strong = 2, supporting = 1) */
  minScore: number;
  /** Whether the selected state / territory must be consistent with the text */
  checkState: boolean;
};

export const DOCUMENT_RULES: Record<DocumentRuleKey, DocumentRule> = {
  public_liability: {
    label: "Public Liability",
    strong: [
      "public liability",
      "public and products liability",
      "public products liability",
      "public liability insurance",
    ],
    supporting: [
      "certificate of currency",
      "insured",
      "policy number",
      "insurance",
      "insurer",
      "period of insurance",
      "limit of liability",
      "indemnity",
    ],
    minStrong: 1,
    minScore: 4,
    checkState: false,
  },

  asic_report: {
    label: "ASIC Report",
    strong: [
      "australian securities and investments commission",
      "asic",
      "company extract",
      "current company extract",
      "historical company extract",
      "extract of particulars",
    ],
    supporting: [
      "acn",
      "australian company number",
      "company name",
      "registered office",
      "principal place of business",
      "proprietary company",
      "date of registration",
      "officeholders",
      "directors",
      "company status",
    ],
    minStrong: 1,
    minScore: 4,
    checkState: false,
  },

  security_membership: {
    label: "Security Industry Membership Certificate",
    strong: [
      "membership certificate",
      "certificate of membership",
      "membership number",
      "member name",
      "security industry association",
      "australian security industry association",
      "asial",
    ],
    supporting: [
      "security industry",
      "membership",
      "member",
      "member since",
      "valid until",
      "expiry",
      "certificate",
    ],
    minStrong: 1,
    minScore: 4,
    checkState: false,
  },

  security_master_license: {
    label: "Security Master Licence",
    strong: [
      "security master licence",
      "security master license",
      "master licence",
      "master license",
      "security firm licence",
      "security firm license",
      "private security business licence",
      "private security business license",
    ],
    supporting: [
      "security licence",
      "security license",
      "licence number",
      "license number",
      "licence holder",
      "license holder",
      "licence class",
      "security industry",
      "police",
      "licensing",
      "expiry",
    ],
    minStrong: 1,
    minScore: 4,
    checkState: true,
  },

  workcover: {
    label: "Workcover",
    strong: [
      "workcover",
      "work cover",
      "workers compensation",
      "workers compensation insurance",
      "returntowork",
      "return to work sa",
      "icare",
    ],
    supporting: [
      "certificate of currency",
      "employer",
      "policy number",
      "premium",
      "wages",
      "insurer",
      "period of insurance",
      "worksafe",
    ],
    minStrong: 1,
    minScore: 4,
    checkState: true,
  },

  labour_hire: {
    label: "Labour Hire",
    strong: [
      "labour hire",
      "labour hire licence",
      "labour hire license",
      "labour hire authority",
      "labour hire licensing",
    ],
    supporting: [
      "licence number",
      "license number",
      "licence holder",
      "license holder",
      "licensed provider",
      "provider",
      "licensing",
      "expiry",
    ],
    minStrong: 1,
    minScore: 4,
    checkState: true,
  },
};

/* ───────────────────────── State / territory profiles ─────────────────── */

type StateProfile = { label: string; names: string[] };

/**
 * Words that identify a state when they appear in a document. Only wording
 * that is unlikely to appear by accident is used (e.g. no bare "act" or "wa").
 * Add authority names here if you see genuine documents being rejected.
 */
export const STATE_PROFILES: Record<string, StateProfile> = {
  vic: {
    label: "Victoria",
    names: ["victoria", "vic", "worksafe victoria", "labour hire authority"],
  },
  nsw: {
    label: "New South Wales",
    names: ["new south wales", "nsw", "safework nsw"],
  },
  qld: {
    label: "Queensland",
    names: ["queensland", "qld", "workcover queensland"],
  },
  tas: {
    label: "Tasmania",
    names: ["tasmania", "tasmanian", "worksafe tasmania"],
  },
  wa: {
    label: "Western Australia",
    names: ["western australia", "western australian"],
  },
  sa: {
    label: "South Australia",
    names: ["south australia", "south australian", "returntowork sa"],
  },
  act: {
    label: "Australian Capital Territory",
    names: ["australian capital territory", "canberra", "access canberra"],
  },
  nt: {
    label: "Northern Territory",
    names: ["northern territory", "nt worksafe"],
  },
};

/** Tab category used by the Documents screen → state code */
const CATEGORY_TO_STATE: Record<string, string> = {
  contractor_document: "vic",
  vic_document: "vic",
  nsw_document: "nsw",
  qld_document: "qld",
  tas_document: "tas",
  wa_document: "wa",
  sa_document: "sa",
  act_document: "act",
  nt_document: "nt",
};

export const stateCodeFromCategory = (
  category?: string | null,
): string | null =>
  CATEGORY_TO_STATE[(category || "").toLowerCase().trim()] || null;

/* ───────────────────────────── Text helpers ───────────────────────────── */

/** lower-case, remove apostrophes, punctuation → spaces, collapse spaces */
export const normalizeText = (raw: string): string =>
  (raw || "")
    .toLowerCase()
    .replace(/[’'`´]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const editDistanceAtMost1 = (a: string, b: string): boolean => {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};

/**
 * True when the phrase occurs in the text. Words of 5+ letters tolerate one
 * OCR slip (e.g. "workcovcr"), shorter words must match exactly.
 */
const hasPhrase = (words: string[], phrase: string): boolean => {
  const p = normalizeText(phrase).split(" ");
  if (p.length === 0 || !p[0]) return false;
  for (let i = 0; i + p.length <= words.length; i++) {
    let ok = true;
    for (let k = 0; k < p.length; k++) {
      const w = words[i + k];
      const t = p[k];
      if (t.length >= 5 ? !editDistanceAtMost1(w, t) : w !== t) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
};

/* ─────────────────────────────── Validation ───────────────────────────── */

export type DocumentRuleResult =
  | { ok: true }
  | {
      ok: false;
      reason: "unreadable" | "wrong_type" | "wrong_state";
      message: string;
    };

/** Maps the document name shown in the app to one of the rule keys */
export const getDocumentRuleKey = (
  docName?: string | null,
): DocumentRuleKey | null => {
  const n = (docName || "")
    .toLowerCase()
    .replace(/[_\s]+/g, " ")
    .trim();
  if (n.includes("public liability")) return "public_liability";
  if (n.includes("asic")) return "asic_report";
  if (n.includes("security industry") || n.includes("membership"))
    return "security_membership";
  if (n.includes("security master")) return "security_master_license";
  if (n.includes("workcover") || n.includes("work cover")) return "workcover";
  if (n.includes("labour hire") || n.includes("labor hire"))
    return "labour_hire";
  return null;
};

/** Minimum amount of readable text before we dare to judge a document */
const MIN_TEXT_LENGTH = 25;

export const validateDocumentContent = (
  scannedText: string,
  ruleKey: DocumentRuleKey,
  stateCode?: string | null,
): DocumentRuleResult => {
  const rule = DOCUMENT_RULES[ruleKey];
  const normalized = normalizeText(scannedText);

  if (normalized.length < MIN_TEXT_LENGTH) {
    return {
      ok: false,
      reason: "unreadable",
      message:
        "We could not read enough text in this file. Please upload a clearer document.",
    };
  }

  const words = normalized.split(" ");
  const strongHits = rule.strong.filter((t) => hasPhrase(words, t)).length;
  const supportHits = rule.supporting.filter((t) => hasPhrase(words, t)).length;
  const score = strongHits * 2 + supportHits;

  const stateLabel =
    stateCode && STATE_PROFILES[stateCode]
      ? STATE_PROFILES[stateCode].label
      : "";
  const forState = rule.checkState && stateLabel ? ` for ${stateLabel}` : "";

  if (strongHits < rule.minStrong || score < rule.minScore) {
    return {
      ok: false,
      reason: "wrong_type",
      message: `This file does not appear to be a valid ${rule.label} document${forState}. Please select the correct document.`,
    };
  }

  // State consistency – only when the text names a state and NOT the selected
  if (rule.checkState && stateCode && STATE_PROFILES[stateCode]) {
    const found = Object.keys(STATE_PROFILES).filter((code) =>
      STATE_PROFILES[code].names.some((n) => hasPhrase(words, n)),
    );
    if (found.length > 0 && !found.includes(stateCode)) {
      const other = found.map((c) => STATE_PROFILES[c].label).join(" / ");
      return {
        ok: false,
        reason: "wrong_state",
        message: `This looks like a ${other} document, but you are uploading the ${rule.label} for ${stateLabel}. Please select the correct document.`,
      };
    }
  }

  return { ok: true };
};
