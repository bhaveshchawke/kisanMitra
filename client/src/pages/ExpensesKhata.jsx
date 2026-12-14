import { useCallback, useEffect, useState } from 'react';
import { IndianRupee, Receipt } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '../services/api';

export default function ExpensesKhata() {
  const [data, setData] = useState({ summary: { totalInr: 0, totalEntries: 0, byCategory: [] }, expenses: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/expenses');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load Kisan Khata ledger.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  if (loading) {
    return <div className="py-16 text-center text-sm">Loading Kisan Khata Ledger...</div>;
  }

  if (error) {
    return (
      <div className="border border-[#132211] bg-[#EAECE4] p-8 text-center space-y-3">
        <p className="text-sm font-medium">{error}</p>
        <button type="button" onClick={loadLedger} className="pill-btn-dark">
          Retry
        </button>
      </div>
    );
  }

  const { summary, expenses } = data;

  return (
    <div className="space-y-8">
      <div className="border-b border-[#132211]/20 pb-5">
        <h1 className="font-display text-4xl font-bold">Kisan Khata & Input Expenses</h1>
        <p className="mt-1 text-sm text-[#132211]/75">
          Real-time season expenses logged by farmers on WhatsApp (e.g. &quot;dawai 650&quot;,
          &quot;khad 1800&quot;, &quot;beej 2400&quot;).
        </p>
      </div>

      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 bg-[#C7EC6B] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#132211]/40 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Season Spend Summary</span>
            <IndianRupee className="h-4 w-4" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="border border-[#132211] bg-[#132211] p-4 text-white">
              <p className="text-xs uppercase text-[#C7EC6B]">Total Logged Spend</p>
              <p className="font-display mt-2 text-3xl font-bold">₹{summary.totalInr}</p>
            </div>
            <div className="border border-[#132211] p-4">
              <p className="text-xs uppercase">Total Entries</p>
              <p className="font-display mt-2 text-3xl font-bold">{summary.totalEntries}</p>
            </div>
          </div>

          {summary.byCategory.length > 0 && (
            <div className="h-56 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#13221120" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#132211' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#132211' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#DCE0D5',
                      border: '1px solid #132211',
                      color: '#132211',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="totalInr" fill="#132211" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 border border-[#132211]/25 bg-[#EAECE4] p-6 overflow-x-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold">Recent Farmer Entries</h2>
            <Receipt className="h-4 w-4" />
          </div>

          {expenses.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#132211]/75">
              Abhi koi expense entry log nahi hui hai. WhatsApp par &quot;dawai 650&quot; bhej kar
              test karein.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#132211] text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 pr-3">Farmer</th>
                  <th className="py-2.5 pr-3">Category & Crop</th>
                  <th className="py-2.5 pr-3">Note</th>
                  <th className="py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#132211]/15">
                {expenses.map((e) => (
                  <tr key={e._id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold">{e.farmerId?.name || 'Farmer'}</p>
                      <p className="text-[11px] text-[#132211]/65">{e.farmerId?.phone}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="border border-[#132211] px-2 py-0.5 text-[10px] font-bold uppercase mr-2">
                        {e.category}
                      </span>
                      <span>{e.cropName}</span>
                    </td>
                    <td className="py-3 pr-3 text-[#132211]/80">{e.note}</td>
                    <td className="py-3 text-right font-bold">₹{e.amountInr}</td>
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
