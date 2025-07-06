import React, { useEffect, useState } from 'react';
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
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    if (isOpen) {
      setCountdown(10);
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            onClose();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => clearInterval(timer);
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
      {/* Fixed Size Modal Container */}
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md h-[500px] relative transform transition-all duration-300 scale-100 flex flex-col">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors duration-200 z-10"
        >
          <X size={20} />
        </button>
        
        {/* Fixed Header Section */}
        <div className="px-6 pt-8 pb-4 flex-shrink-0">
          {/* Error Icon */}
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-4">
            <AlertCircle className="h-10 w-10 text-red-600" />
          </div>
          
          {/* Error Title */}
          <h3 className="text-xl font-semibold text-red-600 mb-2 text-center">
            {getTitle()}
          </h3>
          
          {/* Error Subtitle */}
          <p className="text-gray-600 text-sm text-center mb-4">
            {getSubtitle()}
          </p>
        </div>
        
        {/* Scrollable Content Section */}
        <div className="flex-1 px-6 overflow-hidden">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 h-full flex flex-col">
            <h4 className="text-sm font-medium text-red-800 mb-3 flex-shrink-0">
              Missing or Invalid Information:
            </h4>
            
            {/* Custom Scrollable Error List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
              <ul className="space-y-3">
                {errors.map((error, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-red-700">
                    <span className="inline-block w-1.5 h-1.5 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{error}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        
        {/* Fixed Footer Section */}
        <div className="px-6 pb-6 pt-4 flex-shrink-0">
          {/* Auto-close Notice with Countdown */}
          <p className="text-xs text-gray-400 text-center">
            This window will close automatically in {countdown} second{countdown !== 1 ? 's' : ''}...
          </p>
        </div>
      </div>
    </div>
  );
};

export default ValidationErrorModal;