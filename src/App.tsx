import React, { useRef, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ContactForm, { ContactFormRef } from './components/ContactForm';
import TermsModal from './components/TermsModal';
import SuccessModal from './components/SuccessModal';
import Footer from './components/Footer';
import AdminDashboard from './components/AdminDashboard';
import { FormData } from './types';

function App() {
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [pendingFormData, setPendingFormData] = useState<FormData | null>(null);
  const formRef = useRef<ContactFormRef>(null);

  const handleFormSubmit = (formData: FormData) => {
    setPendingFormData(formData);
    setShowTermsModal(true);
  };

  const handleTermsAccept = () => {
    setShowTermsModal(false);
    setShowSuccessModal(true);
    
    // In a real application, you would submit the data to your backend here
    console.log('Form submitted:', pendingFormData);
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
    <div className="min-h-screen bg-white">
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