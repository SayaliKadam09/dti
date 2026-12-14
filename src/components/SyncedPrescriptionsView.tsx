import React from 'react';
import { CheckCircle2, Clock, Pill, Square, Volume2 } from 'lucide-react';
import { useCarePulse } from '../context/CarePulseContext';
import type { MealInstruction, SyncTimeSlot } from '../types/carepulse';
import {
  DEFAULT_SLOT_TIMES,
  getSyncedSlotTakenAt,
  isSyncedSlotTakenToday,
  SYNC_TIME_SLOTS,
} from '../utils/prescriptionSync';

const MEAL_BADGE_CLASSES: Record<MealInstruction, string> = {
  'Before Food':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200',
  'After Food':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-950/40 dark:text-sky-200',
  Anytime:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
};

const SLOT_ACCENTS: Record<SyncTimeSlot, string> = {
  Morning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-200 dark:border-amber-500/30',
  Afternoon: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/30 dark:text-sky-200 dark:border-sky-500/30',
  Night: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-200 dark:border-indigo-500/30',
};

interface SyncedPrescriptionsViewProps {
  activeSpeechId: string | null;
  speechSupported: boolean;
  onToggleSpeak: (speechId: string, text: string) => void;
}

export const SyncedPrescriptionsView: React.FC<SyncedPrescriptionsViewProps> = ({
  activeSpeechId,
  speechSupported,
  onToggleSpeak,
}) => {
  const { syncedPrescriptions, toggleSyncedDoseTaken } = useCarePulse();

  if (syncedPrescriptions.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Synced Prescriptions by Time of Day"
      className="mb-7 space-y-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-700/80 dark:bg-[#131b2e]/80"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="m-0 text-xl font-extrabold text-slate-900 dark:text-slate-100">
            Synced Prescription Schedule
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Updated live from your caretaker&apos;s verified prescription
          </p>
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300">
          {syncedPrescriptions.length} Synced {syncedPrescriptions.length === 1 ? 'Medicine' : 'Medicines'}
        </span>
      </div>

      <div className="space-y-5">
        {SYNC_TIME_SLOTS.map((slot) => {
          const slotMeds = syncedPrescriptions.filter((rx) => rx.timeSlots.includes(slot));

          return (
            <div key={slot} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex items-center rounded-lg border px-3 py-1 text-sm font-bold ${SLOT_ACCENTS[slot]}`}
                  >
                    {slot}
                  </span>
                  <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    {slotMeds.length} {slotMeds.length === 1 ? 'dose' : 'doses'}
                  </span>
                </div>
              </div>

              {slotMeds.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-400">
                  No synced medicines scheduled for {slot.toLowerCase()}.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {slotMeds.map((rx) => {
                    const isTaken = isSyncedSlotTakenToday(rx, slot);
                    const takenAt = getSyncedSlotTakenAt(rx, slot);
                    const scheduledTime = rx.slotTimes?.[slot] || DEFAULT_SLOT_TIMES[slot];
                    const speechId = `synced-${rx.id}-${slot}`;
                    const isSpeakingCard = activeSpeechId === speechId;

                    const cardScript = `${rx.name}, ${rx.dosage}. Scheduled for ${slot} at ${scheduledTime}, ${rx.mealInstruction}. Status: ${
                      isTaken
                        ? `Already taken${takenAt ? ` at ${takenAt}` : ''}`
                        : 'Not yet taken'
                    }.`;

                    return (
                      <article
                        key={`${rx.id}-${slot}`}
                        className={`flex flex-col justify-between gap-4 rounded-2xl border-2 p-5 transition ${
                          isSpeakingCard
                            ? 'border-sky-500 bg-sky-50/70 ring-4 ring-sky-400/35 dark:border-sky-400 dark:bg-sky-950/30 dark:ring-sky-400/25'
                            : isTaken
                              ? 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-500/70 dark:bg-emerald-950/25'
                              : 'border-slate-200 bg-white shadow-xs dark:border-slate-700 dark:bg-[#131b2e]'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                                  isTaken
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-sky-400'
                                }`}
                              >
                                <Pill size={24} aria-hidden="true" />
                              </div>
                              <div>
                                <h3 className="m-0 text-lg font-extrabold text-slate-900 dark:text-slate-100">
                                  {rx.name}
                                </h3>
                                <p className="m-0 text-base font-bold text-sky-700 dark:text-sky-400">
                                  {rx.dosage}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={!speechSupported}
                                onClick={() => onToggleSpeak(speechId, cardScript)}
                                aria-label={
                                  isSpeakingCard
                                    ? `Stop reading ${rx.name} details`
                                    : `Listen to ${rx.name} details`
                                }
                                aria-pressed={isSpeakingCard}
                                title={
                                  speechSupported
                                    ? isSpeakingCard
                                      ? 'Stop reading aloud'
                                      : `Listen to ${rx.name} details`
                                    : 'Voice not supported in this browser'
                                }
                                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition ${
                                  !speechSupported
                                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
                                    : isSpeakingCard
                                      ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                                      : 'border-slate-300 bg-white text-slate-800 hover:border-sky-500 hover:text-sky-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400'
                                }`}
                              >
                                {isSpeakingCard ? (
                                  <Square size={18} aria-hidden="true" />
                                ) : (
                                  <Volume2 size={20} aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-sm font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                              <Clock size={15} aria-hidden="true" />
                              <span>{scheduledTime}</span>
                            </span>
                            <span
                              className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${MEAL_BADGE_CLASSES[rx.mealInstruction]}`}
                            >
                              {rx.mealInstruction}
                            </span>
                            {isSpeakingCard && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 px-2.5 py-1 text-xs font-bold text-white animate-pulse">
                                <Volume2 size={13} aria-hidden="true" />
                                <span>Speaking…</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSyncedDoseTaken(rx.id, slot)}
                          aria-pressed={isTaken}
                          className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-bold transition ${
                            isTaken
                              ? 'border-2 border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border-2 border-sky-600 bg-sky-600 text-white hover:bg-sky-700 dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400'
                          }`}
                        >
                          <CheckCircle2 size={20} aria-hidden="true" />
                          <span>
                            {isTaken ? `Taken (${takenAt}) — Tap to Undo` : 'Mark as Taken'}
                          </span>
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
