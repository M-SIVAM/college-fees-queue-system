import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiLogOut, FiUsers, FiPlay, FiPause, FiSkipForward, 
  FiCheckCircle, FiX, FiClock, FiHash, FiRefreshCw,
  FiAlertCircle, FiLoader, FiDollarSign, FiCalendar,
  FiDownload, FiVolume2, FiVolumeX, FiTrendingUp,
  FiActivity, FiFileText, FiUser, FiInfo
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
  const [activeTab, setActiveTab] = useState('queue'); // queue, stats, reports
  const [dailyStats, setDailyStats] = useState({
    total_tokens: 0,
    finished: 0,
    cancelled: 0,
    expired: 0,
    in_queue: 0,
    total_fees_collected: 0
  });

  const audioRef = useRef(null);

  // Initialize audio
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
      const response = await adminAPI.downloadReport(reportDate);
      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `daily_report_${reportDate}.csv`;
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

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col md:flex-row">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-white border-r border-slate-200 shadow-sm flex-shrink-0 z-20">
        <div className="h-16 flex items-center px-6 border-b border-slate-100">
          <div className="w-8 h-8 bg-primary-600 rounded flex items-center justify-center text-white font-bold mr-3">A</div>
          <span className="text-lg font-bold text-dark-900">Admin<span className="text-primary-600">Panel</span></span>
        </div>

        <div className="p-4 space-y-2">
          <button 
            onClick={() => setActiveTab('queue')}
            className={`w-full flex items-center p-3 rounded-xl transition-colors font-medium ${activeTab === 'queue' ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <FiUsers className="mr-3 text-lg" /> Queue Management
          </button>
          <button 
            onClick={() => setActiveTab('stats')}
            className={`w-full flex items-center p-3 rounded-xl transition-colors font-medium ${activeTab === 'stats' ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <FiActivity className="mr-3 text-lg" /> Statistics
          </button>
          <button 
            onClick={() => setActiveTab('reports')}
            className={`w-full flex items-center p-3 rounded-xl transition-colors font-medium ${activeTab === 'reports' ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <FiFileText className="mr-3 text-lg" /> Reports
          </button>
        </div>

        <div className="p-4 mt-auto border-t border-slate-100">
           <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl mb-4">
               <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
                  <FiUser />
               </div>
               <div className="overflow-hidden">
                  <p className="font-semibold text-sm truncate">{userData?.username || 'Administrator'}</p>
                  <p className="text-xs text-slate-500 truncate">Staff ID: {userData?.id?.substring(0,6) || '---'}</p>
               </div>
           </div>
           <button 
             onClick={handleLogout}
             className="w-full flex items-center justify-center p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors text-sm font-medium"
           >
             <FiLogOut className="mr-2" /> Sign Out
           </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto h-screen">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 md:px-10 sticky top-0 z-10">
           <h2 className="text-xl font-bold text-dark-900 capitalize">{activeTab} Overview</h2>
           <div className="flex items-center gap-4">
              <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-2 ${isConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                {isConnected ? 'System Online' : 'System Offline'}
              </div>
              <button 
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`p-2 rounded-full transition-colors ${soundEnabled ? 'text-primary-600 bg-primary-50' : 'text-slate-400 hover:bg-slate-100'}`}
                title={soundEnabled ? "Mute" : "Unmute"}
              >
                {soundEnabled ? <FiVolume2 /> : <FiVolumeX />}
              </button>
           </div>
        </header>

        <div className="p-6 md:p-10 max-w-7xl mx-auto">
          
          {activeTab === 'queue' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Current Serving Card - Prominent */}
              <div className="lg:col-span-2 space-y-6">
                 {/* Live Status Bar */}
                 <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
                    <div className="flex items-center gap-4">
                        <div className="text-sm text-slate-500">Queue Status: 
                           <span className={`ml-2 font-bold ${queuePaused ? 'text-amber-600' : 'text-emerald-600'}`}>
                              {queuePaused ? 'PAUSED' : 'ACTIVE'}
                           </span>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button 
                           onClick={handleToggleQueue}
                           disabled={actionLoading === 'toggle'}
                           className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                             queuePaused 
                             ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200' 
                             : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200'
                           }`}
                        >
                           {queuePaused ? <><FiPlay className="mr-2"/> Resume Queue</> : <><FiPause className="mr-2"/> Pause Queue</>}
                        </button>
                        <button 
                           onClick={fetchData}
                           className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg border border-slate-200"
                           title="Refresh Data"
                        >
                           <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                        </button>
                    </div>
                 </div>

                 <div className="bg-white rounded-2xl shadow-lg border border-primary-100 overflow-hidden relative">
                    <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary-400 to-primary-600"></div>
                    <div className="p-8 text-center">
                       <h3 className="text-slate-500 font-medium uppercase tracking-wider text-sm mb-6">Currently Serving</h3>
                       
                       {currentServing ? (
                          <div className="animate-fade-in">
                             <div className="text-8xl font-black text-dark-900 mb-2 relative inline-block">
                                {currentServing.token_number}
                                <span className={`absolute -top-2 -right-6 w-4 h-4 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-slate-300'}`}></span>
                             </div>
                             <p className="text-xl text-primary-600 font-medium mb-8 max-w-md mx-auto truncate">
                                {currentServing.student_name}
                             </p>

                             <div className="grid grid-cols-2 gap-4 max-w-md mx-auto mb-8">
                                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                                   <div className="text-xs text-slate-500 mb-1">Service Type</div>
                                   <div className="font-semibold text-dark-800">Fee Payment</div>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                                   <div className="text-xs text-slate-500 mb-1">Wait Time</div>
                                   <div className="font-semibold text-dark-800">12m</div>
                                </div>
                             </div>

                             <div className="flex justify-center gap-4">
                                <button 
                                  onClick={() => handleSkipToken(currentServing.id)}
                                  disabled={!!actionLoading}
                                  className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-colors border border-slate-200 flex items-center"
                                >
                                  {actionLoading?.startsWith('skip') ? <FiLoader className="animate-spin mr-2"/> : <FiSkipForward className="mr-2"/>}
                                  Skip/No Show
                                </button>
                                <button 
                                  onClick={() => handleFinishToken(currentServing.id)}
                                  disabled={!!actionLoading}
                                  className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/30 transition-all transform hover:scale-105 flex items-center"
                                >
                                  {actionLoading?.startsWith('finish') ? <FiLoader className="animate-spin mr-2"/> : <FiCheckCircle className="mr-2"/>}
                                  Complete & Print
                                </button>
                             </div>
                          </div>
                       ) : (
                          <div className="py-12">
                             <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                <FiUser className="text-3xl text-slate-300" />
                             </div>
                             <p className="text-slate-500 text-lg">Counter is empty</p>
                             <p className="text-slate-400 text-sm mb-6">Call the next student to begin</p>
                             <button 
                                onClick={handleCallNext}
                                disabled={waitingQueue.length === 0 || !!actionLoading || queuePaused}
                                className="px-8 py-3 bg-primary-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-primary-700 text-white rounded-xl font-bold shadow-lg shadow-primary-500/30 transition-all flex items-center mx-auto"
                              >
                                {actionLoading === 'call' ? <FiLoader className="animate-spin mr-2"/> : <FiVolume2 className="mr-2"/>}
                                Call Next Student
                              </button>
                          </div>
                       )}
                    </div>
                 </div>

                 {/* Stats Mini Cards */}
                 <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                       <div className="text-slate-500 text-xs font-semibold uppercase mb-1">Waiting</div>
                       <div className="text-2xl font-bold text-dark-900">{waitingQueue.length}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                       <div className="text-slate-500 text-xs font-semibold uppercase mb-1">Completed</div>
                       <div className="text-2xl font-bold text-emerald-600">{dailyStats.finished}</div>
                    </div>
                     <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                       <div className="text-slate-500 text-xs font-semibold uppercase mb-1">Skipped</div>
                       <div className="text-2xl font-bold text-amber-600">{dailyStats.cancelled}</div>
                    </div>
                     <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                       <div className="text-slate-500 text-xs font-semibold uppercase mb-1">Avg Time</div>
                       <div className="text-2xl font-bold text-blue-600">4m</div>
                    </div>
                 </div>
              </div>

              {/* Waiting List Sidebar */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[calc(100vh-8rem)]">
                 <div className="p-4 border-b border-slate-100 bg-slate-50 rounded-t-2xl">
                    <h3 className="font-bold text-dark-900 flex items-center">
                       <FiUsers className="mr-2 text-primary-500"/> Waiting Queue
                       <span className="ml-auto bg-white px-2 py-1 rounded-md text-xs border border-slate-200 shadow-sm">{waitingQueue.length}</span>
                    </h3>
                 </div>
                 
                 <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    {waitingQueue.length === 0 ? (
                       <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                          <FiCoffee className="text-4xl mb-3 opacity-20" />
                          <p>No students waiting</p>
                       </div>
                    ) : (
                       waitingQueue.map((t, idx) => (
                          <div key={t.id} className="p-3 bg-white border border-slate-100 rounded-xl hover:border-primary-200 hover:shadow-md transition-all group">
                             <div className="flex justify-between items-start mb-1">
                                <span className="font-bold text-lg text-dark-900">{t.token_number}</span>
                                <span className="text-xs text-slate-400 font-mono">#{idx + 1}</span>
                             </div>
                             <div className="text-sm font-medium text-slate-600 truncate mb-1">{t.student_name}</div>
                             <div className="flex justify-between items-center text-xs text-slate-400">
                                <span>{formatTime(t.raised_time)}</span>
                                <span className={`px-1.5 py-0.5 rounded ${t.status === 'RAISED' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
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

          {activeTab === 'stats' && (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                   <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                      <div className="flex items-center justify-between mb-4">
                         <div className="p-3 bg-primary-100 rounded-xl text-primary-600">
                            <FiUsers className="text-xl" />
                         </div>
                         <span className="text-sm font-medium text-green-600 bg-green-50 px-2 py-1 rounded">+12%</span>
                      </div>
                      <h3 className="text-slate-500 text-sm font-medium">Total Students</h3>
                      <p className="text-3xl font-bold text-dark-900 mt-1">{dailyStats.total_tokens}</p>
                   </div>
                   <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                      <div className="flex items-center justify-between mb-4">
                         <div className="p-3 bg-emerald-100 rounded-xl text-emerald-600">
                            <FiDollarSign className="text-xl" />
                         </div>
                      </div>
                      <h3 className="text-slate-500 text-sm font-medium">Fees CollectedToday</h3>
                      <p className="text-3xl font-bold text-dark-900 mt-1">₹{dailyStats.total_fees_collected?.toLocaleString()}</p>
                   </div>
                   <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                      <div className="flex items-center justify-between mb-4">
                         <div className="p-3 bg-blue-100 rounded-xl text-blue-600">
                            <FiClock className="text-xl" />
                         </div>
                      </div>
                      <h3 className="text-slate-500 text-sm font-medium">Avg Wait Time</h3>
                      <p className="text-3xl font-bold text-dark-900 mt-1">14m</p>
                   </div>
                   <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                      <div className="flex items-center justify-between mb-4">
                         <div className="p-3 bg-red-100 rounded-xl text-red-600">
                            <FiTrendingUp className="text-xl" />
                         </div>
                      </div>
                      <h3 className="text-slate-500 text-sm font-medium">Peak Hour</h3>
                      <p className="text-3xl font-bold text-dark-900 mt-1">11 AM</p>
                   </div>
                </div>

                <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center py-20">
                   <FiActivity className="text-5xl text-slate-200 mx-auto mb-4" />
                   <h3 className="text-xl font-bold text-slate-400">Analytics Charts Coming Soon</h3>
                   <p className="text-slate-400">Detailed graphical analysis will be available in the next update.</p>
                </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="max-w-2xl mx-auto">
               <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="p-6 border-b border-slate-100">
                     <h3 className="text-lg font-bold text-dark-900">Download Reports</h3>
                     <p className="text-slate-500 text-sm">Export daily transaction and queue data</p>
                  </div>
                  <div className="p-8">
                     <div className="mb-6">
                        <label className="block text-sm font-medium text-slate-700 mb-2">Select Date</label>
                        <input 
                          type="date" 
                          value={reportDate}
                          onChange={(e) => setReportDate(e.target.value)}
                          className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                        />
                     </div>
                     
                     <div className="space-y-4">
                        <button 
                           onClick={handleDownloadReport}
                           disabled={actionLoading === 'report'}
                           className="w-full flex items-center justify-center p-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold transition-colors shadow-lg shadow-primary-500/20"
                        >
                           {actionLoading === 'report' ? <FiLoader className="animate-spin mr-2"/> : <FiDownload className="mr-2"/>}
                           Download Daily Report (CSV)
                        </button>
                        
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex gap-4 items-start">
                           <FiInfo className="text-primary-500 mt-1 flex-shrink-0" />
                           <div className="text-sm text-slate-600">
                              <p className="font-semibold mb-1">Report Includes:</p>
                              <ul className="list-disc pl-4 space-y-1 text-slate-500">
                                 <li>All token transactions for the day</li>
                                 <li>Wait times and service durations</li>
                                 <li>Student details and fee amounts</li>
                                 <li>Cancellation records</li>
                              </ul>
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

// Start icon placeholder
const FiCoffee = ({className}) => (
    <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" className={className} height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>
);

export default AdminDashboard;
