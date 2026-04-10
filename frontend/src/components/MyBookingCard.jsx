import React, { useState, useEffect } from 'react';
import { cancelBooking, releaseSpot } from '../utils/contract';
import { useToast } from './Toast';

const MyBookingCard = ({ booking, refreshData }) => {
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState('');
  const [isLate, setIsLate] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!booking.active) {
      setTimeLeft('Completed');
      return;
    }

    const interval = setInterval(() => {
      const now = Math.floor(Date.now() / 1000);
      const end = booking.endTime;
      
      if (now > end) {
        setIsLate(true);
        setTimeLeft('⚠️ Time Exceeded — Penalty Applies');
      } else {
        const diff = end - now;
        const h = Math.floor(diff / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const s = diff % 60;
        setTimeLeft(`${h}h ${m}m ${s}s remaining`);
        setIsLate(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [booking.endTime, booking.active]);

  const handleCancel = async () => {
    try {
      setLoading(true);
      await cancelBooking(booking.id);
      toast.success("Booking cancelled. 70% refunded to your wallet.", "Refund Issued");
      refreshData();
    } catch (err) {
      console.error(err);
      toast.error(err?.data?.message || err.reason || err.message || "Failed", "Cancel Failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRelease = async () => {
    try {
      setLoading(true);
      await releaseSpot(booking.id);
      toast.success("Spot released successfully.", "Spot Released");
      refreshData();
    } catch (err) {
      console.error(err);
      toast.error(err?.data?.message || err.reason || err.message || "Failed", "Release Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel relative rounded-2xl p-6 overflow-hidden">
      {!booking.active && (
        <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center z-10">
          <span className="bg-slate-800 text-slate-300 font-medium px-6 py-2 rounded-full border border-slate-700 shadow-xl">
            Archived
          </span>
        </div>
      )}

      <div className="flex justify-between items-center mb-4">
        <div>
          <span className="text-xs uppercase font-bold text-indigo-400">Booking #{booking.id}</span>
          <h4 className="text-lg font-semibold text-slate-100">Spot #{booking.slotId}</h4>
        </div>
        <span className="font-mono bg-slate-800 px-3 py-1.5 rounded border border-slate-700 text-sm font-medium">
          {booking.amountPaid} ETH
        </span>
      </div>

      <div className="mb-6 space-y-1">
        <label className="text-xs text-slate-400 uppercase tracking-widest font-semibold flex items-center gap-2">
          Time Status
          {isLate && booking.active && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>}
        </label>
        <p className={`text-sm font-medium ${isLate ? 'text-rose-400' : 'text-emerald-400'}`}>
          {timeLeft}
        </p>
      </div>

      {booking.active && (
        <div className="flex gap-3">
          <button 
            onClick={handleRelease}
            disabled={loading}
            className="flex-1 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white font-medium rounded-lg shadow-lg shadow-indigo-500/20 transition-all active:scale-95 disabled:opacity-50 text-sm"
          >
            {loading ? '...' : 'Release Spot'}
          </button>
          
          <button 
            onClick={handleCancel}
            disabled={loading || isLate}
            className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium rounded-lg transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed text-sm"
          >
            {loading ? '...' : 'Cancel (-30%)'}
          </button>
        </div>
      )}
    </div>
  );
};

export default MyBookingCard;
