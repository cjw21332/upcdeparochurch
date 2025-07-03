import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { FormData, ValidationErrors } from '../types';
import { validateForm, formatPhoneNumber, formatDate } from '../utils/validation';
import { apiService } from '../services/api';

interface AddFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AddFormModal: React.FC<AddFormModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [formData, setFormData] = useState<FormData>({
    surname: '',
    firstName: '',
    middleName: '',
    suffix: '',
    address: '',
    birthdate: '',
    dateOfBaptism: '',
    contactNumber: '',
    email: '',
    dateOfSubmission: new Date().toISOString().split('T')[0],
    attendeesStatus: '',
    interests: {
      christian: false,
      volunteer: false,
      member: false,
      baptism: false,
    },
    prayerRequest: '',
  });

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (field: keyof FormData, value: string | boolean) => {
    if (field === 'contactNumber' && typeof value === 'string') {
      value = formatPhoneNumber(value);
    }
    
    if (field === 'birthdate' && typeof value === 'string') {
      value = formatDate(value);
    }

    if (field === 'dateOfBaptism' && typeof value === 'string') {
      value = formatDate(value);
    }

    // Handle date of submission - convert from YYYY-MM-DD to MM/DD/YYYY for display
    if (field === 'dateOfSubmission' && typeof value === 'string') {
      // If it's coming from date input (YYYY-MM-DD format), convert to MM/DD/YYYY
      if (value.includes('-') && value.length === 10) {
        const [year, month, day] = value.split('-');
        value = `${month}/${day}/${year}`;
      }
    }

    if (field in formData.interests && typeof value === 'boolean') {
      setFormData(prev => ({
        ...prev,
        interests: {
          ...prev.interests,
          [field]: value,
        },
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value,
      }));
    }

    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: '',
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const validationErrors = validateForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await apiService.submitForm({
        surname: formData.surname,
        firstName: formData.firstName,
        middleName: formData.middleName,
        suffix: formData.suffix,
        address: formData.address,
        birthdate: formData.birthdate,
        dateOfBaptism: formData.dateOfBaptism,
        contactNumber: formData.contactNumber,
        email: formData.email,
        dateOfSubmission: formData.dateOfSubmission,
        attendeesStatus: formData.attendeesStatus,
        interests: formData.interests,
        prayerRequest: formData.prayerRequest,
      });

      if (response.status === 'success') {
        resetForm();
        onSuccess();
      } else {
        alert(`Failed to add information: ${response.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error adding information:', error);
      alert('Failed to add information. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      surname: '',
      firstName: '',
      middleName: '',
      suffix: '',
      address: '',
      birthdate: '',
      dateOfBaptism: '',
      contactNumber: '',
      email: '',
      dateOfSubmission: new Date().toISOString().split('T')[0],
      attendeesStatus: '',
      interests: {
        christian: false,
        volunteer: false,
        member: false,
        baptism: false,
      },
      prayerRequest: '',
    });
    setErrors({});
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  // Convert MM/DD/YYYY back to YYYY-MM-DD for date input
  const getDateInputValue = (dateString: string) => {
    if (!dateString) return '';
    
    // If it's already in YYYY-MM-DD format, return as is
    if (dateString.includes('-') && dateString.length === 10) {
      return dateString;
    }
    
    // If it's in MM/DD/YYYY format, convert to YYYY-MM-DD
    if (dateString.includes('/') && dateString.length === 10) {
      const [month, day, year] = dateString.split('/');
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    
    return dateString;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Add New Information</h2>
          {!isSubmitting && (
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
            >
              <X size={24} />
            </button>
          )}
        </div>
        
        <div className="flex-1 overflow-y-auto p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Date of Submission */}
            <div className="w-1/2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Date of Submission <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={getDateInputValue(formData.dateOfSubmission)}
                onChange={(e) => handleInputChange('dateOfSubmission', e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                  errors.dateOfSubmission ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.dateOfSubmission && <p className="text-red-500 text-xs mt-1">{errors.dateOfSubmission}</p>}
            </div>

            {/* Name Fields */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Name <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <input
                    type="text"
                    placeholder="Surname"
                    value={formData.surname}
                    onChange={(e) => handleInputChange('surname', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                      errors.surname ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  {errors.surname && <p className="text-red-500 text-xs mt-1">{errors.surname}</p>}
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="First Name"
                    value={formData.firstName}
                    onChange={(e) => handleInputChange('firstName', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                      errors.firstName ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName}</p>}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                <div>
                  <input
                    type="text"
                    placeholder="Middle Name (Enter N/A if none)"
                    value={formData.middleName}
                    onChange={(e) => handleInputChange('middleName', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                      errors.middleName ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  {errors.middleName && <p className="text-red-500 text-xs mt-1">{errors.middleName}</p>}
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Suffix (Enter N/A if none)"
                    value={formData.suffix}
                    onChange={(e) => handleInputChange('suffix', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                      errors.suffix ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  {errors.suffix && <p className="text-red-500 text-xs mt-1">{errors.suffix}</p>}
                </div>
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Phone <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                placeholder="09XXXXXXXXX"
                value={formData.contactNumber}
                onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                maxLength={11}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                  errors.contactNumber ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.contactNumber && <p className="text-red-500 text-xs mt-1">{errors.contactNumber}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                placeholder="your.email@example.com"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                  errors.email ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Address <span className="text-red-500">*</span>
              </label>
              <textarea
                placeholder="Enter complete address"
                value={formData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                maxLength={1000}
                rows={3}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors resize-none ${
                  errors.address ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              <div className="flex justify-between mt-1">
                {errors.address && <p className="text-red-500 text-xs">{errors.address}</p>}
                <p className="text-gray-500 text-xs">{formData.address.length}/1000</p>
              </div>
            </div>

            {/* Birthdate and Date of Baptism */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Birthdate <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="MM/DD/YYYY"
                  value={formData.birthdate}
                  onChange={(e) => handleInputChange('birthdate', e.target.value)}
                  maxLength={10}
                  className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                    errors.birthdate ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.birthdate && <p className="text-red-500 text-xs mt-1">{errors.birthdate}</p>}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date of Baptism <span className="text-xs text-gray-500">(if you're already baptized)</span>
                </label>
                <input
                  type="text"
                  placeholder="MM/DD/YYYY"
                  value={formData.dateOfBaptism}
                  onChange={(e) => handleInputChange('dateOfBaptism', e.target.value)}
                  maxLength={10}
                  className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                    errors.dateOfBaptism ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.dateOfBaptism && <p className="text-red-500 text-xs mt-1">{errors.dateOfBaptism}</p>}
              </div>
            </div>

            {/* Attendees Status */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Attendees Status <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { value: 'first-time', label: '1st Time Guest' },
                  { value: 'regular', label: 'Regular Attender' },
                ].map((option) => (
                  <label key={option.value} className="flex items-center cursor-pointer text-sm">
                    <input
                      type="radio"
                      name="attendeesStatus"
                      value={option.value}
                      checked={formData.attendeesStatus === option.value}
                      onChange={(e) => handleInputChange('attendeesStatus', e.target.value)}
                      className="sr-only"
                    />
                    <div className={`w-4 h-4 rounded-full border-2 mr-3 flex items-center justify-center transition-colors ${
                      formData.attendeesStatus === option.value
                        ? 'border-teal-500 bg-teal-500'
                        : 'border-gray-300'
                    }`}>
                      {formData.attendeesStatus === option.value && (
                        <div className="w-2 h-2 rounded-full bg-white"></div>
                      )}
                    </div>
                    <span className="text-gray-700">{option.label}</span>
                  </label>
                ))}
              </div>
              {errors.attendeesStatus && <p className="text-red-500 text-xs mt-1">{errors.attendeesStatus}</p>}
            </div>

            {/* Interests */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                I'd like more information about <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { key: 'christian', label: 'Becoming a Christian' },
                  { key: 'volunteer', label: 'Becoming a Volunteer' },
                  { key: 'member', label: 'Small Group' },
                  { key: 'baptism', label: 'Baptism & Counseling' },
                ].map((option) => (
                  <label key={option.key} className="flex items-center cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={formData.interests[option.key as keyof typeof formData.interests]}
                      onChange={(e) => handleInputChange(option.key, e.target.checked)}
                      className="sr-only"
                    />
                    <div className={`w-4 h-4 border-2 mr-3 flex items-center justify-center transition-colors ${
                      formData.interests[option.key as keyof typeof formData.interests]
                        ? 'border-teal-500 bg-teal-500'
                        : 'border-gray-300'
                    }`}>
                      {formData.interests[option.key as keyof typeof formData.interests] && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                    <span className="text-gray-700">{option.label}</span>
                  </label>
                ))}
              </div>
              {errors.interests && <p className="text-red-500 text-xs mt-1">{errors.interests}</p>}
            </div>

            {/* Prayer Request */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Prayer Request (Optional)
              </label>
              <textarea
                placeholder="Share your prayer request here..."
                value={formData.prayerRequest}
                onChange={(e) => handleInputChange('prayerRequest', e.target.value)}
                maxLength={2500}
                rows={4}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors resize-none ${
                  errors.prayerRequest ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              <div className="flex justify-between mt-1">
                {errors.prayerRequest && <p className="text-red-500 text-xs">{errors.prayerRequest}</p>}
                <p className="text-gray-500 text-xs">{formData.prayerRequest.length}/2500</p>
              </div>
            </div>
          </form>
        </div>
        
        <div className="border-t p-6">
          <div className="flex justify-between">
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-2"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting ? 'Adding...' : 'Add Information'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddFormModal;