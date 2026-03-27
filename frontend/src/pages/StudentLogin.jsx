import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FiLock, FiArrowRight, FiCreditCard } from 'react-icons/fi';
import { authAPI, studentAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const StudentLogin = () => {
  const navigate = useNavigate();
  const { login, setUserData } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    register_number: '',
    password: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await authAPI.studentLogin({
        register_number: formData.register_number,
        password: formData.password
      });
      login(response.data, 'student');
      
      const userResponse = await studentAPI.getMe();
      setUserData(userResponse.data);
      
      toast.success('Welcome back!');
      navigate('/student/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 font-sans">
      {/* Left Side - Image & Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-dark-900">
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center opacity-60"
          style={{
            backgroundImage: `url("https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=1920")`,
          }}
        ></div>
        <div className="relative z-10 flex flex-col justify-between p-16 w-full h-full text-white">
          <div>
            <div className="flex items-center space-x-2 mb-8">
              <div className="w-10 h-10 bg-primary-500 rounded flex items-center justify-center text-white font-bold text-xl">CF</div>
              <span className="text-2xl font-bold">COLLEGE<span className="text-primary-500">FEES</span></span>
            </div>
          </div>
          
          <div className="max-w-md">
            <h1 className="text-5xl font-bold mb-6 leading-tight">Welcome to your <br /><span className="text-primary-400">Student Portal</span></h1>
            <p className="text-xl text-slate-300 mb-8">
              Access your fee status, join the queue, and manage your payments efficiently.
            </p>
            <div className="flex space-x-4">
              <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/10">
                <div className="text-2xl font-bold text-primary-400">Fast</div>
                <div className="text-sm text-slate-300">Processing</div>
              </div>
              <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/10">
                <div className="text-2xl font-bold text-primary-400">Secure</div>
                <div className="text-sm text-slate-300">Payments</div>
              </div>
            </div>
          </div>

          <div className="text-slate-400 text-sm">
            &copy; 2026 College Fees System
          </div>
        </div>
      </div>

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 lg:p-16">
        <div className="w-full max-w-md">
          <div className="text-center lg:text-left mb-10">
            <h2 className="text-3xl font-bold text-dark-900 mb-2">Student Login</h2>
            <p className="text-slate-500">Please enter your registration number and password to continue.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-dark-700 mb-1">Registration Number</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <FiCreditCard className="text-slate-400" />
                </div>
                <input
                  type="text"
                  name="register_number"
                  required
                  value={formData.register_number}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all shadow-sm text-dark-900 placeholder-slate-400"
                  placeholder="e.g., REG12345"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-700 mb-1">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <FiLock className="text-slate-400" />
                </div>
                <input
                  type="password"
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all shadow-sm text-dark-900 placeholder-slate-400"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input id="remember-me" name="remember-me" type="checkbox" className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded" />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-slate-600">
                  Remember me
                </label>
              </div>
              <div className="text-sm">
                <a href="#" className="font-medium text-primary-600 hover:text-primary-500">
                  Forgot password?
                </a>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3 px-4 rounded-xl shadow-lg shadow-primary-500/30 transform transition duration-200 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  Sign In <FiArrowRight className="ml-2" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-slate-500">
            Are you an administrator?{' '}
            <Link to="/admin/login" className="font-medium text-primary-600 hover:text-primary-500 hover:underline">
              Admin Login
            </Link>
          </div>
          
          <div className="mt-6 text-center">
             <Link to="/" className="text-sm text-slate-400 hover:text-slate-600">
                ← Back to Home
             </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentLogin;
