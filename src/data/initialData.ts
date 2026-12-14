import type { AdherenceLog, CaretakerAlert, Medication, PatientProfile } from '../types/carepulse';

export const INITIAL_PATIENT: PatientProfile = {
  name: 'Arthur Pendelton',
  age: 76,
  conditions: ['Hypertension', 'Type 2 Diabetes', 'Atrial Fibrillation'],
  caretakerName: 'Elena Vance (Daughter)',
  caretakerPhone: '(555) 234-8910',
};

export const INITIAL_MEDICATIONS: Medication[] = [
  {
    id: 'med-1',
    name: 'Lisinopril',
    dosage: '10 mg (1 Tablet)',
    instructions: 'Take 1 tablet by mouth every morning with a full glass of water.',
    scheduleTime: '08:00 AM',
    timeSlots: ['Morning'],
    repeat: 'Daily',
    color: 'blue',
    shape: 'round',
    status: 'taken',
    takenAt: '08:05 AM',
    prescribedBy: 'Dr. Sarah Chen',
    refillsRemaining: 3,
    imageUrl: '/images/lisinopril.jpg',
  },
  {
    id: 'med-2',
    name: 'Metformin',
    dosage: '500 mg (1 Tablet)',
    instructions: 'Take 1 tablet with breakfast to prevent stomach upset.',
    scheduleTime: '08:30 AM',
    timeSlots: ['Morning'],
    repeat: 'Daily',
    color: 'emerald',
    shape: 'oval',
    status: 'pending',
    prescribedBy: 'Dr. Sarah Chen',
    refillsRemaining: 2,
    imageUrl: '/images/metformin.jpg',
  },
  {
    id: 'med-3',
    name: 'Eliquis (Apixaban)',
    dosage: '5 mg (1 Tablet)',
    instructions: 'Take 1 tablet in the afternoon. Do not skip doses.',
    scheduleTime: '02:00 PM',
    timeSlots: ['Afternoon'],
    repeat: 'Daily',
    color: 'amber',
    shape: 'oval',
    status: 'pending',
    prescribedBy: 'Dr. Marcus Vance',
    refillsRemaining: 1,
    imageUrl: '/images/eliquis.jpg',
  },
  {
    id: 'med-4',
    name: 'Atorvastatin',
    dosage: '20 mg (1 Tablet)',
    instructions: 'Take 1 tablet at bedtime for cholesterol management.',
    scheduleTime: '09:00 PM',
    timeSlots: ['Bedtime'],
    repeat: 'Daily',
    color: 'purple',
    shape: 'capsule',
    status: 'pending',
    prescribedBy: 'Dr. Sarah Chen',
    refillsRemaining: 4,
    imageUrl:
      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='18' fill='%23f5f3ff'/><rect x='20' y='34' width='60' height='32' rx='16' fill='%237c3aed'/><rect x='50' y='34' width='30' height='32' rx='16' fill='%23c4b5fd'/></svg>",
  },
];

export const INITIAL_LOGS: AdherenceLog[] = [
  {
    id: 'log-1',
    medicationId: 'med-1',
    medicationName: 'Lisinopril',
    dosage: '10 mg (1 Tablet)',
    action: 'taken',
    timestamp: 'Today, 08:05 AM',
    note: 'Confirmed via Patient Dashboard',
    actor: 'Patient',
  },
];

export const INITIAL_ALERTS: CaretakerAlert[] = [
  {
    id: 'alert-1',
    type: 'low_refill',
    medicationId: 'med-3',
    medicationName: 'Eliquis (Apixaban)',
    message: 'Eliquis (Apixaban) has only 1 refill remaining. Contact pharmacy soon.',
    timestamp: 'Today, 07:30 AM',
    acknowledged: false,
  },
];
