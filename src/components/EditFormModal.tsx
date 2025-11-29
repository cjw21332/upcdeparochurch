import React, { useState, useEffect } from 'react';
import { X, Loader2, Search, ChevronDown } from 'lucide-react';
import { FormData, ValidationErrors } from '../types';
import { validateForm, formatPhoneNumber, formatDate, getValidationErrorMessages } from '../utils/validation';
import { apiService } from '../services/api';
import ValidationErrorModal from './ValidationErrorModal';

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
  department?: string;
}

interface EditFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  submissions: FormSubmission[];
  editingSubmission: FormSubmission | null;
  setEditingSubmission: (submission: FormSubmission | null) => void;
  loadAllSubmissions?: () => Promise<FormSubmission[]>;
}

const EditFormModal: React.FC<EditFormModalProps> = ({ 
  isOpen, 
  onClose, 
  onSuccess, 
  submissions, 
  editingSubmission, 
  setEditingSubmission,
  loadAllSubmissions
}) => {
  const [baptismDateFormat, setBaptismDateFormat] = useState<'full' | 'monthYear' | 'year'>('full');
  const [showBaptismDropdown, setShowBaptismDropdown] = useState(false);
  const [showSelectionList, setShowSelectionList] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [allSubmissions, setAllSubmissions] = useState<FormSubmission[]>([]);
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
    dateOfSubmission: '',
    attendeesStatus: '',
    interests: {
      christian: false,
      volunteer: false,
      member: false,
      baptism: false,
    },
    department: '',
    prayerRequest: '',
  });

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Filter submissions based on search term - use allSubmissions if available
  const filteredSubmissions = (allSubmissions.length > 0 ? allSubmissions : submissions).filter(submission =>
    submission.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    submission.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    submission.phone.includes(searchTerm)
  );

  const formatBaptismDate = (value: string, format: 'full' | 'monthYear' | 'year'): string => {
    const numbers = value.replace(/\D/g, '');
    
    switch (format) {
      case 'year':
        return numbers.slice(0, 4);
      case 'monthYear':
        let formatted = numbers;
        if (numbers.length >= 2) {
          formatted = numbers.slice(0, 2) + '/' + numbers.slice(2, 6);
        }
        return formatted;
      case 'full':
      default:
        return formatDate(value);
    }
  };

  const getBaptismPlaceholder = (format: 'full' | 'monthYear' | 'year'): string => {
    switch (format) {
      case 'year':
        return 'YYYY';
      case 'monthYear':
        return 'MM/YYYY';
      case 'full':
      default:
        return 'MM/DD/YYYY';
    }
  };

  const getBaptismMaxLength = (format: 'full' | 'monthYear' | 'year'): number => {
    switch (format) {
      case 'year':
        return 4;
      case 'monthYear':
        return 7;
      case 'full':
      default:
        return 10;
    }
  };

  const detectBaptismDateFormat = (dateValue: string): 'full' | 'monthYear' | 'year' => {
    if (!dateValue) return 'full';
    
    const parts = dateValue.split('/');
    if (parts.length === 1 && parts[0].length === 4) {
      return 'year';
    } else if (parts.length === 2) {
      return 'monthYear';
    } else if (parts.length === 3) {
      return 'full';
    }
    return 'full';
  };
  // Load form data when editing submission is selected
  useEffect(() => {
    if (isOpen && loadAllSubmissions) {
      loadAllSubmissions().then(data => {
        setAllSubmissions(data);
      }).catch(error => {
        console.error('Error loading all submissions:', error);
      });
    }
  }, [isOpen, loadAllSubmissions]);

  useEffect(() => {
    if (editingSubmission) {
      const attendeesStatusValue = editingSubmission.attendeesStatus === '1st Time Guest' ? 'first-time' : 'regular';
      
      // Detect the format of the existing baptism date
      const detectedFormat = detectBaptismDateFormat(editingSubmission.dateOfBaptism || '');
      setBaptismDateFormat(detectedFormat);
      
      setFormData({
        surname: editingSubmission.surname || '',
        firstName: editingSubmission.firstName || '',
        middleName: editingSubmission.middleName || '',
        suffix: editingSubmission.suffix || '',
        address: editingSubmission.address || '',
        birthdate: editingSubmission.birthdate || '',
        dateOfBaptism: editingSubmission.dateOfBaptism || '',
        contactNumber: editingSubmission.phone || '',
        email: editingSubmission.email || '',
        dateOfSubmission: editingSubmission.dateOfSubmission || '',
        attendeesStatus: attendeesStatusValue,
        interests: {
          christian: editingSubmission.infoRequested?.includes('Becoming a Christian') || false,
          volunteer: editingSubmission.infoRequested?.includes('Volunteer') || false,
          member: editingSubmission.infoRequested?.includes('Small Group') || false,
          baptism: editingSubmission.infoRequested?.includes('Baptism & Counseling') || false,
        },
        department: editingSubmission.department || '',
        prayerRequest: editingSubmission.prayerRequest || '',
      });
      setShowSelectionList(false);
    }
  }, [editingSubmission]);

  const handleInputChange = (field: keyof FormData, value: string | boolean) => {
    if (field === 'contactNumber' && typeof value === 'string') {
      value = formatPhoneNumber(value);
    }
    
    if (field === 'birthdate' && typeof value === 'string') {
      value = formatDate(value);
    }

    if (field === 'dateOfBaptism' && typeof value === 'string') {
      value = formatBaptismDate(value, baptismDateFormat);
    }

    if (field === 'dateOfSubmission' && typeof value === 'string') {
      value = formatDate(value);
    }

    if (field in formData.interests && typeof value === 'boolean') {
      setFormData(prev => ({
        ...prev,
        interests: {
          ...prev.interests,
          [field]: value,
        },
      }));
    } else if (field === 'department' && typeof value === 'string') {
      setFormData(prev => ({
        ...prev,
        department: value,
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

  const handleBaptismFormatChange = (format: 'full' | 'monthYear' | 'year') => {
    setBaptismDateFormat(format);
    setShowBaptismDropdown(false);
    // Clear the current value when format changes
    setFormData(prev => ({
      ...prev,
      dateOfBaptism: '',
    }));
    // Clear any existing error
    if (errors.dateOfBaptism) {
      setErrors(prev => ({
        ...prev,
        dateOfBaptism: '',
      }));
    }
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubmission) return;

    setIsSubmitting(true);

    const validationErrors = validateForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      const errorMessages = getValidationErrorMessages(validationErrors);
      setValidationErrors(errorMessages);
      setShowValidationModal(true);
      setIsSubmitting(false);
      return;
    }

    try {
      console.log('📤 EditFormModal sending data with department:', formData.department);
      const response = await apiService.updateSubmission(editingSubmission.id, {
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
        department: formData.department,
        prayerRequest: formData.prayerRequest,
      });

      if (response.status === 'success') {
        resetForm();
        onSuccess();
      } else {
        alert(`Failed to update information: ${response.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error updating information:', error);
      alert('Failed to update information. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setBaptismDateFormat('full');
    setShowBaptismDropdown(false);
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
      dateOfSubmission: '',
      attendeesStatus: '',
      interests: {
        christian: false,
        volunteer: false,
        member: false,
        baptism: false,
      },
      department: '',
      prayerRequest: '',
    });
    setErrors({});
    setSearchTerm('');
    setShowSelectionList(true);
    setEditingSubmission(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSelectSubmission = (submission: FormSubmission) => {
    setEditingSubmission(submission);
  };

  const handleBackToSelection = () => {
    setShowSelectionList(true);
    setEditingSubmission(null);
    setErrors({});
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-3 sm:p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900">
            {showSelectionList ? 'Select Information to Edit' : 'Edit Information'}
          </h2>
          {!isSubmitting && (
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
            >
              <X size={20} />
            </button>
          )}
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {showSelectionList ? (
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
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm sm:text-base"
                  />
                </div>
              </div>

              {/* Submissions List */}
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filteredSubmissions.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No information found</p>
                ) : (
                  filteredSubmissions.map((submission) => (
                    <div
                      key={submission.id}
                      onClick={() => handleSelectSubmission(submission)}
                      className="p-3 sm:p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors duration-200"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-medium text-gray-900 text-sm sm:text-base">{submission.name}</h3>
                          <p className="text-xs sm:text-sm text-gray-600">{submission.email}</p>
                          <p className="text-xs sm:text-sm text-gray-600">{submission.phone}</p>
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
                  ))
                )}
              </div>
            </div>
          ) : (
            <div>
              {/* Back Button */}
              <button
                onClick={handleBackToSelection}
                className="mb-4 text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1"
              >
                ← Back to selection
              </button>

              {/* Edit Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Date of Submission */}
                <div className="w-full sm:w-1/2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date of Submission <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="MM/DD/YYYY"
                    value={formData.dateOfSubmission}
                    onChange={(e) => handleInputChange('dateOfSubmission', e.target.value)}
                    maxLength={10}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <input
                        type="text"
                        placeholder="Surname"
                        value={formData.surname}
                        onChange={(e) => handleInputChange('surname', e.target.value)}
                        className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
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
                        className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
                          errors.firstName ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName}</p>}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                    <div>
                      <input
                        type="text"
                        placeholder="Middle Name (Optional)"
                        value={formData.middleName}
                        onChange={(e) => handleInputChange('middleName', e.target.value)}
                        className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
                          errors.middleName ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.middleName && <p className="text-red-500 text-xs mt-1">{errors.middleName}</p>}
                    </div>
                    <div>
                      <input
                        type="text"
                        placeholder="Suffix (Optional)"
                        value={formData.suffix}
                        onChange={(e) => handleInputChange('suffix', e.target.value)}
                        className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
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
                    Phone <span className="text-xs text-gray-500"></span>
                  </label>
                  <input
                    type="tel"
                    placeholder="09XXXXXXXXX"
                    value={formData.contactNumber}
                    onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                    maxLength={11}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
                      errors.contactNumber ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  {errors.contactNumber && <p className="text-red-500 text-xs mt-1">{errors.contactNumber}</p>}
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email <span className="text-xs text-gray-500"></span>
                  </label>
                  <input
                    type="email"
                    placeholder="your.email@example.com"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
                      errors.email ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                </div>

                {/* Address */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Address <span className="text-xs text-gray-500"></span>
                  </label>
                  <textarea
                    placeholder="Enter complete address"
                    value={formData.address}
                    onChange={(e) => handleInputChange('address', e.target.value)}
                    maxLength={1000}
                    rows={3}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors resize-none text-sm sm:text-base ${
                      errors.address ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  <div className="flex justify-between mt-1">
                    {errors.address && <p className="text-red-500 text-xs">{errors.address}</p>}
                    <p className="text-gray-500 text-xs">{formData.address.length}/1000</p>
                  </div>
                </div>

                {/* Birthdate and Date of Baptism - Improved Mobile Layout */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Birthdate <span className="text-xs text-gray-500"></span>
                    </label>
                    <input
                      type="text"
                      placeholder="MM/DD/YYYY"
                      value={formData.birthdate}
                      onChange={(e) => handleInputChange('birthdate', e.target.value)}
                      maxLength={10}
                      className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
                        errors.birthdate ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                    {errors.birthdate && <p className="text-red-500 text-xs mt-1">{errors.birthdate}</p>}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Date of Baptism <span className="text-xs sm:text-xs text-gray-500">(if baptized)</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder={getBaptismPlaceholder(baptismDateFormat)}
                        value={formData.dateOfBaptism}
                        onChange={(e) => handleInputChange('dateOfBaptism', e.target.value)}
                        maxLength={getBaptismMaxLength(baptismDateFormat)}
                        className={`w-full px-3 py-2 pr-10 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base ${
                          errors.dateOfBaptism ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
                        <button
                          type="button"
                          onClick={() => setShowBaptismDropdown(!showBaptismDropdown)}
                          className="p-1 hover:bg-gray-100 rounded transition-colors"
                        >
                          <ChevronDown size={16} className="text-gray-400" />
                        </button>
                      </div>
                      
                      {/* Dropdown Menu */}
                      {showBaptismDropdown && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-lg z-10">
                          <button
                            type="button"
                            onClick={() => handleBaptismFormatChange('full')}
                            className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors ${
                              baptismDateFormat === 'full' ? 'bg-teal-50 text-teal-700' : 'text-gray-700'
                            }`}
                          >
                            Full Date (MM/DD/YYYY)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBaptismFormatChange('monthYear')}
                            className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors ${
                              baptismDateFormat === 'monthYear' ? 'bg-teal-50 text-teal-700' : 'text-gray-700'
                            }`}
                          >
                            Month & Year (MM/YYYY)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBaptismFormatChange('year')}
                            className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors rounded-b-md ${
                              baptismDateFormat === 'year' ? 'bg-teal-50 text-teal-700' : 'text-gray-700'
                            }`}
                          >
                            Year Only (YYYY)
                          </button>
                        </div>
                      )}
                    </div>
                    {errors.dateOfBaptism && <p className="text-red-500 text-xs mt-1">{errors.dateOfBaptism}</p>}
                  </div>
                </div>

                {/* Attendees Status - Single Column Layout for All Devices */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Attendees Status <span className="text-xs text-gray-500"></span>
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

                {/* Interests and Department - Side by Side Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Interests Section */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      I'd like more information about <span className="text-xs text-gray-500"></span>
                    </label>
                    <div className="grid grid-cols-1 gap-3">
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

                  {/* Department Section */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      Department <span className="text-xs text-gray-500"></span>
                    </label>
                    <select
                      value={formData.department}
                      onChange={(e) => handleInputChange('department', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-sm sm:text-base appearance-none cursor-pointer ${
                        errors.department ? 'border-red-500' : 'border-gray-300'
                      }`}
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23666' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 0.75rem center',
                        paddingRight: '2.5rem'
                      }}
                    >
                      <option value="">Select a department</option>
                      <option value="amd">Apostolic Men's Department (AMD)</option>
                      <option value="lmd">Ladies Ministries Department (LMD)</option>
                      <option value="ymd">Youth Ministries Department (YMD)</option>
                    </select>
                    {errors.department && <p className="text-red-500 text-xs mt-1">{errors.department}</p>}
                  </div>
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
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors resize-none text-sm sm:text-base ${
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
          )}
        </div>
        
        <div className="border-t p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row justify-between gap-3">
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 sm:px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
            >
              Cancel
            </button>
            {!showSelectionList && (
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-4 sm:px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isSubmitting ? 'Updating...' : 'Update Information'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Validation Error Modal */}
      <ValidationErrorModal
        isOpen={showValidationModal}
        onClose={() => setShowValidationModal(false)}
        errors={validationErrors}
        formType="edit"
      />
    </div>
  );
};

export default EditFormModal;