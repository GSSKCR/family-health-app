import axios from 'axios';

export const api = axios.create({
  baseURL: '/api/v1',
});

// Automatically attach saved Basic Auth credentials to every API call
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fh_basic_auth');
  if (token) {
    config.headers.Authorization = `Basic ${token}`;
  }
  return config;
});

// Safely encodes "email:password" into Base64 for HTTP Basic Auth
export function encodeBasicAuth(email: string, password: string): string {
  const raw = `${email.trim().toLowerCase()}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

export interface UserSession {
  id: string;
  fullName: string;
  email: string;
  onboardingCompleted: boolean;
  familyId: string | null;
  familyName: string | null;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface PatientProfile {
  id: string;
  familyId: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: string | null;
  bloodGroup: string | null;
  heightCm: number | null;
  weightKg: number | null;
  allergies: string[];
  chronicConditions: string[];
  emergencyContact: EmergencyContact | null;
  medicalNotes: string | null;
}

export interface MedicalDocument {
  id: string;
  patientProfileId: string;
  title: string;
  documentType: string;
  documentDate: string | null;
  doctorName: string | null;
  facilityName: string | null;
  originalFilename: string;
  contentType: string;
  fileSizeBytes: number;
  notes: string | null;
  createdAt: string;
}

export interface Medication {
  id: string;
  patientProfileId: string;
  name: string;
  dosage: string | null;
  frequency: string | null;
  scheduleTimes: string | null;
  instructions: string | null;
  prescribedBy: string | null;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
  notes: string | null;
  takenTodayCount: number;
  lastTakenAt: string | null;
}

export interface HealthMetric {
  id: string;
  patientProfileId: string;
  metricType: string;
  value: number;
  secondaryValue: number | null;
  unit: string;
  contextLabel: string | null;
  measuredAt: string;
  notes: string | null;
  createdAt: string;
}

export interface AiChatMessage {
  id: string;
  patientProfileId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  createdAt: string;
}

export interface ChatExchangeResponse {
  userMessage: AiChatMessage;
  assistantMessage: AiChatMessage;
}