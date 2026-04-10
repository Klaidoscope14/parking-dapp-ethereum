import React, { useState, useEffect } from 'react';
import { getContractEvents } from '../utils/contract';

const EVENT_CONFIG = {
  SlotRegistered: { icon: '🟢', color: 'text-emerald-400', label: 'Spot Registered' },
  BookingCreated: { icon: '🔵', color: 'text-sky-400', label: 'Booking Created' },
  BookingCancelled: { icon: '🟡', color: 'text-amber-400', label: 'Booking Cancelled' },
  SlotReleased: { icon: '🔴', color: 'text-rose-400', label: 'Spot Released' },
  FundsWithdrawn: { icon: '💰', color: 'text-purple-400', label: 'Funds Withdrawn' },
};

const formatAddr = (a) => a ? `${a.substring(0,6)}...${a.substring(a.length-4)}` : '';

const ActivityLog = ({ refreshKey }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, [refreshKey]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const allEvents = await getContractEvents();
      setEvents(allEvents);
    } catch (err) {
      console.warn("Could not load events:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const renderEventDescription = (evt) => {
    const args = evt.args;
    switch (evt.eventName) {
      case 'SlotRegistered':
        return <><span className="text-white font-medium">Spot #{args.slotId?.toString()}</span> registered at "<span className="text-slate-200">{args.location}</span>" by {formatAddr(args.owner)}</>;
      case 'BookingCreated':
        return <><span className="text-white font-medium">Booking #{args.bookingId?.toString()}</span> for Spot #{args.slotId?.toString()} by {formatAddr(args.user)}</>;
      case 'BookingCancelled':
        return <><span className="text-white font-medium">Booking #{args.bookingId?.toString()}</span> cancelled by {formatAddr(args.user)} — refunded</>;
      case 'SlotReleased':
        return <><span className="text-white font-medium">Booking #{args.bookingId?.toString()}</span> released for Spot #{args.slotId?.toString()}</>;
      case 'FundsWithdrawn':
        return <><span className="text-white font-medium">{formatAddr(args.owner)}</span> withdrew earnings</>;
      default:
        return <span>{evt.eventName}</span>;
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-indigo-400 font-medium animate-pulse">Loading on-chain activity...</div>;
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-20 glass-panel rounded-2xl">
        <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <h3 className="text-xl font-semibold mb-2">No activity yet</h3>
        <p className="text-slate-400">Register and book spots to see on-chain events here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
      {events.map((evt, idx) => {
        const config = EVENT_CONFIG[evt.eventName] || { icon: '⚪', color: 'text-slate-400', label: evt.eventName };
        return (
          <div key={idx} className="glass-panel rounded-xl p-4 flex items-start gap-4 transition-all hover:border-slate-600/50">
            <span className="text-xl flex-shrink-0 mt-0.5">{config.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-bold uppercase tracking-wider ${config.color}`}>{config.label}</span>
                <span className="text-xs text-slate-600">•</span>
                <span className="text-xs text-slate-500 font-mono">Block #{evt.blockNumber}</span>
              </div>
              <p className="text-sm text-slate-400">{renderEventDescription(evt)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ActivityLog;
