import { FiBell, FiX, FiCheck, FiAlertCircle, FiInfo } from 'react-icons/fi';

const NotificationPopup = ({ notification, onClose }) => {
  const getTypeConfig = (type) => {
    switch (type) {
      case 'token_called':
        return { 
          bg: 'from-amber-900/90 to-orange-900/90', 
          border: 'border-amber-500/50',
          icon: '🔔',
          iconBg: 'bg-amber-500/20',
          text: 'text-amber-400'
        };
      case 'PRE_TURN':
      case 'next_in_line':
        return { 
          bg: 'from-amber-900/90 to-yellow-900/90', 
          border: 'border-yellow-500/50',
          icon: '⏰',
          iconBg: 'bg-yellow-500/20',
          text: 'text-yellow-400'
        };
      case 'payment_complete':
        return { 
          bg: 'from-emerald-900/90 to-teal-900/90', 
          border: 'border-emerald-500/50',
          icon: '✅',
          iconBg: 'bg-emerald-500/20',
          text: 'text-emerald-400'
        };
      case 'token_expired':
      case 'token_cancelled':
        return { 
          bg: 'from-red-900/90 to-rose-900/90', 
          border: 'border-red-500/50',
          icon: '❌',
          iconBg: 'bg-red-500/20',
          text: 'text-red-400'
        };
      case 'ready_check':
        return { 
          bg: 'from-purple-900/90 to-indigo-900/90', 
          border: 'border-purple-500/50',
          icon: '🤔',
          iconBg: 'bg-purple-500/20',
          text: 'text-purple-400'
        };
      default:
        return { 
          bg: 'from-indigo-900/90 to-blue-900/90', 
          border: 'border-indigo-500/50',
          icon: 'ℹ️',
          iconBg: 'bg-indigo-500/20',
          text: 'text-indigo-400'
        };
    }
  };

  const config = getTypeConfig(notification.type);

  return (
    <div className={`fixed top-4 right-4 z-50 max-w-sm p-4 rounded-2xl border backdrop-blur-xl shadow-2xl animate-slide-in bg-gradient-to-r ${config.bg} ${config.border}`}>
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${config.iconBg}`}>
          <span className="text-xl">{config.icon}</span>
        </div>
        <div className="flex-1">
          <p className="font-semibold text-white">{notification.message}</p>
          {notification.token_number && (
            <p className={`text-sm mt-1 ${config.text}`}>Token #{notification.token_number}</p>
          )}
          {notification.receipt_number && (
            <p className="text-sm mt-1 text-slate-400">Receipt: {notification.receipt_number}</p>
          )}
        </div>
        <button 
          onClick={onClose} 
          className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
        >
          <FiX />
        </button>
      </div>
    </div>
  );
};

export default NotificationPopup;
