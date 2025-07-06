import React from 'react';
import { X, Heart } from 'lucide-react';

interface PrayerRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  prayerRequest: string;
  userName: string;
}

const PrayerRequestModal: React.FC<PrayerRequestModalProps> = ({ 
  isOpen, 
  onClose, 
  prayerRequest, 
  userName 
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      {/* Modal Container - Fixed Size */}
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl h-[600px] flex flex-col">
        {/* Header - Fixed Height */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Heart className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Prayer Request</h2>
              <p className="text-sm text-gray-600">From: {userName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors duration-200 p-1 rounded-lg hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>
        
        {/* Prayer Request Content - Scrollable Area */}
        <div className="flex-1 p-6 overflow-hidden">
          <div className="h-full">
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 h-full overflow-y-auto prayer-request-content">
              <p className="text-gray-800 leading-relaxed whitespace-pre-wrap break-words">
                {prayerRequest}
              </p>
            </div>
          </div>
        </div>
        
        {/* Footer - Fixed Height */}
        <div className="border-t border-gray-200 p-6 flex-shrink-0">
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors duration-200 font-medium"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrayerRequestModal;