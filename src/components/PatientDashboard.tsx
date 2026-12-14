import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pill,
  Square,
  Volume2,
  X,
  PhoneCall,
} from 'lucide-react';
import { useCarePulse } from '../context/CarePulseContext';
import type { Medication } from '../types/carepulse';
import {
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../utils/speech';
import { DEFAULT_SLOT_TIMES, isSyncedSlotTakenToday } from '../utils/prescriptionSync';
import { VoiceAssistant } from './VoiceAssistant';
import { SyncedPrescriptionsView } from './SyncedPrescriptionsView';

export const PatientDashboard: React.FC = () => {
  const {
    patient,
    medications,
    syncedPrescriptions,
    markDoseTaken,
    reportMissedDose,
    language,
    t,
  } = useCarePulse();
  const [missedModalOpen, setMissedModalOpen] = useState(false);
  const [selectedMissedMedId, setSelectedMissedMedId] = useState<string>('');
  const [missedNote, setMissedNote] = useState('');
  const [emergencySentBanner, setEmergencySentBanner] = useState(false);
  const [slotFilter, setSlotFilter] = useState<'All' | 'Morning' | 'Afternoon' | 'Bedtime'>('All');
  const [dancingCardId, setDancingCardId] = useState<string | null>(null);
  const [activeSpeechId, setActiveSpeechId] = useState<string | null>(null);
  const speechSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const filteredMeds =
    slotFilter === 'All'
      ? medications
      : medications.filter((m) => (m.timeSlots ?? []).includes(slotFilter));

  const todaysDoses = [
    ...medications.map((m) => ({
      id: m.id,
      name: m.name,
      dosage: m.dosage,
      timeSlot: (m.timeSlots?.[0] ?? 'Morning') as string,
      scheduleTime: m.scheduleTime,
      mealOrInstruction: m.instructions,
      taken: m.status === 'taken',
    })),
    ...syncedPrescriptions.flatMap((rx) =>
      rx.timeSlots.map((slot) => ({
        id: `${rx.id}-${slot}`,
        name: rx.name,
        dosage: rx.dosage,
        timeSlot: slot as string,
        scheduleTime: rx.slotTimes?.[slot] || DEFAULT_SLOT_TIMES[slot],
        mealOrInstruction: rx.mealInstruction,
        taken: isSyncedSlotTakenToday(rx, slot),
      }))
    ),
  ];

  const totalCount = todaysDoses.length;
  const takenCount = todaysDoses.filter((dose) => dose.taken === true).length;
  const progressPct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;
  const allTakenToday =
    todaysDoses.length > 0 && todaysDoses.every((dose) => dose.taken === true);

  const handleToggleSpeak = (speechId: string, text: string) => {
    if (!speechSupported) return;
    if (activeSpeechId === speechId) {
      stopSpeaking();
      setActiveSpeechId(null);
      return;
    }
    setActiveSpeechId(speechId);
    speakText(
      text,
      () => {
        setActiveSpeechId((prev) => (prev === speechId ? null : prev));
      },
      language
    );
  };

  const handleListenSchedule = () => {
    const firstName =
      patient.name && patient.name !== 'New Patient'
        ? patient.name.split(' ')[0]
        : '';
    const greeting = firstName ? `Hello ${firstName}. ` : 'Hello. ';

    if (todaysDoses.length === 0) {
      handleToggleSpeak(
        'schedule',
        `${greeting}There are no medications scheduled for today.`
      );
      return;
    }

    const pendingDoses = todaysDoses.filter((dose) => !dose.taken);
    if (pendingDoses.length === 0) {
      handleToggleSpeak(
        'schedule',
        `${greeting}All medications for today have already been taken.`
      );
      return;
    }

    const first = pendingDoses[0];
    const rest = pendingDoses
      .slice(1)
      .map(
        (dose) =>
          `In the ${dose.timeSlot} at ${dose.scheduleTime}: ${dose.name}, ${dose.dosage}, ${dose.mealOrInstruction}`
      )
      .join('. ');

    const summary = `${greeting}You have ${pendingDoses.length} ${
      pendingDoses.length === 1 ? 'medication' : 'medications'
    } remaining today. Next up in the ${first.timeSlot} at ${first.scheduleTime}: take ${
      first.name
    }, ${first.dosage}, ${first.mealOrInstruction}.${rest ? ` Also: ${rest}.` : ''}`;

    handleToggleSpeak('schedule', summary);
  };

  const handleReadCard = (med: Medication) => {
    const slotText = (med.timeSlots ?? ['Morning']).join(' and ');
    const statusText =
      med.status === 'taken'
        ? `Already taken at ${med.takenAt}`
        : med.status === 'missed'
          ? `Marked as missed at ${med.missedAt}`
          : 'Not yet taken';
    const text = `${med.name}, ${med.dosage}. Scheduled for ${slotText} at ${med.scheduleTime}, ${med.instructions} Status: ${statusText}.`;
    handleToggleSpeak(`med-${med.id}`, text);
  };

  const handleMarkTaken = (med: Medication) => {
    setDancingCardId(med.id);
    setTimeout(() => {
      setDancingCardId((prev) => (prev === med.id ? null : prev));
    }, 900);
    markDoseTaken(med.id, 'Patient');
    speakText(`Great job! ${med.name} has been marked as taken.`, undefined, language);
  };

  const handleOpenMissedModal = () => {
    const firstPending = medications.find((m) => m.status === 'pending');
    setSelectedMissedMedId(firstPending?.id ?? '');
    setMissedNote('');
    setMissedModalOpen(true);
    speakText(
      'You pressed I Missed a Dose. Select the medication you missed, or send an immediate alert to your caretaker.'
    );
  };

  const handleSubmitMissed = (e: React.FormEvent) => {
    e.preventDefault();
    reportMissedDose(selectedMissedMedId || undefined, missedNote.trim() || undefined, true);
    setMissedModalOpen(false);
    setEmergencySentBanner(true);
    speakText(`Alert sent to ${patient.caretakerName}. They will check in with you shortly.`);
    setTimeout(() => setEmergencySentBanner(false), 8000);
  };

  return (
    <div className="patient-dashboard">
      {/* Top Welcome & Progress Banner */}
      <div className="patient-hero">
        <div className="patient-greeting">
          <h1>{t.welcomeBack}, {patient.name.split(' ')[0]}</h1>
          <p className="patient-subtitle">
            {todaysDoses.length === 0 ? (
              <strong>No medications scheduled for today</strong>
            ) : allTakenToday ? (
              <strong>
                All medications for today are taken ({takenCount} of {totalCount} medications taken today)
              </strong>
            ) : (
              <>
                {t.dailyAdherence}:{' '}
                <strong>
                  {takenCount} of {totalCount} medications taken today ({progressPct}%)
                </strong>
              </>
            )}
          </p>
          <div className="progress-track" aria-label={`Medication progress ${progressPct}%`}>
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!speechSupported}
            onClick={handleListenSchedule}
            aria-label={
              activeSpeechId === 'schedule'
                ? "Stop reading today's medication schedule"
                : "Listen to today's medication schedule"
            }
            aria-pressed={activeSpeechId === 'schedule'}
            title={
              speechSupported
                ? activeSpeechId === 'schedule'
                  ? 'Stop audio readout'
                  : "Listen to today's schedule"
                : 'Voice not supported in this browser'
            }
            className={`inline-flex items-center gap-2.5 rounded-2xl border-2 px-5 py-3.5 text-base font-bold transition ${
              !speechSupported
                ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
                : activeSpeechId === 'schedule'
                  ? 'border-sky-600 bg-sky-600 text-white ring-4 ring-sky-400/35'
                  : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-sky-500 hover:bg-sky-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400 dark:hover:bg-slate-700'
            }`}
          >
            {activeSpeechId === 'schedule' ? (
              <>
                <Square size={20} aria-hidden="true" />
                <span>Stop Reading</span>
              </>
            ) : (
              <>
                <Volume2 size={22} aria-hidden="true" />
                <span>Listen to Today&apos;s Schedule</span>
              </>
            )}
          </button>

          {todaysDoses.length > 0 && !allTakenToday && (
            <button
              type="button"
              onClick={handleOpenMissedModal}
              className="emergency-missed-btn"
            >
              <AlertTriangle size={32} aria-hidden="true" />
              <span>{t.missedDoseBtn}</span>
            </button>
          )}
        </div>
      </div>

      {emergencySentBanner && (
        <div className="emergency-confirmation-banner" role="alert">
          <PhoneCall size={26} aria-hidden="true" />
          <div>
            <strong>Caretaker Notified!</strong> An instant alert was sent to{' '}
            {patient.caretakerName} ({patient.caretakerPhone}).
          </div>
        </div>
      )}

      {/* Two-Column Responsive Layout: Medications + Sticky Voice Assistant */}
      <div className="patient-main-grid">
        {/* Medication Cards Grid */}
        <section aria-label="Your Medications Today" className="med-section">
        {todaysDoses.length === 0 && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-700 dark:bg-[#131b2e]"
          >
            <p className="m-0 text-base font-bold text-slate-800 dark:text-slate-100">
              No medications scheduled for today
            </p>
            <p className="mt-1 mb-0 text-sm text-slate-500 dark:text-slate-400">
              Your caretaker can add prescriptions or scan a prescription to sync your schedule here.
            </p>
          </div>
        )}
        {allTakenToday && (
          <div
            role="status"
            className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-4 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200"
          >
            <CheckCircle2 size={24} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <strong className="block text-base font-extrabold">
                All medications for today are taken
              </strong>
              <span className="text-sm">
                {takenCount} of {totalCount} medications taken today. Great job staying on track!
              </span>
            </div>
          </div>
        )}
        <SyncedPrescriptionsView
          activeSpeechId={activeSpeechId}
          speechSupported={speechSupported}
          onToggleSpeak={handleToggleSpeak}
        />
        {medications.length > 0 && (
        <>
        <div className="section-header-row">
          <div className="section-title-with-filters">
            <h2>{t.yourMedicationsToday}</h2>
            <div className="slot-filter-bar" role="tablist" aria-label="Filter medications by time of day">
              {(['All', 'Morning', 'Afternoon', 'Bedtime'] as const).map((slot) => {
                const slotLabel =
                  slot === 'All'
                    ? t.all
                    : slot === 'Morning'
                      ? t.morning
                      : slot === 'Afternoon'
                        ? t.afternoon
                        : t.bedtime;
                return (
                  <button
                    key={slot}
                    type="button"
                    role="tab"
                    aria-selected={slotFilter === slot}
                    onClick={() => setSlotFilter(slot)}
                    className={`slot-filter-btn ${slotFilter === slot ? 'active' : ''}`}
                  >
                    {slotLabel}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            disabled={!speechSupported}
            title={
              speechSupported
                ? activeSpeechId === 'schedule'
                  ? 'Stop reading aloud'
                  : t.readAllRemaining
                : 'Voice not supported in this browser'
            }
            className="btn-secondary-hc disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleListenSchedule}
          >
            {activeSpeechId === 'schedule' ? <Square size={20} /> : <Volume2 size={22} />}
            <span>{activeSpeechId === 'schedule' ? 'Stop Reading' : t.readAllRemaining}</span>
          </button>
        </div>

        <div className="med-cards-grid">
          {filteredMeds.map((med) => {
            const isSpeakingCard = activeSpeechId === `med-${med.id}`;
            return (
            <article
              key={med.id}
              className={`med-card med-status-${med.status} ${dancingCardId === med.id ? 'dancing' : ''} ${
                isSpeakingCard ? 'ring-4 ring-sky-400/40 !border-sky-500' : ''
              }`}
              aria-label={`${med.name} ${med.dosage}`}
            >
              <div className="med-card-top">
                {med.imageUrl ? (
                  <div className="med-photo-wrap">
                    <img src={med.imageUrl} alt={`${med.name} pill`} className="med-photo" />
                  </div>
                ) : (
                  <div className={`pill-visual pill-color-${med.color}`}>
                    <Pill size={34} aria-hidden="true" />
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {isSpeakingCard && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2.5 py-1 text-xs font-bold text-white animate-pulse">
                      <Volume2 size={13} aria-hidden="true" />
                      <span>Speaking…</span>
                    </span>
                  )}
                  <div className="med-time-badge">
                    <Clock size={20} aria-hidden="true" />
                    <span>{med.scheduleTime}</span>
                  </div>
                </div>
              </div>

              <div className="med-card-body">
                <h3>{med.name}</h3>
                <p className="med-dosage">{med.dosage}</p>
                <p className="med-instructions">{med.instructions}</p>
              </div>

              <div className="med-card-actions">
                <button
                  type="button"
                  disabled={!speechSupported}
                  onClick={() => handleReadCard(med)}
                  className={`btn-audio-card disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSpeakingCard ? '!border-sky-600 !bg-sky-600 !text-white' : ''
                  }`}
                  aria-label={
                    isSpeakingCard
                      ? `Stop reading ${med.name} details`
                      : `Listen to ${med.name} details`
                  }
                  aria-pressed={isSpeakingCard}
                  title={
                    speechSupported
                      ? isSpeakingCard
                        ? 'Stop reading aloud'
                        : `Listen to ${med.name} details`
                      : 'Voice not supported in this browser'
                  }
                >
                  {isSpeakingCard ? <Square size={20} /> : <Volume2 size={24} />}
                  <span>{isSpeakingCard ? 'Stop Reading' : t.audioReadout}</span>
                </button>

                {med.status === 'taken' ? (
                  <div className="status-pill-taken" role="status">
                    <CheckCircle2 size={26} aria-hidden="true" />
                    <span>{t.takenAt} {med.takenAt}</span>
                  </div>
                ) : med.status === 'missed' ? (
                  <div className="status-pill-missed" role="status">
                    <AlertTriangle size={26} aria-hidden="true" />
                    <span>{t.missed} ({med.missedAt})</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMarkTaken(med)}
                    className="btn-take-dose"
                  >
                    <CheckCircle2 size={26} aria-hidden="true" />
                    <span>{t.markAsTaken}</span>
                  </button>
                )}
              </div>
            </article>
            );
          })}
        </div>
        </>
        )}
      </section>

        <aside className="patient-sidebar">
          <VoiceAssistant />
        </aside>
      </div>

      {/* Emergency Missed Dose Modal */}
      {missedModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="missed-modal-title">
          <div className="modal-card high-contrast-modal">
            <div className="modal-header">
              <h2 id="missed-modal-title">
                <AlertTriangle size={28} color="#dc2626" />
                Report a Missed Dose
              </h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setMissedModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={26} />
              </button>
            </div>

            <form onSubmit={handleSubmitMissed} className="missed-form">
              <p className="modal-desc">
                This will immediately alert <strong>{patient.caretakerName}</strong> so they can help you
                decide what to do next.
              </p>

              <label htmlFor="missed-med-select" className="hc-label">
                Which medication did you miss?
              </label>
              <select
                id="missed-med-select"
                value={selectedMissedMedId}
                onChange={(e) => setSelectedMissedMedId(e.target.value)}
                className="hc-select"
              >
                <option value="">Not sure / General alert</option>
                {medications.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.dosage}) — {m.scheduleTime}
                  </option>
                ))}
              </select>

              <label htmlFor="missed-note-input" className="hc-label">
                Optional note (e.g., “Felt dizzy” or “Ran out of pills”):
              </label>
              <input
                id="missed-note-input"
                type="text"
                value={missedNote}
                onChange={(e) => setMissedNote(e.target.value)}
                placeholder="Type a short note..."
                className="hc-input"
              />

              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setMissedModalOpen(false)}
                  className="btn-secondary-hc"
                >
                  Cancel
                </button>
                <button type="submit" className="emergency-submit-btn">
                  <AlertTriangle size={22} />
                  <span>Send Alert to Caretaker</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
