import { useState, useEffect } from 'react';
import { FiCheck, FiX, FiClock } from 'react-icons/fi';

const PreTurnAlert = ({ positionsAhead, onConfirm, onDecline, timeout = 60 }) => {
  const [timeLeft, setTimeLeft] = useState(timeout);

  useEffect(() => {
    if (timeLeft <= 0) {
      onDecline();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, onDecline]);

  const urgencyLevel = timeLeft <= 15 ? 'urgent' : timeLeft <= 30 ? 'warning' : 'normal';

  const getUrgencyStyles = () => {
    switch (urgencyLevel) {
      case 'urgent':
        return { ring: 'ring-red-500/50', timer: 'text-red-400 bg-red-500/20 border-red-500/30' };
      case 'warning':
        return { ring: 'ring-amber-500/50', timer: 'text-amber-400 bg-amber-500/20 border-amber-500/30' };
      default:
        return { ring: 'ring-indigo-500/50', timer: 'text-slate-300 bg-slate-800/50 border-slate-700/50' };
    }
  };

  const styles = getUrgencyStyles();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className={`bg-slate-900 rounded-3xl shadow-2xl p-8 max-w-md w-full mx-4 animate-slide-up border border-slate-700/50 ring-4 ${styles.ring}`}>
        {/* Timer Badge */}
        <div className={`absolute -top-3 left-1/2 transform -translate-x-1/2 px-4 py-1.5 rounded-full border ${styles.timer} font-mono font-bold text-sm flex items-center gap-2`}>
          <FiClock className={urgencyLevel === 'urgent' ? 'animate-pulse' : ''} />
          {timeLeft}s
        </div>

        {/* Icon */}
        <div className="w-24 h-24 bg-gradient-to-br from-amber-500/20 to-orange-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-amber-500/30 animate-bounce-subtle">
          <span className="text-5xl">🔔</span>
        </div>

        {/* Content */}
        <h3 className="text-3xl font-bold text-white text-center mb-3">Your Turn is Coming!</h3>
        
        <div className="bg-slate-800/50 rounded-2xl p-4 mb-6 border border-slate-700/50">
          <p className="text-center text-slate-300">
            Only <span className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">{positionsAhead}</span> token(s) ahead of you
          </p>
        </div>

        <p className="text-sm text-slate-500 mb-8 text-center">
          Please confirm your availability or let us know if you cannot make it.
          <br />
          <span className={urgencyLevel === 'urgent' ? 'text-red-400 font-medium' : 'text-slate-400'}>
            Auto-declining in {timeLeft} seconds...
          </span>
        </p>

        {/* Actions */}
        <div className="flex gap-4">
          <button 
            onClick={onDecline} 
            className="flex-1 py-4 px-4 bg-slate-800 hover:bg-slate-700 border-2 border-slate-600 hover:border-slate-500 text-slate-300 rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-2"
          >
            <FiX className="text-lg" /> Not Available
          </button>
          <button 
            onClick={onConfirm} 
            className="flex-1 py-4 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300 flex items-center justify-center gap-2 hover:-translate-y-0.5"
          >
            <FiCheck className="text-lg" /> I'm Coming!
          </button>
        </div>
      </div>
    </div>
  );
};

export default PreTurnAlert;
