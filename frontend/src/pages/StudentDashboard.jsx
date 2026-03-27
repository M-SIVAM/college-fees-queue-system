import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiLogOut, FiClock, FiHash, FiUser, FiDownload, 
  FiCheckCircle, FiAlertCircle, FiX, FiCheck, FiLoader,
  FiUsers, FiCalendar, FiBell, FiVolume2, FiVolumeX,
  FiRefreshCw, FiChevronRight, FiAlertTriangle, FiInfo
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
  const [cabinStatus, setCabinStatus] = useState({ 
    status: 'CLOSED', 
    can_raise_token: false, 
    message: 'Loading...' 
  });
  
  const audioRef = useRef(null);

  // Initialize audio for notifications
  useEffect(() => {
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
    fetchCabinStatus();
    const interval = setInterval(() => {
      fetchQueueStatus();
      fetchCabinStatus();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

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
          can_raise_token: queueUpdate.cabin_status.can_raise_token[0],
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

  useEffect(() => {
    if (tokenCalled) {
      playSound();
      setShowTokenCalledModal(true);
    }
  }, [tokenCalled]);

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
        if (response.data.cabin_status) {
          setCabinStatus({
            status: response.data.cabin_status.status,
            can_raise_token: response.data.cabin_status.can_raise_token[0],
            message: response.data.cabin_status.can_raise_token[1] || ''
          });
        }
      }
    } catch (error) {
      console.error('Error fetching queue status:', error);
    }
  };

  const fetchCabinStatus = async () => {
    try {
      const response = await studentAPI.getCabinStatus();
      if (response.data) {
        setCabinStatus({
          status: response.data.status,
          can_raise_token: response.data.can_raise_token,
          message: response.data.message || ''
        });
      }
    } catch (error) {
      console.error('Error fetching cabin status:', error);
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-50">
      {/* Token Called Modal */}
      {(showTokenCalledModal || (activeToken?.status === 'CALLED')) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl p-6 text-center transform transition-all scale-100">
            <div className="w-20 h-20 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6 ring-4 ring-emerald-100">
              <FiBell className="text-4xl text-white animate-bounce" />
            </div>
            
            <h2 className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-blue-600 bg-clip-text text-transparent mb-2">It's Your Turn!</h2>
            <p className="text-slate-500 mb-2">Token #{activeToken?.token_number || tokenCalled?.token_number}</p>
            <p className="text-emerald-600 font-semibold mb-6">Please proceed to the payment counter</p>
            
            <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl p-4 mb-6 text-left border border-slate-200">
              <p className="text-slate-600 text-sm mb-2 font-medium">Please confirm your availability:</p>
              <ul className="text-sm space-y-2">
                <li className="flex items-center text-slate-700"><FiCheckCircle className="mr-2 text-emerald-500 flex-shrink-0"/> Confirm to hold your spot</li>
                <li className="flex items-center text-slate-700"><FiClock className="mr-2 text-blue-500 flex-shrink-0"/> You have 2 minutes to arrive</li>
              </ul>
            </div>

            <div className="flex gap-4">
              <button 
                onClick={handleCancelToken}
                className="flex-1 py-3 px-4 border-2 border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 font-semibold transition-all"
              >
                Can't Come
              </button>
              <button 
                onClick={handleConfirmArrival}
                disabled={confirmingArrival}
                className="flex-1 py-3 px-4 bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-600 hover:to-blue-700 text-white rounded-xl font-semibold shadow-lg shadow-emerald-500/30 transition-all transform hover:scale-105 disabled:opacity-50"
              >
                {confirmingArrival ? <FiLoader className="inline animate-spin"/> : "I'm Coming!"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ready Check Modal */}
      {readyCheck && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl p-6 text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <FiAlertCircle className="text-3xl text-white" />
            </div>
            
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Are you ready?</h2>
            <p className="text-slate-600 mb-4">{readyCheck.message}</p>
            
            <div className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-6 font-mono py-4">
              {readyCheckTimer}s
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => handleReadyCheckResponse(false)}
                disabled={respondingToCheck}
                className="flex-1 py-3 rounded-xl border-2 border-red-200 text-red-600 hover:bg-red-50 font-semibold transition-all"
              >
                Not Ready
              </button>
              <button 
                onClick={() => handleReadyCheckResponse(true)}
                disabled={respondingToCheck}
                className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-600 hover:to-blue-700 text-white rounded-xl font-semibold shadow-lg transition-all"
              >
                Yes, I'm Ready
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/50 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-blue-500/30">
                FQ
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Fee<span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Que</span></h1>
                <p className="text-xs text-slate-500 hidden sm:block">Student Portal</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 ${isConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></span>
                {isConnected ? 'Online' : 'Offline'}
              </div>
              
              <button 
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`p-2 rounded-lg transition-all ${soundEnabled ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:bg-slate-100'}`}
              >
                {soundEnabled ? <FiVolume2 /> : <FiVolumeX />}
              </button>

              <div className="h-8 w-px bg-slate-200"></div>

              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-semibold text-slate-900">{userData?.name}</p>
                  <p className="text-xs text-slate-500">{userData?.register_number}</p>
                </div>
                <button 
                  onClick={handleLogout}
                  className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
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
        <div className="bg-gradient-to-r from-blue-600 via-purple-600 to-blue-700 rounded-2xl p-8 md:p-10 mb-8 text-white relative overflow-hidden shadow-2xl">
          <div className="absolute right-0 top-0 h-full w-1/2 bg-gradient-to-l from-white/10 to-transparent"></div>
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
          <div className="absolute -left-10 -bottom-10 w-60 h-60 bg-purple-500/20 rounded-full blur-3xl"></div>
          
          <div className="relative z-10">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Welcome back, {userData?.name?.split(' ')[0]}! 👋</h2>
            <div className="flex flex-wrap items-center gap-4 text-blue-100">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${cabinStatus.status === 'OPEN' && cabinStatus.can_raise_token ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`}></div>
                <span>Counter Status: <span className="font-semibold text-white">{cabinStatus.status === 'OPEN' && cabinStatus.can_raise_token ? 'Open' : 'Closed'}</span></span>
              </div>
              <div className="h-4 w-px bg-white/30"></div>
              <span className="text-sm">
                <FiInfo className="inline mr-1"/> Token Service: <span className="font-semibold text-white">9:00 AM - 5:00 PM</span>
              </span>
            </div>
            {!cabinStatus.can_raise_token && (
              <div className="mt-4 inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg border border-white/30">
                <FiAlertTriangle className="text-amber-300" />
                <span className="text-sm font-medium">{cabinStatus.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-slate-200/50 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-600 text-sm font-semibold">Now Serving</span>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30">
                <FiCheckCircle />
              </div>
            </div>
            <div className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-blue-600 bg-clip-text text-transparent">{currentServing?.token_number || '--'}</div>
            <div className="text-xs text-slate-500 mt-1 font-medium">{currentServing ? 'At counter now' : 'Waiting...'}</div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-slate-200/50 relative overflow-hidden hover:shadow-lg transition-shadow">
            <div className="absolute top-0 right-0 p-2 opacity-5">
              <FiHash className="text-6xl" />
            </div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-600 text-sm font-semibold">Your Token</span>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
                <FiHash />
              </div>
            </div>
            <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">{activeToken?.token_number || '--'}</div>
            <div className="text-xs text-slate-500 mt-1 font-medium">{activeToken ? `Position #${activeToken.queue_position}` : 'No active token'}</div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-slate-200/50 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-600 text-sm font-semibold">Est. Wait</span>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/30">
                <FiClock />
              </div>
            </div>
            <div className="text-3xl font-bold text-slate-900">{activeToken ? getEstimatedWaitTime() : '--'}</div>
            <div className="text-xs text-slate-500 mt-1 font-medium">{queueList.length} in queue</div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-slate-200/50 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <span className="text-slate-600 text-sm font-semibold">Pending Fees</span>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/30">
                <FiAlertCircle />
              </div>
            </div>
            <div className="text-3xl font-bold text-slate-900">₹{(userData?.pending_fees || 0).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1 font-medium">Due Amount</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Action Area */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Active Token Detail Card */}
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-slate-200/50 overflow-hidden">
              <div className="p-6 border-b border-slate-200/50 bg-gradient-to-r from-slate-50 to-blue-50 flex justify-between items-center">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                  Current Session
                </h3>
                {activeToken && <span className={`px-3 py-1.5 rounded-full text-xs font-bold border ${getStatusColor(activeToken.status)}`}>{activeToken.status}</span>}
              </div>
              
              <div className="p-8">
                {loading ? (
                  <div className="flex justify-center py-16">
                    <FiLoader className="text-5xl text-blue-500 animate-spin" />
                  </div>
                ) : activeToken ? (
                  <div className="text-center">
                    <div className="mb-8">
                      <div className="text-sm text-slate-500 uppercase tracking-wider mb-3 font-semibold">Your Token Number</div>
                      <div className="text-8xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent mb-4 tracking-tight">{activeToken.token_number}</div>
                      <p className="text-blue-600 font-semibold text-lg">{formatStatus(activeToken.status)}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 max-w-lg mx-auto mb-8">
                      <div className="bg-gradient-to-br from-slate-50 to-blue-50 p-5 rounded-xl border border-slate-200/50 shadow-sm">
                        <div className="text-xs text-slate-500 font-semibold mb-1">Raised At</div>
                        <div className="font-bold text-slate-900">{formatTime(activeToken.raised_time)}</div>
                      </div>
                      <div className="bg-gradient-to-br from-slate-50 to-purple-50 p-5 rounded-xl border border-slate-200/50 shadow-sm">
                        <div className="text-xs text-slate-500 font-semibold mb-1">Expected At</div>
                        <div className="font-bold text-slate-900">{formatTime(activeToken.expected_service_time)}</div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-center gap-4">
                      <button 
                        onClick={handleDownloadReceipt}
                        className="flex items-center justify-center px-6 py-3 bg-white border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl font-semibold transition-all shadow-sm"
                      >
                        <FiDownload className="mr-2" /> Download Receipt
                      </button>
                      {(activeToken.status === 'ACTIVE' || activeToken.status === 'RAISED') && (
                        <button 
                          onClick={handleCancelToken}
                          className="flex items-center justify-center px-6 py-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl font-semibold transition-all border-2 border-red-200 hover:border-red-300"
                        >
                          <FiX className="mr-2" /> Cancel Token
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-28 h-28 bg-gradient-to-br from-slate-100 to-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                      <FiHash className="text-5xl text-slate-300" />
                    </div>
                    <h3 className="text-2xl font-bold text-slate-900 mb-3">No Active Token</h3>
                    <p className="text-slate-600 mb-8 max-w-md mx-auto">Ready to pay your fees? Generate a token to join the queue.</p>
                    
                    {!cabinStatus.can_raise_token ? (
                      <div className="space-y-4">
                        <div className="inline-flex items-center px-6 py-3 bg-red-50 text-red-600 rounded-xl border-2 border-red-200 font-semibold">
                          <FiAlertTriangle className="mr-2 text-lg" />
                          {cabinStatus.message || 'Counter Closed'}
                        </div>
                        <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl p-6 max-w-md mx-auto border border-blue-200/50">
                          <p className="text-sm text-slate-700 flex items-start gap-2">
                            <FiInfo className="text-blue-500 flex-shrink-0 mt-0.5" />
                            <span><strong className="font-semibold">Note:</strong> Tokens can only be raised during college hours <strong className="font-semibold text-blue-600">9:00 AM to 5:00 PM</strong> and when the payment counter is open.</span>
                          </p>
                        </div>
                      </div>
                    ) : (
                      <button 
                        onClick={handleRaiseToken}
                        disabled={raisingToken}
                        className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 hover:from-blue-700 hover:via-purple-700 hover:to-pink-700 text-white py-4 px-10 rounded-xl text-lg font-bold shadow-2xl shadow-blue-500/30 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed w-full max-w-xs mx-auto"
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
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-slate-200/50 overflow-hidden">
              <div className="p-6 border-b border-slate-200/50 bg-gradient-to-r from-slate-50 to-emerald-50 flex justify-between items-center">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                  <FiUsers className="text-emerald-600" />
                  Live Queue
                </h3>
                <span className="bg-emerald-100 text-emerald-700 px-4 py-1.5 rounded-full text-xs font-bold shadow-sm border border-emerald-200">{queueList.length} Waiting</span>
              </div>
              
              <div className="overflow-hidden">
                {queueList.length === 0 ? (
                  <div className="p-12 text-center text-slate-500">
                    <FiUsers className="text-5xl mx-auto mb-4 text-slate-300" />
                    <p className="font-medium">The queue is currently empty.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gradient-to-r from-slate-50 to-blue-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="px-6 py-4 text-left">Position</th>
                          <th className="px-6 py-4 text-left">Token</th>
                          <th className="px-6 py-4 text-left">Student</th>
                          <th className="px-6 py-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {queueList.slice(0, 5).map((t, idx) => (
                          <tr key={t.id || idx} className={`hover:bg-slate-50 transition-colors ${t.student_id === user?.id ? 'bg-blue-50/50 border-l-4 border-blue-500' : ''}`}>
                            <td className="px-6 py-4 font-bold text-slate-500">#{idx + 1}</td>
                            <td className="px-6 py-4 font-bold text-slate-900 text-lg">{t.token_number}</td>
                            <td className="px-6 py-4 text-slate-700 font-medium">{t.student_id === user?.id ? '👉 You' : t.student_name}</td>
                            <td className="px-6 py-4 text-right">
                              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                                t.status === 'CALLED' ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-amber-100 text-amber-700 border-amber-200'
                              }`}>
                                {t.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {queueList.length > 5 && (
                  <div className="p-4 text-center border-t border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50 text-sm text-slate-600 font-medium">
                    + {queueList.length - 5} more people in queue
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-slate-200/50 p-6">
              <h3 className="font-bold text-slate-900 mb-5 flex items-center gap-2">
                <div className="w-1.5 h-6 bg-gradient-to-b from-blue-600 to-purple-600 rounded-full"></div>
                Quick Actions
              </h3>
              <div className="space-y-3">
                <button 
                  onClick={() => setShowHistory(!showHistory)} 
                  className="w-full flex items-center justify-between p-4 rounded-xl hover:bg-gradient-to-r hover:from-blue-50 hover:to-purple-50 border border-slate-200 hover:border-blue-300 transition-all text-slate-700 hover:text-blue-700 font-medium group"
                >
                  <span className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-200 transition-colors">
                      <FiCalendar />
                    </div>
                    Token History
                  </span>
                  <FiChevronRight className="group-hover:translate-x-1 transition-transform" />
                </button>
                <button className="w-full flex items-center justify-between p-4 rounded-xl hover:bg-gradient-to-r hover:from-emerald-50 hover:to-green-50 border border-slate-200 hover:border-emerald-300 transition-all text-slate-700 hover:text-emerald-700 font-medium group">
                  <span className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-200 transition-colors">
                      <FiDownload />
                    </div>
                    Fee Structure
                  </span>
                  <FiChevronRight className="group-hover:translate-x-1 transition-transform" />
                </button>
                <button className="w-full flex items-center justify-between p-4 rounded-xl hover:bg-gradient-to-r hover:from-red-50 hover:to-rose-50 border border-slate-200 hover:border-red-300 transition-all text-slate-700 hover:text-red-700 font-medium group">
                  <span className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center text-red-600 group-hover:bg-red-200 transition-colors">
                      <FiAlertCircle />
                    </div>
                    Report Issue
                  </span>
                  <FiChevronRight className="group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>

            {/* Service Hours Notice */}
            <div className="bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 rounded-2xl shadow-lg border-2 border-blue-200/50 p-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/30 flex-shrink-0">
                  <FiClock />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 mb-1">Service Hours</h4>
                  <p className="text-sm text-slate-600">Token generation timing</p>
                </div>
              </div>
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-blue-200/50">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-slate-700">Operating Hours:</span>
                  <span className="text-lg font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">9 AM - 5 PM</span>
                </div>
                <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-200">
                  <FiInfo className="inline mr-1 text-blue-500" />
                  Tokens can only be raised during college hours when the payment counter is open.
                </div>
              </div>
            </div>

            {/* History Dropdown */}
            {showHistory && (
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-slate-200/50 overflow-hidden animate-slide-up">
                <div className="p-4 bg-gradient-to-r from-slate-50 to-blue-50 border-b border-slate-200 font-bold text-slate-800 flex items-center gap-2">
                  <FiCalendar className="text-blue-600" />
                  Past Tokens
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {tokenHistory.length === 0 ? (
                    <div className="p-8 text-center text-slate-400">
                      <FiCalendar className="text-4xl mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No history found</p>
                    </div>
                  ) : (
                    tokenHistory.map(h => (
                      <div key={h.id} className="p-4 border-b border-slate-100 last:border-0 hover:bg-gradient-to-r hover:from-slate-50 hover:to-blue-50 transition-colors">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-bold text-slate-900 text-lg">{h.token_number}</span>
                          <span className={`text-xs px-3 py-1 rounded-full font-bold border ${
                            h.status === 'FINISHED' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}>{h.status}</span>
                        </div>
                        <div className="text-xs text-slate-500 font-medium flex items-center gap-1">
                          <FiClock className="text-blue-500" />
                          {new Date(h.raised_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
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
