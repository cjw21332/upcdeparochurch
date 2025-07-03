import React, { useEffect } from 'react';
import { CheckCircle, X, Plus, Edit, Trash2 } from 'lucide-react';

export type SuccessType = 'add' | 'edit' | 'delete';

interface AdminSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: SuccessType;
  count?: number;
}

const AdminSuccessModal: React.FC<AdminSuccessModalProps> = ({ 
  isOpen, 
  onClose, 
  type, 
  count = 1 
}) => {
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, 4000);
      
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getModalContent = () => {
    switch (type) {
      case 'add':
        return {
          icon: <Plus className="h-10 w-10 text-green-600" />,
          iconBg: 'bg-green-100',
          title: 'Information Added Successfully!',
          message: 'The new submission has been added to the database and is now visible in the admin dashboard.',
          color: 'text-green-600'
        };
      case 'edit':
        return {
          icon: <Edit className="h-10 w-10 text-blue-600" />,
          iconBg: 'bg-blue-100',
          title: 'Information Updated Successfully!',
          message: 'The submission has been updated with the new information and changes are now reflected in the database.',
          color: 'text-blue-600'
        };
      case 'delete':
        return {
          icon: <Trash2 className="h-10 w-10 text-red-600" />,
          iconBg: 'bg-red-100',
          title: 'Information Deleted Successfully!',
          message: `${count} submission${count !== 1 ? 's have' : ' has'} been permanently deleted from the database and ${count !== 1 ? 'are' : 'is'} no longer accessible.`,
          color: 'text-red-600'
        };
      default:
        return {
          icon: <CheckCircle className="h-10 w-10 text-green-600" />,
          iconBg: 'bg-green-100',
          title: 'Operation Completed Successfully!',
          message: 'The operation has been completed successfully.',
          color: 'text-green-600'
        };
    }
  };

  const content = getModalContent();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      {/* Modal Container */}
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full relative transform transition-all duration-300 scale-100">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors duration-200 z-10"
        >
          <X size={20} />
        </button>
        
        {/* Modal Content */}
        <div className="px-8 py-10 text-center">
          {/* Success Icon */}
          <div className={`mx-auto flex items-center justify-center h-16 w-16 rounded-full ${content.iconBg} mb-6`}>
            {content.icon}
          </div>
          
          {/* Success Title */}
          <h3 className={`text-xl font-semibold ${content.color} mb-4`}>
            {content.title}
          </h3>
          
          {/* Success Message */}
          <p className="text-gray-600 text-sm leading-relaxed mb-6">
            {content.message}
          </p>
          
          {/* Auto-close Notice */}
          <p className="text-xs text-gray-400">
            This window will close automatically in 4 seconds...
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminSuccessModal;