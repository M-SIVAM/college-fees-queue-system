import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiLogOut, FiClock, FiHash, FiUser, FiDownload, 
  FiCheckCircle, FiAlertCircle, FiX, FiCheck, FiLoader,
  FiUsers, FiCalendar, FiBell, FiVolume2, FiVolumeX,
  FiRefreshCw, FiChevronRight, FiAlertTriangle
} from 'react-icons/fi';
import { studentAPI, respondReadyCheck } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWebSocket } from '../context/WebSocketContext';
import toast from 'react-hot-toast';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, userData } = useAuth();
  const { 
    isConnected, 
    queueUpdate, 
    notification, 
    clearNotification,
    readyCheck,
    clearReadyCheck,
    tokenCalled,
    clearTokenCalled
  } = useWebSocket();
  
  const [activeToken, setActiveToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [raisingToken, setRaisingToken] = useState(false);
  const [currentServing, setCurrentServing] = useState(null);
  const [queueList, setQueueList] = useState([]);
  const [tokenHistory, setTokenHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [readyCheckTimer, setReadyCheckTimer] = useState(60);
  const [respondingToCheck, setRespondingToCheck] = useState(false);
  const [confirmingArrival, setConfirmingArrival] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showTokenCalledModal, setShowTokenCalledModal] = useState(false);
  const [expiryCountdown, setExpiryCountdown] = useState(null);
  const [cabinStatus, setCabinStatus] = useState({ status: 'OPEN', canRaiseToken: true, message: '' });
  
  const audioRef = useRef(null);

  // Initialize audio for notifications
  useEffect(() => {
    // Create a simple beep sound using AudioContext
    const createBeep = () => {
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.3;
        
        oscillator.start();
        setTimeout(() => {
          oscillator.stop();
          audioContext.close();
        }, 200);
      } catch (e) {
        console.log('Audio not supported');
      }
    };
    audioRef.current = createBeep;
  }, []);

  // Play notification sound
  const playSound = () => {
    if (!soundEnabled) return;
    if (audioRef.current) {
      audioRef.current();
    }
  };

  useEffect(() => {
    fetchActiveToken();
    fetchQueueStatus();
    fetchTokenHistory();
    const interval = setInterval(fetchQueueStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  // Update countdown timer for expiry
  useEffect(() => {
    if (activeToken?.expiry_time) {
      const updateCountdown = () => {
        const now = new Date();
        const expiry = new Date(activeToken.expiry_time);
        const diff = expiry - now;
        
        if (diff > 0) {
          const minutes = Math.floor(diff / 60000);
          const seconds = Math.floor((diff % 60000) / 1000);
          setExpiryCountdown({ minutes, seconds, total: diff });
        } else {
          setExpiryCountdown(null);
        }
      };
      
      updateCountdown();
      const timer = setInterval(updateCountdown, 1000);
      return () => clearInterval(timer);
    } else {
      setExpiryCountdown(null);
    }
  }, [activeToken]);

  useEffect(() => {
    if (queueUpdate) {
      fetchActiveToken();
      fetchQueueStatus();
      if (queueUpdate.queue) {
        setQueueList(queueUpdate.queue);
      }
      if (queueUpdate.current_token) {
        setCurrentServing(queueUpdate.current_token);
      }
      if (queueUpdate.cabin_status) {
        setCabinStatus({ 
          status: queueUpdate.cabin_status.status, 
          canRaiseToken: queueUpdate.cabin_status.can_raise_token[0],
          message: queueUpdate.cabin_status.can_raise_token[1] || ''
        });
      }
    }
  }, [queueUpdate]);

  useEffect(() => {
    if (notification) {
      playSound();
      
      const icon = notification.type === 'payment_complete' ? '✅' : 
                   notification.type === 'token_expired' ? '⏱️' : 
                   notification.type === 'token_cancelled' ? '❌' : 
                   notification.type === 'next_in_line' ? '🚨' : 
                   notification.type === 'ready_check' ? '⏱️' : 
                   notification.type === 'pre_turn_alert' ? '⚡' : 'ℹ️';

      toast(notification.message, {
        icon,
        duration: notification.type === 'pre_turn_alert' ? 8000 : 6000,
        style: {
          background: '#FFFFFF',
          color: '#1e293b',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        }
      });
      clearNotification();
    }
  }, [notification]);

  // Handle token called
  useEffect(() => {
    if (tokenCalled) {
      playSound();
      setShowTokenCalledModal(true);
    }
  }, [tokenCalled]);

  // Ready check timer
  useEffect(() => {
    if (readyCheck) {
      playSound();
      setReadyCheckTimer(readyCheck.timeout_seconds || 60);
      const timer = setInterval(() => {
        setReadyCheckTimer(prev => {
          if (prev <= 1) {
            handleReadyCheckResponse(false);
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [readyCheck]);
  
  const fetchActiveToken = async () => {
    try {
      const response = await studentAPI.getActiveToken();
      setActiveToken(response.data);
    } catch (error) {
      setActiveToken(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchQueueStatus = async () => {
    try {
      const response = await studentAPI.getQueueStatus();
      if (response.data) {
        setCurrentServing(response.data.current_token);
        setQueueList(response.data.queue || []);
      }
    } catch (error) {
      console.error('Error fetching queue status:', error);
    }
  };

  const fetchTokenHistory = async () => {
    try {
      const response = await studentAPI.getTokenHistory();
      setTokenHistory(response.data || []);
    } catch (error) {
      console.error('Error fetching history:', error);
    }
  };

  const handleRaiseToken = async () => {
    setRaisingToken(true);
    try {
      const response = await studentAPI.raiseToken();
      setActiveToken(response.data);
      playSound();
      toast.success('🎫 Token raised successfully! You are now in the queue.');
      fetchQueueStatus();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to raise token');
    } finally {
      setRaisingToken(false);
    }
  };

  const handleConfirmArrival = async () => {
    setConfirmingArrival(true);
    try {
      await studentAPI.confirmArrival(true);
      toast.success('✅ Your arrival has been confirmed! Please proceed to the counter.');
      setShowTokenCalledModal(false);
      if (clearTokenCalled) clearTokenCalled();
      fetchActiveToken();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to confirm arrival');
    } finally {
      setConfirmingArrival(false);
    }
  };

  const handleCancelToken = async () => {
    try {
      await studentAPI.cancelToken();
      toast.success('Token cancelled');
      setActiveToken(null);
      setShowTokenCalledModal(false);
      if (clearTokenCalled) clearTokenCalled();
      fetchQueueStatus();
    } catch (error) {
      toast.error('Failed to cancel token');
    }
  };

  const handleDownloadReceipt = async () => {
    try {
      const response = await studentAPI.downloadReceipt();
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `token_${activeToken.token_number}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Receipt downloaded!');
    } catch (error) {
      toast.error('Failed to download receipt');
    }
  };

  const handleReadyCheckResponse = async (confirmed) => {
    setRespondingToCheck(true);
    try {
      await respondReadyCheck(confirmed);
      clearReadyCheck();
      if (confirmed) {
        toast.success('✅ Great! Stay ready for your turn.');
      } else {
        toast('Your token has been cancelled.', { icon: '❌' });
        fetchActiveToken();
      }
    } catch (error) {
      toast.error('Failed to respond');
    } finally {
      setRespondingToCheck(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/student/login');
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ACTIVE':
      case 'RAISED':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'CALLED':
        return 'bg-blue-100 text-blue-800 border-blue-200 animate-pulse';
      case 'CONFIRMED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'FINISHED':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'CANCELLED':
      case 'EXPIRED':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  const formatStatus = (status) => {
    const statusMap = {
      'ACTIVE': '⏳ Waiting in Queue',
      'RAISED': '⏳ Waiting in Queue',
      'CALLED': '📢 Your Turn! Please Confirm',
      'CONFIRMED': '✅ Confirmed - Proceed to Counter',
      'FINISHED': '✔️ Completed',
      'CANCELLED': '❌ Cancelled',
      'EXPIRED': '⏱️ Expired'
    };
    return statusMap[status] || status;
  };

  const formatTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const getEstimatedWaitTime = () => {
    if (!activeToken?.queue_position) return null;
    const position = activeToken.queue_position;
    const minutesPerToken = 3; 
    const totalMinutes = (position - 1) * minutesPerToken;
    
    if (totalMinutes < 1) return 'Your turn is next!';
    if (totalMinutes < 60) return `~${totalMinutes} minutes`;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `~${hours}h ${mins}m`;
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Token Called Modal */}
      {(showTokenCalledModal || (activeToken?.status === 'CALLED')) && (
        <div className="fixed inset-0 bg-dark-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl p-6 text-center transform transition-all scale-100">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6 ring-4 ring-emerald-50">
              <FiBell className="text-4xl text-emerald-600 animate-bounce" />
            </div>
            
            <h2 className="text-3xl font-bold text-dark-900 mb-2">It's Your Turn!</h2>
            <p className="text-slate-500 mb-2">Token #{activeToken?.token_number || tokenCalled?.token_number}</p>
            <p className="text-emerald-600 font-medium mb-6">Please proceed to the payment counter</p>
            
            <div className="bg-slate-50 rounded-xl p-4 mb-6 text-left border border-slate-100">
              <p className="text-slate-500 text-sm mb-1">Please confirm your availability:</p>
              <ul className="text-sm space-y-2">
                <li className="flex items-center text-dark-700"><FiCheckCircle className="mr-2 text-primary-500"/> Confirm to hold your spot</li>
                <li className="flex items-center text-dark-700"><FiClock className="mr-2 text-primary-500"/> You have 2 minutes to arrive</li>
              </ul>
            </div>

            <div className="flex gap-4">
              <button 
                onClick={handleCancelToken}
                className="flex-1 py-3 px-4 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 font-medium transition-colors"
              >
                Can't Come
              </button>
              <button 
                onClick={handleConfirmArrival}
                disabled={confirmingArrival}
                className="flex-1 py-3 px-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-semibold shadow-lg shadow-primary-500/30 transition-all transform hover:scale-105"
              >
                {confirmingArrival ? <FiLoader className="inline animate-spin"/> : "I'm Coming!"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ready Check Modal */}
      {readyCheck && (
        <div className="fixed inset-0 bg-dark-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl p-6 text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FiAlertCircle className="text-3xl text-amber-600" />
            </div>
            
            <h2 className="text-2xl font-bold text-dark-900 mb-2">Are you ready?</h2>
            <p className="text-slate-500 mb-4">{readyCheck.message}</p>
            
            <div className="text-4xl font-bold text-primary-600 mb-6 font-mono bg-slate-50 py-4 rounded-xl border border-slate-100">
              {readyCheckTimer}s
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => handleReadyCheckResponse(false)}
                disabled={respondingToCheck}
                className="flex-1 py-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 font-medium"
              >
                Not Ready
              </button>
              <button 
                onClick={() => handleReadyCheckResponse(true)}
                disabled={respondingToCheck}
                className="flex-1 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium shadow-md"
              >
                Yes, I'm Ready
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-8 h-8 bg-primary-600 rounded flex items-center justify-center text-white font-bold">CF</div>
              <h1 className="text-xl font-bold text-dark-900 hidden sm:block">Student<span className="text-primary-600">Portal</span></h1>
            </div>
            
            <div className="flex items-center gap-4">
              <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-2 ${isConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                {isConnected ? 'Online' : 'Offline'}
              </div>
              
              <button 
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`p-2 rounded-full transition-colors ${soundEnabled ? 'text-primary-600 bg-primary-50' : 'text-slate-400 hover:bg-slate-100'}`}
              >
                {soundEnabled ? <FiVolume2 /> : <FiVolumeX />}
              </button>

              <div className="h-8 w-px bg-slate-200 mx-2"></div>

              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-semibold text-dark-900">{userData?.name}</p>
                  <p className="text-xs text-slate-500">{userData?.register_number}</p>
                </div>
                <button 
                  onClick={handleLogout}
                  className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Logout"
                >
                  <FiLogOut className="text-xl" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Welcome Banner */}
        <div className="bg-dark-900 rounded-2xl p-6 md:p-10 mb-8 text-white relative overflow-hidden shadow-xl">
          <div className="absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-primary-600/20 to-transparent"></div>
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-2">Welcome back, {userData?.name?.split(' ')[0]}!</h2>
            <p className="text-slate-300 max-w-xl">
              Current college status: <span className="text-emerald-400 font-semibold">Open</span>. 
              Raise a token to get started with your fee payment.
            </p>
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-500 text-sm font-medium">Now Serving</span>
              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                <FiCheckCircle />
              </div>
            </div>
            <div className="text-3xl font-bold text-dark-900">{currentServing?.token_number || '--'}</div>
            <div className="text-xs text-slate-500 mt-1">{currentServing ? 'Currently at counter' : 'Waiting...'}</div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-2 opacity-5">
              <FiHash className="text-6xl" />
            </div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-500 text-sm font-medium">Your Token</span>
              <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600">
                <FiHash />
              </div>
            </div>
            <div className="text-3xl font-bold text-primary-600">{activeToken?.token_number || '--'}</div>
            <div className="text-xs text-slate-500 mt-1">{activeToken ? `Position #${activeToken.queue_position}` : 'No active token'}</div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-500 text-sm font-medium">Est. Wait</span>
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                <FiClock />
              </div>
            </div>
            <div className="text-3xl font-bold text-dark-900">{activeToken ? getEstimatedWaitTime() : '--'}</div>
            <div className="text-xs text-slate-500 mt-1">{queueList.length} people ahead</div>
          </div>

           <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-500 text-sm font-medium">Pending Fees</span>
              <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                <FiAlertCircle />
              </div>
            </div>
            <div className="text-3xl font-bold text-dark-900">₹{(userData?.pending_fees || 0).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1">Due Amount</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Action Area */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Active Token Detail Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-lg text-dark-900">Current Session</h3>
                {activeToken && <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(activeToken.status)}`}>{activeToken.status}</span>}
              </div>
              
              <div className="p-8">
                {loading ? (
                  <div className="flex justify-center py-10">
                    <FiLoader className="text-4xl text-primary-500 animate-spin" />
                  </div>
                ) : activeToken ? (
                  <div className="text-center">
                    <div className="mb-8">
                      <div className="text-sm text-slate-500 uppercase tracking-wider mb-2">Your Token Number</div>
                      <div className="text-7xl font-bold text-dark-900 mb-4">{activeToken.token_number}</div>
                      <p className="text-primary-600 font-medium">{formatStatus(activeToken.status)}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 max-w-lg mx-auto mb-8">
                       <div className="bg-slate-50 p-4 rounded-xl">
                          <div className="text-xs text-slate-500">Raised At</div>
                          <div className="font-semibold">{formatTime(activeToken.raised_time)}</div>
                       </div>
                       <div className="bg-slate-50 p-4 rounded-xl">
                          <div className="text-xs text-slate-500">Expected At</div>
                          <div className="font-semibold">{formatTime(activeToken.expected_service_time)}</div>
                       </div>
                    </div>

                    <div className="flex justify-center gap-4">
                      <button 
                        onClick={handleDownloadReceipt}
                        className="flex items-center px-6 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-medium transition-colors"
                      >
                        <FiDownload className="mr-2" /> Download Receipt
                      </button>
                      {(activeToken.status === 'ACTIVE' || activeToken.status === 'RAISED') && (
                        <button 
                          onClick={handleCancelToken}
                          className="flex items-center px-6 py-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl font-medium transition-colors border border-red-200"
                        >
                          <FiX className="mr-2" /> Cancel Token
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-10">
                    <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                      <FiHash className="text-4xl text-slate-300" />
                    </div>
                    <h3 className="text-xl font-bold text-dark-900 mb-2">No Active Token</h3>
                    <p className="text-slate-500 mb-8 max-w-sm mx-auto">Click the button below to join the queue. Estimated wait time is ~15 mins.</p>
                    
                    {!cabinStatus.canRaiseToken ? (
                       <div className="inline-flex items-center px-4 py-2 bg-red-50 text-red-600 rounded-lg border border-red-100 mb-4">
                          <FiAlertTriangle className="mr-2" />
                          {cabinStatus.message || 'Counter Closed'}
                       </div>
                    ) : (
                      <button 
                        onClick={handleRaiseToken}
                        disabled={raisingToken}
                        className="btn-primary py-4 px-8 text-lg shadow-xl shadow-primary-500/20 w-full max-w-xs"
                      >
                        {raisingToken ? <FiLoader className="inline animate-spin mr-2"/> : <FiHash className="inline mr-2"/>}
                        Generate Token
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Queue List */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-lg text-dark-900">Live Queue</h3>
                <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-bold">{queueList.length} Waiting</span>
              </div>
              
              <div className="overflow-hidden">
                {queueList.length === 0 ? (
                  <div className="p-10 text-center text-slate-500">The queue is currently empty.</div>
                ) : (
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 font-medium">
                       <tr>
                         <th className="px-6 py-3">Pos</th>
                         <th className="px-6 py-3">Token</th>
                         <th className="px-6 py-3">Student</th>
                         <th className="px-6 py-3 text-right">Status</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {queueList.slice(0, 5).map((t, idx) => (
                        <tr key={t.id || idx} className={t.student_id === user?.id ? 'bg-primary-50/50' : ''}>
                          <td className="px-6 py-4 font-medium text-slate-500">#{idx + 1}</td>
                          <td className="px-6 py-4 font-bold text-dark-900">{t.token_number}</td>
                          <td className="px-6 py-4 text-slate-600">{t.student_id === user?.id ? '👉 You' : t.student_name}</td>
                          <td className="px-6 py-4 text-right">
                            <span className={`px-2 py-1 rounded text-xs font-bold ${
                              t.status === 'CALLED' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {t.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {queueList.length > 5 && (
                  <div className="p-3 text-center border-t border-slate-100 bg-slate-50 text-xs text-slate-500">
                    + {queueList.length - 5} more in queue
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
             <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h3 className="font-bold text-dark-900 mb-4">Quick Actions</h3>
                <div className="space-y-3">
                   <button onClick={() => setShowHistory(!showHistory)} className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-slate-100 transition-colors text-slate-600">
                      <span className="flex items-center"><FiCalendar className="mr-2 text-primary-500"/> History</span>
                      <FiChevronRight />
                   </button>
                   <button className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-slate-100 transition-colors text-slate-600">
                      <span className="flex items-center"><FiDownload className="mr-2 text-green-500"/> Fee Structure</span>
                      <FiChevronRight />
                   </button>
                   <button className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-slate-100 transition-colors text-slate-600">
                      <span className="flex items-center"><FiAlertCircle className="mr-2 text-red-500"/> Report Issue</span>
                      <FiChevronRight />
                   </button>
                </div>
             </div>

             {/* History Dropdown */}
             {showHistory && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden animate-slide-up">
                   <div className="p-4 bg-slate-50 border-b border-slate-100 font-bold text-slate-700">Past Tokens</div>
                   <div className="max-h-60 overflow-y-auto">
                      {tokenHistory.length === 0 ? (
                        <div className="p-4 text-center text-sm text-slate-400">No history found</div>
                      ) : (
                        tokenHistory.map(h => (
                          <div key={h.id} className="p-4 border-b border-slate-100 last:border-0 hover:bg-slate-50">
                             <div className="flex justify-between mb-1">
                                <span className="font-bold text-dark-900">{h.token_number}</span>
                                <span className={`text-xs px-2 py-0.5 rounded ${h.status === 'FINISHED' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>{h.status}</span>
                             </div>
                             <div className="text-xs text-slate-500">{new Date(h.raised_time).toLocaleDateString()}</div>
                          </div>
                        ))
                      )}
                   </div>
                </div>
             )}
          </div>

        </div>
      </main>
    </div>
  );
};

export default StudentDashboard;
