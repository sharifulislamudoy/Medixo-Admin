// components/admin/SetCutoffTimeButton.tsx
'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

// "06:30" ↔ minutes after midnight
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
// saved time → what a datetime-local box shows, in this computer's time zone (as it is read back on save)
const toLocalInput = (iso: string | null | undefined) => {
  // (a cleared period used to be saved as 1970)
  if (!iso || new Date(iso).getTime() <= 0) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export default function SetCutoffTimeButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [morning, setMorning] = useState('06:00');
  const [evening, setEvening] = useState('12:00');
  const [minAfter, setMinAfter] = useState('11:00');
  const [minAmount, setMinAmount] = useState<number>(0);
  const [offStart, setOffStart] = useState<string>('');
  const [offEnd, setOffEnd] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Load current settings when modal opens
  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        setMorning(toTime(data.morningCutoffMinutes ?? 360));
        setEvening(toTime(data.eveningCutoffMinutes ?? 720));
        setMinAfter(toTime((data.dailyCutoffHour ?? 11) * 60 + (data.dailyCutoffMinute ?? 0)));
        setMinAmount(data.minFirstOrderAmount ?? 0);
        setOffStart(toLocalInput(data.orderOffStart));
        setOffEnd(toLocalInput(data.orderOffEnd));
      })
      .catch(() => toast.error('Failed to load settings'));
  }, [isOpen]);

  const handleSave = async () => {
    if (!morning || !evening || !minAfter) return void toast.error('Fill in every time');
    if (toMinutes(morning) >= toMinutes(evening)) return void toast.error('The Morning cutoff must be earlier than the Evening cutoff');
    setLoading(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          morningCutoffMinutes: toMinutes(morning),
          eveningCutoffMinutes: toMinutes(evening),
          dailyCutoffHour: Math.floor(toMinutes(minAfter) / 60),
          dailyCutoffMinute: toMinutes(minAfter) % 60,
          minFirstOrderAmount: minAmount,
          orderOffStart: offStart ? new Date(offStart).toISOString() : null,
          orderOffEnd: offEnd ? new Date(offEnd).toISOString() : null,
        }),
      });

      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Failed to save');
      toast.success('Settings updated');
      setIsOpen(false);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="px-4 py-2 bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white rounded-lg hover:opacity-90"
      >
        Cutoff & Orders Settings
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl p-4 sm:p-6 w-full max-w-lg"
            >
              <h2 className="text-2xl text-black font-bold mb-6">Order Settings</h2>

              {/* Until when a shop can order for that day's delivery */}
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700">Delivery slot cutoffs</p>
                <p className="mb-2 text-xs text-gray-500">Shops can choose today&apos;s delivery until these times (Dhaka time). After that they get the next one.</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-gray-500">
                    Morning: order before
                    <input
                      type="time"
                      value={morning}
                      onChange={e => setMorning(e.target.value)}
                      className="mt-1 w-full border text-sm text-gray-700 rounded-lg px-3 py-2"
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    Evening: order before
                    <input
                      type="time"
                      value={evening}
                      onChange={e => setEvening(e.target.value)}
                      className="mt-1 w-full border text-sm text-gray-700 rounded-lg px-3 py-2"
                    />
                  </label>
                </div>
              </div>

              {/* Minimum first order, from a time of day */}
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700">Minimum first order</p>
                <p className="mb-2 text-xs text-gray-500">A shop&apos;s first order after this time must be at least this amount. 0 = no minimum. This does not change delivery.</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-gray-500">
                    Applies after
                    <input
                      type="time"
                      value={minAfter}
                      onChange={e => setMinAfter(e.target.value)}
                      className="mt-1 w-full border text-sm text-gray-700 rounded-lg px-3 py-2"
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    Amount (৳)
                    <input
                      type="number"
                      min={0}
                      value={minAmount}
                      onChange={e => setMinAmount(Number(e.target.value))}
                      className="mt-1 w-full border text-sm text-gray-700 rounded-lg px-3 py-2"
                      placeholder="0"
                    />
                  </label>
                </div>
              </div>

              {/* Order Off Period */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Orders Off Period (optional)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-xs text-gray-500">Start</span>
                    <input
                      type="datetime-local"
                      value={offStart}
                      onChange={e => setOffStart(e.target.value)}
                      className="w-full border text-gray-700 rounded-lg px-3 py-2"
                    />
                  </div>
                  <div>
                    <span className="text-xs text-gray-500">End</span>
                    <input
                      type="datetime-local"
                      value={offEnd}
                      onChange={e => setOffEnd(e.target.value)}
                      className="w-full text-gray-700 border rounded-lg px-3 py-2"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOffStart('');
                    setOffEnd('');
                  }}
                  className="text-sm text-red-500 mt-1 hover:underline"
                >
                  Clear off period
                </button>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={loading}
                  className="px-6 py-2 bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white rounded-lg disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
