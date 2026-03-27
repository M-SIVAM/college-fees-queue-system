import { FiDownload, FiCheck, FiX, FiClock, FiUser, FiDollarSign, FiHash } from 'react-icons/fi';

const TokenCard = ({ token, showActions = false, onConfirm, onCancel, onDownload }) => {
  const getStatusConfig = (status) => {
    const configs = {
      'RAISED': { 
        class: 'bg-blue-500/20 text-blue-400 border-blue-500/30', 
        glow: 'shadow-blue-500/20'
      },
      'ACTIVE': { 
        class: 'bg-blue-500/20 text-blue-400 border-blue-500/30', 
        glow: 'shadow-blue-500/20'
      },
      'CALLED': { 
        class: 'bg-amber-500/20 text-amber-400 border-amber-500/30 animate-pulse', 
        glow: 'shadow-amber-500/30'
      },
      'CONFIRMED': { 
        class: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', 
        glow: 'shadow-emerald-500/20'
      },
      'FINISHED': { 
        class: 'bg-slate-500/20 text-slate-400 border-slate-500/30', 
        glow: ''
      },
      'EXPIRED': { 
        class: 'bg-red-500/20 text-red-400 border-red-500/30', 
        glow: ''
      },
      'CANCELLED': { 
        class: 'bg-orange-500/20 text-orange-400 border-orange-500/30', 
        glow: ''
      }
    };
    return configs[status] || configs['ACTIVE'];
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const statusConfig = getStatusConfig(token.status);

  return (
    <div className={`card animate-slide-in ${token.status === 'CALLED' ? 'ring-2 ring-amber-500/50' : ''}`}>
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-widest font-medium mb-1">Token Number</p>
          <p className="text-5xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            #{token.token_number}
          </p>
        </div>
        <span className={`px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider border ${statusConfig.class}`}>
          {token.status}
        </span>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-slate-800/30 rounded-xl p-3 border border-slate-700/50">
          <div className="flex items-center gap-2 text-slate-500 mb-1">
            <FiHash className="text-xs" />
            <span className="text-xs uppercase tracking-wider">Register No</span>
          </div>
          <p className="font-semibold text-white">{token.student_register_number}</p>
        </div>
        <div className="bg-slate-800/30 rounded-xl p-3 border border-slate-700/50">
          <div className="flex items-center gap-2 text-slate-500 mb-1">
            <FiDollarSign className="text-xs" />
            <span className="text-xs uppercase tracking-wider">Pending Fee</span>
          </div>
          <p className="font-semibold text-emerald-400">₹{token.pending_fee_amount?.toLocaleString()}</p>
        </div>
        <div className="bg-slate-800/30 rounded-xl p-3 border border-slate-700/50">
          <div className="flex items-center gap-2 text-slate-500 mb-1">
            <FiClock className="text-xs" />
            <span className="text-xs uppercase tracking-wider">Expected Time</span>
          </div>
          <p className="font-semibold text-white">{formatTime(token.expected_service_time)}</p>
        </div>
        <div className="bg-slate-800/30 rounded-xl p-3 border border-slate-700/50">
          <div className="flex items-center gap-2 text-slate-500 mb-1">
            <FiClock className="text-xs" />
            <span className="text-xs uppercase tracking-wider">Expiry Time</span>
          </div>
          <p className="font-semibold text-red-400">{formatTime(token.expiry_time)}</p>
        </div>
        {token.queue_position && (
          <div className="col-span-2 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 rounded-xl p-3 border border-indigo-500/30">
            <div className="flex items-center gap-2 text-indigo-400 mb-1">
              <FiUser className="text-xs" />
              <span className="text-xs uppercase tracking-wider">Queue Position</span>
            </div>
            <p className="text-2xl font-bold text-white">{token.queue_position}</p>
          </div>
        )}
      </div>

      {/* Download Token Button */}
      {onDownload && ['ACTIVE', 'RAISED', 'CALLED', 'CONFIRMED'].includes(token.status) && (
        <button 
          onClick={onDownload} 
          className="w-full mb-4 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl flex items-center justify-center gap-2 transition-all duration-300 border border-slate-700 hover:border-slate-600"
        >
          <FiDownload /> Download Token PDF
        </button>
      )}

      {/* Actions */}
      {showActions && token.status === 'CALLED' && (
        <div className="flex gap-3 pt-4 border-t border-slate-700/50">
          {onConfirm && (
            <>
              <button 
                onClick={() => onConfirm(true)} 
                className="btn-secondary flex-1"
              >
                <FiCheck className="text-lg" /> I'm Coming
              </button>
              <button 
                onClick={() => onConfirm(false)} 
                className="btn-danger flex-1"
              >
                <FiX className="text-lg" /> Not Available
              </button>
            </>
          )}
        </div>
      )}

      {/* Cancel Button for active tokens */}
      {onCancel && ['ACTIVE', 'RAISED'].includes(token.status) && (
        <button 
          onClick={onCancel} 
          className="w-full mt-4 py-3 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl flex items-center justify-center gap-2 transition-all duration-300 border border-red-500/30 hover:border-red-500/50"
        >
          <FiX /> Cancel Token
        </button>
      )}
    </div>
  );
};

export default TokenCard;
