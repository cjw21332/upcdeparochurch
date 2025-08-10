import React, { useState, forwardRef, useImperativeHandle } from 'react';
import { FormData, ValidationErrors } from '../types';
import { validateForm, formatPhoneNumber, formatDate, getValidationErrorMessages } from '../utils/validation';
import ValidationErrorModal from './ValidationErrorModal';
import { ChevronDown } from 'lucide-react';

interface ContactFormProps {
  onSubmit: (formData: FormData) => void;
}

export interface ContactFormRef {
  reset: () => void;
}

const ContactForm = forwardRef<ContactFormRef, ContactFormProps>(({ onSubmit }, ref) => {
  const [baptismDateFormat, setBaptismDateFormat] = useState<'full' | 'monthYear' | 'year'>('full');
  const [showBaptismDropdown, setShowBaptismDropdown] = useState(false);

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
    dateOfSubmission: '', // Empty by default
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

    // Clear error when user starts typing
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

    setErrors({});
    onSubmit(formData);
    setIsSubmitting(false);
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
      dateOfSubmission: '', // Empty by default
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
  };

  useImperativeHandle(ref, () => ({
    reset: resetForm,
  }));

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Header with Pexels background image */}
      <div 
        className="relative rounded-t-lg p-6 sm:p-8 text-center overflow-hidden border-2 border-teal-500"
        style={{
          backgroundImage: 'url(https://images.pexels.com/photos/1587927/pexels-photo-1587927.jpeg?auto=compress&cs=tinysrgb&w=800)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          minHeight: '180px'
        }}
      >
        {/* Dark overlay for better text readability */}
        <div className="absolute inset-0 bg-black/40"></div>
        
        {/* Additional gradient overlay for enhanced visual appeal */}
        <div className="absolute inset-0 bg-gradient-to-br from-teal-600/30 via-transparent to-teal-800/20"></div>
        
        {/* Content with responsive sizing */}
        <div className="relative z-10">
          <div className="inline-block bg-teal-500 text-white px-4 sm:px-8 py-2 sm:py-3 rounded-lg mb-3 sm:mb-4 shadow-lg">
            <h1 className="text-lg sm:text-xl font-bold">LET'S GET CONNECTED</h1>
          </div>
          <p className="text-white text-xs sm:text-sm leading-relaxed drop-shadow-lg">
            Please provide us with your information<br />
            so we can get to know you better. Thank you!
          </p>
        </div>
      </div>

      {/* Form Body with consistent width and borders */}
      <div className="bg-white border-l-2 border-r-2 border-gray-300 p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Date of Submission - Responsive width */}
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

          {/* Name Fields - Responsive Grid Layout */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Name <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-1 gap-3">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              placeholder="Enter your complete address"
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
              <div className="grid grid-cols-1 gap-3">
                {[
                  { value: 'amd', label: 'Apostolic Men\'s Department (AMD)' },
                  { value: 'lmd', label: 'Ladies Ministries Department (LMD)' },
                  { value: 'ymd', label: 'Youth Ministries Department (YMD)' },
                ].map((option) => (
                  <label key={option.value} className="flex items-center cursor-pointer text-sm">
                    <input
                      type="radio"
                      name="department"
                      value={option.value}
                      checked={formData.department === option.value}
                      onChange={(e) => handleInputChange('department', e.target.value)}
                      className="sr-only"
                    />
                    <div className={`w-4 h-4 rounded-full border-2 mr-3 flex items-center justify-center transition-colors ${
                      formData.department === option.value
                        ? 'border-teal-500 bg-teal-500'
                        : 'border-gray-300'
                    }`}>
                      {formData.department === option.value && (
                        <div className="w-2 h-2 rounded-full bg-white"></div>
                      )}
                    </div>
                    <span className="text-gray-700">{option.label}</span>
                  </label>
                ))}
              </div>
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
              className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors resize-none scrollbar-thin scrollbar-thumb-teal-500 scrollbar-track-gray-200 text-sm sm:text-base ${
                errors.prayerRequest ? 'border-red-500' : 'border-gray-300'
              }`}
            />
            <div className="flex justify-between mt-1">
              {errors.prayerRequest && <p className="text-red-500 text-xs">{errors.prayerRequest}</p>}
              <p className="text-gray-500 text-xs">{formData.prayerRequest.length}/2500</p>
            </div>
          </div>

          {/* Submit Button - Responsive */}
          <div className="pt-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-gradient-to-r from-teal-500 to-teal-600 text-white py-3 px-6 rounded-md font-semibold hover:from-teal-600 hover:to-teal-700 focus:ring-4 focus:ring-teal-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-[1.02] shadow-lg text-sm sm:text-base"
            >
              {isSubmitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>

      {/* Validation Error Modal */}
      <ValidationErrorModal
        isOpen={showValidationModal}
        onClose={() => setShowValidationModal(false)}
        errors={validationErrors}
        formType="contact"
      />
    </div>
  );
});

ContactForm.displayName = 'ContactForm';

export default ContactForm;