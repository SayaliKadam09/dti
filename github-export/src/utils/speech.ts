import type {
  Medication,
  SyncedPrescription,
  SyncTimeSlot,
} from '../types/carepulse';
import type { Language } from '../i18n/translations';
import { DEFAULT_SLOT_TIMES, isSyncedSlotTakenToday } from './prescriptionSync';

const LANG_TO_LOCALE: Record<Language, string> = {
  en: 'en-US',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

let activeUtterance: SpeechSynthesisUtterance | null = null;
let speechRequestId = 0;

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: Language
): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined;
  const locale = LANG_TO_LOCALE[lang] ?? 'en-US';
  return (
    voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase())) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices[0]
  );
}

export function speakText(
  text: string,
  onEnd?: () => void,
  lang: Language = 'en'
): void {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.();
    return;
  }

  const currentRequestId = ++speechRequestId;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.resume();

    let spoken = false;

    const startUtterance = () => {
      if (spoken || currentRequestId !== speechRequestId) return;
      spoken = true;

      synth.cancel();
      synth.resume();

      const locale = LANG_TO_LOCALE[lang] ?? 'en-US';
      const utterance = new SpeechSynthesisUtterance(text);
      activeUtterance = utterance;

      const matchedVoice = pickVoice(synth.getVoices(), lang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.lang = locale;
      utterance.rate = 0.92;
      utterance.pitch = 1;
      utterance.volume = 1;

      utterance.onend = () => {
        if (currentRequestId === speechRequestId) {
          activeUtterance = null;
          onEnd?.();
        }
      };
      utterance.onerror = () => {
        if (currentRequestId === speechRequestId) {
          activeUtterance = null;
          onEnd?.();
        }
      };

      synth.speak(utterance);
      void activeUtterance;
    };

    const existingVoices = synth.getVoices();
    if (existingVoices.length > 0) {
      startUtterance();
      return;
    }

    // Chromium/Edge often returns [] on first getVoices() until voiceschanged fires
    const handleVoicesChanged = () => {
      synth.removeEventListener('voiceschanged', handleVoicesChanged);
      startUtterance();
    };
    synth.addEventListener('voiceschanged', handleVoicesChanged);

    window.setTimeout(() => {
      synth.removeEventListener('voiceschanged', handleVoicesChanged);
      startUtterance();
    }, 250);
  } catch {
    onEnd?.();
  }
}

export function stopSpeaking(): void {
  speechRequestId += 1;
  activeUtterance = null;
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function parseTimeToMinutes(timeStr: string): number {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return 24 * 60;
  let hours = Number(match[1]);
  const mins = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

interface UnifiedDoseItem {
  kind: 'synced' | 'legacy';
  id: string;
  slot?: SyncTimeSlot;
  name: string;
  dosage: string;
  scheduleTime: string;
  sortMinutes: number;
  detail: string;
  taken: boolean;
  takenAt?: string;
}

export function getChronologicalDoses(
  medications: Medication[],
  syncedPrescriptions: SyncedPrescription[]
): UnifiedDoseItem[] {
  const syncedItems: UnifiedDoseItem[] = syncedPrescriptions.flatMap((rx) =>
    rx.timeSlots.map((slot) => {
      const scheduleTime = rx.slotTimes?.[slot] || DEFAULT_SLOT_TIMES[slot];
      const taken = isSyncedSlotTakenToday(rx, slot);
      return {
        kind: 'synced' as const,
        id: rx.id,
        slot,
        name: rx.name,
        dosage: rx.dosage,
        scheduleTime,
        sortMinutes: parseTimeToMinutes(scheduleTime),
        detail: `${slot}, ${rx.mealInstruction}`,
        taken,
        takenAt: taken ? rx.doseStatuses?.[slot]?.takenAt ?? rx.takenSlots?.[slot] : undefined,
      };
    })
  );

  const legacyItems: UnifiedDoseItem[] = medications.map((m) => ({
    kind: 'legacy' as const,
    id: m.id,
    name: m.name,
    dosage: m.dosage,
    scheduleTime: m.scheduleTime,
    sortMinutes: parseTimeToMinutes(m.scheduleTime),
    detail: m.instructions,
    taken: m.status === 'taken',
    takenAt: m.takenAt,
  }));

  return [...syncedItems, ...legacyItems].sort(
    (a, b) => a.sortMinutes - b.sortMinutes
  );
}

export function buildScheduleSummary(
  medications: Medication[],
  syncedPrescriptions: SyncedPrescription[],
  lang: Language = 'en',
  patientName?: string
): string {
  const allDoses = getChronologicalDoses(medications, syncedPrescriptions);
  const firstName =
    patientName && patientName !== 'New Patient' ? patientName.split(' ')[0] : '';
  const greeting = firstName ? `Hello ${firstName}. ` : '';

  if (allDoses.length === 0) {
    return `${greeting}No medications scheduled for today.`;
  }

  const pending = allDoses.filter((d) => !d.taken);
  if (pending.length === 0) {
    if (lang === 'hi') {
      return 'आपने आज की सभी निर्धारित दवाइयाँ ले ली हैं। बहुत बढ़िया!';
    }
    if (lang === 'mr') {
      return 'तुम्ही आजची सर्व नियोजित औषधे घेतली आहेत. खूप छान!';
    }
    return `${greeting}All ${allDoses.length} medications for today have already been taken. Great job!`;
  }

  const list = pending
    .map((d) => `${d.name}, ${d.dosage} at ${d.scheduleTime}`)
    .join('; ');

  if (lang === 'hi') {
    return `आज आपकी ${pending.length} दवाइयाँ बाकी हैं (कुल ${allDoses.length} में से): ${list}.`;
  }
  if (lang === 'mr') {
    return `आज तुमची ${pending.length} औषधे बाकी आहेत (एकूण ${allDoses.length} पैकी): ${list}.`;
  }

  return `${greeting}You have ${pending.length} of ${allDoses.length} doses remaining today: ${list}.`;
}

export interface VoiceCommandResult {
  reply: string;
  actionTaken?: 'marked_taken' | 'schedule_read' | 'missed_prompt' | 'unknown';
  medicationId?: string;
}

export function processVoiceCommand(
  transcript: string,
  medications: Medication[],
  markDoseTaken: (id: string, actor?: 'Patient' | 'Voice Assistant') => void,
  lang: Language = 'en',
  syncedPrescriptions: SyncedPrescription[] = [],
  markSyncedDoseTaken?: (
    prescriptionId: string,
    slot: SyncTimeSlot,
    actor?: 'Patient' | 'Voice Assistant'
  ) => void,
  patientName?: string
): VoiceCommandResult {
  const text = transcript.toLowerCase().trim();
  const allDoses = getChronologicalDoses(medications, syncedPrescriptions);

  // Schedule query intent (EN / HI / MR)
  if (
    text.includes('schedule') ||
    text.includes('what') ||
    text.includes('medications') ||
    text.includes('pills') ||
    text.includes('today') ||
    text.includes('remaining') ||
    text.includes('शेड्यूल') ||
    text.includes('दवा') ||
    text.includes('कब') ||
    text.includes('आज') ||
    text.includes('वेळापत्रक') ||
    text.includes('औषध') ||
    text.includes('कधी')
  ) {
    return {
      reply: buildScheduleSummary(medications, syncedPrescriptions, lang, patientName),
      actionTaken: 'schedule_read',
    };
  }

  // Confirming a medication (EN / HI / MR)
  if (
    text.includes('took') ||
    text.includes('taken') ||
    text.includes('confirm') ||
    text.includes('had my') ||
    text.includes('finished') ||
    text.includes('mark') ||
    text.includes('ले ली') ||
    text.includes('लिया') ||
    text.includes('खा ली') ||
    text.includes('घेतले') ||
    text.includes('घेतली') ||
    text.includes('झाले')
  ) {
    const matchingDoses = allDoses.filter((dose) => {
      const full = dose.name.toLowerCase();
      const base = full.split(/[\s(]+/)[0];
      return text.includes(full) || (base.length >= 3 && text.includes(base));
    });

    if (matchingDoses.length > 0) {
      const target = matchingDoses.find((d) => !d.taken) ?? matchingDoses[0];

      if (target.taken) {
        return {
          reply: `${target.name} (${target.scheduleTime}) was already marked as taken${
            target.takenAt ? ` at ${target.takenAt}` : ''
          }.`,
          actionTaken: 'marked_taken',
          medicationId: target.id,
        };
      }

      if (target.kind === 'synced' && target.slot && markSyncedDoseTaken) {
        markSyncedDoseTaken(target.id, target.slot, 'Voice Assistant');
      } else if (target.kind === 'legacy') {
        markDoseTaken(target.id, 'Voice Assistant');
      }

      const slotInfo = target.slot ? ` (${target.slot}, ${target.scheduleTime})` : '';
      const reply =
        lang === 'hi'
          ? `ठीक है। मैंने ${target.name} (${target.dosage}) को लिया हुआ चिह्नित कर दिया है।`
          : lang === 'mr'
            ? `ठीक आहे. मी ${target.name} (${target.dosage}) घेतले म्हणून नोंदवले आहे.`
            : `Got it. I have marked ${target.name} (${target.dosage})${slotInfo} as taken.`;

      return {
        reply,
        actionTaken: 'marked_taken',
        medicationId: target.id,
      };
    }

    // "I took my next dose" -> next untaken dose in chronological order
    if (text.includes('next') || text.includes('dose') || text.includes('pill')) {
      if (allDoses.length === 0) {
        return {
          reply: 'No medications scheduled for today.',
          actionTaken: 'unknown',
        };
      }

      const nextPending = allDoses.find((d) => !d.taken);
      if (!nextPending) {
        return {
          reply: 'All medications for today are already taken. Great job!',
          actionTaken: 'schedule_read',
        };
      }

      if (nextPending.kind === 'synced' && nextPending.slot && markSyncedDoseTaken) {
        markSyncedDoseTaken(nextPending.id, nextPending.slot, 'Voice Assistant');
      } else if (nextPending.kind === 'legacy') {
        markDoseTaken(nextPending.id, 'Voice Assistant');
      }

      const slotInfo = nextPending.slot
        ? ` (${nextPending.slot}, ${nextPending.scheduleTime})`
        : ` (${nextPending.scheduleTime})`;

      return {
        reply: `Got it. I have marked your next dose, ${nextPending.name} (${nextPending.dosage})${slotInfo}, as taken.`,
        actionTaken: 'marked_taken',
        medicationId: nextPending.id,
      };
    }

    return {
      reply:
        'Which medication did you take? Try saying "I took my next dose" or name a medication from your schedule.',
      actionTaken: 'unknown',
    };
  }

  // Missed dose intent
  if (text.includes('missed') || text.includes('forgot') || text.includes('skipped')) {
    return {
      reply:
        'If you missed a dose, please press the red "I Missed a Dose" button on your screen so your caretaker is notified right away.',
      actionTaken: 'missed_prompt',
    };
  }

  return {
    reply:
      'I can help confirm a medication or read your schedule. Try "What is my schedule?" or "I took my next dose."',
    actionTaken: 'unknown',
  };
}
