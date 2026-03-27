import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiLogOut, FiUsers, FiPlay, FiPause, FiSkipForward, 
  FiCheckCircle, FiX, FiClock, FiHash, FiRefreshCw,
  FiAlertCircle, FiLoader, FiDollarSign, FiCalendar,
  FiDownload, FiVolume2, FiVolumeX, FiTrendingUp,
  FiActivity, FiFileText, FiUser, FiInfo, FiBarChart2,
  FiPieChart, FiToggleLeft, FiToggleRight, FiAlertTriangle
} from 'react-icons/fi';
import { adminAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWebSocket } from '../context/WebSocketContext';
import toast from 'react-hot-toast';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { logout, userData } = useAuth();
  const { isConnected, queueUpdate, notification, clearNotification } = useWebSocket();

  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queuePaused, setQueuePaused] = useState(false);
  const [currentServing, setCurrentServing] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [activeTab, setActiveTab] = useState('queue');
  const [dailyStats, setDailyStats] = useState({
    total_tokens: 0,
    finished: 0,
    cancelled: 0,
    expired: 0,
    in_queue: 0,
    total_fees_collected: 0
  });
  const [cabinStatus, setCabinStatus] = useState({ status: 'CLOSED', updated_at: null });
  const [dailyReport, setDailyReport] = useState(null);

  const audioRef = useRef(null);

  useEffect(() => {
    const createBeep = () => {
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 600;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.2;
        
        oscillator.start();
        setTimeout(() => {
          oscillator.stop();
          audioContext.close();
        }, 150);
      } catch (e) {}
    };
    audioRef.current = createBeep;
  }, []);

  const playSound = () => {
    if (soundEnabled && audioRef.current) {
      audioRef.current();
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (queueUpdate) {
      fetchData();
      playSound();
    }
  }, [queueUpdate]);

  useEffect(() => {
    if (notification) {
      toast(notification.message, {
        icon: notification.type === 'success' ? '✅' : 
              notification.type === 'warning' ? '⚠️' : 'ℹ️',
        duration: 5000
      });
      clearNotification();
    }
  }, [notification]);

  const fetchData = () => {
    fetchQueue();
    fetchCurrentServing();
    fetchDailyStats();
    fetchQueueSettings();
    fetchCabinStatus();
    if (activeTab === 'analytics') {
      fetchDailyReport();
    }
  };

  const fetchQueue = async () => {
    try {
      const response = await adminAPI.getQueue();
      setQueue(response.data || []);
    } catch (error) {
      console.error('Error fetching queue:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchQueueSettings = async () => {
    try {
      const response = await adminAPI.getQueueSettings();
      setQueuePaused(response.data?.is_paused || false);
    } catch (error) {
      console.error('Error fetching queue settings:', error);
    }
  };

  const fetchCurrentServing = async () => {
    try {
      const response = await adminAPI.getCurrentServing();
      setCurrentServing(response.data);
    } catch (error) {
      setCurrentServing(null);
    }
  };

  const fetchDailyStats = async () => {
    try {
      const response = await adminAPI.getStats();
      setDailyStats(response.data);
    } catch (error) {
      console.error('Error fetching daily stats:', error);
    }
  };

  const fetchCabinStatus = async () => {
    try {
      const response = await adminAPI.getCabinStatus();
      setCabinStatus(response.data);
    } catch (error) {
      console.error('Error fetching cabin status:', error);
    }
  };

  const fetchDailyReport = async () => {
    try {
      const response = await adminAPI.getDailyReport(reportDate);
      setDailyReport(response.data);
    } catch (error) {
      console.error('Error fetching daily report:', error);
    }
  };

  const handleToggleCabinStatus = async () => {
    const newStatus = cabinStatus.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    setActionLoading('cabin');
    try {
      await adminAPI.updateCabinStatus(newStatus);
      setCabinStatus({ status: newStatus, updated_at: new Date().toISOString() });
      toast.success(`Counter ${newStatus === 'OPEN' ? 'Opened ✅' : 'Closed 🔒'}`);
      fetchData();
    } catch (error) {
      toast.error('Failed to update cabin status');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCallNext = async () => {
    setActionLoading('call');
    try {
      const response = await adminAPI.callNext();
      setCurrentServing(response.data);
      playSound();
      toast.success(`📢 Now calling: Token #${response.data.token_number}`);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'No tokens in queue');
    } finally {
      setActionLoading(null);
    }
  };

  const handleFinishToken = async (tokenId) => {
    setActionLoading(`finish-${tokenId}`);
    try {
      const response = await adminAPI.finishToken(tokenId);
      playSound();
      toast.success(`✅ Token completed! Receipt: ${response.data.receipt_number}`);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to finish token');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSkipToken = async (tokenId) => {
    setActionLoading(`skip-${tokenId}`);
    try {
      await adminAPI.skipToken(tokenId);
      toast.success('Token skipped');
      fetchData();
    } catch (error) {
      toast.error('Failed to skip token');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleQueue = async () => {
    setActionLoading('toggle');
    try {
      const newStatus = !queuePaused;
      await adminAPI.toggleQueue(newStatus);
      setQueuePaused(newStatus);
      toast.success(newStatus ? 'Queue Paused ⏸️' : 'Queue Resumed ▶️');
    } catch (error) {
      toast.error('Failed to toggle queue status');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDownloadReport = async () => {
    setActionLoading('report');
    try {
      const response = await adminAPI.getDailyReportPDF(reportDate);
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `daily_report_${reportDate}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Report downloaded successfully');
    } catch (error) {
      toast.error('Failed to download report');
    } finally {
      setActionLoading(null);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const formatTime = (dateString) => {
    if (!dateString) return '--:--';
    return new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const waitingQueue = queue.filter(t => t.status === 'ACTIVE' || t.status === 'RAISED');

  // Analytics Charts Components
  const HourlyChart = ({ data }) => {
    if (!data) return null;
    const maxValue = Math.max(...Object.values(data), 1);
    
    return (
      <div className="space-y-3">
        {Object.entries(data).map(([hour, count]) => (
          <div key={hour} className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-600 w-16">{hour}</span>
            <div className="flex-1 bg-slate-100 rounded-full h-8 relative overflow-hidden">
              <div 
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-end pr-2"
                style={{ width: `${(count / maxValue) * 100}%` }}
              >
                {count > 0 && <span className="text-white text-xs font-bold">{count}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const DepartmentChart = ({ data }) => {
    if (!data || Object.keys(data).length === 0) return <p className="text-slate-400 text-center py-8">No data available</p>;
    
    const colors = ['from-blue-400 to-blue-600', 'from-purple-400 to-purple-600', 'from-pink-400 to-pink-600', 'from-green-400 to-green-600', 'from-yellow-400 to-yellow-600'];
    
    return (
      <div className="space-y-4">
        {Object.entries(data).map(([dept, stats], idx) => (
          <div key={dept} className="bg-gradient-to-r from-slate-50 to-blue-50 p-4 rounded-xl border border-slate-200">
            <div className="flex justify-between items-start mb-2">
              <div>
                <h4 className="font-bold text-slate-900">{dept}</h4>
                <p className="text-sm text-slate-600">Total Tokens: {stats.total}</p>
              </div>
              <div className={`px-3 py-1 rounded-lg bg-gradient-to-r ${colors[idx % colors.length]} text-white text-xs font-bold shadow-lg`}>
                {stats.completed}/{stats.total}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white/50 backdrop-blur-sm p-2 rounded-lg">
                <span className="text-slate-500">Completed:</span> <span className="font-bold text-emerald-600">{stats.completed}</span>
              </div>
              <div className="bg-white/50 backdrop-blur-sm p-2 rounded-lg">
                <span className="text-slate-500">Fees:</span> <span className="font-bold text-blue-600">₹{stats.fees?.toLocaleString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-50 flex flex-col md:flex-row">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-72 bg-white/80 backdrop-blur-md border-r border-slate-200/50 shadow-xl flex-shrink-0 z-20">
        <div className="h-16 flex items-center px-6 border-b border-slate-200 bg-gradient-to-r from-blue-600 to-purple-600">
          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 font-bold mr-3 shadow-lg">
            FQ
          </div>
          <span className="text-lg font-bold text-white">Fee<span className="opacity-90">Que Admin</span></span>
        </div>

        <div className="p-4 space-y-2">
          <button 
            onClick={() => setActiveTab('queue')}
            className={`w-full flex items-center p-3 rounded-xl transition-all font-semibold ${
              activeTab === 'queue' 
                ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/30' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FiUsers className="mr-3 text-lg" /> Queue Management
          </button>
          <button 
            onClick={() => setActiveTab('analytics')}
            className={`w-full flex items-center p-3 rounded-xl transition-all font-semibold ${
              activeTab === 'analytics' 
                ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/30' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FiBarChart2 className="mr-3 text-lg" /> Analytics & Reports
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center p-3 rounded-xl transition-all font-semibold ${
              activeTab === 'settings' 
                ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/30' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FiActivity className="mr-3 text-lg" /> System Settings
          </button>
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-200 bg-white/50 backdrop-blur-sm">
          <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-slate-100 to-blue-100 rounded-xl mb-3 border border-slate-200">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-lg">
              {userData?.username?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div className="overflow-hidden flex-1">
              <p className="font-bold text-sm truncate text-slate-900">{userData?.username || 'Administrator'}</p>
              <p className="text-xs text-slate-500 truncate">Counter Admin</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center p-2.5 text-red-600 hover:bg-red-50 rounded-lg transition-all text-sm font-semibold border border-red-200"
          >
            <FiLogOut className="mr-2" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto h-screen">
        {/* Top Header */}
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/50 flex items-center justify-between px-6 md:px-10 sticky top-0 z-10 shadow-sm">
          <div>
            <h2 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent capitalize">{activeTab}</h2>
            <p className="text-xs text-slate-500">Real-time queue management</p>
          </div>
          <div className="flex items-center gap-4">
            {/* Cabin Status Toggle */}
            <button
              onClick={handleToggleCabinStatus}
              disabled={actionLoading === 'cabin'}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm transition-all border-2 ${
                cabinStatus.status === 'OPEN'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                  : 'bg-red-50 text-red-700 border-red-300 hover:bg-red-100'
              }`}
            >
              {actionLoading === 'cabin' ? (
                <FiLoader className="animate-spin" />
              ) : cabinStatus.status === 'OPEN' ? (
                <FiToggleRight className="text-xl" />
              ) : (
                <FiToggleLeft className="text-xl" />
              )}
              <span>Counter: {cabinStatus.status === 'OPEN' ? 'OPEN' : 'CLOSED'}</span>
            </button>

            <div className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 ${isConnected ? 'bg-emerald-100 text-emerald-700 border border-emerald-300' : 'bg-red-100 text-red-700 border border-red-300'}`}>
              <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></span>
              {isConnected ? 'Online' : 'Offline'}
            </div>
            
            <button 
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-lg transition-all ${soundEnabled ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:bg-slate-100'}`}
            >
              {soundEnabled ? <FiVolume2 /> : <FiVolumeX />}
            </button>
          </div>
        </header>

        <div className="p-6 md:p-10 max-w-7xl mx-auto">
          
          {activeTab === 'queue' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Current Serving Card */}
              <div className="lg:col-span-2 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 bg-white/80 backdrop-blur-sm p-4 rounded-xl shadow-sm border border-slate-200">
                  <div className="flex items-center gap-4">
                    <div className="text-sm text-slate-600 font-medium">Queue Status: 
                      <span className={`ml-2 font-bold ${queuePaused ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {queuePaused ? 'PAUSED' : 'ACTIVE'}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={handleToggleQueue}
                      disabled={actionLoading === 'toggle'}
                      className={`flex items-center px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-md ${
                        queuePaused 
                        ? 'bg-emerald-500 text-white hover:bg-emerald-600' 
                        : 'bg-amber-500 text-white hover:bg-amber-600'
                      }`}
                    >
                      {queuePaused ? <><FiPlay className="mr-2"/> Resume</> : <><FiPause className="mr-2"/> Pause</>}
                    </button>
                    <button 
                      onClick={fetchData}
                      className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg border border-slate-200"
                    >
                      <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>

                <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-2xl border-2 border-blue-200/50 overflow-hidden relative">
                  <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-500 via-purple-600 to-pink-500"></div>
                  <div className="p-8 text-center">
                    <h3 className="text-slate-600 font-bold uppercase tracking-wider text-sm mb-6 flex items-center justify-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                      Currently Serving
                    </h3>
                    
                    {currentServing ? (
                      <div className="animate-fade-in">
                        <div className="text-9xl font-black bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent mb-4">
                          {currentServing.token_number}
                        </div>
                        <p className="text-2xl text-slate-700 font-semibold mb-8 truncate">
                          {currentServing.student_name}
                        </p>

                        <div className="grid grid-cols-2 gap-4 max-w-md mx-auto mb-8">
                          <div className="bg-gradient-to-br from-slate-50 to-blue-50 p-4 rounded-xl border border-slate-200 shadow-sm">
                            <div className="text-xs text-slate-500 font-semibold mb-1">Amount Due</div>
                            <div className="font-bold text-blue-600 text-lg">₹{currentServing.pending_fee_amount?.toLocaleString()}</div>
                          </div>
                          <div className="bg-gradient-to-br from-slate-50 to-purple-50 p-4 rounded-xl border border-slate-200 shadow-sm">
                            <div className="text-xs text-slate-500 font-semibold mb-1">Wait Time</div>
                            <div className="font-bold text-purple-600 text-lg">~12m</div>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row justify-center gap-4">
                          <button 
                            onClick={() => handleSkipToken(currentServing.id)}
                            disabled={!!actionLoading}
                            className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition-all border-2 border-slate-300 flex items-center justify-center"
                          >
                            {actionLoading?.startsWith('skip') ? <FiLoader className="animate-spin mr-2"/> : <FiSkipForward className="mr-2"/>}
                            Skip/No Show
                          </button>
                          <button 
                            onClick={() => handleFinishToken(currentServing.id)}
                            disabled={!!actionLoading}
                            className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white rounded-xl font-bold shadow-2xl shadow-emerald-500/40 transition-all transform hover:scale-105 flex items-center justify-center"
                          >
                            {actionLoading?.startsWith('finish') ? <FiLoader className="animate-spin mr-2"/> : <FiCheckCircle className="mr-2"/>}
                            Complete Payment
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="py-16">
                        <div className="w-24 h-24 bg-gradient-to-br from-slate-100 to-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                          <FiUser className="text-4xl text-slate-300" />
                        </div>
                        <p className="text-slate-500 text-xl font-medium">Counter is empty</p>
                        <p className="text-slate-400 mb-8">Call the next student to begin</p>
                        <button 
                          onClick={handleCallNext}
                          disabled={waitingQueue.length === 0 || !!actionLoading || queuePaused}
                          className="px-10 py-4 bg-gradient-to-r from-blue-600 to-purple-600 disabled:from-slate-300 disabled:to-slate-400 disabled:cursor-not-allowed hover:from-blue-700 hover:to-purple-700 text-white rounded-xl font-bold shadow-2xl shadow-blue-500/40 transition-all transform hover:scale-105 flex items-center mx-auto text-lg"
                        >
                          {actionLoading === 'call' ? <FiLoader className="animate-spin mr-2"/> : <FiUsers className="mr-2"/>}
                          Call Next Student
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Stats Mini Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white/80 backdrop-blur-sm p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-lg transition-shadow">
                    <div className="text-slate-500 text-xs font-bold uppercase mb-2">Waiting</div>
                    <div className="text-3xl font-bold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent">{waitingQueue.length}</div>
                  </div>
                  <div className="bg-white/80 backdrop-blur-sm p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-lg transition-shadow">
                    <div className="text-slate-500 text-xs font-bold uppercase mb-2">Completed</div>
                    <div className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent">{dailyStats.finished}</div>
                  </div>
                  <div className="bg-white/80 backdrop-blur-sm p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-lg transition-shadow">
                    <div className="text-slate-500 text-xs font-bold uppercase mb-2">Skipped</div>
                    <div className="text-3xl font-bold bg-gradient-to-r from-red-600 to-rose-600 bg-clip-text text-transparent">{dailyStats.cancelled}</div>
                  </div>
                  <div className="bg-white/80 backdrop-blur-sm p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-lg transition-shadow">
                    <div className="text-slate-500 text-xs font-bold uppercase mb-2">Total Today</div>
                    <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">{dailyStats.total_tokens}</div>
                  </div>
                </div>
              </div>

              {/* Waiting List */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-slate-200 flex flex-col h-[calc(100vh-8rem)]">
                <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50 rounded-t-2xl">
                  <h3 className="font-bold text-slate-900 flex items-center text-lg">
                    <FiUsers className="mr-2 text-blue-600"/> Waiting Queue
                    <span className="ml-auto bg-gradient-to-r from-blue-500 to-purple-600 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">{waitingQueue.length}</span>
                  </h3>
                </div>
                
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {waitingQueue.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                      <FiUsers className="text-6xl mb-4 opacity-20" />
                      <p className="font-medium">No students waiting</p>
                      <p className="text-sm">Queue is empty</p>
                    </div>
                  ) : (
                    waitingQueue.map((t, idx) => (
                      <div key={t.id} className="p-4 bg-gradient-to-r from-white to-blue-50 border-2 border-slate-200 rounded-xl hover:border-blue-300 hover:shadow-lg transition-all group">
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-bold text-2xl bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">{t.token_number}</span>
                          <span className="text-xs text-white bg-gradient-to-r from-slate-400 to-slate-600 px-2 py-1 rounded-full font-bold">#{idx + 1}</span>
                        </div>
                        <div className="text-sm font-semibold text-slate-700 truncate mb-2">{t.student_name}</div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500 font-medium">{formatTime(t.raised_time)}</span>
                          <span className={`px-2 py-1 rounded-full font-bold ${
                            t.status === 'RAISED' ? 'bg-amber-100 text-amber-700 border border-amber-300' : 'bg-blue-100 text-blue-700 border border-blue-300'
                          }`}>
                            {t.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-6">
              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-blue-100 to-blue-200 rounded-xl text-blue-600 shadow-md">
                      <FiUsers className="text-2xl" />
                    </div>
                  </div>
                  <h3 className="text-slate-600 text-sm font-semibold mb-1">Total Students</h3>
                  <p className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">{dailyStats.total_tokens}</p>
                  <p className="text-xs text-emerald-600 font-medium mt-2">Today's count</p>
                </div>
                
                <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-xl text-emerald-600 shadow-md">
                      <FiDollarSign className="text-2xl" />
                    </div>
                  </div>
                  <h3 className="text-slate-600 text-sm font-semibold mb-1">Fees Collected</h3>
                  <p className="text-4xl font-bold bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent">₹{dailyStats.total_fees_collected?.toLocaleString()}</p>
                  <p className="text-xs text-emerald-600 font-medium mt-2">Today's revenue</p>
                </div>
                
                <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-purple-100 to-purple-200 rounded-xl text-purple-600 shadow-md">
                      <FiCheckCircle className="text-2xl" />
                    </div>
                  </div>
                  <h3 className="text-slate-600 text-sm font-semibold mb-1">Completion Rate</h3>
                  <p className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                    {dailyStats.total_tokens > 0 ? Math.round((dailyStats.finished / dailyStats.total_tokens) * 100) : 0}%
                  </p>
                  <p className="text-xs text-purple-600 font-medium mt-2">{dailyStats.finished} completed</p>
                </div>
                
                <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-amber-100 to-amber-200 rounded-xl text-amber-600 shadow-md">
                      <FiClock className="text-2xl" />
                    </div>
                  </div>
                  <h3 className="text-slate-600 text-sm font-semibold mb-1">Avg Wait Time</h3>
                  <p className="text-4xl font-bold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent">14m</p>
                  <p className="text-xs text-amber-600 font-medium mt-2">Per student</p>
                </div>
              </div>

              {/* Date Selector */}
              <div className="bg-white/80 backdrop-blur-sm p-4 rounded-xl shadow-sm border border-slate-200">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="text-sm font-semibold text-slate-700">Select Date for Analytics:</label>
                  <input 
                    type="date" 
                    value={reportDate}
                    onChange={(e) => {
                      setReportDate(e.target.value);
                      fetchDailyReport();
                    }}
                    className="p-2 border-2 border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none font-medium"
                  />
                  <button 
                    onClick={fetchDailyReport}
                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold shadow-md hover:shadow-lg transition-all"
                  >
                    <FiRefreshCw className="inline mr-2" /> Refresh
                  </button>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Hourly Token Distribution */}
                <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-gradient-to-br from-blue-100 to-purple-100 rounded-lg">
                      <FiBarChart2 className="text-blue-600 text-xl" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">Hourly Token Distribution</h3>
                      <p className="text-xs text-slate-500">Tokens raised per hour</p>
                    </div>
                  </div>
                  <HourlyChart data={dailyReport?.tokens_by_hour} />
                </div>

                {/* Department-wise Statistics */}
                <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-gradient-to-br from-purple-100 to-pink-100 rounded-lg">
                      <FiPieChart className="text-purple-600 text-xl" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">Department Statistics</h3>
                      <p className="text-xs text-slate-500">Performance by department</p>
                    </div>
                  </div>
                  <DepartmentChart data={dailyReport?.department_wise_stats} />
                </div>
              </div>

              {/* Download Report */}
              <div className="bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 rounded-2xl shadow-lg border-2 border-blue-200/50 p-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl text-white shadow-lg flex-shrink-0">
                    <FiDownload className="text-2xl" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-lg text-slate-900 mb-2">Download Detailed Report</h3>
                    <p className="text-sm text-slate-600 mb-4">Generate a comprehensive PDF report with all analytics and statistics</p>
                    <button 
                      onClick={handleDownloadReport}
                      disabled={actionLoading === 'report'}
                      className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl font-bold shadow-lg shadow-blue-500/30 transition-all transform hover:scale-105 flex items-center"
                    >
                      {actionLoading === 'report' ? <FiLoader className="animate-spin mr-2"/> : <FiFileText className="mr-2"/>}
                      Download PDF Report
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-slate-200 p-8">
                <h3 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-br from-blue-100 to-purple-100 rounded-lg">
                    <FiActivity className="text-blue-600 text-xl" />
                  </div>
                  System Settings
                </h3>
                
                <div className="space-y-6">
                  {/* Cabin Status */}
                  <div className="p-6 bg-gradient-to-r from-slate-50 to-blue-50 rounded-xl border border-slate-200">
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="font-bold text-slate-900 text-lg mb-1">Payment Counter Status</h4>
                        <p className="text-sm text-slate-600">Control whether students can raise tokens</p>
                      </div>
                      <button
                        onClick={handleToggleCabinStatus}
                        disabled={actionLoading === 'cabin'}
                        className={`px-6 py-3 rounded-xl font-bold text-lg transition-all shadow-lg border-2 ${
                          cabinStatus.status === 'OPEN'
                            ? 'bg-emerald-500 text-white border-emerald-600 hover:bg-emerald-600'
                            : 'bg-red-500 text-white border-red-600 hover:bg-red-600'
                        }`}
                      >
                        {actionLoading === 'cabin' ? (
                          <FiLoader className="animate-spin inline mr-2" />
                        ) : (
                          <span>{cabinStatus.status === 'OPEN' ? '✅ OPEN' : '🔒 CLOSED'}</span>
                        )}
                      </button>
                    </div>
                    <div className="mt-4 p-4 bg-white/50 backdrop-blur-sm rounded-lg border border-blue-200">
                      <p className="text-xs text-slate-600 flex items-center gap-2">
                        <FiInfo className="text-blue-500" />
                        <span><strong>Note:</strong> Tokens can only be raised when counter is OPEN and during college hours (9:00 AM - 5:00 PM)</span>
                      </p>
                    </div>
                  </div>

                  {/* Queue Management */}
                  <div className="p-6 bg-gradient-to-r from-slate-50 to-purple-50 rounded-xl border border-slate-200">
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="font-bold text-slate-900 text-lg mb-1">Queue Processing</h4>
                        <p className="text-sm text-slate-600">Pause or resume queue operations</p>
                      </div>
                      <button
                        onClick={handleToggleQueue}
                        disabled={actionLoading === 'toggle'}
                        className={`px-6 py-3 rounded-xl font-bold text-lg transition-all shadow-lg border-2 ${
                          queuePaused
                            ? 'bg-emerald-500 text-white border-emerald-600 hover:bg-emerald-600'
                            : 'bg-amber-500 text-white border-amber-600 hover:bg-amber-600'
                        }`}
                      >
                        {queuePaused ? '▶️ RESUME' : '⏸️ PAUSE'}
                      </button>
                    </div>
                  </div>

                  {/* System Info */}
                  <div className="p-6 bg-gradient-to-r from-slate-50 to-green-50 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-slate-900 text-lg mb-4">System Information</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="bg-white/50 backdrop-blur-sm p-3 rounded-lg">
                        <span className="text-slate-500">Status:</span> <span className="font-bold text-emerald-600">{isConnected ? 'Online' : 'Offline'}</span>
                      </div>
                      <div className="bg-white/50 backdrop-blur-sm p-3 rounded-lg">
                        <span className="text-slate-500">Queue:</span> <span className="font-bold text-blue-600">{queuePaused ? 'Paused' : 'Active'}</span>
                      </div>
                      <div className="bg-white/50 backdrop-blur-sm p-3 rounded-lg">
                        <span className="text-slate-500">Counter:</span> <span className="font-bold text-purple-600">{cabinStatus.status}</span>
                      </div>
                      <div className="bg-white/50 backdrop-blur-sm p-3 rounded-lg">
                        <span className="text-slate-500">Today's Tokens:</span> <span className="font-bold text-amber-600">{dailyStats.total_tokens}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;
