import { useState, useEffect, useCallback, useRef } from 'react';
import { FiClock, FiAlertTriangle } from 'react-icons/fi';

const CountdownTimer = ({ targetTime, onExpire, label = "Time Remaining", variant = "default" }) => {
  const [timeLeft, setTimeLeft] = useState(null);
  const hasExpiredRef = useRef(false);

  const calculateTimeLeft = useCallback(() => {
    if (!targetTime) return null;
    
    // Parse the target time - MongoDB sends UTC time
    let target;
    if (typeof targetTime === 'string') {
      // Ensure the time is parsed as UTC
      if (!targetTime.endsWith('Z') && !targetTime.includes('+')) {
        target = new Date(targetTime + 'Z').getTime();
      } else {
        target = new Date(targetTime).getTime();
      }
    } else {
      target = new Date(targetTime).getTime();
    }
    
    const now = Date.now();
    const difference = target - now;

    if (difference <= 0) {
      return { hours: 0, minutes: 0, seconds: 0, expired: true, totalSeconds: 0 };
    }

    const totalSeconds = Math.floor(difference / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return {
      hours,
      minutes,
      seconds,
      expired: false,
      totalSeconds
    };
  }, [targetTime]);

  useEffect(() => {
    if (!targetTime) return;
    
    hasExpiredRef.current = false;
    setTimeLeft(calculateTimeLeft());

    const timer = setInterval(() => {
      const newTimeLeft = calculateTimeLeft();
      setTimeLeft(newTimeLeft);
      
      if (newTimeLeft?.expired && !hasExpiredRef.current) {
        hasExpiredRef.current = true;
        if (onExpire) onExpire();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [targetTime, calculateTimeLeft, onExpire]);

  if (!timeLeft) return null;

  const formatNumber = (num) => String(num).padStart(2, '0');

  // Determine urgency level
  const isExpired = timeLeft.expired;
  const isUrgent = !isExpired && timeLeft.totalSeconds < 120; // Less than 2 minutes
  const isWarning = !isExpired && !isUrgent && timeLeft.totalSeconds < 300; // Less than 5 minutes

  // Color configurations based on state
  const getColors = () => {
    if (isExpired) return { bg: 'from-red-900/50 to-red-800/50', border: 'border-red-500/50', text: 'text-red-400', glow: 'shadow-red-500/30' };
    if (isUrgent) return { bg: 'from-red-900/30 to-orange-900/30', border: 'border-red-500/50', text: 'text-red-400', glow: 'shadow-red-500/20' };
    if (isWarning) return { bg: 'from-amber-900/30 to-orange-900/30', border: 'border-amber-500/50', text: 'text-amber-400', glow: 'shadow-amber-500/20' };
    return { bg: 'from-slate-800/50 to-slate-700/50', border: 'border-slate-600/50', text: 'text-slate-300', glow: '' };
  };

  const colors = getColors();

  // Compact variant for inline display
  if (variant === "compact") {
    return (
      <div className={`flex items-center gap-2 font-mono ${colors.text}`}>
        <FiClock className={isUrgent || isExpired ? 'animate-pulse' : ''} />
        <span className="font-bold">
          {timeLeft.hours > 0 && `${formatNumber(timeLeft.hours)}:`}
          {formatNumber(timeLeft.minutes)}:{formatNumber(timeLeft.seconds)}
        </span>
        {(isUrgent || isExpired) && <FiAlertTriangle className="text-red-400 animate-pulse" />}
      </div>
    );
  }

  return (
    <div className={`bg-gradient-to-r ${colors.bg} rounded-2xl p-4 border ${colors.border} ${colors.glow} shadow-lg`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <FiClock className={`${colors.text} ${isUrgent || isExpired ? 'animate-pulse' : ''}`} />
          <span className="text-sm font-medium text-slate-400">{label}</span>
        </div>
        {(isUrgent || isExpired) && (
          <div className="flex items-center gap-1 text-red-400 text-xs font-medium animate-pulse">
            <FiAlertTriangle /> {isExpired ? 'EXPIRED' : 'EXPIRING SOON'}
          </div>
        )}
      </div>
      
      <div className="flex items-center justify-center gap-2">
        {timeLeft.hours > 0 && (
          <>
            <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl bg-slate-900/50 border ${colors.border}`}>
              <span className={`text-2xl font-bold font-mono ${colors.text}`}>{formatNumber(timeLeft.hours)}</span>
              <span className="text-xs text-slate-500">HRS</span>
            </div>
            <span className={`text-2xl font-bold ${colors.text}`}>:</span>
          </>
        )}
        <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl bg-slate-900/50 border ${colors.border}`}>
          <span className={`text-2xl font-bold font-mono ${colors.text}`}>{formatNumber(timeLeft.minutes)}</span>
          <span className="text-xs text-slate-500">MIN</span>
        </div>
        <span className={`text-2xl font-bold ${colors.text}`}>:</span>
        <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl bg-slate-900/50 border ${colors.border} ${isUrgent ? 'animate-pulse' : ''}`}>
          <span className={`text-2xl font-bold font-mono ${colors.text}`}>{formatNumber(timeLeft.seconds)}</span>
          <span className="text-xs text-slate-500">SEC</span>
        </div>
      </div>

      {isExpired && (
        <p className="text-center text-red-400 text-sm mt-3 font-medium">Token has expired</p>
      )}
    </div>
  );
};

export default CountdownTimer;
