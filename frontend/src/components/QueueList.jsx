import { FiUsers, FiUser, FiClock } from 'react-icons/fi';

const QueueList = ({ queue, currentToken, title = "Queue Status", highlightTokenId = null }) => {
  const getStatusBadge = (status) => {
    const statusMap = {
      'RAISED': { class: 'bg-blue-500/20 text-blue-400 border-blue-500/30', dot: 'bg-blue-400' },
      'ACTIVE': { class: 'bg-blue-500/20 text-blue-400 border-blue-500/30', dot: 'bg-blue-400' },
      'CALLED': { class: 'bg-amber-500/20 text-amber-400 border-amber-500/30 animate-pulse', dot: 'bg-amber-400' },
      'CONFIRMED': { class: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', dot: 'bg-emerald-400' },
      'FINISHED': { class: 'bg-slate-500/20 text-slate-400 border-slate-500/30', dot: 'bg-slate-400' },
      'EXPIRED': { class: 'bg-red-500/20 text-red-400 border-red-500/30', dot: 'bg-red-400' },
      'CANCELLED': { class: 'bg-orange-500/20 text-orange-400 border-orange-500/30', dot: 'bg-orange-400' }
    };
    return statusMap[status] || statusMap['ACTIVE'];
  };

  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-gradient-to-br from-indigo-500/20 to-purple-500/20 rounded-xl flex items-center justify-center border border-indigo-500/30">
          <FiUsers className="text-xl text-indigo-400" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <p className="text-sm text-slate-500">{queue?.length || 0} tokens in queue</p>
        </div>
      </div>
      
      {currentToken && (
        <div className="mb-6 p-4 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 rounded-xl border border-emerald-500/30">
          <div className="flex items-center gap-2 text-emerald-400 mb-2">
            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
            <span className="text-sm font-semibold uppercase tracking-wider">Now Serving</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-4xl font-bold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
              #{currentToken.token_number}
            </span>
            <span className="text-slate-400">
              {currentToken.student_name}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
        {queue && queue.length > 0 ? (
          queue.map((token, index) => {
            const status = getStatusBadge(token.status);
            const isHighlighted = highlightTokenId && token.id === highlightTokenId;
            
            return (
              <div 
                key={token.id} 
                className={`flex items-center justify-between p-3 rounded-xl transition-all duration-300 ${
                  isHighlighted 
                    ? 'bg-indigo-500/20 border border-indigo-500/50 animate-pulse' 
                    : 'bg-slate-800/30 border border-slate-700/50 hover:bg-slate-800/50 hover:border-slate-600/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 flex items-center justify-center rounded-lg ${
                    isHighlighted 
                      ? 'bg-gradient-to-br from-indigo-600 to-purple-600' 
                      : 'bg-slate-700/50'
                  }`}>
                    <span className="font-bold text-white">{token.queue_position || index + 1}</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">#{token.token_number}</span>
                      {isHighlighted && (
                        <span className="text-xs text-indigo-400 font-medium">You</span>
                      )}
                    </div>
                    <span className="text-slate-500 text-sm flex items-center gap-1">
                      <FiUser className="text-xs" />
                      {token.student_name}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${status.class}`}>
                    {token.status}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-10">
            <div className="w-16 h-16 bg-slate-800/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <FiClock className="text-2xl text-slate-600" />
            </div>
            <p className="text-slate-500 font-medium">No tokens in queue</p>
            <p className="text-slate-600 text-sm">Queue is currently empty</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default QueueList;
