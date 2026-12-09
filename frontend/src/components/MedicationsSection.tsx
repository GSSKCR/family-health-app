import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  PauseCircle,
  Pencil,
  Pill,
  PlayCircle,
  Plus,
  Stethoscope,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { Medication, PatientProfile } from '../api/client';

interface MedicationsSectionProps {
  patients: PatientProfile[];
}

type StatusFilter = 'ACTIVE' | 'STOPPED' | 'ALL';

function formatTime(isoString: string): string {
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function MedicationsSection({ patients }: MedicationsSectionProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ACTIVE');
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit modal state: null = closed, 'add' = new medicine, Medication = editing
  const [modalMode, setModalMode] = useState<'add' | Medication | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('Once daily');
  const [scheduleTimes, setScheduleTimes] = useState('Morning');
  const [instructions, setInstructions] = useState('After food');
  const [prescribedBy, setPrescribedBy] = useState('');
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState('');
  const [active, setActive] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Default to the first family member when profiles load
  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  // Fetch medications when selected patient changes
  useEffect(() => {
    if (!selectedPatientId) return;
    setLoading(true);
    setError(null);

    api
      .get<Medication[]>(`/patients/${selectedPatientId}/medications`)
      .then((res) => setMedications(res.data))
      .catch((err) =>
        setError(err.response?.data?.detail || 'Could not load medications.')
      )
      .finally(() => setLoading(false));
  }, [selectedPatientId]);

  const openAddModal = () => {
    setError(null);
    setName('');
    setDosage('');
    setFrequency('Once daily');
    setScheduleTimes('Morning');
    setInstructions('After food');
    setPrescribedBy('');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate('');
    setActive(true);
    setNotes('');
    setModalMode('add');
  };

  const openEditModal = (med: Medication) => {
    setError(null);
    setName(med.name);
    setDosage(med.dosage || '');
    setFrequency(med.frequency || 'Once daily');
    setScheduleTimes(med.scheduleTimes || '');
    setInstructions(med.instructions || '');
    setPrescribedBy(med.prescribedBy || '');
    setStartDate(med.startDate || '');
    setEndDate(med.endDate || '');
    setActive(med.active);
    setNotes(med.notes || '');
    setModalMode(med);
  };

  const handleSaveMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !modalMode) return;
    setSaving(true);
    setError(null);

    const payload = {
      name: name.trim(),
      dosage: dosage.trim() || null,
      frequency: frequency.trim() || null,
      scheduleTimes: scheduleTimes.trim() || null,
      instructions: instructions.trim() || null,
      prescribedBy: prescribedBy.trim() || null,
      startDate: startDate || null,
      endDate: endDate || null,
      active,
      notes: notes.trim() || null,
    };

    try {
      if (modalMode === 'add') {
        const res = await api.post<Medication>(
          `/patients/${selectedPatientId}/medications`,
          payload
        );
        setMedications([res.data, ...medications]);
      } else {
        const res = await api.put<Medication>(
          `/medications/${modalMode.id}`,
          payload
        );
        setMedications(
          medications.map((m) => (m.id === res.data.id ? res.data : m))
        );
      }
      setModalMode(null);
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 'Could not save medication details.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogDose = async (med: Medication) => {
    try {
      const res = await api.post<Medication>(
        `/medications/${med.id}/log-dose`
      );
      setMedications(
        medications.map((m) => (m.id === res.data.id ? res.data : m))
      );
    } catch {
      setError('Could not record dose.');
    }
  };

  const handleToggleActive = async (med: Medication) => {
    try {
      const res = await api.patch<Medication>(
        `/medications/${med.id}/toggle-active`
      );
      setMedications(
        medications.map((m) => (m.id === res.data.id ? res.data : m))
      );
    } catch {
      setError('Could not update medicine status.');
    }
  };

  const handleDelete = async (med: Medication) => {
    if (!window.confirm(`Delete "${med.name}" and its dose history?`)) return;
    try {
      await api.delete(`/medications/${med.id}`);
      setMedications(medications.filter((m) => m.id !== med.id));
    } catch {
      setError('Could not delete medication.');
    }
  };

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);

  const filteredMedications = medications.filter((m) => {
    if (statusFilter === 'ACTIVE') return m.active;
    if (statusFilter === 'STOPPED') return !m.active;
    return true;
  });

  const activeCount = medications.filter((m) => m.active).length;
  const stoppedCount = medications.filter((m) => !m.active).length;

  return (
    <div className="space-y-6">
      {/* Header + Add Medicine Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Medications & Daily Dose Tracker
          </h2>
          <p className="text-sm text-slate-500">
            Track active prescriptions, dosages, meal rules, and daily intake.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition"
        >
          <Plus className="w-4 h-4" /> Add Medicine
        </button>
      </div>

      {/* Family Member Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Viewing Medicines For:
        </span>
        <div className="flex flex-wrap gap-2">
          {patients.map((patient) => (
            <button
              key={patient.id}
              type="button"
              onClick={() => setSelectedPatientId(patient.id)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition ${
                selectedPatientId === patient.id
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {patient.fullName}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Active / Stopped Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('ACTIVE')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition ${
            statusFilter === 'ACTIVE'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Active ({activeCount})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('STOPPED')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition ${
            statusFilter === 'STOPPED'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Stopped / Past ({stoppedCount})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition ${
            statusFilter === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          All ({medications.length})
        </button>
      </div>

      {/* Medication Cards */}
      {loading ? (
        <p className="text-sm text-slate-500">Loading medications...</p>
      ) : filteredMedications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Pill className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-semibold text-slate-900">
            No {statusFilter === 'ACTIVE' ? 'active ' : ''}medicines recorded
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Click <strong>Add Medicine</strong> above to record prescriptions or
            daily supplements for {selectedPatient?.fullName}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMedications.map((med) => (
            <div
              key={med.id}
              className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 shadow-2xs ${
                med.active
                  ? 'border-slate-200'
                  : 'border-slate-200 bg-slate-50/60 opacity-80'
              }`}
            >
              <div className="space-y-3">
                {/* Title + Dosage + Edit/Delete */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <div
                      className={`p-2.5 rounded-xl shrink-0 ${
                        med.active
                          ? 'bg-teal-50 text-teal-700'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      <Pill className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900 text-base">
                          {med.name}
                        </h3>
                        {med.dosage && (
                          <span className="text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 rounded-full">
                            {med.dosage}
                          </span>
                        )}
                        {!med.active && (
                          <span className="text-xs font-medium bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                            Stopped
                          </span>
                        )}
                      </div>
                      {med.frequency && (
                        <p className="text-xs font-medium text-slate-600 mt-0.5">
                          {med.frequency}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(med)}
                      title="Edit medicine"
                      className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(med)}
                      title="Delete medicine"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Schedule, Meal Instructions, Doctor, Dates */}
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
                  {med.scheduleTimes && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {med.scheduleTimes}
                    </span>
                  )}
                  {med.instructions && (
                    <span className="inline-flex items-center gap-1">
                      <Utensils className="w-3.5 h-3.5 text-slate-400" />
                      {med.instructions}
                    </span>
                  )}
                  {med.prescribedBy && (
                    <span className="inline-flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5 text-slate-400" />
                      {med.prescribedBy}
                    </span>
                  )}
                  {med.startDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      From {med.startDate}
                      {med.endDate ? ` to ${med.endDate}` : ''}
                    </span>
                  )}
                </div>

                {med.notes && (
                  <p className="text-xs text-slate-500 italic">"{med.notes}"</p>
                )}
              </div>

              {/* Bottom Action Bar: Mark Taken Today + Pause/Resume */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                {med.active ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleLogDose(med)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Taken Today
                    </button>

                    {med.takenTodayCount > 0 && (
                      <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                        Taken {med.takenTodayCount}x today
                        {med.lastTakenAt
                          ? ` (${formatTime(med.lastTakenAt)})`
                          : ''}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">
                    Course completed or paused
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => handleToggleActive(med)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded-lg hover:bg-slate-100 transition"
                >
                  {med.active ? (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" /> Stop
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" /> Resume
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Medication Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-5 shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {modalMode === 'add'
                  ? `Add Medicine for ${selectedPatient?.fullName}`
                  : `Edit Medicine: ${modalMode.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMedication} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Medicine Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Metformin, Telma 40, Vitamin D3"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Dosage / Strength
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., 500 mg, 1 tablet"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Frequency
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Once daily">Once daily</option>
                    <option value="Twice daily">Twice daily</option>
                    <option value="Three times daily">Three times daily</option>
                    <option value="Weekly once">Weekly once</option>
                    <option value="As needed (SOS)">As needed (SOS)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Timing
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Morning & Night"
                    value={scheduleTimes}
                    onChange={(e) => setScheduleTimes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Meal Instruction
                  </label>
                  <select
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="After food">After food</option>
                    <option value="Before food">Before food</option>
                    <option value="Empty stomach">Empty stomach</option>
                    <option value="At bedtime">At bedtime</option>
                    <option value="Any time">Any time</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Prescribed By
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Dr. Rao"
                    value={prescribedBy}
                    onChange={(e) => setPrescribedBy(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    End Date (optional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., For blood sugar control, check fasting glucose next month"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                Currently taking this medicine (Active)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  {saving
                    ? 'Saving...'
                    : modalMode === 'add'
                    ? 'Add Medicine'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}