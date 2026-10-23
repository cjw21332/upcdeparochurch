import React, { useState, useEffect } from 'react';
import { X, Loader2, Search, Trash2 } from 'lucide-react';
import { apiService } from '../services/api';

interface FormSubmission {
  id: string;
  name: string;
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  phone: string;
  email: string;
  address: string;
  attendeesStatus: '1st Time Guest' | 'Regular Attender';
  birthdate: string;
  dateOfBaptism?: string;
  dateOfSubmission: string;
  infoRequested: string[];
  prayerRequest: string;
  submittedAt?: string;
}

interface DeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (count: number) => void;
  submissions: FormSubmission[];
  loadAllSubmissions?: () => Promise<FormSubmission[]>;
}

const DeleteModal: React.FC<DeleteModalProps> = ({ isOpen, onClose, onSuccess, submissions, loadAllSubmissions }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [confirmationChecked, setConfirmationChecked] = useState(false);
  const [allSubmissions, setAllSubmissions] = useState<FormSubmission[]>([]);

  useEffect(() => {
    if (isOpen && loadAllSubmissions) {
      loadAllSubmissions().then(data => {
        setAllSubmissions(data);
      }).catch(error => {
        console.error('Error loading all submissions:', error);
      });
    }
  }, [isOpen, loadAllSubmissions]);

  // Filter submissions based on search term - use allSubmissions if available
  const filteredSubmissions = (allSubmissions.length > 0 ? allSubmissions : submissions).filter(submission =>
    submission.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    submission.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    submission.phone.includes(searchTerm)
  );

  const handleSelectSubmission = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) 
        ? prev.filter(selectedId => selectedId !== id)
        : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredSubmissions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredSubmissions.map(submission => submission.id));
    }
  };

  const handleDelete = () => {
    if (selectedIds.length === 0) return;
    setShowConfirmation(true);
  };

  const handleConfirmDelete = async () => {
    if (!confirmationChecked) return;

    setIsDeleting(true);
    try {
      let deletedCount = 0;
      let failure = '';
      for (let offset = 0; offset < selectedIds.length; offset += 1000) {
        const result = await apiService.batchDeleteSubmissions(selectedIds.slice(offset, offset + 1000));
        if (result.status !== 'success') {
          failure = result.message || 'Please retry the remaining records.';
          break;
        }
        deletedCount += result.deleted_count || 0;
      }
      if (deletedCount !== selectedIds.length) {
        alert(`${deletedCount} of ${selectedIds.length} records deleted. ${failure || 'Some records were already removed.'}`);
      }
      
      resetModal();
      if (deletedCount > 0) onSuccess(deletedCount);
    } catch (error) {
      console.error('Error deleting information:', error);
      alert('Failed to delete information. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const resetModal = () => {
    setSearchTerm('');
    setSelectedIds([]);
    setShowConfirmation(false);
    setConfirmationChecked(false);
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Delete Information</h2>
          {!isDeleting && (
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
            >
              <X size={24} />
            </button>
          )}
        </div>
        
        <div className="flex-1 overflow-y-auto p-6">
          {!showConfirmation ? (
            <div>
              {/* Search */}
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search by name, email, or phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Select All */}
              <div className="mb-4 flex items-center">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filteredSubmissions.length && filteredSubmissions.length > 0}
                    onChange={handleSelectAll}
                    className="sr-only"
                  />
                  <div className={`w-4 h-4 border-2 mr-3 flex items-center justify-center transition-colors ${
                    selectedIds.length === filteredSubmissions.length && filteredSubmissions.length > 0
                      ? 'border-red-500 bg-red-500'
                      : 'border-gray-300'
                  }`}>
                    {selectedIds.length === filteredSubmissions.length && filteredSubmissions.length > 0 && (
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    Select All ({filteredSubmissions.length} information)
                  </span>
                </label>
              </div>

              {/* Selected Count */}
              {selectedIds.length > 0 && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-800 text-sm">
                    {selectedIds.length} information{selectedIds.length !== 1 ? ' entries' : ' entry'} selected for deletion
                  </p>
                </div>
              )}

              {/* Submissions List */}
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filteredSubmissions.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No information found</p>
                ) : (
                  filteredSubmissions.map((submission) => (
                    <div
                      key={submission.id}
                      className={`p-4 border rounded-lg transition-colors duration-200 ${
                        selectedIds.includes(submission.id)
                          ? 'border-red-300 bg-red-50'
                          : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <label className="flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(submission.id)}
                            onChange={() => handleSelectSubmission(submission.id)}
                            className="sr-only"
                          />
                          <div className={`w-4 h-4 border-2 flex items-center justify-center transition-colors ${
                            selectedIds.includes(submission.id)
                              ? 'border-red-500 bg-red-500'
                              : 'border-gray-300'
                          }`}>
                            {selectedIds.includes(submission.id) && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                        </label>
                        
                        <div className="flex-1">
                          <div className="flex justify-between items-start">
                            <div>
                              <h3 className="font-medium text-gray-900">{submission.name}</h3>
                              <p className="text-sm text-gray-600">{submission.email}</p>
                              <p className="text-sm text-gray-600">{submission.phone}</p>
                            </div>
                            <div className="text-right">
                              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                submission.attendeesStatus === '1st Time Guest' 
                                  ? 'bg-blue-100 text-blue-800' 
                                  : 'bg-green-100 text-green-800'
                              }`}>
                                {submission.attendeesStatus}
                              </span>
                              <p className="text-xs text-gray-500 mt-1">
                                {submission.submittedAt ? new Date(submission.submittedAt).toLocaleDateString() : 'N/A'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-4">
                <Trash2 className="h-8 w-8 text-red-600" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Confirm Deletion</h3>
              <p className="text-gray-600 mb-6">
                You are about to permanently delete {selectedIds.length} information{selectedIds.length !== 1 ? ' entries' : ' entry'}. 
                This action cannot be undone and the data will be permanently removed from the database.
              </p>
              
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmationChecked}
                    onChange={(e) => setConfirmationChecked(e.target.checked)}
                    className="sr-only"
                  />
                  <div className={`w-4 h-4 border-2 mr-3 flex items-center justify-center transition-colors ${
                    confirmationChecked
                      ? 'border-red-500 bg-red-500'
                      : 'border-gray-300'
                  }`}>
                    {confirmationChecked && (
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <span className="text-sm text-red-800">
                    I understand that this action is permanent and cannot be undone
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>
        
        <div className="border-t p-6">
          <div className="flex justify-between">
            <button
              onClick={showConfirmation ? () => setShowConfirmation(false) : handleClose}
              disabled={isDeleting}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {showConfirmation ? 'Back' : 'Cancel'}
            </button>
            
            {!showConfirmation ? (
              <button
                onClick={handleDelete}
                disabled={selectedIds.length === 0}
                className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-2"
              >
                <Trash2 size={16} />
                Delete Selected ({selectedIds.length})
              </button>
            ) : (
              <button
                onClick={handleConfirmDelete}
                disabled={!confirmationChecked || isDeleting}
                className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-2"
              >
                {isDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isDeleting ? 'Deleting...' : 'Permanently Delete'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteModal;
