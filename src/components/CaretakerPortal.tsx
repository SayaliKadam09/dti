import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useCarePulse } from '../context/CarePulseContext';
import type { Medication, TimeSlot } from '../types/carepulse';
import { isSyncedSlotTakenToday } from '../utils/prescriptionSync';
import { PrescriptionScanner } from './PrescriptionScanner';

export const CaretakerPortal: React.FC = () => {
  const {
    patient,
    medications,
    syncedPrescriptions,
    logs,
    alerts,
    addMedication,
    updateMedication,
    deleteMedication,
    acknowledgeAlert,
    updatePatientProfile,
    clearAllPatientData,
    resetDemoData,
    recordPrescriptionSyncLog,
    t,
  } = useCarePulse();

  const [formOpen, setFormOpen] = useState(false);
  const [patientModalOpen, setPatientModalOpen] = useState(false);
  const [pName, setPName] = useState(patient.name);
  const [pAge, setPAge] = useState(String(patient.age || ''));
  const [pGender, setPGender] = useState(patient.gender ?? '');
  const [pDoctorName, setPDoctorName] = useState(patient.doctorName ?? '');
  const [pPrescriptionDate, setPPrescriptionDate] = useState(patient.prescriptionDate ?? '');
  const [pConditions, setPConditions] = useState(patient.conditions.join(', '));
  const [pCaretakerName, setPCaretakerName] = useState(patient.caretakerName);
  const [pCaretakerPhone, setPCaretakerPhone] = useState(patient.caretakerPhone);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);

  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [instructions, setInstructions] = useState('');
  const [scheduleTimes, setScheduleTimes] = useState<string[]>(['08:00 AM']);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>(['Morning']);
  const [repeat, setRepeat] = useState<'Once' | 'Twice' | 'Thrice'>('Once');
  const [prescribedBy, setPrescribedBy] = useState('Dr. Sarah Chen');
  const [refillsRemaining, setRefillsRemaining] = useState(3);
  const [imageUrl, setImageUrl] = useState('');

  const unacknowledgedAlerts = alerts.filter((a) => !a.acknowledged);
  const syncedTotalDoses = syncedPrescriptions.reduce((sum, rx) => sum + rx.timeSlots.length, 0);
  const syncedTakenDoses = syncedPrescriptions.reduce(
    (sum, rx) =>
      sum + rx.timeSlots.filter((slot) => isSyncedSlotTakenToday(rx, slot)).length,
    0
  );
  const takenCount = medications.filter((m) => m.status === 'taken').length + syncedTakenDoses;
  const totalDoses = medications.length + syncedTotalDoses;
  const missedCount = medications.filter((m) => m.status === 'missed').length;
  const adherenceRate = totalDoses > 0 ? Math.round((takenCount / totalDoses) * 100) : 0;

  const openAddForm = () => {
    setEditingMed(null);
    setName('');
    setDosage('');
    setInstructions('');
    setScheduleTimes(['08:00 AM']);
    setTimeSlots(['Morning']);
    setRepeat('Once');
    setPrescribedBy('Dr. Sarah Chen');
    setRefillsRemaining(3);
    setImageUrl('');
    setFormOpen(true);
  };

  const openEditForm = (med: Medication) => {
    setEditingMed(med);
    setName(med.name);
    setDosage(med.dosage);
    setInstructions(med.instructions);
    const parsedTimes = med.scheduleTime
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const inferredRepeat: 'Once' | 'Twice' | 'Thrice' =
      med.repeat === 'Twice' || parsedTimes.length === 2
        ? 'Twice'
        : med.repeat === 'Thrice' || parsedTimes.length >= 3
          ? 'Thrice'
          : 'Once';
    setScheduleTimes(parsedTimes.length > 0 ? parsedTimes : ['08:00 AM']);
    setTimeSlots(med.timeSlots.length > 0 ? med.timeSlots : ['Morning']);
    setRepeat(inferredRepeat);
    setPrescribedBy(med.prescribedBy);
    setRefillsRemaining(med.refillsRemaining);
    setImageUrl(med.imageUrl ?? '');
    setFormOpen(true);
  };

  const handleClearAll = () => {
    clearAllPatientData();
    setPName('');
    setPAge('');
    setPGender('');
    setPDoctorName('');
    setPPrescriptionDate('');
    setPConditions('');
    setPCaretakerName('');
    setPCaretakerPhone('');
    setPatientModalOpen(true);
  };

  const openPatientModal = () => {
    setPName(patient.name === 'New Patient' ? '' : patient.name);
    setPAge(patient.age ? String(patient.age) : '');
    setPGender(patient.gender ?? '');
    setPDoctorName(patient.doctorName ?? '');
    setPPrescriptionDate(patient.prescriptionDate ?? '');
    setPConditions(patient.conditions.join(', '));
    setPCaretakerName(patient.caretakerName);
    setPCaretakerPhone(patient.caretakerPhone);
    setPatientModalOpen(true);
  };

  const handleSavePatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    updatePatientProfile({
      name: pName.trim(),
      age: Number(pAge) || 0,
      gender: pGender.trim() || undefined,
      doctorName: pDoctorName.trim() || undefined,
      prescriptionDate: pPrescriptionDate.trim() || undefined,
      conditions: pConditions
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      caretakerName: pCaretakerName.trim() || 'Caretaker',
      caretakerPhone: pCaretakerPhone.trim() || '—',
    });
    setPatientModalOpen(false);
  };

  const handleSavePrescription = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !dosage.trim()) return;

    const combinedSchedule = scheduleTimes
      .map((t) => t.trim())
      .filter(Boolean)
      .join(', ') || '08:00 AM';

    if (editingMed) {
      updateMedication(editingMed.id, {
        name: name.trim(),
        dosage: dosage.trim(),
        instructions: instructions.trim() || 'Take as directed.',
        scheduleTime: combinedSchedule,
        timeSlots: timeSlots.length > 0 ? timeSlots : ['Morning'],
        repeat,
        prescribedBy: prescribedBy.trim(),
        refillsRemaining,
        imageUrl: imageUrl.trim() || undefined,
      });
    } else {
      addMedication({
        name: name.trim(),
        dosage: dosage.trim(),
        instructions: instructions.trim() || 'Take as directed.',
        scheduleTime: combinedSchedule,
        timeSlots: timeSlots.length > 0 ? timeSlots : ['Morning'],
        repeat,
        color: 'blue',
        shape: 'round',
        prescribedBy: prescribedBy.trim(),
        refillsRemaining,
        imageUrl: imageUrl.trim() || undefined,
      });
    }
    setFormOpen(false);
  };

  return (
    <div className="caretaker-portal">
      {/* Patient Summary Header */}
      <div className="caretaker-header">
        <div>
          <div className="caretaker-badge">
            <UserCheck size={18} />
            <span>
              Caretaker Portal • Monitoring {patient.name} (Age {patient.age}
              {patient.gender ? ` • ${patient.gender}` : ''})
            </span>
          </div>
          <h1>{t.ctHeading}</h1>
          <p className="caretaker-conditions">
            Conditions: {patient.conditions.length > 0 ? patient.conditions.join(' • ') : 'None listed'}
            {patient.doctorName ? ` • Doctor: ${patient.doctorName}` : ''}
            {patient.prescriptionDate ? ` • Rx Date: ${patient.prescriptionDate}` : ''}
          </p>
        </div>

        <div className="caretaker-header-actions">
          <button type="button" onClick={openPatientModal} className="btn-outline-ct">
            <Edit3 size={18} />
            <span>{t.patientDetails}</span>
          </button>
          <button type="button" onClick={resetDemoData} className="btn-outline-ct">
            <RotateCcw size={18} />
            <span>{t.resetDemo}</span>
          </button>
          <button type="button" onClick={openAddForm} className="btn-primary-ct">
            <Plus size={18} />
            <span>{t.addPrescription}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon kpi-blue">
            <Activity size={24} />
          </div>
          <div>
            <span className="kpi-label">{t.todaysAdherence}</span>
            <strong className="kpi-value">{adherenceRate}%</strong>
            <span className="kpi-sub">
              {takenCount} / {totalDoses} {t.dosesTaken}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-red">
            <Bell size={24} />
          </div>
          <div>
            <span className="kpi-label">{t.activeAlerts}</span>
            <strong className="kpi-value">{unacknowledgedAlerts.length}</strong>
            <span className="kpi-sub">{missedCount} {t.missedDosesToday}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-emerald">
            <ClipboardList size={24} />
          </div>
          <div>
            <span className="kpi-label">{t.activePrescriptions}</span>
            <strong className="kpi-value">{medications.length + syncedPrescriptions.length}</strong>
            <span className="kpi-sub">{t.syncedWithPatient}</span>
          </div>
        </div>
      </div>

      {/* Scan & Sync Prescription Card */}
      <PrescriptionScanner onSynced={recordPrescriptionSyncLog} />

      {/* Instant Alerts Section */}
      <section className="ct-panel ct-panel-alerts" aria-label={t.instantAlerts}>
        <div className="ct-panel-header">
          <h2>
            <Bell size={20} />
            {t.instantAlerts}
          </h2>
          {unacknowledgedAlerts.length > 0 && (
            <span className="alert-count-badge">{unacknowledgedAlerts.length} {t.unread}</span>
          )}
        </div>

        {alerts.length === 0 ? (
          <p className="empty-state">{t.noAlerts}</p>
        ) : (
          <div className="alerts-list">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`alert-item ${alert.acknowledged ? 'acknowledged' : 'unread'} alert-${alert.type}`}
              >
                <div className="alert-item-content">
                  <AlertCircle size={22} className="alert-icon" />
                  <div>
                    <p className="alert-message">{alert.message}</p>
                    <span className="alert-time">{alert.timestamp}</span>
                  </div>
                </div>
                {!alert.acknowledged ? (
                  <button
                    type="button"
                    onClick={() => acknowledgeAlert(alert.id)}
                    className="btn-ack"
                  >
                    <Check size={16} />
                    <span>{t.acknowledge}</span>
                  </button>
                ) : (
                  <span className="ack-label">{t.acknowledged}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column: Prescriptions & Adherence Logs */}
      <div className="ct-two-col">
        {/* Prescription Management */}
        <section className="ct-panel ct-panel-rx" aria-label="Manage Prescriptions">
          <div className="ct-panel-header">
            <h2>
              <ClipboardList size={20} />
              {t.managePrescriptions}
            </h2>
            <button
              type="button"
              onClick={handleClearAll}
              className="btn-outline-ct"
              style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
              title="Clear all patient details and dosages"
            >
              <Trash2 size={16} />
              <span>{t.clearAll}</span>
            </button>
          </div>

          <div className="rx-list">
            {medications.map((med) => (
              <div key={med.id} className="rx-item">
                <div className="rx-main">
                  <div className="rx-title-row">
                    <strong>{med.name}</strong>
                    <span className={`rx-status-badge status-${med.status}`}>
                      {med.status === 'taken'
                        ? `Taken (${med.takenAt})`
                        : med.status === 'missed'
                          ? `Missed (${med.missedAt})`
                          : 'Pending'}
                    </span>
                  </div>
                  <p className="rx-meta">
                    {med.dosage} • {med.scheduleTime} ({(med.timeSlots ?? ['Morning']).join(', ')}) •{' '}
                    {med.repeat ?? 'Daily'} • Refills: {med.refillsRemaining}
                  </p>
                  <p className="rx-instructions">{med.instructions}</p>
                </div>

                <div className="rx-actions">
                  <button
                    type="button"
                    onClick={() => openEditForm(med)}
                    className="icon-btn"
                    aria-label={`Edit ${med.name}`}
                  >
                    <Edit3 size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMedication(med.id)}
                    className="icon-btn icon-btn-danger"
                    aria-label={`Delete ${med.name}`}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Adherence Logs */}
        <section className="ct-panel ct-panel-logs" aria-label="Adherence Logs">
          <div className="ct-panel-header">
            <h2>
              <Activity size={20} />
              {t.liveAdherenceLogs}
            </h2>
          </div>

          <div className="logs-list">
            {logs.map((log) => (
              <div key={log.id} className="log-item">
                <div className={`log-dot dot-${log.action}`} />
                <div className="log-body">
                  <div className="log-top">
                    <strong>{log.medicationName}</strong>
                    <span className="log-time">{log.timestamp}</span>
                  </div>
                  <p className="log-detail">
                    <span className={`log-action action-${log.action}`}>{log.action.toUpperCase()}</span>{' '}
                    • {log.dosage} • By {log.actor}
                  </p>
                  {log.note && <p className="log-note">{log.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Add / Edit Prescription Modal */}
      {formOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rx-modal-title">
          <div className="modal-card ct-modal">
            <div className="modal-header">
              <h2 id="rx-modal-title">
                {editingMed ? `Edit ${editingMed.name}` : 'Add New Prescription'}
              </h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setFormOpen(false)}
                aria-label="Close modal"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSavePrescription} className="rx-form">
              <div className="form-grid">
                <div>
                  <label htmlFor="rx-name">Medication Name *</label>
                  <input
                    id="rx-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Amlodipine"
                  />
                </div>
                <div>
                  <label htmlFor="rx-dosage">Dosage *</label>
                  <input
                    id="rx-dosage"
                    type="text"
                    required
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="e.g. 5 mg (1 Tablet)"
                  />
                </div>
                <div>
                  <label htmlFor="rx-repeat">Repeat</label>
                  <select
                    id="rx-repeat"
                    value={repeat}
                    onChange={(e) => {
                      const nextRepeat = e.target.value as 'Once' | 'Twice' | 'Thrice';
                      setRepeat(nextRepeat);
                      const targetCount = nextRepeat === 'Once' ? 1 : nextRepeat === 'Twice' ? 2 : 3;
                      const defaults = ['08:00 AM', '02:00 PM', '08:00 PM'];
                      setScheduleTimes((prev) =>
                        Array.from({ length: targetCount }, (_, i) => prev[i] || defaults[i])
                      );
                    }}
                  >
                    <option value="Once">Once</option>
                    <option value="Twice">Twice</option>
                    <option value="Thrice">Thrice</option>
                  </select>
                </div>
                {scheduleTimes.map((timeVal, idx) => (
                  <div key={idx}>
                    <label htmlFor={`rx-time-${idx}`}>
                      Schedule Time {scheduleTimes.length > 1 ? idx + 1 : ''}
                    </label>
                    <input
                      id={`rx-time-${idx}`}
                      type="text"
                      value={timeVal}
                      onChange={(e) => {
                        const updated = [...scheduleTimes];
                        updated[idx] = e.target.value;
                        setScheduleTimes(updated);
                      }}
                      placeholder="e.g. 08:00 AM"
                    />
                  </div>
                ))}
                <div>
                  <label htmlFor="rx-refills">Refills Remaining</label>
                  <input
                    id="rx-refills"
                    type="text"
                    inputMode="numeric"
                    value={refillsRemaining}
                    onChange={(e) => {
                      const num = parseInt(e.target.value.replace(/\D/g, ''), 10);
                      setRefillsRemaining(Number.isNaN(num) ? 0 : num);
                    }}
                    placeholder="e.g. 3"
                  />
                </div>
              </div>

              <div>
                <label>Time Slots (Select one or more)</label>
                <div className="slot-checkbox-group">
                  {(['Morning', 'Afternoon', 'Evening', 'Bedtime'] as const).map((slot) => {
                    const checked = timeSlots.includes(slot);
                    return (
                      <label key={slot} className="slot-checkbox-label">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setTimeSlots((prev) =>
                              checked ? prev.filter((s) => s !== slot) : [...prev, slot]
                            );
                          }}
                        />
                        <span>{slot}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="rx-instructions">Clear Dosage Instructions</label>
                <textarea
                  id="rx-instructions"
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g. Take 1 tablet by mouth with food."
                />
              </div>

              <div>
                <label htmlFor="rx-photo-file">Medicine Photograph (for Patient Recognition)</label>
                <div className="rx-photo-upload-row">
                  <input
                    id="rx-photo-file"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setImageUrl(reader.result);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                  {imageUrl && (
                    <img src={imageUrl} alt="Medicine preview" className="rx-photo-preview" />
                  )}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" onClick={() => setFormOpen(false)} className="btn-outline-ct">
                  Cancel
                </button>
                <button type="submit" className="btn-primary-ct">
                  <CheckCircle2 size={18} />
                  <span>{editingMed ? 'Save Changes' : 'Add Prescription'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Patient Details Modal */}
      {patientModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="patient-modal-title">
          <div className="modal-card ct-modal">
            <div className="modal-header">
              <h2 id="patient-modal-title">Patient &amp; Caretaker Details</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPatientModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSavePatient} className="rx-form">
              <div className="form-grid">
                <div>
                  <label htmlFor="p-name">Patient Full Name *</label>
                  <input
                    id="p-name"
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g. Arthur Pendelton"
                  />
                </div>
                <div>
                  <label htmlFor="p-age">Age *</label>
                  <input
                    id="p-age"
                    type="number"
                    min={1}
                    max={120}
                    required
                    value={pAge}
                    onChange={(e) => setPAge(e.target.value)}
                    placeholder="e.g. 76"
                  />
                </div>
                <div>
                  <label htmlFor="p-gender">Gender</label>
                  <select
                    id="p-gender"
                    value={pGender}
                    onChange={(e) => setPGender(e.target.value)}
                  >
                    <option value="">Not specified</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="p-doctor">Doctor / Clinic Name</label>
                  <input
                    id="p-doctor"
                    type="text"
                    value={pDoctorName}
                    onChange={(e) => setPDoctorName(e.target.value)}
                    placeholder="e.g. Dr. Sarah Chen"
                  />
                </div>
                <div>
                  <label htmlFor="p-rx-date">Prescription Date</label>
                  <input
                    id="p-rx-date"
                    type="date"
                    value={pPrescriptionDate}
                    onChange={(e) => setPPrescriptionDate(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="p-caretaker">Caretaker Name</label>
                  <input
                    id="p-caretaker"
                    type="text"
                    value={pCaretakerName}
                    onChange={(e) => setPCaretakerName(e.target.value)}
                    placeholder="e.g. Elena Vance (Daughter)"
                  />
                </div>
                <div>
                  <label htmlFor="p-phone">Caretaker Phone</label>
                  <input
                    id="p-phone"
                    type="text"
                    value={pCaretakerPhone}
                    onChange={(e) => setPCaretakerPhone(e.target.value)}
                    placeholder="e.g. (555) 234-8910"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="p-conditions">Diseases / Medical Conditions (comma-separated)</label>
                <input
                  id="p-conditions"
                  type="text"
                  value={pConditions}
                  onChange={(e) => setPConditions(e.target.value)}
                  placeholder="e.g. Hypertension, Type 2 Diabetes, Atrial Fibrillation"
                />
              </div>

              <div className="modal-actions">
                <button type="button" onClick={() => setPatientModalOpen(false)} className="btn-outline-ct">
                  Cancel
                </button>
                <button type="submit" className="btn-primary-ct">
                  <CheckCircle2 size={18} />
                  <span>Save Patient Details</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
