import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Pill,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  MealInstruction,
  StagedPatientDetails,
  StagedPrescriptionItem,
  SyncedPrescription,
  SyncTimeSlot,
} from '../types/carepulse';
import {
  createEmptyPrescriptionRow,
  createSamplePrescriptionFile,
  getSampleDemoItems,
  getSampleDemoPatientDetails,
  scanPrescriptionImage,
} from '../utils/prescriptionScanner';
import {
  createEmptyPatientDetails,
  loadSyncedPatientDetails,
  loadSyncedPrescriptions,
  MEAL_INSTRUCTIONS,
  saveSyncedPatientDetails,
  saveSyncedPrescriptions,
  stagedToSyncedPrescriptions,
  SYNC_TIME_SLOTS,
} from '../utils/prescriptionSync';

interface PrescriptionScannerProps {
  onSynced?: (synced: SyncedPrescription[], patientDetails: StagedPatientDetails) => void;
}

export const PrescriptionScanner: React.FC<PrescriptionScannerProps> = ({ onSynced }) => {
  const [stagedPatient, setStagedPatient] = useState<StagedPatientDetails>(
    () => loadSyncedPatientDetails() ?? createEmptyPatientDetails()
  );
  const [stagedItems, setStagedItems] = useState<StagedPrescriptionItem[]>(() => {
    const existing = loadSyncedPrescriptions();
    return existing.map((item) => ({
      id: item.id,
      name: item.name,
      dosage: item.dosage,
      timeSlots: item.timeSlots,
      slotTimes: item.slotTimes,
      mealInstruction: item.mealInstruction,
      source: 'manual' as const,
    }));
  });

  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [scanSuccessMsg, setScanSuccessMsg] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const processFile = async (file: File, options?: { isSample?: boolean }) => {
    if (!file.type.startsWith('image/')) {
      setValidationError('Please upload a valid image file (JPG, PNG, or WEBP).');
      return;
    }

    setValidationError(null);
    setFallbackNotice(null);
    setScanSuccessMsg(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);

    setIsScanning(true);
    try {
      const result = await scanPrescriptionImage(file, options);
      setStagedItems(result.items);
      if (options?.isSample) {
        const sampleDefaults = getSampleDemoPatientDetails();
        setStagedPatient({
          name: result.patientDetails.name || sampleDefaults.name,
          age: result.patientDetails.age || sampleDefaults.age,
          gender: result.patientDetails.gender || sampleDefaults.gender,
          doctorName: result.patientDetails.doctorName || sampleDefaults.doctorName,
          prescriptionDate:
            result.patientDetails.prescriptionDate || sampleDefaults.prescriptionDate,
        });
      } else {
        setStagedPatient(result.patientDetails);
      }

      if (result.tier === 'fallback') {
        setFallbackNotice(
          result.notice ??
            'Could not auto-read handwriting clearly — verify or add medicines below'
        );
      } else {
        setScanSuccessMsg(
          `Extracted ${result.items.length} medicine${result.items.length === 1 ? '' : 's'} (OCR confidence ${Math.round(result.confidence)}%). Please verify before syncing.`
        );
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleTrySamplePrescription = async () => {
    setValidationError(null);
    try {
      const sampleFile = await createSamplePrescriptionFile();
      await processFile(sampleFile, { isSample: true });
    } catch {
      setFallbackNotice(
        'Could not auto-read handwriting clearly — verify or add medicines below'
      );
      setStagedPatient(getSampleDemoPatientDetails());
      setStagedItems(getSampleDemoItems());
    }
  };

  const handleLoadDemoData = () => {
    setValidationError(null);
    setFallbackNotice(null);
    setScanSuccessMsg('Loaded sample prescription details and medicines. Review and edit below before syncing.');
    setStagedPatient(getSampleDemoPatientDetails());
    setStagedItems(getSampleDemoItems());
  };

  const handleAddRow = () => {
    setValidationError(null);
    setStagedItems((prev) => [...prev, createEmptyPrescriptionRow('manual')]);
  };

  const handleDeleteRow = (id: string) => {
    setStagedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateRow = (id: string, updates: Partial<StagedPrescriptionItem>) => {
    setValidationError(null);
    setStagedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const handleToggleSlot = (id: string, slot: SyncTimeSlot) => {
    setValidationError(null);
    setStagedItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const exists = item.timeSlots.includes(slot);
        const nextSlots = exists
          ? item.timeSlots.filter((s) => s !== slot)
          : [...item.timeSlots, slot];
        // Keep a consistent Morning -> Afternoon -> Night order
        const ordered = SYNC_TIME_SLOTS.filter((s) => nextSlots.includes(s));
        return {
          ...item,
          timeSlots: ordered.length > 0 ? ordered : [slot],
        };
      })
    );
  };

  const handleSlotTimeChange = (id: string, slot: SyncTimeSlot, value: string) => {
    setStagedItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              slotTimes: {
                ...item.slotTimes,
                [slot]: value,
              },
            }
          : item
      )
    );
  };

  const handleApproveAndSync = () => {
    const nonEmpty = stagedItems.filter((item) => item.name.trim().length > 0);
    if (nonEmpty.length === 0) {
      setValidationError('Add at least one medicine name before syncing to the patient.');
      return;
    }

    const synced = stagedToSyncedPrescriptions(nonEmpty);
    saveSyncedPatientDetails(stagedPatient);
    saveSyncedPrescriptions(synced);
    onSynced?.(synced, stagedPatient);
    setValidationError(null);
    showToast(
      `Synced ${synced.length} medicine${synced.length === 1 ? '' : 's'} and patient details to Patient Dashboard.`
    );
  };

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700/80 dark:bg-[#131b2e]"
      aria-label="Scan and Sync Prescription"
    >
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-sky-400">
            <FileText size={22} aria-hidden="true" />
          </div>
          <div>
            <h2 className="m-0 text-xl font-bold text-slate-900 dark:text-slate-100">
              Scan &amp; Sync Prescription
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Upload or capture a prescription photo to auto-extract medicines, verify schedules, and sync live to the patient.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleTrySamplePrescription()}
            disabled={isScanning}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileText size={15} aria-hidden="true" />
            <span>Try Sample Prescription</span>
          </button>
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Plus size={15} aria-hidden="true" />
            <span>+ Add Medicine Row</span>
          </button>
        </div>
      </div>

      {/* Upload & Camera Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-5 transition ${
          isDragging
            ? 'border-sky-500 bg-sky-50/70 dark:border-sky-400 dark:bg-sky-950/30'
            : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/40'
        }`}
      >
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-4">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Uploaded prescription preview"
                className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white text-slate-500 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                <Upload size={24} aria-hidden="true" />
              </div>
            )}

            <div>
              <p className="m-0 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {isScanning
                  ? 'Reading prescription with local OCR...'
                  : fileName
                    ? `Loaded: ${fileName}`
                    : 'Drag & drop a prescription image (JPG, PNG, WEBP)'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Runs 100% locally in your browser with automatic handwriting fallback.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60 dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              <Upload size={16} aria-hidden="true" />
              <span>Upload File</span>
            </button>

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={isScanning}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Camera size={16} aria-hidden="true" />
              <span>Use Camera</span>
            </button>
          </div>
        </div>
      </div>

      {/* Plan B Subtle Fallback Notice */}
      {fallbackNotice && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={18} className="shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{fallbackNotice}</span>
          </div>
          <button
            type="button"
            onClick={handleLoadDemoData}
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-slate-800 dark:text-amber-200 dark:hover:bg-slate-700"
          >
            Load Demo Data
          </button>
        </div>
      )}

      {/* Plan A OCR Success Notice */}
      {scanSuccessMsg && !fallbackNotice && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{scanSuccessMsg}</span>
        </div>
      )}

      {/* Validation Error */}
      {validationError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Staging Verification Table / List */}
      <div className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
            <Pill size={18} className="text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>Review &amp; Verify Prescription</span>
            {stagedItems.length > 0 && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {stagedItems.length} {stagedItems.length === 1 ? 'item' : 'items'}
              </span>
            )}
          </h3>
        </div>

        {/* Editable Patient Details Verification Section */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700/80 dark:bg-slate-900/40">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="m-0 text-sm font-bold text-slate-800 dark:text-slate-100">
              Patient Details
            </h4>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Syncs to Patient Details tab on approval
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="staged-patient-name"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Patient Name
              </label>
              <input
                id="staged-patient-name"
                type="text"
                value={stagedPatient.name}
                onChange={(e) =>
                  setStagedPatient((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g. Arthur Pendelton"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="staged-patient-age"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Age
              </label>
              <input
                id="staged-patient-age"
                type="text"
                inputMode="numeric"
                value={stagedPatient.age}
                onChange={(e) =>
                  setStagedPatient((prev) => ({
                    ...prev,
                    age: e.target.value.replace(/\D/g, ''),
                  }))
                }
                placeholder="e.g. 76"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="staged-patient-gender"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Gender
              </label>
              <select
                id="staged-patient-gender"
                value={stagedPatient.gender}
                onChange={(e) =>
                  setStagedPatient((prev) => ({ ...prev, gender: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">Not specified</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="staged-doctor-name"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Doctor / Clinic Name
              </label>
              <input
                id="staged-doctor-name"
                type="text"
                value={stagedPatient.doctorName}
                onChange={(e) =>
                  setStagedPatient((prev) => ({ ...prev, doctorName: e.target.value }))
                }
                placeholder="e.g. Dr. Sarah Chen"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="staged-rx-date"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Prescription Date
              </label>
              <input
                id="staged-rx-date"
                type="date"
                value={stagedPatient.prescriptionDate}
                onChange={(e) =>
                  setStagedPatient((prev) => ({
                    ...prev,
                    prescriptionDate: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {stagedItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-700/70 dark:bg-slate-900/30">
            <p className="m-0 text-sm text-slate-600 dark:text-slate-400">
              No medicines staged yet. Upload a prescription image, click{' '}
              <strong>Try Sample Prescription</strong>, or use{' '}
              <strong>+ Add Medicine Row</strong> to enter doses manually.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {stagedItems.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700/80 dark:bg-slate-900/40"
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-start">
                  {/* Medicine Name */}
                  <div className="md:col-span-3">
                    <label
                      htmlFor={`med-name-${item.id}`}
                      className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Medicine Name {idx + 1}
                    </label>
                    <input
                      id={`med-name-${item.id}`}
                      type="text"
                      value={item.name}
                      onChange={(e) => handleUpdateRow(item.id, { name: e.target.value })}
                      placeholder="e.g. Metformin"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Dosage */}
                  <div className="md:col-span-2">
                    <label
                      htmlFor={`med-dosage-${item.id}`}
                      className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Dosage
                    </label>
                    <input
                      id={`med-dosage-${item.id}`}
                      type="text"
                      value={item.dosage}
                      onChange={(e) => handleUpdateRow(item.id, { dosage: e.target.value })}
                      placeholder="e.g. 500 mg"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Time Slots & Exact Times */}
                  <div className="md:col-span-4">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Time Slots &amp; Exact Time
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {SYNC_TIME_SLOTS.map((slot) => {
                        const active = item.timeSlots.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => handleToggleSlot(item.id, slot)}
                            aria-pressed={active}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                              active
                                ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {item.timeSlots.map((slot) => (
                        <div
                          key={slot}
                          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <Clock size={12} className="text-slate-500 dark:text-slate-400" aria-hidden="true" />
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {slot}:
                          </span>
                          <input
                            type="text"
                            aria-label={`${item.name || 'Medicine'} ${slot} time`}
                            value={item.slotTimes[slot] || ''}
                            onChange={(e) =>
                              handleSlotTimeChange(item.id, slot, e.target.value)
                            }
                            placeholder="08:00 AM"
                            className="w-20 border-none bg-transparent p-0 text-xs font-semibold text-slate-900 focus:outline-none dark:text-slate-100"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Meal Instruction + Delete */}
                  <div className="flex items-end gap-2 md:col-span-3">
                    <div className="flex-1">
                      <label
                        htmlFor={`med-meal-${item.id}`}
                        className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Meal Instruction
                      </label>
                      <select
                        id={`med-meal-${item.id}`}
                        value={item.mealInstruction}
                        onChange={(e) =>
                          handleUpdateRow(item.id, {
                            mealInstruction: e.target.value as MealInstruction,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {MEAL_INSTRUCTIONS.map((meal) => (
                          <option key={meal} value={meal}>
                            {meal}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteRow(item.id)}
                      aria-label={`Delete ${item.name || `row ${idx + 1}`}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions & Confirmation Toast */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700/80">
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus size={16} aria-hidden="true" />
          <span>Add Medicine Row</span>
        </button>

        <button
          type="button"
          onClick={handleApproveAndSync}
          disabled={stagedItems.length === 0 || isScanning}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>Approve &amp; Sync to Patient</span>
        </button>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-lg"
        >
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </section>
  );
};
