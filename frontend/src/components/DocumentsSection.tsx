import { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Plus,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { MedicalDocument, PatientProfile } from '../api/client';

interface DocumentsSectionProps {
  patients: PatientProfile[];
}

const CATEGORIES = [
  { value: 'ALL', label: 'All Records' },
  { value: 'LAB_REPORT', label: 'Lab Report' },
  { value: 'PRESCRIPTION', label: 'Prescription' },
  { value: 'SCAN', label: 'Scan / X-Ray' },
  { value: 'DISCHARGE_SUMMARY', label: 'Discharge Summary' },
  { value: 'VACCINATION', label: 'Vaccination' },
  { value: 'OTHER', label: 'Other' },
];

const UPLOAD_CATEGORIES = CATEGORIES.filter((c) => c.value !== 'ALL');

function formatCategoryLabel(code: string): string {
  return (
    CATEGORIES.find((c) => c.value === code)?.label ||
    code.replace(/_/g, ' ')
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsSection({ patients }: DocumentsSectionProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [documents, setDocuments] = useState<MedicalDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Upload form state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState('LAB_REPORT');
  const [documentDate, setDocumentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [doctorName, setDoctorName] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // File preview modal state
  const [previewDoc, setPreviewDoc] = useState<MedicalDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Default to the first family member when profiles load
  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  // Fetch documents whenever selected patient or category changes
  useEffect(() => {
    if (!selectedPatientId) return;
    setLoadingDocs(true);
    setError(null);

    const params =
      selectedCategory !== 'ALL' ? { category: selectedCategory } : {};

    api
      .get<MedicalDocument[]>(`/patients/${selectedPatientId}/documents`, {
        params,
      })
      .then((res) => setDocuments(res.data))
      .catch((err) =>
        setError(
          err.response?.data?.detail || 'Could not load medical documents.'
        )
      )
      .finally(() => setLoadingDocs(false));
  }, [selectedPatientId, selectedCategory]);

  // Clean up object URL when closing preview modal
  const closePreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewDoc(null);
    setPreviewUrl(null);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !file) {
      setError('Please choose a PDF or image file first.');
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title.trim());
      formData.append('documentType', documentType);
      if (documentDate) formData.append('documentDate', documentDate);
      if (doctorName.trim()) formData.append('doctorName', doctorName.trim());
      if (facilityName.trim())
        formData.append('facilityName', facilityName.trim());
      if (notes.trim()) formData.append('notes', notes.trim());

      const res = await api.post<MedicalDocument>(
        `/patients/${selectedPatientId}/documents`,
        formData
      );

      // Refresh list if matches active filter
      if (selectedCategory === 'ALL' || selectedCategory === res.data.documentType) {
        setDocuments([res.data, ...documents]);
      }

      // Reset form
      setShowUploadForm(false);
      setFile(null);
      setTitle('');
      setDoctorName('');
      setFacilityName('');
      setNotes('');
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 'Upload failed. Please check file size and format.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleViewDocument = async (doc: MedicalDocument) => {
    setPreviewDoc(doc);
    setLoadingPreview(true);
    setPreviewUrl(null);

    try {
      const res = await api.get(`/documents/${doc.id}/file`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: doc.contentType });
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
    } catch {
      setError('Unable to load file preview.');
      setPreviewDoc(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownloadDocument = async (doc: MedicalDocument) => {
    try {
      const res = await api.get(`/documents/${doc.id}/file`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: doc.contentType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.originalFilename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to download file.');
    }
  };

  const handleDeleteDocument = async (doc: MedicalDocument) => {
    if (!window.confirm(`Delete "${doc.title}" permanently?`)) return;

    try {
      await api.delete(`/documents/${doc.id}`);
      setDocuments(documents.filter((d) => d.id !== doc.id));
    } catch {
      setError('Could not delete document.');
    }
  };

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);

  return (
    <div className="space-y-6">
      {/* Header + Upload Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Medical Document Vault
          </h2>
          <p className="text-sm text-slate-500">
            Store and organize prescriptions, lab reports, and scans by family member.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setShowUploadForm(!showUploadForm);
          }}
          className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition"
        >
          <Upload className="w-4 h-4" /> Upload Document
        </button>
      </div>

      {/* Family Member Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Viewing Records For:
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

      {/* Error Banner */}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Upload Form */}
      {showUploadForm && (
        <form
          onSubmit={handleUpload}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-semibold text-slate-900">
              Upload Record for {selectedPatient?.fullName}
            </h3>
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Document Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Fasting Blood Sugar & HbA1c"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category *
              </label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {UPLOAD_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Report / Visit Date
              </label>
              <input
                type="date"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Doctor Name (optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Dr. Sharma"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hospital / Lab Name (optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Apollo Diagnostics"
                value={facilityName}
                onChange={(e) => setFacilityName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Choose File (PDF, JPG, PNG — Max 20 MB) *
              </label>
              <input
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1 file:text-xs file:font-medium file:text-teal-700 hover:file:bg-teal-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Notes (optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Follow-up after 3 months"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Save to Vault'}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setSelectedCategory(cat.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
              selectedCategory === cat.value
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Chronological Document Timeline */}
      {loadingDocs ? (
        <p className="text-sm text-slate-500">Loading documents...</p>
      ) : documents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-semibold text-slate-900">
            No medical documents yet
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Click <strong>Upload Document</strong> above to add prescriptions,
            blood test reports, or scans for {selectedPatient?.fullName}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => {
            const isPdf = doc.contentType === 'application/pdf';
            return (
              <div
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`p-3 rounded-xl shrink-0 ${
                      isPdf
                        ? 'bg-rose-50 text-rose-600'
                        : 'bg-sky-50 text-sky-600'
                    }`}
                  >
                    {isPdf ? (
                      <FileText className="w-6 h-6" />
                    ) : (
                      <ImageIcon className="w-6 h-6" />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900 text-base">
                        {doc.title}
                      </h3>
                      <span className="text-xs font-medium bg-teal-50 text-teal-700 border border-teal-200 px-2.5 py-0.5 rounded-full">
                        {formatCategoryLabel(doc.documentType)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      {doc.documentDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {doc.documentDate}
                        </span>
                      )}
                      {doc.doctorName && (
                        <span className="inline-flex items-center gap-1">
                          <Stethoscope className="w-3.5 h-3.5" />
                          {doc.doctorName}
                        </span>
                      )}
                      {doc.facilityName && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" />
                          {doc.facilityName}
                        </span>
                      )}
                      <span>
                        {doc.originalFilename} ({formatFileSize(doc.fileSizeBytes)})
                      </span>
                    </div>

                    {doc.notes && (
                      <p className="text-xs text-slate-600 italic">
                        "{doc.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleViewDocument(doc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadDocument(doc)}
                    title="Download file"
                    className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDocument(doc)}
                    title="Delete file"
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="font-semibold text-slate-900">
                  {previewDoc.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {previewDoc.originalFilename}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadDocument(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 flex items-center justify-center overflow-auto p-4">
              {loadingPreview || !previewUrl ? (
                <p className="text-sm text-slate-500">Loading preview...</p>
              ) : previewDoc.contentType === 'application/pdf' ? (
                <iframe
                  src={previewUrl}
                  title={previewDoc.title}
                  className="w-full h-full rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt={previewDoc.title}
                  className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}