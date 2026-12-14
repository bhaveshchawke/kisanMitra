import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { RefreshCw } from 'lucide-react';
import api from '../services/api';

export default function Overview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cronNotice, setCronNotice] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/overview');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard overview from server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleRunFollowUps = async () => {
    setCronNotice('');
    try {
      const res = await api.post('/dashboard/followups/trigger');
      setCronNotice(`Follow-up batch completed: ${res.data.processed} farmers messaged.`);
    } catch (err) {
      setCronNotice(err.response?.data?.error || 'Could not trigger follow-up batch.');
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm">Loading KrishiMitra Analytics...</div>;
  }

  if (error || !data) {
    return (
      <div className="border border-[#132211] bg-[#EAECE4] p-8 text-center space-y-4">
        <p className="text-sm font-medium">{error || 'Unable to load overview data.'}</p>
        <button type="button" onClick={loadOverview} className="pill-btn-dark">
          Retry
        </button>
      </div>
    );
  }

  const { kpis, diseaseDistribution, recentCases } = data;

  return (
    <div className="space-y-10">
      <div className="h-52 w-full overflow-hidden border border-[#132211]/15 sm:h-64">
        <img
          src="https://images.unsplash.com/photo-1530836369250-ef72a3f5cda8?auto=format&fit=crop&w=1600&q=80"
          alt="KrishiMitra greenhouse and crop monitoring"
          className="h-full w-full object-cover"
        />
      </div>

      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <h1 className="font-display text-4xl font-bold leading-[0.98] sm:text-5xl">
              Precision Crop
              <br />
              Triage
            </h1>
            <p className="text-sm leading-relaxed text-[#132211]/80 max-w-sm">
              WhatsApp voice notes, blurry-photo checks, Open-Meteo 48-hour spray warnings, and
              automated 4-day recovery follow-ups unified in one expert workspace.
            </p>
          </div>

          <div className="space-y-2">
            <button type="button" onClick={handleRunFollowUps} className="slot-btn">
              <span className="inline-flex items-center gap-2">
                <RefreshCw className="h-3.5 w-3.5" />
                Run 4-Day Recovery Check-Ins Now
              </span>
            </button>
            {cronNotice && <p className="text-xs font-medium text-[#132211]">{cronNotice}</p>}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#C7EC6B] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-[#132211]/40 pb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Live Field Telemetry
            </span>
            <span className="text-xs font-medium">WhatsApp Cloud API + Gemini Vision</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="border border-[#132211] p-4">
              <p className="text-xs font-medium uppercase tracking-wide">Registered Farmers</p>
              <p className="font-display mt-2 text-3xl font-bold">{kpis.totalFarmers}</p>
            </div>
            <div className="border border-[#132211] p-4">
              <p className="text-xs font-medium uppercase tracking-wide">Total Crop Cases</p>
              <p className="font-display mt-2 text-3xl font-bold">{kpis.totalCases}</p>
            </div>
            <div className="border border-[#132211] bg-[#132211] p-4 text-white">
              <p className="text-xs font-medium uppercase tracking-wide text-[#C7EC6B]">
                Pending Expert Queue
              </p>
              <p className="font-display mt-2 text-3xl font-bold">{kpis.pendingExpertReviews}</p>
            </div>
            <div className="border border-[#132211] p-4">
              <p className="text-xs font-medium uppercase tracking-wide">15km Outbreak Zones</p>
              <p className="font-display mt-2 text-3xl font-bold">{kpis.activeOutbreakClusters}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link to="/expert-queue" className="pill-btn-dark w-full text-center">
              Review Pending Queue
            </Link>
            <Link to="/outbreak-map" className="slot-btn w-full text-center font-semibold py-2.5">
              Inspect Outbreak Radar
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 border border-[#132211]/25 bg-[#EAECE4] p-6">
          <h2 className="font-display text-xl font-bold mb-1">Top Reported Diseases</h2>
          <p className="text-xs text-[#132211]/70 mb-5">Aggregated from WhatsApp crop diagnoses</p>

          {diseaseDistribution.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#132211]/70">No crop cases logged yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={diseaseDistribution} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#13221120" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#132211' }} />
                  <YAxis
                    type="category"
                    dataKey="disease"
                    width={125}
                    tick={{ fontSize: 11, fill: '#132211' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#C7EC6B',
                      border: '1px solid #132211',
                      color: '#132211',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#132211" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 border border-[#132211]/25 bg-[#EAECE4] p-6 overflow-x-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-bold">Recent WhatsApp Cases</h2>
              <p className="text-xs text-[#132211]/70">Latest farmer uploads & AI confidence</p>
            </div>
            <Link to="/farmers" className="text-xs font-semibold underline underline-offset-4">
              View All Farmers
            </Link>
          </div>

          {recentCases.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#132211]/70">
              No WhatsApp crop cases recorded yet.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#132211] text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 pr-3">Farmer</th>
                  <th className="py-2.5 pr-3">Crop & Disease</th>
                  <th className="py-2.5 pr-3">Confidence</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#132211]/15">
                {recentCases.map((c) => (
                  <tr key={c._id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold">{c.farmerId?.name || 'Farmer'}</p>
                      <p className="text-[11px] text-[#132211]/65">
                        {c.regionLabel || c.farmerId?.villageOrDistrict || c.farmerId?.phone}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium">{c.cropName}</p>
                      <p className="text-[11px] text-[#132211]/75">{c.diseaseName}</p>
                    </td>
                    <td className="py-3 pr-3 font-semibold">{c.confidenceScore}%</td>
                    <td className="py-3">
                      <span
                        className={`inline-block border border-[#132211] px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          c.status === 'needs_expert'
                            ? 'bg-[#C7EC6B]'
                            : c.status === 'followed_up'
                              ? 'bg-[#132211] text-white'
                              : 'bg-transparent'
                        }`}
                      >
                        {c.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
