/**
 * Reads the text of an uploaded document (photo OR PDF) on the device and
 * checks that the document number the user typed really appears in it.
 *
 * Needs three native packages (see the install notes):
 *   @react-native-ml-kit/text-recognition   → OCR for photos
 *   react-native-pdf-thumbnail              → turns PDF pages into images
 *   react-native-fs                         → already in the project
 */
import TextRecognition from "@react-native-ml-kit/text-recognition";
import PdfThumbnail from "react-native-pdf-thumbnail";

/** How many PDF pages are scanned (the number is on the first pages). */
const MAX_PDF_PAGES = 4;

const isPdf = (type?: string | null, uri?: string | null) =>
  (type || "").toLowerCase().includes("pdf") || /\.pdf($|\?)/i.test(uri || "");

/** OCR frequently confuses these look-alike characters, so both sides are
 *  folded to the same character before comparing. */
const FOLD: Record<string, string> = {
  O: "0",
  Q: "0",
  D: "0",
  I: "1",
  L: "1",
  S: "5",
  B: "8",
  Z: "2",
};

/** Upper-case, drop spaces / dashes / punctuation, fold look-alikes. */
export const normalizeForMatch = (value: string): string =>
  (value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/[OQDILSBZ]/g, (c) => FOLD[c] || c);

/** True when `docNumber` is found anywhere inside the scanned text. */
export const textContainsDocumentNumber = (
  scannedText: string,
  docNumber: string,
): boolean => {
  const needle = normalizeForMatch(docNumber);
  if (!needle) return false;
  return normalizeForMatch(scannedText).includes(needle);
};

/* ───────────────────────── Date matching ───────────────────────── */

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const MONTH_RE =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

/** "first" … "thirty-first" → 1 … 31 (for dates written in words) */
const ORDINAL_WORD_TO_DAY: Record<string, number> = (() => {
  const units = [
    "first",
    "second",
    "third",
    "fourth",
    "fifth",
    "sixth",
    "seventh",
    "eighth",
    "ninth",
  ];
  const teens = [
    "tenth",
    "eleventh",
    "twelfth",
    "thirteenth",
    "fourteenth",
    "fifteenth",
    "sixteenth",
    "seventeenth",
    "eighteenth",
    "nineteenth",
  ];
  const map: Record<string, number> = {};
  units.forEach((w, i) => (map[w] = i + 1));
  teens.forEach((w, i) => (map[w] = i + 10));
  map["twentieth"] = 20;
  units.forEach((w, i) => (map[`twenty-${w}`] = 21 + i));
  map["thirtieth"] = 30;
  map["thirty-first"] = 31;
  return map;
})();

const ORDINAL_WORDS_RE = Object.keys(ORDINAL_WORD_TO_DAY)
  .sort((a, b) => b.length - a.length)
  .map((w) => w.replace("-", "[\\s-]+"))
  .join("|");

const dateKey = (y: number, m: number, d: number): string | null => {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2200) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

const monthIndex = (name: string): number =>
  MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

/**
 * Finds EVERY date written in the scanned text and returns them as
 * "YYYY-MM-DD" keys. Understands (Australian day-first order):
 *   8/08/2027  08-08-2027  8.8.27  8 / 08 / 2027
 *   2027-08-08  2027/08/08
 *   8 Aug 2027  08 August 2027  8th August 2027
 *   August 8, 2027  Aug 08 2027
 */
export const findDatesInText = (text: string): Set<string> => {
  const found = new Set<string>();
  const src = text || "";
  const add = (k: string | null) => {
    if (k) found.add(k);
  };

  // 8/08/2027 · 08-08-2027 · 8.8.27   (day / month / year)
  for (const m of src.matchAll(
    /(?<!\d)(\d{1,2})\s*([\/\-.])\s*(\d{1,2})\s*\2\s*(\d{4}|\d{2})(?!\d)/g,
  )) {
    add(dateKey(Number(m[4]), Number(m[3]), Number(m[1])));
  }

  // 2027-08-08 · 2027/08/08
  for (const m of src.matchAll(
    /(?<!\d)(\d{4})\s*([\/\-.])\s*(\d{1,2})\s*\2\s*(\d{1,2})(?!\d)/g,
  )) {
    add(dateKey(Number(m[1]), Number(m[3]), Number(m[4])));
  }

  // 8 Aug 2027 · 08 August 2027 · 8th August 2027
  for (const m of src.matchAll(
    new RegExp(
      `(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-\\/.,]*${MONTH_RE}\\.?[\\s\\-\\/.,]*(\\d{4}|\\d{2})(?!\\d)`,
      "gi",
    ),
  )) {
    add(dateKey(Number(m[3]), monthIndex(m[2]), Number(m[1])));
  }

  // 25th day of July 2026 · 25 day of July, 2026
  for (const m of src.matchAll(
    new RegExp(
      `(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+day\\s+of\\s+${MONTH_RE}\\.?,?\\s*(\\d{4}|\\d{2})(?!\\d)`,
      "gi",
    ),
  )) {
    add(dateKey(Number(m[3]), monthIndex(m[2]), Number(m[1])));
  }

  // the twenty-fifth day of July, 2026  (date written in words, e.g. ASIC
  // "Certificate of Registration of a Company")
  for (const m of src.matchAll(
    new RegExp(
      `(?<![a-z])(${ORDINAL_WORDS_RE})\\s+day\\s+of\\s+${MONTH_RE}\\.?,?\\s*(\\d{4}|\\d{2})(?!\\d)`,
      "gi",
    ),
  )) {
    const day = ORDINAL_WORD_TO_DAY[m[1].toLowerCase().replace(/[\s-]+/g, "-")];
    if (day) add(dateKey(Number(m[3]), monthIndex(m[2]), day));
  }

  // August 8, 2027 · Aug 08 2027
  for (const m of src.matchAll(
    new RegExp(
      `${MONTH_RE}\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(\\d{4})(?!\\d)`,
      "gi",
    ),
  )) {
    add(dateKey(Number(m[3]), monthIndex(m[1]), Number(m[2])));
  }

  return found;
};

/** "YYYY-MM-DD" key of a Date (local time). */
export const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

/** True when `date` is written anywhere inside the scanned text. */
export const textContainsDate = (scannedText: string, date: Date): boolean =>
  findDatesInText(scannedText).has(toDateKey(date));

/** True when the scanned text contains at least one readable date. */
export const textHasAnyDate = (scannedText: string): boolean =>
  findDatesInText(scannedText).size > 0;

const recognizeImage = async (uri: string): Promise<string> => {
  const result = await TextRecognition.recognize(uri);
  return result?.text || "";
};

/**
 * Returns all text found in an image or PDF.
 * `uri` must be a local file (file://…) – for remote files download first.
 */
export const extractDocumentText = async (
  uri: string,
  type?: string | null,
): Promise<string> => {
  if (!isPdf(type, uri)) {
    return recognizeImage(uri);
  }

  let all = "";
  for (let page = 0; page < MAX_PDF_PAGES; page++) {
    let thumb;
    try {
      thumb = await PdfThumbnail.generate(uri, page, {
        quality: 90,
        maxWidth: 1800,
      });
    } catch (e: any) {
      // past the last page → stop; any error on page 0 is a real failure
      if (page === 0) throw e;
      break;
    }
    try {
      all += "\n" + (await recognizeImage(thumb.uri));
    } catch (e) {
      if (page === 0) throw e;
    }
  }
  return all;
};
