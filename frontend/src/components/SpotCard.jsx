import React, { useState } from 'react';
import { bookSpot } from '../utils/contract';
import { useToast } from './Toast';

const SpotCard = ({ spot, refreshData }) => {
  const [hours, setHours] = useState(1);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const handleBook = async () => {
    try {
      setLoading(true);
      const costEth = parseFloat(spot.pricePerHour) * hours;
      await bookSpot(spot.id, hours, costEth);
      toast.success(`Spot #${spot.id} booked for ${hours} hour(s)!`, 'Booking Confirmed');
      refreshData();
    } catch (err) {
      console.error(err);
      toast.error(err?.data?.message || err.reason || err.message || 'Transaction failed', 'Booking Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`glass-panel rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1 ${spot.isAvailable ? 'hover:shadow-indigo-500/20' : 'opacity-75'}`}>
      <div className="flex justify-between items-start mb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Spot ID #{spot.id}</span>
          <h3 className="text-xl font-semibold mt-1 text-slate-100">{spot.location}</h3>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-medium tracking-wide ${spot.isAvailable ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
          {spot.isAvailable ? 'AVAILABLE' : 'OCCUPIED'}
        </span>
      </div>

      <div className="flex items-end gap-2 mb-6">
        <span className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
          {spot.pricePerHour}
        </span>
        <span className="text-slate-400 text-sm pb-1 mb-0.5">ETH / hr</span>
      </div>

      {spot.isAvailable ? (
        <div className="space-y-4">
          <div className="flex gap-3 items-center">
            <span className="text-sm text-slate-400">Hours:</span>
            <input 
              type="number" 
              min="1" 
              max="24"
              value={hours}
              onChange={(e) => setHours(Math.max(1, Number(e.target.value)))}
              className="w-20 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-medium"
            />
            <span className="text-sm text-slate-400 font-medium ml-auto">
              Total: {(parseFloat(spot.pricePerHour) * hours).toFixed(4)} ETH
            </span>
          </div>
          
          <button 
            onClick={handleBook}
            disabled={loading}
            className="w-full py-3 px-4 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-medium rounded-xl shadow-lg transition-all active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                Confirming...
              </span>
            ) : 'Book Spot'}
          </button>
        </div>
      ) : (
        <div className="pt-4 border-t border-slate-800">
          <div className="w-full py-3 px-4 bg-slate-800/50 text-slate-400 font-medium rounded-xl text-center border border-slate-700/30">
            Currently In Use
          </div>
        </div>
      )}
    </div>
  );
};

export default SpotCard;
