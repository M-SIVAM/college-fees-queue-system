import { FiAlertTriangle, FiX } from 'react-icons/fi';

const ConfirmationModal = ({ 
  isOpen, 
  title, 
  message, 
  onConfirm, 
  onCancel, 
  confirmText = "Confirm", 
  cancelText = "Cancel",
  variant = "default" // default, danger, success
}) => {
  if (!isOpen) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          iconBg: 'from-red-500/20 to-rose-500/20',
          iconBorder: 'border-red-500/30',
          iconColor: 'text-red-400',
          confirmBtn: 'btn-danger',
          icon: <FiAlertTriangle className="text-3xl" />
        };
      case 'success':
        return {
          iconBg: 'from-emerald-500/20 to-teal-500/20',
          iconBorder: 'border-emerald-500/30',
          iconColor: 'text-emerald-400',
          confirmBtn: 'btn-secondary',
          icon: <span className="text-3xl">✓</span>
        };
      default:
        return {
          iconBg: 'from-indigo-500/20 to-purple-500/20',
          iconBorder: 'border-indigo-500/30',
          iconColor: 'text-indigo-400',
          confirmBtn: 'btn-primary',
          icon: <span className="text-3xl">?</span>
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-slate-900 rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 animate-slide-up border border-slate-700/50">
        {/* Close button */}
        <button 
          onClick={onCancel}
          className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors p-2 rounded-lg hover:bg-slate-800"
        >
          <FiX />
        </button>

        {/* Icon */}
        <div className={`w-16 h-16 bg-gradient-to-br ${styles.iconBg} rounded-2xl flex items-center justify-center mx-auto mb-6 border ${styles.iconBorder}`}>
          <span className={styles.iconColor}>{styles.icon}</span>
        </div>

        {/* Content */}
        <h3 className="text-2xl font-bold text-white text-center mb-3">{title}</h3>
        <p className="text-slate-400 text-center mb-8">{message}</p>

        {/* Actions */}
        <div className="flex gap-3">
          <button 
            onClick={onCancel} 
            className="flex-1 py-3 px-4 border-2 border-slate-600 text-slate-300 rounded-xl font-semibold hover:bg-slate-800 hover:border-slate-500 transition-all duration-300"
          >
            {cancelText}
          </button>
          <button 
            onClick={onConfirm} 
            className={`flex-1 ${styles.confirmBtn}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
