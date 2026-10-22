import React, { useRef, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ContactForm, { ContactFormRef } from './components/ContactForm';
import TermsModal from './components/TermsModal';
import SuccessModal from './components/SuccessModal';
import Footer from './components/Footer';
import AdminDashboard from './components/AdminDashboard';
import { FormData } from './types';
import { apiService } from './services/api';

function App() {
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [pendingFormData, setPendingFormData] = useState<FormData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formRef = useRef<ContactFormRef>(null);

  const handleFormSubmit = (formData: FormData) => {
    setPendingFormData(formData);
    setShowTermsModal(true);
  };

  const handleTermsAccept = async () => {
    if (!pendingFormData) return;
    
    setShowTermsModal(false);
    setIsSubmitting(true);
    
    try {
      // Log the form data being sent
      console.log('📤 Sending form data with department:', pendingFormData.department);
      
      // Submit data to backend
      const response = await apiService.submitForm({
        surname: pendingFormData.surname,
        firstName: pendingFormData.firstName,
        middleName: pendingFormData.middleName,
        suffix: pendingFormData.suffix,
        address: pendingFormData.address,
        birthdate: pendingFormData.birthdate,
          department: pendingFormData.department,
        dateOfBaptism: pendingFormData.dateOfBaptism,
        contactNumber: pendingFormData.contactNumber,
        email: pendingFormData.email,
        dateOfSubmission: pendingFormData.dateOfSubmission,
        attendeesStatus: pendingFormData.attendeesStatus,
        interests: pendingFormData.interests,
        prayerRequest: pendingFormData.prayerRequest,
      });

      if (response.status === 'success') {
        console.log('Form submitted successfully:', response);
        setShowSuccessModal(true);
      } else {
        console.error('Form submission failed:', response.message);
        alert(`Submission failed: ${response.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      alert('Failed to submit form. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSuccessClose = () => {
    setShowSuccessModal(false);
    setPendingFormData(null);
    
    // Reset the form
    if (formRef.current) {
      formRef.current.reset();
    }
  };

  const handleTermsClose = () => {
    setShowTermsModal(false);
    setPendingFormData(null);
  };

  const PublicForm = () => (
    <div className="public-form-page min-h-screen">
      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <ContactForm ref={formRef} onSubmit={handleFormSubmit} />
        <Footer />
      </div>

      {/* Modals */}
      <TermsModal
        isOpen={showTermsModal}
        onClose={handleTermsClose}
        onAccept={handleTermsAccept}
        isSubmitting={isSubmitting}
      />
      
      <SuccessModal
        isOpen={showSuccessModal}
        onClose={handleSuccessClose}
      />
    </div>
  );

  return (
    <Router>
      <Routes>
        <Route path="/" element={<PublicForm />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
