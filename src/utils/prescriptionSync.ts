import type {
  MealInstruction,
  StagedPatientDetails,
  StagedPrescriptionItem,
  SyncedDoseStatus,
  SyncedPrescription,
  SyncTimeSlot,
} from '../types/carepulse';

export const PRESCRIPTIONS_STORAGE_KEY = 'medAlert_prescriptions';
export const PATIENT_DETAILS_STORAGE_KEY = 'medAlert_patientDetails';
export const MED_ALERT_SYNC_EVENT = 'medAlertSync';

export const SYNC_TIME_SLOTS: SyncTimeSlot[] = ['Morning', 'Afternoon', 'Night'];

export const DEFAULT_SLOT_TIMES: Record<SyncTimeSlot, string> = {
  Morning: '08:00 AM',
  Afternoon: '02:00 PM',
  Night: '09:00 PM',
};

export const MEAL_INSTRUCTIONS: MealInstruction[] = [
  'Before Food',
  'After Food',
  'Anytime',
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultSlotTimes(): Record<SyncTimeSlot, string> {
  return { ...DEFAULT_SLOT_TIMES };
}

export function createEmptyPatientDetails(): StagedPatientDetails {
  return {
    name: '',
    age: '',
    gender: '',
    doctorName: '',
    prescriptionDate: '',
  };
}

export function isSyncedSlotTakenToday(rx: SyncedPrescription, slot: SyncTimeSlot): boolean {
  const today = getTodayDateKey();
  const slotState = rx.doseStatuses?.[slot];
  if (slotState) {
    return slotState.date === today && slotState.taken === true;
  }
  return false;
}

export function getSyncedSlotTakenAt(
  rx: SyncedPrescription,
  slot: SyncTimeSlot
): string | undefined {
  if (!isSyncedSlotTakenToday(rx, slot)) return undefined;
  return rx.doseStatuses?.[slot]?.takenAt ?? rx.takenSlots?.[slot];
}

function normalizeSyncedItem(raw: Partial<SyncedPrescription>): SyncedPrescription | null {
  if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return null;

  const today = getTodayDateKey();
  const slots: SyncTimeSlot[] =
    Array.isArray(raw.timeSlots) && raw.timeSlots.length > 0
      ? raw.timeSlots.filter(
          (s): s is SyncTimeSlot => s === 'Morning' || s === 'Afternoon' || s === 'Night'
        )
      : ['Morning'];

  const normalizedSlots: SyncTimeSlot[] = slots.length > 0 ? slots : ['Morning'];
  const scheduledDate = typeof raw.scheduledDate === 'string' && raw.scheduledDate
    ? raw.scheduledDate
    : today;

  const doseStatuses: Partial<Record<SyncTimeSlot, SyncedDoseStatus>> = {};
  const takenSlots: Partial<Record<SyncTimeSlot, string>> = {};

  for (const slot of normalizedSlots) {
    const existingStatus = raw.doseStatuses?.[slot];
    if (existingStatus && existingStatus.date === today && existingStatus.taken === true) {
      doseStatuses[slot] = {
        date: today,
        taken: true,
        takenAt: existingStatus.takenAt,
      };
      if (existingStatus.takenAt) {
        takenSlots[slot] = existingStatus.takenAt;
      }
    } else {
      doseStatuses[slot] = {
        date: today,
        taken: false,
      };
    }
  }

  return {
    id: raw.id || `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: raw.name.trim(),
    dosage: (raw.dosage || '1 Tablet').trim(),
    timeSlots: normalizedSlots,
    slotTimes: {
      ...DEFAULT_SLOT_TIMES,
      ...(raw.slotTimes ?? {}),
    },
    mealInstruction:
      raw.mealInstruction === 'Before Food' ||
      raw.mealInstruction === 'After Food' ||
      raw.mealInstruction === 'Anytime'
        ? raw.mealInstruction
        : 'Anytime',
    scheduledDate,
    doseStatuses,
    takenSlots,
    syncedAt: raw.syncedAt || new Date().toISOString(),
  };
}

export function loadSyncedPrescriptions(): SyncedPrescription[] {
  try {
    const raw = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeSyncedItem(item))
      .filter((item): item is SyncedPrescription => item !== null);
  } catch {
    return [];
  }
}

export function loadSyncedPatientDetails(): StagedPatientDetails | null {
  try {
    const raw = localStorage.getItem(PATIENT_DETAILS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StagedPatientDetails>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      age: typeof parsed.age === 'string' || typeof parsed.age === 'number' ? String(parsed.age) : '',
      gender: typeof parsed.gender === 'string' ? parsed.gender : '',
      doctorName: typeof parsed.doctorName === 'string' ? parsed.doctorName : '',
      prescriptionDate: typeof parsed.prescriptionDate === 'string' ? parsed.prescriptionDate : '',
    };
  } catch {
    return null;
  }
}

function dispatchStorageAndSyncEvent(
  key: string,
  oldValue: string | null,
  newValue: string,
  detail: Record<string, unknown>
): void {
  try {
    window.dispatchEvent(
      new StorageEvent('storage', {
        key,
        oldValue,
        newValue,
        storageArea: localStorage,
        url: window.location.href,
      })
    );
  } catch {
    window.dispatchEvent(new Event('storage'));
  }

  window.dispatchEvent(
    new CustomEvent(MED_ALERT_SYNC_EVENT, {
      detail: { ...detail, timestamp: Date.now() },
    })
  );
}

export function saveSyncedPrescriptions(items: SyncedPrescription[]): void {
  let oldValue: string | null = null;
  try {
    oldValue = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
  } catch {
    // ignore
  }
  const newValue = JSON.stringify(items);
  try {
    localStorage.setItem(PRESCRIPTIONS_STORAGE_KEY, newValue);
  } catch {
    // ignore storage quota errors
  }
  dispatchStorageAndSyncEvent(PRESCRIPTIONS_STORAGE_KEY, oldValue, newValue, {
    prescriptions: items,
  });
}

export function saveSyncedPatientDetails(details: StagedPatientDetails): void {
  let oldValue: string | null = null;
  try {
    oldValue = localStorage.getItem(PATIENT_DETAILS_STORAGE_KEY);
  } catch {
    // ignore
  }
  const cleaned: StagedPatientDetails = {
    name: details.name.trim(),
    age: details.age.trim(),
    gender: details.gender.trim(),
    doctorName: details.doctorName.trim(),
    prescriptionDate: details.prescriptionDate.trim(),
  };
  const newValue = JSON.stringify(cleaned);
  try {
    localStorage.setItem(PATIENT_DETAILS_STORAGE_KEY, newValue);
  } catch {
    // ignore storage quota errors
  }
  dispatchStorageAndSyncEvent(PATIENT_DETAILS_STORAGE_KEY, oldValue, newValue, {
    patientDetails: cleaned,
  });
}

export function stagedToSyncedPrescriptions(
  staged: StagedPrescriptionItem[]
): SyncedPrescription[] {
  const today = getTodayDateKey();
  const nowIso = new Date().toISOString();

  return staged
    .filter((item) => item.name.trim().length > 0)
    .map((item) => {
      const validSlots: SyncTimeSlot[] =
        item.timeSlots.length > 0 ? item.timeSlots : ['Morning'];

      const doseStatuses: Partial<Record<SyncTimeSlot, SyncedDoseStatus>> = {};
      for (const slot of validSlots) {
        doseStatuses[slot] = {
          date: today,
          taken: false,
        };
      }

      return {
        id: item.id,
        name: item.name.trim(),
        dosage: item.dosage.trim() || '1 Tablet',
        timeSlots: validSlots,
        slotTimes: { ...DEFAULT_SLOT_TIMES, ...item.slotTimes },
        mealInstruction: item.mealInstruction,
        scheduledDate: today,
        doseStatuses,
        takenSlots: {},
        syncedAt: nowIso,
      };
    });
}
