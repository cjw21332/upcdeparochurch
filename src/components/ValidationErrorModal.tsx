import React, { useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';

interface ValidationErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  errors: string[];
  formType: 'contact' | 'add' | 'edit';
}

const ValidationErrorModal: React.FC<ValidationErrorModalProps> = ({ 
  isOpen, 
  onClose, 
  errors, 
  formType 
}) => {
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, 10000); // 10 seconds
      
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen || errors.length === 0) return null;

  const getTitle = () => {
    switch (formType) {
      case 'contact':
        return "You can't submit this form yet";
      case 'add':
        return "You can't add this information yet";
      case 'edit':
        return "You can't update this information yet";
      default:
        return "Please complete the required fields";
    }
  };

  const getSubtitle = () => {
    switch (formType) {
      case 'contact':
        return "Please complete all required fields before submitting your information.";
      case 'add':
        return "Please complete all required fields before adding new information.";
      case 'edit':
        return "Please complete all required fields before updating this information.";
      default:
        return "Please review and complete the missing information.";
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full relative transform transition-all duration-300 scale-100">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors duration-200 z-10"
        >
          <X size={20} />
        </button>
        
        {/* Modal Content */}
        <div className="px-6 py-8">
          {/* Error Icon */}
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-6">
            <AlertCircle className="h-10 w-10 text-red-600" />
          </div>
          
          {/* Error Title */}
          <h3 className="text-xl font-semibold text-red-600 mb-2 text-center">
            {getTitle()}
          </h3>
          
          {/* Error Subtitle */}
          <p className="text-gray-600 text-sm text-center mb-6">
            {getSubtitle()}
          </p>
          
          {/* Error List */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <h4 className="text-sm font-medium text-red-800 mb-3">Missing or Invalid Information:</h4>
            <ul className="space-y-2">
              {errors.map((error, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-red-700">
                  <span className="inline-block w-1.5 h-1.5 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                  <span>{error}</span>
                </li>
              ))}
            </ul>
          </div>
          
          {/* Auto-close Notice */}
          <p className="text-xs text-gray-400 text-center">
            This window will close automatically in 10 seconds...
          </p>
        </div>
      </div>
    </div>
  );
};

export default ValidationErrorModal;