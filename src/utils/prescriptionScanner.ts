import type {
  MealInstruction,
  StagedPatientDetails,
  StagedPrescriptionItem,
  SyncTimeSlot,
} from '../types/carepulse';
import {
  createDefaultSlotTimes,
  createEmptyPatientDetails,
  getTodayDateKey,
} from './prescriptionSync';

const OCR_TIMEOUT_MS = 8000;
const MIN_OCR_CONFIDENCE = 45;

export const FALLBACK_NOTICE =
  'Could not auto-read handwriting clearly — verify or add medicines below';

export interface ScanResult {
  tier: 'ocr' | 'fallback';
  items: StagedPrescriptionItem[];
  patientDetails: StagedPatientDetails;
  rawText: string;
  confidence: number;
  notice?: string;
}

export function createEmptyPrescriptionRow(
  source: StagedPrescriptionItem['source'] = 'manual'
): StagedPrescriptionItem {
  return {
    id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    dosage: '',
    timeSlots: ['Morning'],
    slotTimes: createDefaultSlotTimes(),
    mealInstruction: 'After Food',
    source,
  };
}

export function getSampleDemoPatientDetails(): StagedPatientDetails {
  return {
    name: 'Arthur Pendelton',
    age: '76',
    gender: 'Male',
    doctorName: 'Dr. Sarah Chen (City Care Clinic)',
    prescriptionDate: getTodayDateKey(),
  };
}

export function getSampleDemoItems(): StagedPrescriptionItem[] {
  const stamp = Date.now();
  return [
    {
      id: `rx-demo-1-${stamp}`,
      name: 'Metformin',
      dosage: '500 mg (1 Tablet)',
      timeSlots: ['Morning', 'Night'],
      slotTimes: { Morning: '08:00 AM', Afternoon: '02:00 PM', Night: '09:00 PM' },
      mealInstruction: 'After Food',
      source: 'sample',
    },
    {
      id: `rx-demo-2-${stamp}`,
      name: 'Amoxicillin',
      dosage: '250 mg (1 Capsule)',
      timeSlots: ['Morning', 'Afternoon', 'Night'],
      slotTimes: { Morning: '08:30 AM', Afternoon: '02:00 PM', Night: '09:30 PM' },
      mealInstruction: 'Before Food',
      source: 'sample',
    },
    {
      id: `rx-demo-3-${stamp}`,
      name: 'Atorvastatin',
      dosage: '20 mg (1 Tablet)',
      timeSlots: ['Night'],
      slotTimes: { Morning: '08:00 AM', Afternoon: '02:00 PM', Night: '09:00 PM' },
      mealInstruction: 'After Food',
      source: 'sample',
    },
  ];
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load prescription image'));
    img.src = src;
  });
}

/**
 * Plan A preprocessing: draw to an off-screen canvas, upscale if needed,
 * convert to luminance grayscale, and apply high-contrast normalization.
 */
export async function preprocessImageForOcr(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const maxWidth = 2000;
    const minWidth = 1100;

    let targetWidth = img.naturalWidth || img.width || 1200;
    let targetHeight = img.naturalHeight || img.height || 900;

    if (targetWidth < minWidth && targetWidth > 0) {
      const scale = minWidth / targetWidth;
      targetWidth = Math.round(targetWidth * scale);
      targetHeight = Math.round(targetHeight * scale);
    } else if (targetWidth > maxWidth) {
      const scale = maxWidth / targetWidth;
      targetWidth = Math.round(targetWidth * scale);
      targetHeight = Math.round(targetHeight * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    const data = imageData.data;

    let minLum = 255;
    let maxLum = 0;
    const lumValues = new Uint8ClampedArray(targetWidth * targetHeight);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      lumValues[p] = lum;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }

    const range = Math.max(1, maxLum - minLum);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const normalized = ((lumValues[p] - minLum) / range) * 255;
      const contrasted =
        normalized < 115
          ? Math.max(0, normalized * 0.45)
          : normalized > 185
            ? 255
            : Math.min(255, Math.max(0, (normalized - 128) * 1.65 + 128));

      data[i] = contrasted;
      data[i + 1] = contrasted;
      data[i + 2] = contrasted;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Generates a crisp synthetic prescription PNG File for the "Try Sample Prescription" flow.
 */
export async function createSamplePrescriptionFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1150;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize sample canvas');
  }

  const today = getTodayDateKey();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('CITY CARE CLINIC — PRESCRIPTION', 64, 72);

  ctx.fillStyle = '#334155';
  ctx.font = '23px Arial, sans-serif';
  ctx.fillText(`Doctor: Dr. Sarah Chen   |   Date: ${today}`, 64, 114);
  ctx.fillText('Patient: Arthur Pendelton   |   Age: 76 Yrs   |   Gender: Male', 64, 152);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 180);
  ctx.lineTo(1086, 180);
  ctx.stroke();

  const lines = [
    '1. Tab. Metformin 500 mg - 1-0-1 - After Food',
    '2. Tab. Lisinopril 10 mg - OD - After Food',
    '3. Cap. Amoxicillin 250 mg - 1-1-1 - Before Food',
    '4. Tab. Atorvastatin 20 mg - 0-0-1 - After Food',
  ];

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px Arial, sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 64, 255 + idx * 96);
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Failed to encode sample prescription'));
    }, 'image/png');
  });

  return new File([blob], 'sample-prescription.png', { type: 'image/png' });
}

const NON_MEDICINE_LINE_RE =
  /^(?:dr\.?|doctor|clinic|hospital|medical|pharmacy|patient|name|age|sex|gender|date|rx|address|phone|tel|mob|signature|diagnosis|city\s+care|medalert)\b/i;

const DOSAGE_RE =
  /\b(\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|iu|tablets?|tabs?|capsules?|caps?|drops?|puffs?)(?:\s*\([^)]*\))?)/i;

const NUMERIC_FREQ_RE = /\b([012])\s*[-–—./]\s*([012])\s*[-–—./]\s*([012])\b/;

function normalizeDateForInput(rawDate: string): string {
  const cleaned = rawDate.trim();
  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const dmyMatch = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmyMatch) {
    const year = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    // If second > 12 it must be MM/DD/YYYY; otherwise treat as DD/MM/YYYY
    const month = second > 12 ? dmyMatch[1] : dmyMatch[2];
    const day = second > 12 ? dmyMatch[2] : dmyMatch[1];
    if (first <= 31 && second <= 31) {
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
  }
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return cleaned;
}

export function parsePatientDetailsFromText(rawText: string): StagedPatientDetails {
  const details = createEmptyPatientDetails();
  if (!rawText || !rawText.trim()) return details;

  const normalizedText = rawText.replace(/[|]+/g, ' | ');

  // Patient Name
  const nameMatch = normalizedText.match(
    /(?:patient\s*name|patient|name)\s*[:-]\s*([A-Za-z][A-Za-z.\s]{1,50}?)(?=\s*(?:\b(?:age|yrs?|years?|gender|sex|date|dr\.?|doctor)\b|[|,;/\r\n]|$))/i
  );
  if (nameMatch?.[1]) {
    details.name = nameMatch[1].replace(/\s+/g, ' ').trim();
  }

  // Age
  const ageMatch = normalizedText.match(
    /\b(?:age\s*[:-]?\s*(\d{1,3})\s*(?:yrs?|years?)?|(\d{1,3})\s*(?:yrs?|years?))\b/i
  );
  const rawAge = ageMatch?.[1] || ageMatch?.[2];
  if (rawAge) {
    const numericAge = Number(rawAge);
    if (numericAge > 0 && numericAge <= 120) {
      details.age = String(numericAge);
    }
  }

  // Gender
  const genderMatch = normalizedText.match(
    /(?:\b(?:gender|sex)\s*[:-]\s*(male|female|other|m|f)\b|\b\d{1,3}\s*(?:yrs?|years?)?\s*[/|,]\s*(male|female|m|f)\b)/i
  );
  const rawGender = (genderMatch?.[1] || genderMatch?.[2] || '').toLowerCase();
  if (rawGender === 'm' || rawGender === 'male') {
    details.gender = 'Male';
  } else if (rawGender === 'f' || rawGender === 'female') {
    details.gender = 'Female';
  } else if (rawGender === 'other') {
    details.gender = 'Other';
  }

  // Doctor / Clinic Name
  const doctorMatch = normalizedText.match(
    /(?:doctor\s*[:-]\s*([^|\r\n]+)|(\bDr\.?\s+[A-Z][A-Za-z.\s]{2,40}?)(?=\s*(?:\b(?:md|mbbs|date|age|patient)\b|[|,;\r\n]|$)))/i
  );
  const rawDoctor = (doctorMatch?.[1] || doctorMatch?.[2] || '').replace(/\s+/g, ' ').trim();
  if (rawDoctor) {
    details.doctorName = rawDoctor;
  } else {
    const clinicLine = normalizedText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => /\b(?:clinic|hospital|medical\s+cent(?:er|re)|healthcare)\b/i.test(l));
    if (clinicLine) {
      details.doctorName = clinicLine.replace(/[—–-]+.*$/, '').trim();
    }
  }

  // Prescription Date
  const dateMatch = normalizedText.match(
    /\bdate\s*[:-]\s*(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4})/i
  );
  if (dateMatch?.[1]) {
    details.prescriptionDate = normalizeDateForInput(dateMatch[1]);
  }

  return details;
}

function detectMealInstruction(line: string): MealInstruction {
  if (
    /\b(?:before\s*(?:food|meal|meals|breakfast|lunch|dinner)|empty\s*stomach|a\.?c\.?|b\.?f\.?)\b/i.test(
      line
    )
  ) {
    return 'Before Food';
  }
  if (
    /\b(?:after\s*(?:food|meal|meals|breakfast|lunch|dinner)|with\s*(?:food|meal)|p\.?c\.?|a\.?f\.?)\b/i.test(
      line
    )
  ) {
    return 'After Food';
  }
  return 'Anytime';
}

function detectTimeSlots(line: string): { slots: SyncTimeSlot[]; matched: boolean } {
  const numMatch = line.match(NUMERIC_FREQ_RE);
  if (numMatch) {
    const slots: SyncTimeSlot[] = [];
    if (Number(numMatch[1]) > 0) slots.push('Morning');
    if (Number(numMatch[2]) > 0) slots.push('Afternoon');
    if (Number(numMatch[3]) > 0) slots.push('Night');
    if (slots.length > 0) {
      return { slots, matched: true };
    }
  }

  if (/\b(?:tds|tid|thrice\s+daily|three\s+times(?:\s+a\s+day)?)\b/i.test(line)) {
    return { slots: ['Morning', 'Afternoon', 'Night'], matched: true };
  }
  if (/\b(?:bd|bid|twice\s+daily|two\s+times(?:\s+a\s+day)?)\b/i.test(line)) {
    return { slots: ['Morning', 'Night'], matched: true };
  }
  if (/\b(?:hs|bedtime|at\s+night|night\s+only)\b/i.test(line)) {
    return { slots: ['Night'], matched: true };
  }
  if (/\b(?:od|once\s+daily|once\s+a\s+day|daily)\b/i.test(line)) {
    return { slots: ['Morning'], matched: true };
  }

  const explicitSlots: SyncTimeSlot[] = [];
  if (/\bmorning\b/i.test(line)) explicitSlots.push('Morning');
  if (/\bafternoon\b|\bnoon\b/i.test(line)) explicitSlots.push('Afternoon');
  if (/\bnight\b|\bevening\b|\bbedtime\b/i.test(line)) explicitSlots.push('Night');
  if (explicitSlots.length > 0) {
    return { slots: explicitSlots, matched: true };
  }

  return { slots: ['Morning'], matched: false };
}

function cleanMedicineName(rawName: string): string {
  return rawName
    .replace(/^\s*(?:\d+[.)]\s*|[-•*]\s*|rx\b[:.\s]*)/i, '')
    .replace(/^\s*(?:tab(?:let)?s?\.?|cap(?:sule)?s?\.?|syr(?:up)?\.?|inj(?:ection)?\.?)\s+/i, '')
    .replace(/[-–—,:;|]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parsePrescriptionText(
  rawText: string,
  confidence?: number
): StagedPrescriptionItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/[|_]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3);

  const items: StagedPrescriptionItem[] = [];

  for (const line of lines) {
    const dosageMatch = line.match(DOSAGE_RE);
    const freqResult = detectTimeSlots(line);
    const hasMedPrefix = /^\s*(?:\d+[.)]\s*)?(?:tab|cap|syr|inj)\b/i.test(line);

    if (NON_MEDICINE_LINE_RE.test(line) && !dosageMatch && !freqResult.matched) {
      continue;
    }

    if (!dosageMatch && !freqResult.matched && !hasMedPrefix) {
      continue;
    }

    let nameCandidate = line;
    if (dosageMatch && typeof dosageMatch.index === 'number') {
      nameCandidate = line.slice(0, dosageMatch.index);
    } else {
      const freqIndex = line.search(
        /\b(?:[012]\s*[-–—./]\s*[012]\s*[-–—./]\s*[012]|OD|BD|BID|TDS|TID|HS|before\s+food|after\s+food)\b/i
      );
      if (freqIndex > 0) {
        nameCandidate = line.slice(0, freqIndex);
      }
    }

    const name = cleanMedicineName(nameCandidate);
    if (name.length < 3 || !/[a-zA-Z]{3,}/.test(name)) {
      continue;
    }

    const dosage = dosageMatch
      ? dosageMatch[1].replace(/\s+/g, ' ').trim()
      : '1 Tablet';
    const mealInstruction = detectMealInstruction(line);

    items.push({
      id: `rx-${Date.now()}-${items.length}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      dosage,
      timeSlots: freqResult.slots,
      slotTimes: createDefaultSlotTimes(),
      mealInstruction,
      confidence,
      source: 'ocr',
    });
  }

  return items;
}

/**
 * Runs 3-tier extraction:
 * Plan A: Off-screen canvas grayscale/contrast preprocessing + tesseract.js OCR (8s timeout) + regex parser
 * Plan B: Graceful recovery on timeout, error, low confidence, or 0 detected medicines
 */
export async function scanPrescriptionImage(
  file: File,
  options?: { isSample?: boolean }
): Promise<ScanResult> {
  const isSample = options?.isSample === true;
  let processedDataUrl: string;

  try {
    processedDataUrl = await preprocessImageForOcr(file);
  } catch {
    return {
      tier: 'fallback',
      items: isSample ? getSampleDemoItems() : [createEmptyPrescriptionRow('fallback')],
      patientDetails: isSample
        ? getSampleDemoPatientDetails()
        : createEmptyPatientDetails(),
      rawText: '',
      confidence: 0,
      notice: FALLBACK_NOTICE,
    };
  }

  const workerRef: {
    current: Awaited<ReturnType<(typeof import('tesseract.js'))['createWorker']>> | null;
  } = { current: null };
  let timeoutId: number | undefined;
  let timedOut = false;

  try {
    const tesseractModule = await import('tesseract.js');

    const ocrPromise = (async () => {
      const created = await tesseractModule.createWorker('eng');
      if (timedOut) {
        await created.terminate().catch(() => {});
        throw new Error('OCR_TIMEOUT');
      }
      workerRef.current = created;
      const result = await created.recognize(processedDataUrl);
      return result;
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = window.setTimeout(() => {
        timedOut = true;
        reject(new Error('OCR_TIMEOUT'));
      }, OCR_TIMEOUT_MS);
    });

    const result = await Promise.race([ocrPromise, timeoutPromise]);
    const rawText = result.data?.text ?? '';
    const confidence = typeof result.data?.confidence === 'number' ? result.data.confidence : 0;

    const parsed = parsePrescriptionText(rawText, confidence);
    const patientDetails = parsePatientDetailsFromText(rawText);

    if (parsed.length === 0) {
      return {
        tier: 'fallback',
        items: isSample ? getSampleDemoItems() : [createEmptyPrescriptionRow('fallback')],
        patientDetails: isSample ? getSampleDemoPatientDetails() : patientDetails,
        rawText,
        confidence,
        notice: FALLBACK_NOTICE,
      };
    }

    if (confidence < MIN_OCR_CONFIDENCE) {
      return {
        tier: 'fallback',
        items: parsed,
        patientDetails,
        rawText,
        confidence,
        notice: FALLBACK_NOTICE,
      };
    }

    return {
      tier: 'ocr',
      items: parsed,
      patientDetails,
      rawText,
      confidence,
    };
  } catch {
    return {
      tier: 'fallback',
      items: isSample ? getSampleDemoItems() : [createEmptyPrescriptionRow('fallback')],
      patientDetails: isSample
        ? getSampleDemoPatientDetails()
        : createEmptyPatientDetails(),
      rawText: '',
      confidence: 0,
      notice: FALLBACK_NOTICE,
    };
  } finally {
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId);
    }
    if (workerRef.current) {
      try {
        await workerRef.current.terminate();
      } catch {
        // ignore termination error
      }
    }
  }
}
