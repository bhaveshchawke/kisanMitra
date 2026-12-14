import { useCallback, useEffect, useState } from 'react';
import { CloudRain, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';

const STATUS_TABS = [
  { key: 'needs_expert', label: 'Needs Expert' },
  { key: 'all', label: 'All Cases' },
  { key: 'expert_resolved', label: 'Expert Resolved' },
  { key: 'ai_resolved', label: 'AI Resolved' },
];

export default function ExpertQueue() {
  const [statusFilter, setStatusFilter] = useState('needs_expert');
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState({});
  const [sendingId, setSendingId] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadCases = useCallback(async (status) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/dashboard/cases', { params: { status } });
      setCases(data.cases || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load crop cases.');
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCases(statusFilter);
  }, [statusFilter, loadCases]);

  const updateDraft = (id, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), [field]: value },
    }));
  };

  const handleSendReply = async (cropCase) => {
    const draft = drafts[cropCase._id] || {};
    const replyText = draft.replyText?.trim();
    if (!replyText) return;

    setSendingId(cropCase._id);
    setFeedback('');

    try {
      await api.post(`/dashboard/cases/${cropCase._id}/expert-reply`, {
        replyText,
        updatedCropName: draft.cropName,
        updatedDiseaseName: draft.diseaseName,
      });
      setFeedback(`WhatsApp reply sent to ${cropCase.farmerId?.name || cropCase.farmerId?.phone}.`);
      loadCases(statusFilter);
    } catch (err) {
      setFeedback(err.response?.data?.error || 'Failed to send WhatsApp reply.');
    } finally {
      setSendingId('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#132211]/20 pb-5">
        <div>
          <h1 className="font-display text-4xl font-bold">Human-in-the-Loop Queue</h1>
          <p className="mt-1 text-sm text-[#132211]/75">
            Cases with AI confidence below 70% wait here. Your reply goes straight to the farmer&apos;s
            WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={statusFilter === tab.key ? 'slot-btn-active' : 'slot-btn'}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 border border-[#132211] bg-[#C7EC6B] px-4 py-2.5 text-xs font-semibold">
          <CheckCircle2 className="h-4 w-4" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 border border-[#132211] bg-[#EAECE4] px-4 py-3 text-xs font-semibold">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm">Loading cases...</p>
      ) : cases.length === 0 ? (
        <div className="border border-[#132211]/25 bg-[#EAECE4] p-10 text-center text-sm">
          No crop cases found in this status filter.
        </div>
      ) : (
        <div className="space-y-6">
          {cases.map((c) => {
            const draft = drafts[c._id] || {};
            return (
              <div
                key={c._id}
                className="grid grid-cols-1 border border-[#132211]/30 bg-[#EAECE4] lg:grid-cols-12"
              >
                <div className="lg:col-span-6 p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#132211]/65">
                        {c.farmerId?.villageOrDistrict || c.regionLabel || 'Location pending'} •{' '}
                        {c.farmerId?.phone}
                      </span>
                      <h2 className="font-display text-2xl font-bold mt-0.5">
                        {c.farmerId?.name || 'Kisan Bhai'} — {c.cropName}
                      </h2>
                    </div>
                    <span className="border border-[#132211] bg-[#DCE0D5] px-2.5 py-1 text-xs font-bold">
                      AI: {c.confidenceScore}%
                    </span>
                  </div>

                  {c.imageUrl ? (
                    <div className="h-56 w-full overflow-hidden border border-[#132211]/25">
                      <img
                        src={c.imageUrl}
                        alt={c.cropName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-44 items-center justify-center border border-dashed border-[#132211]/40 text-xs">
                      No image URL stored for this case
                    </div>
                  )}

                  <div className="space-y-1.5 text-xs">
                    <p>
                      <span className="font-semibold">Tentative AI Guess:</span> {c.diseaseName} (
                      {c.severity})
                    </p>
                    <p>
                      <span className="font-semibold">Symptoms:</span> {c.symptomsSummary || '—'}
                    </p>
                    {c.weatherSnapshot?.advisoryText && (
                      <p className="flex items-start gap-1.5 pt-1 text-[#132211]">
                        <CloudRain className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{c.weatherSnapshot.advisoryText}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-6 bg-[#C7EC6B] p-5 sm:p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[#132211]/40 pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">
                        Expert Prescription & WhatsApp Dispatch
                      </span>
                      <span className="text-[11px] font-semibold uppercase">
                        {c.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium">Confirm Crop</label>
                        <input
                          type="text"
                          defaultValue={c.cropName}
                          onChange={(e) => updateDraft(c._id, 'cropName', e.target.value)}
                          className="botanical-input"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium">Confirmed Disease</label>
                        <input
                          type="text"
                          defaultValue={c.diseaseName}
                          onChange={(e) => updateDraft(c._id, 'diseaseName', e.target.value)}
                          className="botanical-input"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Reply in Simple Hinglish / Hindi *
                      </label>
                      <textarea
                        rows={4}
                        value={draft.replyText ?? c.expertReply ?? ''}
                        onChange={(e) => updateDraft(c._id, 'replyText', e.target.value)}
                        placeholder="Write clear diagnosis & spray instructions for WhatsApp..."
                        className="w-full border border-[#132211] bg-[#DCE0D5]/55 p-3 text-xs text-[#132211] placeholder-[#132211]/55 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={sendingId === c._id}
                    onClick={() => handleSendReply(c)}
                    className="pill-btn-dark w-full py-3"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sendingId === c._id ? 'Sending to WhatsApp...' : 'Send Solution to WhatsApp'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
