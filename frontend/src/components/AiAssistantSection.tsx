import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  ClipboardList,
  Pill,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AiChatMessage,
  ChatExchangeResponse,
  PatientProfile,
} from '../api/client';

interface AiAssistantSectionProps {
  patients: PatientProfile[];
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

// Renders **bold** markers and line breaks cleanly without extra dependencies
function FormattedMessage({ text }: { text: string }) {
  const lines = text.split('\n');

  const renderInlineBold = (line: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        return (
          <p key={idx} className="whitespace-pre-wrap">
            {renderInlineBold(line)}
          </p>
        );
      })}
    </div>
  );
}

export function AiAssistantSection({ patients }: AiAssistantSectionProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  useEffect(() => {
    if (!selectedPatientId) return;
    setLoadingHistory(true);
    setError(null);

    api
      .get<AiChatMessage[]>(`/patients/${selectedPatientId}/ai/messages`)
      .then((res) => setMessages(res.data))
      .catch((err) =>
        setError(
          err.response?.data?.detail || 'Could not load AI chat history.'
        )
      )
      .finally(() => setLoadingHistory(false));
  }, [selectedPatientId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!selectedPatientId || !trimmed || sending) return;

    setSending(true);
    setError(null);
    setInput('');

    try {
      const res = await api.post<ChatExchangeResponse>(
        `/patients/${selectedPatientId}/ai/chat`,
        { message: trimmed }
      );
      setMessages((prev) => [
        ...prev,
        res.data.userMessage,
        res.data.assistantMessage,
      ]);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          'Could not get a response from Gemini AI. Check your API key in application-local.yml.'
      );
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleGenerateVisitSummary = async () => {
    if (!selectedPatientId || sending) return;

    setSending(true);
    setError(null);

    try {
      const res = await api.post<ChatExchangeResponse>(
        `/patients/${selectedPatientId}/ai/visit-summary`
      );
      setMessages((prev) => [
        ...prev,
        res.data.userMessage,
        res.data.assistantMessage,
      ]);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          'Could not generate doctor visit summary.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = async () => {
    if (!selectedPatientId) return;
    if (!window.confirm('Clear all AI chat messages for this family member?')) {
      return;
    }

    try {
      await api.delete(`/patients/${selectedPatientId}/ai/messages`);
      setMessages([]);
    } catch {
      setError('Could not clear chat history.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <span>Gemini AI Health Assistant</span>
            <Sparkles className="w-5 h-5 text-teal-600" />
          </h2>
          <p className="text-sm text-slate-500">
            Ask questions about vitals trends, active medications, or prepare a doctor visit summary.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClearChat}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-rose-600 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 transition"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Chat
          </button>
        )}
      </div>

      {/* Family Member Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Health Context For:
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

      {/* Educational Disclaimer */}
      <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p>
          <strong>Educational Health Companion:</strong> Gemini automatically
          reads <strong>{selectedPatient?.fullName}</strong>'s profile,
          medications, vitals, and report titles to explain trends and help
          prepare doctor questions. Always consult a qualified physician before
          starting, stopping, or changing any treatment.
        </p>
      </div>

      {/* Quick Action Buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={sending}
          onClick={handleGenerateVisitSummary}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 disabled:opacity-50 transition"
        >
          <ClipboardList className="w-3.5 h-3.5" />
          Prepare Doctor Visit Summary
        </button>

        <button
          type="button"
          disabled={sending}
          onClick={() =>
            sendPrompt(
              'Review the recent health metrics and vitals trends. Are the readings within normal ranges, and what should we highlight to a doctor?'
            )
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition"
        >
          <Activity className="w-3.5 h-3.5 text-rose-600" />
          Explain Recent Vitals
        </button>

        <button
          type="button"
          disabled={sending}
          onClick={() =>
            sendPrompt(
              'Summarize the current active medications, daily schedule, and meal instructions, and list helpful questions to ask at the next checkup.'
            )
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition"
        >
          <Pill className="w-3.5 h-3.5 text-sky-600" />
          Review Medication Schedule
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Chat Conversation Window */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loadingHistory ? (
            <p className="text-sm text-slate-500 text-center py-12">
              Loading conversation history...
            </p>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-2">
              <div className="p-3 bg-teal-50 text-teal-600 rounded-2xl">
                <Bot className="w-8 h-8" />
              </div>
              <h3 className="font-semibold text-slate-900">
                Ask anything about {selectedPatient?.fullName}'s health records
              </h3>
              <p className="text-xs text-slate-500">
                Click one of the quick buttons above or type a question below—for
                example, asking about blood sugar patterns, blood pressure
                readings, or preparing a summary for your doctor.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'USER';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${
                    isUser ? 'flex-row-reverse' : ''
                  }`}
                >
                  <div
                    className={`p-2 rounded-xl shrink-0 ${
                      isUser
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-teal-700'
                    }`}
                  >
                    {isUser ? (
                      <User className="w-4 h-4" />
                    ) : (
                      <Bot className="w-4 h-4" />
                    )}
                  </div>

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    <FormattedMessage text={msg.content} />
                    <div
                      className={`text-[10px] mt-1.5 ${
                        isUser ? 'text-teal-100 text-right' : 'text-slate-400'
                      }`}
                    >
                      {formatTime(msg.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-slate-100 text-teal-700 shrink-0">
                <Bot className="w-4 h-4 animate-pulse" />
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-500">
                Reviewing {selectedPatient?.fullName}'s records with Gemini...
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Message Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 p-3.5 flex items-center gap-2 bg-slate-50/70 rounded-b-2xl"
        >
          <input
            type="text"
            disabled={sending}
            placeholder={`Ask a health question for ${
              selectedPatient?.fullName || 'this family member'
            }...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}