import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Megaphone } from 'lucide-react';
import api from '../services/api';
import OutbreakMap from '../components/OutbreakMap';

export default function OutbreakHeatmap() {
  const [data, setData] = useState({ cases: [], clusters: [] });
  const [crop, setCrop] = useState('');
  const [disease, setDisease] = useState('');
  const [days, setDays] = useState('30');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alertStatus, setAlertStatus] = useState('');

  const fetchOutbreaks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/outbreaks', {
        params: { days, crop, disease },
      });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load regional outbreak data.');
    } finally {
      setLoading(false);
    }
  }, [days, crop, disease]);

  useEffect(() => {
    fetchOutbreaks();
  }, [fetchOutbreaks]);

  const handleBroadcast = async (cluster) => {
    setAlertStatus('');
    try {
      const res = await api.post('/dashboard/outbreaks/alert', {
        latitude: cluster.center[0],
        longitude: cluster.center[1],
        cropName: cluster.cropName,
        diseaseName: cluster.diseaseName,
      });
      setAlertStatus(res.data.message);
    } catch (err) {
      setAlertStatus(err.response?.data?.error || 'Failed to send regional broadcast alert.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#132211]/20 pb-5">
        <h1 className="font-display text-4xl font-bold">Regional Outbreak Radar (2dsphere)</h1>
        <p className="mt-1 text-sm text-[#132211]/75">
          Geo-spatial cluster detection flags zones where 3+ farmers report the same disease within
          a 15 km radius.
        </p>
      </div>

      {error && (
        <div className="border border-[#132211] bg-[#EAECE4] px-4 py-3 text-xs font-semibold">
          {error}
        </div>
      )}

      {alertStatus && (
        <div className="border border-[#132211] bg-[#C7EC6B] px-4 py-3 text-xs font-semibold">
          {alertStatus}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="flex h-[460px] items-center justify-center border border-[#132211]/30 bg-[#EAECE4] text-sm">
              Loading Outbreak Map...
            </div>
          ) : (
            <OutbreakMap cases={data.cases} clusters={data.clusters} />
          )}
          <div className="flex flex-wrap gap-4 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#B91C1C] border border-[#132211]" />
              High Severity / Outbreak
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#D97706] border border-[#132211]" />
              Medium / Needs Review
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#15803D] border border-[#132211]" />
              Resolved / Followed Up
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#C7EC6B] border border-[#132211]" />
              15 km Outbreak Zone
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#C7EC6B] p-6 space-y-6">
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold">Filter & Broadcast Alerts</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium">Crop</label>
                <input
                  type="text"
                  value={crop}
                  onChange={(e) => setCrop(e.target.value)}
                  placeholder="e.g. Soybean"
                  className="botanical-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Disease</label>
                <input
                  type="text"
                  value={disease}
                  onChange={(e) => setDisease(e.target.value)}
                  placeholder="e.g. Mosaic"
                  className="botanical-input"
                />
              </div>
            </div>

            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-medium">Time Window</label>
                <select
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                  className="botanical-input"
                >
                  <option value="7">Last 7 Days</option>
                  <option value="30">Last 30 Days</option>
                  <option value="90">Last 90 Days</option>
                </select>
              </div>
              <button type="button" onClick={fetchOutbreaks} className="pill-btn-dark">
                Apply Filter
              </button>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#132211]/30 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider">Detected Clusters</h3>
            {data.clusters.length === 0 ? (
              <p className="text-xs">No geo-tagged clusters match current filters.</p>
            ) : (
              data.clusters.map((cl) => (
                <div
                  key={cl.clusterId}
                  className="border border-[#132211] bg-[#DCE0D5]/70 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold">
                        {cl.cropName} — {cl.diseaseName}
                      </p>
                      <p className="text-xs text-[#132211]/75">{cl.regionLabel}</p>
                    </div>
                    {cl.isOutbreak && (
                      <span className="inline-flex items-center gap-1 bg-[#132211] px-2 py-0.5 text-[10px] font-bold uppercase text-[#C7EC6B]">
                        <AlertTriangle className="h-3 w-3" />
                        Outbreak
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span>
                      Cases: <strong>{cl.caseCount}</strong> ({cl.highSeverityCount} high)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBroadcast(cl)}
                      className="pill-btn-dark px-4 py-1.5 text-[11px]"
                    >
                      <Megaphone className="h-3 w-3" />
                      Send Preventive Alert
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
