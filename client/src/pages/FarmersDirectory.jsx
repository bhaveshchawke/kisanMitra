import { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Search } from 'lucide-react';
import api from '../services/api';

export default function FarmersDirectory() {
  const [farmers, setFarmers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState({ cases: [], messages: [] });
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadFarmers = useCallback(async (query = '') => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/dashboard/farmers', { params: { search: query } });
      setFarmers(data.farmers || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load farmers directory.');
      setFarmers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFarmers();
  }, [loadFarmers]);

  const handleSelectFarmer = async (farmer) => {
    setSelected(farmer);
    setLoadingHistory(true);
    try {
      const { data } = await api.get(`/dashboard/farmers/${farmer._id}/history`);
      setHistory({ cases: data.cases || [], messages: data.messages || [] });
    } catch {
      setHistory({ cases: [], messages: [] });
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#132211]/20 pb-5">
        <div>
          <h1 className="font-display text-4xl font-bold">Farmers & Chat Timeline</h1>
          <p className="mt-1 text-sm text-[#132211]/75">
            Search registered WhatsApp farmers, inspect crop treatment logs, and review voice/text
            transcripts.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadFarmers(search);
          }}
          className="flex items-end gap-3"
        >
          <div className="relative w-64">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, phone, or village..."
              className="botanical-input pr-7"
            />
            <Search className="absolute right-0 top-2 h-4 w-4 text-[#132211]/60" />
          </div>
          <button type="submit" className="pill-btn-dark">
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="border border-[#132211] bg-[#EAECE4] px-4 py-3 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6 border border-[#132211]/25 bg-[#EAECE4] p-5">
          {loading ? (
            <p className="py-10 text-center text-xs">Loading farmers...</p>
          ) : farmers.length === 0 ? (
            <p className="py-10 text-center text-xs">No farmers matched your search.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#132211] text-[11px] uppercase tracking-wider">
                  <th className="py-2.5">Farmer</th>
                  <th className="py-2.5">Region</th>
                  <th className="py-2.5">Cases</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#132211]/15">
                {farmers.map((f) => (
                  <tr key={f._id} className={selected?._id === f._id ? 'bg-[#C7EC6B]/55' : ''}>
                    <td className="py-3 pr-2">
                      <p className="font-semibold">{f.name}</p>
                      <p className="text-[11px] text-[#132211]/70">{f.phone}</p>
                    </td>
                    <td className="py-3 pr-2">{f.villageOrDistrict || '—'}</td>
                    <td className="py-3 pr-2 font-bold">{f.caseCount ?? 0}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSelectFarmer(f)}
                        className="slot-btn py-1 px-2.5 text-[11px]"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="lg:col-span-6 bg-[#C7EC6B] p-6 space-y-5">
          {!selected ? (
            <div className="flex h-64 flex-col items-center justify-center text-center text-sm">
              <MessageSquare className="h-7 w-7 mb-2" />
              <p className="font-display font-bold text-lg">Select a Farmer</p>
              <p className="text-xs text-[#132211]/75 mt-1">
                Click &quot;Inspect&quot; on any farmer row to view their WhatsApp chat log and
                crop cases.
              </p>
            </div>
          ) : loadingHistory ? (
            <div className="flex h-64 items-center justify-center text-xs">
              Loading WhatsApp history...
            </div>
          ) : (
            <>
              <div className="border-b border-[#132211]/40 pb-3">
                <h2 className="font-display text-2xl font-bold">{selected.name}</h2>
                <p className="text-xs">
                  {selected.phone} • {selected.villageOrDistrict || 'Location not pinned'}
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider">Crop Case History</h3>
                {history.cases.length === 0 ? (
                  <p className="text-xs">No crop cases logged yet.</p>
                ) : (
                  history.cases.map((c) => (
                    <div key={c._id} className="border border-[#132211] bg-[#DCE0D5]/75 p-3 text-xs">
                      <span className="font-bold">
                        {c.cropName} — {c.diseaseName}
                      </span>{' '}
                      <span className="uppercase text-[10px] font-semibold ml-2">
                        [{c.status.replace('_', ' ')}]
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider">WhatsApp Message Log</h3>
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {history.messages.length === 0 ? (
                    <p className="text-xs">No WhatsApp messages logged yet.</p>
                  ) : (
                    history.messages.map((m) => (
                      <div
                        key={m._id}
                        className={`p-2.5 text-xs border border-[#132211] ${
                          m.direction === 'incoming' ? 'bg-[#DCE0D5]' : 'bg-[#132211] text-white'
                        }`}
                      >
                        <p className="text-[10px] uppercase opacity-70 mb-0.5">
                          {m.direction} • {m.messageType}
                        </p>
                        <p>{m.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
