import { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  FileText,
  HeartPulse,
  LogOut,
  Pencil,
  Phone,
  Pill,
  Plus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { PatientProfile, UserSession } from '../api/client';
import { DocumentsSection } from './DocumentsSection';
import { MedicationsSection } from './MedicationsSection';
import { MetricsSection } from './MetricsSection';

interface DashboardProps {
  session: UserSession;
  onLogout: () => void;
}

type SectionTab = 'family' | 'documents' | 'medications' | 'metrics' | 'ai';

export function Dashboard({ session, onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<SectionTab>('family');
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state: null = closed, 'add' = creating new, or PatientProfile = editing existing
  const [modalMode, setModalMode] = useState<'add' | PatientProfile | null>(null);

  // Shared form fields for Add & Edit
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Male');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!session.familyId) return;
    api
      .get<PatientProfile[]>(`/families/${session.familyId}/patients`)
      .then((res) => setPatients(res.data))
      .finally(() => setLoading(false));
  }, [session.familyId]);

  const openAddModal = () => {
    setFormError(null);
    setFullName('');
    setDateOfBirth('');
    setGender('Female');
    setBloodGroup('O+');
    setHeightCm('');
    setWeightKg('');
    setAllergies('');
    setChronicConditions('');
    setEmergencyName(session.fullName);
    setEmergencyRelation('Family');
    setEmergencyPhone('');
    setMedicalNotes('');
    setModalMode('add');
  };

  const openEditModal = (patient: PatientProfile) => {
    setFormError(null);
    setFullName(patient.fullName);
    setDateOfBirth(patient.dateOfBirth || '');
    setGender(patient.gender || 'Male');
    setBloodGroup(patient.bloodGroup || 'O+');
    setHeightCm(patient.heightCm != null ? String(patient.heightCm) : '');
    setWeightKg(patient.weightKg != null ? String(patient.weightKg) : '');
    setAllergies(patient.allergies.join(', '));
    setChronicConditions(patient.chronicConditions.join(', '));
    setEmergencyName(patient.emergencyContact?.name || '');
    setEmergencyRelation(patient.emergencyContact?.relationship || '');
    setEmergencyPhone(patient.emergencyContact?.phone || '');
    setMedicalNotes(patient.medicalNotes || '');
    setModalMode(patient);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session.familyId || !modalMode) return;
    setFormError(null);
    setSubmitting(true);

    const payload = {
      fullName: fullName.trim(),
      dateOfBirth: dateOfBirth || null,
      gender: gender || null,
      bloodGroup: bloodGroup || null,
      heightCm: heightCm ? Number(heightCm) : null,
      weightKg: weightKg ? Number(weightKg) : null,
      allergies: allergies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      chronicConditions: chronicConditions
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      emergencyContact:
        emergencyName.trim() || emergencyPhone.trim()
          ? {
              name: emergencyName.trim() || 'Emergency Contact',
              relationship: emergencyRelation.trim() || 'Family',
              phone: emergencyPhone.trim(),
            }
          : null,
      medicalNotes: medicalNotes.trim() || null,
    };

    try {
      if (modalMode === 'add') {
        const res = await api.post<PatientProfile>(
          `/families/${session.familyId}/patients`,
          payload
        );
        setPatients([...patients, res.data]);
      } else {
        const res = await api.put<PatientProfile>(
          `/patients/${modalMode.id}`,
          payload
        );
        setPatients(
          patients.map((p) => (p.id === res.data.id ? res.data : p))
        );
      }
      setModalMode(null);
    } catch (err: any) {
      setFormError(
        err.response?.data?.detail || 'Could not save profile changes.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const navItems: { id: SectionTab; label: string; icon: React.ReactNode; ready: boolean }[] = [
    { id: 'family', label: 'Family Members', icon: <Users className="w-4 h-4" />, ready: true },
    { id: 'documents', label: 'Medical Documents', icon: <FileText className="w-4 h-4" />, ready: true },
    { id: 'medications', label: 'Medications', icon: <Pill className="w-4 h-4" />, ready: true },
    { id: 'metrics', label: 'Health Metrics', icon: <Activity className="w-4 h-4" />, ready: true },
    { id: 'ai', label: 'AI Assistant', icon: <Bot className="w-4 h-4" />, ready: false },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-teal-600 text-white rounded-xl">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-slate-900">
                  Family Health Vault
                </h1>
                {session.familyName && (
                  <span className="text-xs font-medium bg-teal-50 text-teal-700 px-2.5 py-0.5 rounded-full border border-teal-200">
                    {session.familyName}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Signed in as {session.fullName} ({session.email})
              </p>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-rose-600 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </header>

      {/* Section Navigation Bar */}
      <nav className="bg-white border-b border-slate-200 px-6">
        <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto py-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === item.id
                  ? 'bg-teal-50 text-teal-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.icon}
              {item.label}
              {!item.ready && (
                <span className="text-[10px] uppercase tracking-wider bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                  Next
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto p-6">
        {activeTab === 'family' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">
                  Family Health Profiles
                </h2>
                <p className="text-sm text-slate-500">
                  Manage individual medical profiles for everyone in your family.
                </p>
              </div>
              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition"
              >
                <UserPlus className="w-4 h-4" /> Add Family Member
              </button>
            </div>

            {/* Family Member Cards */}
            {loading ? (
              <p className="text-sm text-slate-500">Loading family profiles...</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {patients.map((patient) => (
                  <div
                    key={patient.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-900 text-base">
                            {patient.fullName}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {patient.gender || 'Gender not set'}
                            {patient.dateOfBirth
                              ? ` • DOB: ${patient.dateOfBirth}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {patient.bloodGroup && (
                            <span className="px-2.5 py-1 text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded-full">
                              {patient.bloodGroup}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(patient)}
                            title="Edit profile"
                            className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {(patient.heightCm != null || patient.weightKg != null) && (
                        <div className="flex gap-4 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg">
                          {patient.heightCm != null && (
                            <span>
                              <strong>Height:</strong> {patient.heightCm} cm
                            </span>
                          )}
                          {patient.weightKg != null && (
                            <span>
                              <strong>Weight:</strong> {patient.weightKg} kg
                            </span>
                          )}
                        </div>
                      )}

                      <div className="space-y-2 text-xs">
                        <div>
                          <span className="font-medium text-amber-800">
                            Allergies:{' '}
                          </span>
                          <span className="text-slate-700">
                            {patient.allergies.length > 0
                              ? patient.allergies.join(', ')
                              : 'None recorded'}
                          </span>
                        </div>

                        <div>
                          <span className="font-medium text-slate-700">
                            Conditions:{' '}
                          </span>
                          <span className="text-slate-600">
                            {patient.chronicConditions.length > 0
                              ? patient.chronicConditions.join(', ')
                              : 'None recorded'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      {patient.emergencyContact?.phone && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-600">
                          <Phone className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span>
                            Emergency: {patient.emergencyContact.name}
                            {patient.emergencyContact.relationship
                              ? ` (${patient.emergencyContact.relationship})`
                              : ''}{' '}
                            • {patient.emergencyContact.phone}
                          </span>
                        </div>
                      )}

                      {patient.medicalNotes && (
                        <p className="text-xs text-slate-500 italic">
                          "{patient.medicalNotes}"
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'documents' ? (
          <DocumentsSection patients={patients} />
        ) : activeTab === 'medications' ? (
          <MedicationsSection patients={patients} />
        ): activeTab === 'metrics' ? (
          <MetricsSection patients={patients} />
        ): (
          /* Placeholder card for upcoming modules */
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto space-y-3">
            <h3 className="text-lg font-semibold text-slate-900 capitalize">
              {activeTab} Section
            </h3>
            <p className="text-sm text-slate-600">
              Your Family Profiles are ready! We will build this section in the
              upcoming modules (Document Vault, Medicine Tracker, Health
              Charts, and Gemini AI Assistant).
            </p>
          </div>
        )}
      </main>

      {/* Add / Edit Profile Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-5 shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {modalMode === 'add'
                  ? 'Add Family Member Profile'
                  : `Edit Profile: ${modalMode.fullName}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Blood Group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(
                      (bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Height (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g., 170"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g., 72"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Allergies (comma separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Penicillin, Dust"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Existing Conditions (comma separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Diabetes, BP"
                    value={chronicConditions}
                    onChange={(e) => setChronicConditions(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    placeholder="Contact Name"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Relationship
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Spouse, Son"
                    value={emergencyRelation}
                    onChange={(e) => setEmergencyRelation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Emergency Phone
                  </label>
                  <input
                    type="tel"
                    placeholder="Phone Number"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Medical Notes (optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Any important notes..."
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {formError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
                  {formError}
                </div>
              )}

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
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'add'
                    ? 'Save Member Profile'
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