import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Droplets,
  Heart,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
  Wind,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { HealthMetric, PatientProfile } from '../api/client';

interface MetricsSectionProps {
  patients: PatientProfile[];
}

type MetricTypeKey =
  | 'BLOOD_PRESSURE'
  | 'BLOOD_SUGAR'
  | 'WEIGHT'
  | 'HEART_RATE'
  | 'SPO2';

interface MetricConfig {
  key: MetricTypeKey;
  label: string;
  shortLabel: string;
  unit: string;
  placeholder: string;
  contexts: string[];
  color: string;
  icon: React.ReactNode;
}

const METRIC_CONFIGS: MetricConfig[] = [
  {
    key: 'BLOOD_PRESSURE',
    label: 'Blood Pressure',
    shortLabel: 'BP',
    unit: 'mmHg',
    placeholder: '120',
    contexts: ['Morning', 'Evening', 'Resting', 'Before Medication'],
    color: '#e11d48',
    icon: <Heart className="w-4 h-4" />,
  },
  {
    key: 'BLOOD_SUGAR',
    label: 'Blood Sugar',
    shortLabel: 'Sugar',
    unit: 'mg/dL',
    placeholder: '98',
    contexts: ['Fasting', '2 Hours After Meal', 'Before Meal', 'Random'],
    color: '#0d9488',
    icon: <Droplets className="w-4 h-4" />,
  },
  {
    key: 'WEIGHT',
    label: 'Body Weight',
    shortLabel: 'Weight',
    unit: 'kg',
    placeholder: '72.5',
    contexts: ['Morning (Empty Stomach)', 'Evening', 'Clinic Visit'],
    color: '#2563eb',
    icon: <Scale className="w-4 h-4" />,
  },
  {
    key: 'HEART_RATE',
    label: 'Heart Rate',
    shortLabel: 'Pulse',
    unit: 'bpm',
    placeholder: '74',
    contexts: ['Resting', 'After Walk', 'Morning'],
    color: '#d97706',
    icon: <Activity className="w-4 h-4" />,
  },
  {
    key: 'SPO2',
    label: 'Oxygen (SpO2)',
    shortLabel: 'SpO2',
    unit: '%',
    placeholder: '98',
    contexts: ['Resting', 'Morning', 'During Symptoms'],
    color: '#0284c7',
    icon: <Wind className="w-4 h-4" />,
  },
];

function getMetricConfig(type: string): MetricConfig {
  return (
    METRIC_CONFIGS.find((c) => c.key === type) || METRIC_CONFIGS[0]
  );
}

function formatReading(m: HealthMetric): string {
  if (m.metricType === 'BLOOD_PRESSURE' && m.secondaryValue != null) {
    return `${m.value}/${m.secondaryValue} ${m.unit}`;
  }
  return `${m.value} ${m.unit}`;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function getStatusBadge(m: HealthMetric): {
  label: string;
  classes: string;
} | null {
  const val = Number(m.value);
  const sec = m.secondaryValue != null ? Number(m.secondaryValue) : null;

  if (m.metricType === 'BLOOD_PRESSURE') {
    if (val >= 130 || (sec != null && sec >= 80)) {
      return {
        label: 'High',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    }
    if (val >= 120 && val < 130 && (sec == null || sec < 80)) {
      return {
        label: 'Elevated',
        classes: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    if (val < 90 || (sec != null && sec < 60)) {
      return {
        label: 'Low',
        classes: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    }
    return {
      label: 'Normal',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (m.metricType === 'BLOOD_SUGAR') {
    const ctx = (m.contextLabel || '').toLowerCase();
    const isPostMeal = ctx.includes('after') || ctx.includes('post');
    if (isPostMeal) {
      if (val >= 200) {
        return {
          label: 'High',
          classes: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      }
      if (val >= 140) {
        return {
          label: 'Elevated',
          classes: 'bg-amber-50 text-amber-800 border-amber-200',
        };
      }
    } else {
      if (val >= 126) {
        return {
          label: 'High',
          classes: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      }
      if (val >= 100) {
        return {
          label: 'Elevated',
          classes: 'bg-amber-50 text-amber-800 border-amber-200',
        };
      }
    }
    if (val < 70) {
      return {
        label: 'Low',
        classes: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    }
    return {
      label: 'Normal',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (m.metricType === 'SPO2') {
    if (val < 95) {
      return {
        label: 'Low',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    }
    return {
      label: 'Normal',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (m.metricType === 'HEART_RATE') {
    if (val > 100) {
      return {
        label: 'High',
        classes: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    if (val < 60) {
      return {
        label: 'Low',
        classes: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    }
    return {
      label: 'Normal',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  return null;
}

function localNowInput(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function MetricsSection({ patients }: MetricsSectionProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [activeMetricType, setActiveMetricType] =
    useState<MetricTypeKey>('BLOOD_PRESSURE');
  const [metrics, setMetrics] = useState<HealthMetric[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Log Vital Modal state
  const [showLogModal, setShowLogModal] = useState(false);
  const [formType, setFormType] = useState<MetricTypeKey>('BLOOD_PRESSURE');
  const [primaryValue, setPrimaryValue] = useState('');
  const [secondaryValue, setSecondaryValue] = useState('');
  const [contextLabel, setContextLabel] = useState('Morning');
  const [measuredAt, setMeasuredAt] = useState(localNowInput());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  useEffect(() => {
    if (!selectedPatientId) return;
    setLoading(true);
    setError(null);

    api
      .get<HealthMetric[]>(`/patients/${selectedPatientId}/metrics`)
      .then((res) => setMetrics(res.data))
      .catch((err) =>
        setError(
          err.response?.data?.detail || 'Could not load health metrics.'
        )
      )
      .finally(() => setLoading(false));
  }, [selectedPatientId]);

  const openLogModal = (defaultType?: MetricTypeKey) => {
    const chosenType = defaultType || activeMetricType;
    const cfg = getMetricConfig(chosenType);
    setError(null);
    setFormType(chosenType);
    setPrimaryValue('');
    setSecondaryValue('');
    setContextLabel(cfg.contexts[0] || '');
    setMeasuredAt(localNowInput());
    setNotes('');
    setShowLogModal(true);
  };

  const handleMetricTypeChange = (nextType: MetricTypeKey) => {
    const cfg = getMetricConfig(nextType);
    setFormType(nextType);
    setPrimaryValue('');
    setSecondaryValue('');
    setContextLabel(cfg.contexts[0] || '');
  };

  const handleSaveMetric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    setSaving(true);
    setError(null);

    const cfg = getMetricConfig(formType);
    const payload = {
      metricType: formType,
      value: Number(primaryValue),
      secondaryValue:
        formType === 'BLOOD_PRESSURE' && secondaryValue
          ? Number(secondaryValue)
          : null,
      unit: cfg.unit,
      contextLabel: contextLabel.trim() || null,
      measuredAt: measuredAt
        ? new Date(measuredAt).toISOString()
        : new Date().toISOString(),
      notes: notes.trim() || null,
    };

    try {
      const res = await api.post<HealthMetric>(
        `/patients/${selectedPatientId}/metrics`,
        payload
      );
      setMetrics([res.data, ...metrics]);
      setActiveMetricType(formType);
      setShowLogModal(false);
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 'Could not save health reading.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMetric = async (metric: HealthMetric) => {
    if (!window.confirm('Delete this health reading?')) return;
    try {
      await api.delete(`/metrics/${metric.id}`);
      setMetrics(metrics.filter((m) => m.id !== metric.id));
    } catch {
      setError('Could not delete reading.');
    }
  };

  // Latest reading per vital type for summary cards
  const latestByType = useMemo(() => {
    const map: Partial<Record<MetricTypeKey, HealthMetric>> = {};
    for (const m of metrics) {
      const key = m.metricType as MetricTypeKey;
      if (!map[key]) {
        map[key] = m;
      }
    }
    return map;
  }, [metrics]);

  // Filtered list for active vital (newest first)
  const filteredMetrics = useMemo(
    () => metrics.filter((m) => m.metricType === activeMetricType),
    [metrics, activeMetricType]
  );

  // Chronological points for SVG chart (oldest to newest, up to 12 points)
  const chartPoints = useMemo(
    () => [...filteredMetrics].slice(0, 12).reverse(),
    [filteredMetrics]
  );

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);
  const activeConfig = getMetricConfig(activeMetricType);
  const formConfig = getMetricConfig(formType);

  // SVG chart dimensions & coordinate calculations
  const chartWidth = 680;
  const chartHeight = 210;
  const padLeft = 44;
  const padRight = 28;
  const padTop = 24;
  const padBottom = 34;

  const chartGeometry = useMemo(() => {
    if (chartPoints.length === 0) return null;

    const allNumbers: number[] = [];
    for (const pt of chartPoints) {
      allNumbers.push(Number(pt.value));
      if (pt.secondaryValue != null) {
        allNumbers.push(Number(pt.secondaryValue));
      }
    }

    const rawMin = Math.min(...allNumbers);
    const rawMax = Math.max(...allNumbers);
    const span = rawMax - rawMin;
    const buffer = span === 0 ? 10 : span * 0.18;
    const minVal = Math.max(0, rawMin - buffer);
    const maxVal = rawMax + buffer;
    const innerWidth = chartWidth - padLeft - padRight;
    const innerHeight = chartHeight - padTop - padBottom;

    const toX = (idx: number) => {
      if (chartPoints.length === 1) return padLeft + innerWidth / 2;
      return padLeft + (idx / (chartPoints.length - 1)) * innerWidth;
    };

    const toY = (val: number) => {
      if (maxVal === minVal) return padTop + innerHeight / 2;
      return padTop + ((maxVal - val) / (maxVal - minVal)) * innerHeight;
    };

    const primaryCoords = chartPoints.map((pt, idx) => ({
      x: toX(idx),
      y: toY(Number(pt.value)),
      label:
        pt.metricType === 'BLOOD_PRESSURE' && pt.secondaryValue != null
          ? `${pt.value}/${pt.secondaryValue}`
          : `${pt.value}`,
      date: formatShortDate(pt.measuredAt),
    }));

    const secondaryCoords =
      activeMetricType === 'BLOOD_PRESSURE'
        ? chartPoints
            .map((pt, idx) =>
              pt.secondaryValue != null
                ? {
                    x: toX(idx),
                    y: toY(Number(pt.secondaryValue)),
                  }
                : null
            )
            .filter((c): c is { x: number; y: number } => c !== null)
        : [];

    return {
      minVal: Math.round(minVal),
      maxVal: Math.round(maxVal),
      midVal: Math.round((minVal + maxVal) / 2),
      primaryCoords,
      secondaryCoords,
    };
  }, [chartPoints, activeMetricType]);

  return (
    <div className="space-y-6">
      {/* Header + Log Vital Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Health Metrics & Vitals Tracker
          </h2>
          <p className="text-sm text-slate-500">
            Monitor blood pressure, blood sugar, weight, heart rate, and oxygen levels over time.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openLogModal()}
          className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition"
        >
          <Plus className="w-4 h-4" /> Log Vital
        </button>
      </div>

      {/* Family Member Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Viewing Vitals For:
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

      {/* 5 Vital Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {METRIC_CONFIGS.map((cfg) => {
          const latest = latestByType[cfg.key];
          const badge = latest ? getStatusBadge(latest) : null;
          const isSelected = activeMetricType === cfg.key;

          return (
            <button
              key={cfg.key}
              type="button"
              onClick={() => setActiveMetricType(cfg.key)}
              className={`text-left rounded-2xl border p-4 transition flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-white border-teal-600 ring-2 ring-teal-500/20 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  {cfg.label}
                </span>
                <span
                  className="p-1.5 rounded-lg"
                  style={{
                    backgroundColor: `${cfg.color}15`,
                    color: cfg.color,
                  }}
                >
                  {cfg.icon}
                </span>
              </div>

              {latest ? (
                <div className="space-y-1">
                  <div className="text-lg font-bold text-slate-900">
                    {formatReading(latest)}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] text-slate-400">
                      {formatShortDate(latest.measuredAt)}
                    </span>
                    {badge && (
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 pt-1">
                  No readings yet
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Trend Chart Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-teal-600" />
            <div>
              <h3 className="font-semibold text-slate-900">
                {activeConfig.label} Trend — {selectedPatient?.fullName}
              </h3>
              <p className="text-xs text-slate-500">
                Showing up to last {chartPoints.length} recorded reading
                {chartPoints.length === 1 ? '' : 's'} ({activeConfig.unit})
              </p>
            </div>
          </div>

          {activeMetricType === 'BLOOD_PRESSURE' && chartGeometry && (
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                Systolic (Top)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                Diastolic (Bottom)
              </span>
            </div>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            Loading vitals...
          </p>
        ) : !chartGeometry ? (
          <div className="py-10 text-center space-y-2 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <p className="text-sm font-medium text-slate-700">
              No {activeConfig.label.toLowerCase()} readings logged yet
            </p>
            <button
              type="button"
              onClick={() => openLogModal(activeMetricType)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 bg-teal-50 px-3 py-1.5 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" /> Log First {activeConfig.label}{' '}
              Reading
            </button>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-52 min-w-[480px]"
            >
              {/* Horizontal reference gridlines */}
              {[
                { y: padTop, val: chartGeometry.maxVal },
                {
                  y: padTop + (chartHeight - padTop - padBottom) / 2,
                  val: chartGeometry.midVal,
                },
                {
                  y: chartHeight - padBottom,
                  val: chartGeometry.minVal,
                },
              ].map((line, idx) => (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={line.y}
                    x2={chartWidth - padRight}
                    y2={line.y}
                    stroke="#e2e8f0"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padLeft - 8}
                    y={line.y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px]"
                  >
                    {line.val}
                  </text>
                </g>
              ))}

              {/* Diastolic secondary line for Blood Pressure */}
              {chartGeometry.secondaryCoords.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  points={chartGeometry.secondaryCoords
                    .map((c) => `${c.x},${c.y}`)
                    .join(' ')}
                />
              )}

              {chartGeometry.secondaryCoords.map((c, idx) => (
                <circle
                  key={`sec-${idx}`}
                  cx={c.x}
                  cy={c.y}
                  r="3.5"
                  fill="#94a3b8"
                />
              ))}

              {/* Primary metric line */}
              {chartGeometry.primaryCoords.length > 1 && (
                <polyline
                  fill="none"
                  stroke={activeConfig.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chartGeometry.primaryCoords
                    .map((c) => `${c.x},${c.y}`)
                    .join(' ')}
                />
              )}

              {/* Data points + value labels + X-axis dates */}
              {chartGeometry.primaryCoords.map((c, idx) => (
                <g key={`pri-${idx}`}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="4.5"
                    fill="#ffffff"
                    stroke={activeConfig.color}
                    strokeWidth="2.5"
                  />
                  <text
                    x={c.x}
                    y={c.y - 10}
                    textAnchor="middle"
                    className="fill-slate-700 text-[10px] font-semibold"
                  >
                    {c.label}
                  </text>
                  <text
                    x={c.x}
                    y={chartHeight - 10}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px]"
                  >
                    {c.date}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>

      {/* Reading History Log */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">
            {activeConfig.label} History ({filteredMetrics.length})
          </h3>
        </div>

        {filteredMetrics.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            No {activeConfig.label.toLowerCase()} entries recorded for{' '}
            {selectedPatient?.fullName}.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredMetrics.map((m) => {
              const badge = getStatusBadge(m);
              return (
                <div
                  key={m.id}
                  className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-semibold text-slate-900 text-base">
                        {formatReading(m)}
                      </span>
                      {badge && (
                        <span
                          className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      )}
                      {m.contextLabel && (
                        <span className="text-xs bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full">
                          {m.contextLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      Recorded on {formatDateTime(m.measuredAt)}
                      {m.notes ? ` • "${m.notes}"` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteMetric(m)}
                    title="Delete reading"
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Log Vital Modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Log Vital Reading — {selectedPatient?.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMetric} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Vital Type *
                </label>
                <select
                  value={formType}
                  onChange={(e) =>
                    handleMetricTypeChange(e.target.value as MetricTypeKey)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {METRIC_CONFIGS.map((cfg) => (
                    <option key={cfg.key} value={cfg.key}>
                      {cfg.label} ({cfg.unit})
                    </option>
                  ))}
                </select>
              </div>

              {formType === 'BLOOD_PRESSURE' ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Systolic (Top) *
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="40"
                      max="300"
                      required
                      placeholder="e.g., 120"
                      value={primaryValue}
                      onChange={(e) => setPrimaryValue(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Diastolic (Bottom) *
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="30"
                      max="200"
                      required
                      placeholder="e.g., 80"
                      value={secondaryValue}
                      onChange={(e) => setSecondaryValue(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {formConfig.label} Value ({formConfig.unit}) *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    placeholder={`e.g., ${formConfig.placeholder}`}
                    value={primaryValue}
                    onChange={(e) => setPrimaryValue(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Context / Timing
                  </label>
                  <select
                    value={contextLabel}
                    onChange={(e) => setContextLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {formConfig.contexts.map((ctx) => (
                      <option key={ctx} value={ctx}>
                        {ctx}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={measuredAt}
                    onChange={(e) => setMeasuredAt(e.target.value)}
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
                  placeholder="e.g., Measured after 10 minutes of rest"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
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
                  {saving ? 'Saving...' : 'Save Reading'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}