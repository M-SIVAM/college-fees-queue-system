import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';

const LandingPage = () => {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (sectionId) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="font-sans text-slate-800 bg-white">
      {/* Navigation */}
      <nav className={`fixed w-full z-50 transition-all duration-300 ${scrolled ? 'bg-white shadow-md py-4' : 'bg-transparent py-6'}`}>
        <div className="container mx-auto px-6 flex justify-between items-center">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => scrollToSection('home')}>
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg">
              FQ
            </div>
            <span className={`text-2xl font-bold ${scrolled ? 'text-dark-900' : 'text-white'}`}>
              Fee<span className="text-primary-400">Que</span>
            </span>
          </div>
          <div className="hidden md:flex space-x-8">
            {[
              { name: 'Home', id: 'home' },
              { name: 'About Us', id: 'about' },
              { name: 'Departments', id: 'departments' },
              { name: 'Contact', id: 'contact' }
            ].map((item) => (
              <button 
                key={item.id} 
                onClick={() => scrollToSection(item.id)}
                className={`font-medium transition-colors hover:text-primary-400 ${scrolled ? 'text-dark-700' : 'text-slate-200'}`}
              >
                {item.name}
              </button>
            ))}
          </div>
          <button 
            onClick={() => navigate('/student/login')}
            className="bg-primary-500 hover:bg-primary-600 text-white px-6 py-2 rounded-full font-medium transition-all transform hover:scale-105 shadow-lg border border-transparent hover:border-white/20"
          >
            Access Portal
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <div id="home" className="relative h-screen flex items-center justify-center overflow-hidden">
        {/* Background Image */}
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center transition-transform duration-10000 hover:scale-110"
          style={{
            backgroundImage: `url("https://images.unsplash.com/photo-1541339907198-e08756dedf3f?q=80&w=1920")`,
          }}
        >
          <div className="absolute inset-0 bg-dark-900/70"></div>
        </div>

        {/* Content */}
        <div className="relative z-10 container mx-auto px-6 text-center text-white">
          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight drop-shadow-lg">
            Streamlined <span className="text-primary-400">Payment</span> <br />
            Management System
          </h1>
          <p className="text-xl md:text-2xl text-slate-300 mb-12 max-w-3xl mx-auto font-light drop-shadow-md">
            The smart queue management solution for modern education institutions. Efficient, transparent, and hassle-free.
          </p>
          
          <div className="flex flex-col md:flex-row justify-center gap-8">
            {/* Student Card */}
            <div 
              onClick={() => navigate('/student/login')}
              className="group cursor-pointer bg-white/5 backdrop-blur-md border border-white/10 p-8 rounded-2xl hover:bg-primary-500/90 hover:border-primary-400 transition-all duration-300 w-full md:w-80 shadow-2xl hover:shadow-primary-500/20 transform hover:-translate-y-2"
            >
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mb-6 mx-auto group-hover:bg-white/20 transition-all">
                <svg className="w-8 h-8 text-primary-300 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14v7" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold mb-2 text-white">Student Login</h3>
              <p className="text-slate-300 text-sm group-hover:text-white/80">Raise tokens, view queue status, and download receipts.</p>
            </div>

            {/* Admin Card */}
            <div 
              onClick={() => navigate('/admin/login')}
              className="group cursor-pointer bg-dark-950/50 backdrop-blur-md border border-white/10 p-8 rounded-2xl hover:bg-dark-800/90 transition-all duration-300 w-full md:w-80 shadow-2xl transform hover:-translate-y-2"
            >
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mb-6 mx-auto group-hover:bg-white/20 transition-all">
                <svg className="w-8 h-8 text-primary-300 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold mb-2 text-white">Admin Portal</h3>
              <p className="text-slate-300 text-sm group-hover:text-white/80">Manage queues, call tokens, and generate reports.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Info Stats Section */}
      <div className="relative z-20 -mt-20 container mx-auto px-6">
        <div className="bg-white rounded-3xl shadow-2xl p-8 grid md:grid-cols-4 gap-8 divide-x divide-slate-100">
          {[
            { label: 'Students', value: '10k+', icon: 'text-primary-500' },
            { label: 'Daily Tokens', value: '500+', icon: 'text-secondary-500' },
            { label: 'Departments', value: '12', icon: 'text-purple-500' },
            { label: 'Wait Time', value: '-65%', icon: 'text-rose-500' }
          ].map((stat, i) => (
            <div key={i} className="text-center px-4">
              <div className={`text-4xl font-bold mb-1 ${stat.icon}`}>{stat.value}</div>
              <div className="text-slate-400 uppercase tracking-wider text-xs font-semibold">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* About Section */}
      <div id="about" className="py-24 bg-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-900 mb-4">About FeeQue</h2>
            <div className="w-24 h-1 bg-primary-500 mx-auto rounded-full"></div>
            <p className="mt-4 text-slate-600 max-w-3xl mx-auto text-lg leading-relaxed">
              FeeQue is a modern, intelligent queue management system designed specifically for educational institutions. 
              We streamline the fee payment process, reduce waiting times, and provide a seamless experience for both students and administrators.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
            <div>
              <h3 className="text-3xl font-bold text-dark-900 mb-6">Our Mission</h3>
              <p className="text-slate-600 mb-4 leading-relaxed">
                To revolutionize campus payment systems by eliminating long queues and reducing wait times through 
                smart technology and real-time updates.
              </p>
              <p className="text-slate-600 leading-relaxed">
                With FeeQue, students can focus on what matters most - their education - while we handle the 
                complexity of payment processing efficiently and securely.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-xl">
                  <div className="text-3xl font-bold text-blue-600">98%</div>
                  <div className="text-sm text-slate-600 mt-1">Satisfaction Rate</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-xl">
                  <div className="text-3xl font-bold text-purple-600">24/7</div>
                  <div className="text-sm text-slate-600 mt-1">System Uptime</div>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl p-8 border border-blue-200">
              <h3 className="text-2xl font-bold text-dark-900 mb-4">Key Benefits</h3>
              <ul className="space-y-3">
                {[
                  'Reduce wait times by up to 65%',
                  'Real-time queue position tracking',
                  'Instant digital receipts',
                  'Secure payment processing',
                  'Multi-department support',
                  'Mobile-friendly interface'
                ].map((benefit, i) => (
                  <li key={i} className="flex items-start">
                    <svg className="w-6 h-6 text-green-500 mr-3 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-slate-700">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Departments Section */}
      <div id="departments" className="py-24 bg-slate-50">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-900 mb-4">Supported Departments</h2>
            <div className="w-24 h-1 bg-primary-500 mx-auto rounded-full"></div>
            <p className="mt-4 text-slate-600 max-w-2xl mx-auto">Supporting all major academic departments with streamlined fee collection.</p>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[
              { name: 'Computer Science', icon: '💻', color: 'from-blue-400 to-blue-600' },
              { name: 'Engineering', icon: '⚙️', color: 'from-orange-400 to-orange-600' },
              { name: 'Business Admin', icon: '📊', color: 'from-green-400 to-green-600' },
              { name: 'Mathematics', icon: '🔢', color: 'from-purple-400 to-purple-600' },
              { name: 'Physics', icon: '⚛️', color: 'from-cyan-400 to-cyan-600' },
              { name: 'Chemistry', icon: '🧪', color: 'from-pink-400 to-pink-600' },
              { name: 'Biology', icon: '🧬', color: 'from-emerald-400 to-emerald-600' },
              { name: 'Arts & Design', icon: '🎨', color: 'from-rose-400 to-rose-600' },
              { name: 'Literature', icon: '📚', color: 'from-indigo-400 to-indigo-600' },
              { name: 'Economics', icon: '💰', color: 'from-amber-400 to-amber-600' },
              { name: 'Law', icon: '⚖️', color: 'from-slate-400 to-slate-600' },
              { name: 'Medicine', icon: '🏥', color: 'from-red-400 to-red-600' }
            ].map((dept, i) => (
              <div key={i} className="group bg-white p-6 rounded-2xl border border-slate-200 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 text-center">
                <div className={`w-16 h-16 bg-gradient-to-br ${dept.color} rounded-xl flex items-center justify-center mx-auto mb-4 text-3xl shadow-lg group-hover:scale-110 transition-transform`}>
                  {dept.icon}
                </div>
                <h3 className="font-bold text-dark-800">{dept.name}</h3>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-24 bg-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-900 mb-4">Why Choose FeeQue?</h2>
            <div className="w-24 h-1 bg-primary-500 mx-auto rounded-full"></div>
            <p className="mt-4 text-slate-500 max-w-2xl mx-auto">Experience a hassle-free fee payment process with our state-of-the-art queue management solution.</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-10">
            {[
              { 
                title: 'Real-time Updates', 
                desc: 'Get live notifications about your queue position so you never miss your turn.', 
                icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
                color: 'bg-blue-50'
              },
              { 
                title: 'Secure Payments', 
                desc: 'Safe and encrypted transaction processing with instant confirmation.', 
                icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
                color: 'bg-emerald-50'
              },
              { 
                title: 'Digital Receipts', 
                desc: 'Download PDF receipts instantly after payment. Eco-friendly and convenient.', 
                icon: 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 2H5a2 2 0 00-2 2v15a2 2 0 002 2z',
                color: 'bg-amber-50'
              }
            ].map((feature, i) => (
              <div key={i} className="group bg-white p-8 border border-slate-100 rounded-2xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
                <div className={`w-16 h-16 ${feature.color} rounded-2xl flex items-center justify-center mb-6 text-dark-800 group-hover:scale-110 transition-transform`}>
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={feature.icon} />
                  </svg>
                </div>
                <h3 className="text-xl font-bold mb-3 text-dark-800">{feature.title}</h3>
                <p className="text-slate-500 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Contact Section */}
      <div id="contact" className="py-24 bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600 text-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">Get In Touch</h2>
            <div className="w-24 h-1 bg-white/50 mx-auto rounded-full"></div>
            <p className="mt-4 text-blue-100 max-w-2xl mx-auto">Have questions? We're here to help!</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/20 text-center hover:bg-white/20 transition-all">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="font-bold text-lg mb-2">Email</h3>
              <p className="text-blue-100">support@feeque.edu</p>
            </div>
            
            <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/20 text-center hover:bg-white/20 transition-all">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </div>
              <h3 className="font-bold text-lg mb-2">Phone</h3>
              <p className="text-blue-100">+1 (555) 123-4567</p>
            </div>
            
            <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/20 text-center hover:bg-white/20 transition-all">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <h3 className="font-bold text-lg mb-2">Location</h3>
              <p className="text-blue-100">Campus Admin Building</p>
            </div>
          </div>
        </div>
      </div>
        
      {/* Footer */}
      <footer className="bg-dark-900 text-white py-12">
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center">
          <div className="mb-6 md:mb-0">
            <div className="flex items-center space-x-2 mb-2">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold">FQ</div>
              <span className="text-xl font-bold">Fee<span className="text-primary-400">Que</span></span>
            </div>
            <p className="text-slate-400 text-sm">Smart queue management for modern education.</p>
          </div>
          <div className="text-slate-400 text-sm">
            &copy; 2026 FeeQue. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
