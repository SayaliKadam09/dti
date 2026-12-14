import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  AdherenceLog,
  CaretakerAlert,
  Medication,
  PatientProfile,
  StagedPatientDetails,
  SyncedPrescription,
  SyncTimeSlot,
} from '../types/carepulse';
import { TRANSLATIONS, type Language, type Translations } from '../i18n/translations';
import {
  INITIAL_ALERTS,
  INITIAL_LOGS,
  INITIAL_MEDICATIONS,
  INITIAL_PATIENT,
} from '../data/initialData';
import {
  createEmptyPatientDetails,
  getTodayDateKey,
  isSyncedSlotTakenToday,
  loadSyncedPatientDetails,
  loadSyncedPrescriptions,
  MED_ALERT_SYNC_EVENT,
  PATIENT_DETAILS_STORAGE_KEY,
  PRESCRIPTIONS_STORAGE_KEY,
  saveSyncedPatientDetails,
  saveSyncedPrescriptions,
} from '../utils/prescriptionSync';

interface CarePulseContextValue {
  patient: PatientProfile;
  medications: Medication[];
  syncedPrescriptions: SyncedPrescription[];
  logs: AdherenceLog[];
  alerts: CaretakerAlert[];
  markDoseTaken: (id: string, actor?: 'Patient' | 'Voice Assistant') => void;
  toggleSyncedDoseTaken: (prescriptionId: string, slot: SyncTimeSlot) => void;
  markSyncedDoseTaken: (
    prescriptionId: string,
    slot: SyncTimeSlot,
    actor?: 'Patient' | 'Voice Assistant'
  ) => void;
  recordPrescriptionSyncLog: (
    synced: SyncedPrescription[],
    patientDetails?: StagedPatientDetails
  ) => void;
  reportMissedDose: (id?: string, note?: string, isEmergency?: boolean) => void;
  addMedication: (med: Omit<Medication, 'id' | 'status'>) => void;
  updateMedication: (id: string, updates: Partial<Medication>) => void;
  deleteMedication: (id: string) => void;
  acknowledgeAlert: (id: string) => void;
  updatePatientProfile: (profile: PatientProfile) => void;
  clearAllPatientData: () => void;
  resetDemoData: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
}

const CarePulseContext = createContext<CarePulseContextValue | undefined>(undefined);

const STORAGE_KEY = 'carepulse_state_v1';

interface PersistedState {
  patient: PatientProfile;
  medications: Medication[];
  logs: AdherenceLog[];
  alerts: CaretakerAlert[];
}

function formatNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const CarePulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const loadState = (): PersistedState => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        const normalizedMeds = (parsed.medications ?? INITIAL_MEDICATIONS).map((m) => {
          const legacy = m as Medication & { timeSlot?: Medication['timeSlots'][number] };
          return {
            ...m,
            timeSlots: Array.isArray(m.timeSlots)
              ? m.timeSlots
              : legacy.timeSlot
                ? [legacy.timeSlot]
                : (['Morning'] as Medication['timeSlots']),
          };
        });
        return {
          patient: parsed.patient ?? INITIAL_PATIENT,
          medications: normalizedMeds,
          logs: parsed.logs ?? INITIAL_LOGS,
          alerts: parsed.alerts ?? INITIAL_ALERTS,
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      patient: INITIAL_PATIENT,
      medications: INITIAL_MEDICATIONS,
      logs: INITIAL_LOGS,
      alerts: INITIAL_ALERTS,
    };
  };

  const [state, setState] = useState<PersistedState>(loadState);
  const [syncedPrescriptions, setSyncedPrescriptions] = useState<SyncedPrescription[]>(
    loadSyncedPrescriptions
  );
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('medalert_lang');
      return saved === 'hi' || saved === 'mr' ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('medalert_lang', lang);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  // Sync across tabs if user opens Patient & Caretaker in separate windows
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as PersistedState);
        } catch {
          // ignore
        }
      }
      if (e.key === PRESCRIPTIONS_STORAGE_KEY) {
        setSyncedPrescriptions(loadSyncedPrescriptions());
      }
      if (e.key === PATIENT_DETAILS_STORAGE_KEY) {
        const syncedDetails = loadSyncedPatientDetails();
        if (syncedDetails) {
          setState((prev) => ({
            ...prev,
            patient: {
              ...prev.patient,
              name: syncedDetails.name || prev.patient.name,
              age: syncedDetails.age ? Number(syncedDetails.age) || prev.patient.age : prev.patient.age,
              gender: syncedDetails.gender || prev.patient.gender,
              doctorName: syncedDetails.doctorName || prev.patient.doctorName,
              prescriptionDate: syncedDetails.prescriptionDate || prev.patient.prescriptionDate,
            },
          }));
        }
      }
    };
    const onMedAlertSync = () => {
      setSyncedPrescriptions(loadSyncedPrescriptions());
      const syncedDetails = loadSyncedPatientDetails();
      if (syncedDetails) {
        setState((prev) => ({
          ...prev,
          patient: {
            ...prev.patient,
            name: syncedDetails.name || prev.patient.name,
            age: syncedDetails.age ? Number(syncedDetails.age) || prev.patient.age : prev.patient.age,
            gender: syncedDetails.gender || prev.patient.gender,
            doctorName: syncedDetails.doctorName || prev.patient.doctorName,
            prescriptionDate: syncedDetails.prescriptionDate || prev.patient.prescriptionDate,
          },
        }));
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(MED_ALERT_SYNC_EVENT, onMedAlertSync);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(MED_ALERT_SYNC_EVENT, onMedAlertSync);
    };
  }, []);

  const markDoseTaken = useCallback((id: string, actor: 'Patient' | 'Voice Assistant' = 'Patient') => {
    const time = formatNow();
    setState((prev) => {
      const med = prev.medications.find((m) => m.id === id);
      if (!med) return prev;

      const updatedMeds = prev.medications.map((m) =>
        m.id === id ? { ...m, status: 'taken' as const, takenAt: time, missedAt: undefined } : m
      );

      const newLog: AdherenceLog = {
        id: `log-${Date.now()}`,
        medicationId: med.id,
        medicationName: med.name,
        dosage: med.dosage,
        action: 'taken',
        timestamp: `Today, ${time}`,
        note: `Confirmed via ${actor}`,
        actor,
      };

      return {
        ...prev,
        medications: updatedMeds,
        logs: [newLog, ...prev.logs],
      };
    });
  }, []);

  const reportMissedDose = useCallback(
    (id?: string, note?: string, isEmergency = false) => {
      const time = formatNow();
      setState((prev) => {
        const targetMed = id ? prev.medications.find((m) => m.id === id) : undefined;

        const updatedMeds = id
          ? prev.medications.map((m) =>
              m.id === id ? { ...m, status: 'missed' as const, missedAt: time } : m
            )
          : prev.medications;

        const newLog: AdherenceLog = {
          id: `log-${Date.now()}`,
          medicationId: targetMed?.id ?? 'general',
          medicationName: targetMed?.name ?? 'General Dose Report',
          dosage: targetMed?.dosage ?? '—',
          action: 'missed',
          timestamp: `Today, ${time}`,
          note: note || (isEmergency ? 'Patient pressed "I Missed a Dose" button' : 'Marked as missed'),
          actor: 'Patient',
        };

        const newAlert: CaretakerAlert = {
          id: `alert-${Date.now()}`,
          type: isEmergency ? 'emergency_missed' : 'missed_dose',
          medicationId: targetMed?.id,
          medicationName: targetMed?.name,
          message: targetMed
            ? `${prev.patient.name} reported a missed dose of ${targetMed.name} (${targetMed.dosage}) at ${time}.${note ? ` Note: ${note}` : ''}`
            : `${prev.patient.name} pressed "I Missed a Dose" at ${time}. Please check in immediately.`,
          timestamp: `Today, ${time}`,
          acknowledged: false,
        };

        return {
          ...prev,
          medications: updatedMeds,
          logs: [newLog, ...prev.logs],
          alerts: [newAlert, ...prev.alerts],
        };
      });
    },
    [state.patient.name]
  );

  const addMedication = useCallback((med: Omit<Medication, 'id' | 'status'>) => {
    const time = formatNow();
    const newId = `med-${Date.now()}`;
    setState((prev) => {
      const newMed: Medication = {
        ...med,
        id: newId,
        status: 'pending',
      };
      const newLog: AdherenceLog = {
        id: `log-${Date.now()}`,
        medicationId: newId,
        medicationName: med.name,
        dosage: med.dosage,
        action: 'prescribed',
        timestamp: `Today, ${time}`,
        note: `Added by Caretaker (${med.scheduleTime})`,
        actor: 'Caretaker',
      };
      return {
        ...prev,
        medications: [...prev.medications, newMed],
        logs: [newLog, ...prev.logs],
      };
    });
  }, []);

  const updateMedication = useCallback((id: string, updates: Partial<Medication>) => {
    const time = formatNow();
    setState((prev) => {
      const existing = prev.medications.find((m) => m.id === id);
      if (!existing) return prev;
      const updatedMeds = prev.medications.map((m) => (m.id === id ? { ...m, ...updates } : m));
      const newLog: AdherenceLog = {
        id: `log-${Date.now()}`,
        medicationId: id,
        medicationName: updates.name ?? existing.name,
        dosage: updates.dosage ?? existing.dosage,
        action: 'updated',
        timestamp: `Today, ${time}`,
        note: 'Prescription updated by Caretaker',
        actor: 'Caretaker',
      };
      return {
        ...prev,
        medications: updatedMeds,
        logs: [newLog, ...prev.logs],
      };
    });
  }, []);

  const deleteMedication = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      medications: prev.medications.filter((m) => m.id !== id),
    }));
  }, []);

  const acknowledgeAlert = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
    }));
  }, []);

  const updatePatientProfile = useCallback((profile: PatientProfile) => {
    saveSyncedPatientDetails({
      name: profile.name,
      age: profile.age ? String(profile.age) : '',
      gender: profile.gender ?? '',
      doctorName: profile.doctorName ?? '',
      prescriptionDate: profile.prescriptionDate ?? '',
    });
    setState((prev) => ({
      ...prev,
      patient: profile,
    }));
  }, []);

  const updateSyncedDoseState = useCallback(
    (
      prescriptionId: string,
      slot: SyncTimeSlot,
      shouldMarkTaken: boolean,
      actor: 'Patient' | 'Voice Assistant'
    ) => {
      const time = formatNow();
      const today = getTodayDateKey();
      const current = loadSyncedPrescriptions();
      const target = current.find((rx) => rx.id === prescriptionId);
      if (!target) return;

      const updated = current.map((rx) => {
        if (rx.id !== prescriptionId) return rx;
        const nextDoseStatuses = { ...(rx.doseStatuses ?? {}) };
        const nextTakenSlots = { ...(rx.takenSlots ?? {}) };
        if (shouldMarkTaken) {
          nextDoseStatuses[slot] = { date: today, taken: true, takenAt: time };
          nextTakenSlots[slot] = time;
        } else {
          nextDoseStatuses[slot] = { date: today, taken: false };
          delete nextTakenSlots[slot];
        }
        return {
          ...rx,
          scheduledDate: today,
          doseStatuses: nextDoseStatuses,
          takenSlots: nextTakenSlots,
        };
      });

      setSyncedPrescriptions(updated);
      saveSyncedPrescriptions(updated);

      if (shouldMarkTaken) {
        const newLog: AdherenceLog = {
          id: `log-${Date.now()}`,
          medicationId: target.id,
          medicationName: target.name,
          dosage: target.dosage,
          action: 'taken',
          timestamp: `Today, ${time}`,
          note: `Confirmed via ${actor} (${slot} dose)`,
          actor,
        };
        setState((prev) => ({
          ...prev,
          logs: [newLog, ...prev.logs],
        }));
      }
    },
    []
  );

  const toggleSyncedDoseTaken = useCallback(
    (prescriptionId: string, slot: SyncTimeSlot) => {
      const current = loadSyncedPrescriptions();
      const target = current.find((rx) => rx.id === prescriptionId);
      if (!target) return;
      const alreadyTaken = isSyncedSlotTakenToday(target, slot);
      updateSyncedDoseState(prescriptionId, slot, !alreadyTaken, 'Patient');
    },
    [updateSyncedDoseState]
  );

  const markSyncedDoseTaken = useCallback(
    (
      prescriptionId: string,
      slot: SyncTimeSlot,
      actor: 'Patient' | 'Voice Assistant' = 'Voice Assistant'
    ) => {
      const current = loadSyncedPrescriptions();
      const target = current.find((rx) => rx.id === prescriptionId);
      if (!target || isSyncedSlotTakenToday(target, slot)) return;
      updateSyncedDoseState(prescriptionId, slot, true, actor);
    },
    [updateSyncedDoseState]
  );

  const recordPrescriptionSyncLog = useCallback(
    (synced: SyncedPrescription[], patientDetails?: StagedPatientDetails) => {
      setSyncedPrescriptions(synced);
      const time = formatNow();
      const newLogs: AdherenceLog[] = synced.map((rx, idx) => ({
        id: `log-${Date.now()}-${idx}`,
        medicationId: rx.id,
        medicationName: rx.name,
        dosage: rx.dosage,
        action: 'prescribed',
        timestamp: `Today, ${time}`,
        note: `Synced via Prescription Scanner (${rx.timeSlots.join(', ')} • ${rx.mealInstruction})`,
        actor: 'Caretaker',
      }));

      setState((prev) => {
        const nextPatient = patientDetails
          ? {
              ...prev.patient,
              name: patientDetails.name.trim() || prev.patient.name,
              age: patientDetails.age.trim()
                ? Number(patientDetails.age.trim()) || prev.patient.age
                : prev.patient.age,
              gender: patientDetails.gender.trim() || prev.patient.gender,
              doctorName: patientDetails.doctorName.trim() || prev.patient.doctorName,
              prescriptionDate:
                patientDetails.prescriptionDate.trim() || prev.patient.prescriptionDate,
            }
          : prev.patient;

        return {
          ...prev,
          patient: nextPatient,
          logs: [...newLogs, ...prev.logs],
        };
      });
    },
    []
  );

  const clearAllPatientData = useCallback(() => {
    saveSyncedPrescriptions([]);
    saveSyncedPatientDetails(createEmptyPatientDetails());
    setSyncedPrescriptions([]);
    setState({
      patient: {
        name: 'New Patient',
        age: 0,
        conditions: [],
        caretakerName: '',
        caretakerPhone: '',
      },
      medications: [],
      logs: [],
      alerts: [],
    });
  }, []);

  const resetDemoData = useCallback(() => {
    setState({
      patient: INITIAL_PATIENT,
      medications: INITIAL_MEDICATIONS,
      logs: INITIAL_LOGS,
      alerts: INITIAL_ALERTS,
    });
  }, []);

  return (
    <CarePulseContext.Provider
      value={{
        patient: state.patient,
        medications: state.medications,
        syncedPrescriptions,
        logs: state.logs,
        alerts: state.alerts,
        markDoseTaken,
        toggleSyncedDoseTaken,
        markSyncedDoseTaken,
        recordPrescriptionSyncLog,
        reportMissedDose,
        addMedication,
        updateMedication,
        deleteMedication,
        acknowledgeAlert,
        updatePatientProfile,
        clearAllPatientData,
        resetDemoData,
        language,
        setLanguage,
        t: TRANSLATIONS[language],
      }}
    >
      {children}
    </CarePulseContext.Provider>
  );
};

export function useCarePulse(): CarePulseContextValue {
  const ctx = useContext(CarePulseContext);
  if (!ctx) throw new Error('useCarePulse must be used within CarePulseProvider');
  return ctx;
}
