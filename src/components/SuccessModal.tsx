import React, { useEffect } from 'react';
import { CheckCircle, X } from 'lucide-react';

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SuccessModal: React.FC<SuccessModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, 5000);
      
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      {/* Modal Container */}
      <div className="bg-white rounded-lg shadow-2xl max-w-sm w-full relative transform transition-all duration-300 scale-100">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 transition-colors duration-200 z-10"
        >
          <X size={18} />
        </button>
        
        {/* Modal Content */}
        <div className="px-6 py-8 text-center">
          {/* Success Icon */}
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-6">
            <CheckCircle className="h-10 w-10 text-green-600" />
          </div>
          
          {/* Success Title */}
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Success</h3>
          
          {/* Success Message */}
          <p className="text-gray-600 text-sm leading-relaxed mb-6">
            Check your email for a booking confirmation. We'll see you soon!
          </p>
          
          {/* Auto-close Notice */}
          <p className="text-xs text-gray-400">
            This window will disappear in 5 seconds...
          </p>
        </div>
      </div>
    </div>
  );
};

export default SuccessModal;