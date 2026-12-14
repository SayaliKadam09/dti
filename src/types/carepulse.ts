export type DoseStatus = 'pending' | 'taken' | 'missed';

export type MedicationColor = 'blue' | 'amber' | 'emerald' | 'purple' | 'rose';

export type TimeSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Bedtime';

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  instructions: string;
  scheduleTime: string; // e.g., "08:00 AM"
  timeSlots: TimeSlot[];
  repeat?: string;
  color: MedicationColor;
  shape: 'round' | 'oval' | 'capsule';
  status: DoseStatus;
  takenAt?: string;
  missedAt?: string;
  prescribedBy: string;
  refillsRemaining: number;
  imageUrl?: string;
}

export interface AdherenceLog {
  id: string;
  medicationId: string;
  medicationName: string;
  dosage: string;
  action: 'taken' | 'missed' | 'prescribed' | 'updated';
  timestamp: string;
  note?: string;
  actor: 'Patient' | 'Voice Assistant' | 'Caretaker';
}

export interface CaretakerAlert {
  id: string;
  type: 'missed_dose' | 'emergency_missed' | 'low_refill';
  medicationId?: string;
  medicationName?: string;
  message: string;
  timestamp: string;
  acknowledged: boolean;
}

export interface PatientProfile {
  name: string;
  age: number;
  gender?: string;
  doctorName?: string;
  prescriptionDate?: string;
  conditions: string[];
  caretakerName: string;
  caretakerPhone: string;
}

export interface StagedPatientDetails {
  name: string;
  age: string;
  gender: string;
  doctorName: string;
  prescriptionDate: string;
}

export type SyncTimeSlot = 'Morning' | 'Afternoon' | 'Night';

export type MealInstruction = 'Before Food' | 'After Food' | 'Anytime';

export interface StagedPrescriptionItem {
  id: string;
  name: string;
  dosage: string;
  timeSlots: SyncTimeSlot[];
  slotTimes: Record<SyncTimeSlot, string>;
  mealInstruction: MealInstruction;
  confidence?: number;
  source: 'ocr' | 'sample' | 'manual' | 'fallback';
}

export interface SyncedDoseStatus {
  date: string; // YYYY-MM-DD
  taken: boolean;
  takenAt?: string;
}

export interface SyncedPrescription {
  id: string;
  name: string;
  dosage: string;
  timeSlots: SyncTimeSlot[];
  slotTimes: Record<SyncTimeSlot, string>;
  mealInstruction: MealInstruction;
  scheduledDate: string; // YYYY-MM-DD
  doseStatuses: Partial<Record<SyncTimeSlot, SyncedDoseStatus>>;
  takenSlots: Partial<Record<SyncTimeSlot, string>>;
  syncedAt: string;
}
