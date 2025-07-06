import { FormData, ValidationErrors } from '../types';

export const validateForm = (formData: FormData): ValidationErrors => {
  const errors: ValidationErrors = {};

  // Name validation
  if (!formData.surname.trim()) {
    errors.surname = 'Surname is required';
  }
  if (!formData.firstName.trim()) {
    errors.firstName = 'First name is required';
  }
  if (!formData.middleName.trim()) {
    errors.middleName = 'Middle name is required (enter N/A if none)';
  }
  if (!formData.suffix.trim()) {
    errors.suffix = 'Suffix is required (enter N/A if none)';
  }

  // Address validation
  if (!formData.address.trim()) {
    errors.address = 'Address is required';
  } else if (formData.address.length > 1000) {
    errors.address = 'Address must not exceed 1000 characters';
  }

  // Birthdate validation
  if (!formData.birthdate) {
    errors.birthdate = 'Birthdate is required';
  } else {
    const dateRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/\d{4}$/;
    if (!dateRegex.test(formData.birthdate)) {
      errors.birthdate = 'Please enter date in MM/DD/YYYY format';
    }
  }

  // Date of Baptism validation (optional field, but if provided should be valid format)
  if (formData.dateOfBaptism && formData.dateOfBaptism.trim()) {
    const dateRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/\d{4}$/;
    if (!dateRegex.test(formData.dateOfBaptism)) {
      errors.dateOfBaptism = 'Please enter date in MM/DD/YYYY format';
    }
  }

  // Contact number validation (Philippine format)
  if (!formData.contactNumber.trim()) {
    errors.contactNumber = 'Contact number is required';
  } else {
    const phoneRegex = /^09\d{9}$/;
    if (!phoneRegex.test(formData.contactNumber.replace(/\s/g, ''))) {
      errors.contactNumber = 'Please enter a valid Philippine mobile number (format: 09XXXXXXXXX)';
    }
  }

  // Email validation
  if (!formData.email.trim()) {
    errors.email = 'Email is required';
  } else {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      errors.email = 'Please enter a valid email address (format: example@domain.com)';
    }
  }

  // Date of Submission validation
  if (!formData.dateOfSubmission) {
    errors.dateOfSubmission = 'Date of submission is required';
  } else {
    const dateRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/\d{4}$/;
    if (!dateRegex.test(formData.dateOfSubmission)) {
      errors.dateOfSubmission = 'Please enter date in MM/DD/YYYY format';
    }
  }

  // Attendees status validation
  if (!formData.attendeesStatus) {
    errors.attendeesStatus = 'Please select your attendees status (options: 1st Time Guest or Regular Attender)';
  }

  // At least one interest must be selected
  const hasInterest = Object.values(formData.interests).some(Boolean);
  if (!hasInterest) {
    errors.interests = 'Please select at least one area of interest (options: Becoming a Christian, Becoming a Volunteer, Small Group, or Baptism & Counseling)';
  }

  // Prayer request character limit
  if (formData.prayerRequest.length > 2500) {
    errors.prayerRequest = 'Prayer request must not exceed 2500 characters';
  }

  return errors;
};

export const getValidationErrorMessages = (errors: ValidationErrors): string[] => {
  const messages: string[] = [];
  
  Object.entries(errors).forEach(([field, message]) => {
    switch (field) {
      case 'surname':
        messages.push('Surname: Please enter your last name');
        break;
      case 'firstName':
        messages.push('First Name: Please enter your first name');
        break;
      case 'middleName':
        messages.push('Middle Name: Please enter your middle name or "N/A" if you don\'t have one');
        break;
      case 'suffix':
        messages.push('Suffix: Please enter your suffix or "N/A" if you don\'t have one');
        break;
      case 'address':
        messages.push(`Address: ${message}`);
        break;
      case 'birthdate':
        messages.push('Birthdate: Please enter your birthdate in MM/DD/YYYY format');
        break;
      case 'dateOfBaptism':
        messages.push('Date of Baptism: Please enter date in MM/DD/YYYY format');
        break;
      case 'contactNumber':
        messages.push('Phone Number: Please enter a valid Philippine mobile number (format: 09XXXXXXXXX)');
        break;
      case 'email':
        messages.push('Email Address: Please enter a valid email address (format: example@domain.com)');
        break;
      case 'dateOfSubmission':
        messages.push('Date of Submission: Please enter the submission date in MM/DD/YYYY format');
        break;
      case 'attendeesStatus':
        messages.push('Attendees Status: Please select either "1st Time Guest" or "Regular Attender"');
        break;
      case 'interests':
        messages.push('Information Requested: Please select at least one option (Becoming a Christian, Becoming a Volunteer, Small Group, or Baptism & Counseling)');
        break;
      case 'prayerRequest':
        messages.push(`Prayer Request: ${message}`);
        break;
      default:
        messages.push(message);
    }
  });
  
  return messages;
};

export const formatPhoneNumber = (value: string): string => {
  const numbers = value.replace(/\D/g, '');
  if (numbers.length <= 11) {
    return numbers;
  }
  return numbers.slice(0, 11);
};

export const formatDate = (value: string): string => {
  const numbers = value.replace(/\D/g, '');
  let formatted = numbers;
  
  if (numbers.length >= 2) {
    formatted = numbers.slice(0, 2) + '/' + numbers.slice(2);
  }
  if (numbers.length >= 4) {
    formatted = numbers.slice(0, 2) + '/' + numbers.slice(2, 4) + '/' + numbers.slice(4, 8);
  }
  
  return formatted;
};