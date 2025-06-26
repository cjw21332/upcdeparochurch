import React, { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept: () => void;
  isSubmitting?: boolean;
}

const TermsModal: React.FC<TermsModalProps> = ({ isOpen, onClose, onAccept, isSubmitting = false }) => {
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [isAccepted, setIsAccepted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setHasScrolledToBottom(false);
      setIsAccepted(false);
    }
  }, [isOpen]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 10) {
      setHasScrolledToBottom(true);
    }
  };

  const handleAccept = () => {
    if (isAccepted && !isSubmitting) {
      onAccept();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Terms and Conditions</h2>
          {!isSubmitting && (
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
            >
              <X size={24} />
            </button>
          )}
        </div>
        
        <div 
          className="flex-1 overflow-y-auto p-6 text-sm text-gray-700 leading-relaxed"
          onScroll={handleScroll}
        >
          <div className="space-y-4">
            <div className="text-center mb-6">
              <h3 className="text-lg font-semibold text-teal-600 mb-2">
                UPC Deparo Church | Terms and Conditions & Data Privacy Notice
              </h3>
            </div>
            
            <p>
              In compliance with Republic Act No. 10173, otherwise known as the Data Privacy Act of 2012, 
              UPC Deparo Church affirms its commitment to protecting the security, confidentiality, and 
              integrity of all personal information collected through this form. By completing and submitting 
              this form, you acknowledge and agree to the following terms:
            </p>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">1. Purpose of Data Collection</h4>
              <p className="mb-2">Your personal information is collected and processed for the following purposes:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>To record attendance and participation in church services and programs</li>
                <li>To provide you with information about church-related activities and ministries</li>
                <li>To establish communication regarding spiritual growth, counseling, or volunteer opportunities</li>
                <li>To pray for your specific needs, should you provide a prayer request</li>
                <li>To maintain an internal database for pastoral care, follow-up, and administrative purposes</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">2. Personal Data Collected</h4>
              <p className="mb-2">The form collects the following information:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Full Name (including Surname, First Name, Middle Name, and Suffix)</li>
                <li>Address</li>
                <li>Birthdate</li>
                <li>Contact Number</li>
                <li>Email Address</li>
                <li>Date of Form Submission</li>
                <li>Guest Status (e.g., First Time Guest, Second Time Guest, Regular Attender, Church Family Member)</li>
                <li>Areas of Interest (e.g., Becoming a Christian, Volunteering, Membership, Baptism and Counseling)</li>
                <li>Prayer Request (if any)</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">3. Use and Processing of Data</h4>
              <p>
                The information you provide will be processed exclusively for the purposes stated above. 
                It will not be disclosed, shared, or sold to any third party. Data will be accessed and 
                used only by authorized personnel of UPC Deparo Church for official ministry functions.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">4. Data Storage and Security</h4>
              <p>
                All submitted data will be stored securely within the church's data management systems. 
                Access to this data is restricted to authorized personnel only. Industry-standard security 
                measures are in place to prevent unauthorized access, use, or alteration of the information.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">5. Access, Correction, and Deletion</h4>
              <p className="mb-2">You have the right to:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Access your personal data</li>
                <li>Request corrections or updates to your personal information</li>
                <li>Request deletion of your data, subject to legal and institutional record-keeping requirements</li>
              </ul>
              <p className="mt-2">
                Requests regarding your data may be submitted to our designated Data Privacy Officer 
                via the church's official contact channels.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">6. Retention of Data</h4>
              <p>
                Your personal data will be retained only for as long as necessary to fulfill the purposes 
                for which it was collected, or as required by law and church policy.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">7. Consent and Agreement</h4>
              <p className="mb-2">By submitting this form, you:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Confirm that the information provided is true, accurate, and complete</li>
                <li>Voluntarily consent to the collection, storage, and processing of your personal information by UPC Deparo Church</li>
                <li>Understand that you may withdraw your consent at any time by formally notifying the church</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">8. Minors</h4>
              <p>
                If the individual submitting the form is under the age of 18, the information must be 
                provided or approved by a parent or legal guardian.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">9. Amendments</h4>
              <p>
                UPC Deparo Church reserves the right to amend this privacy notice at any time in response 
                to changes in legislation or internal policies. Any revisions will be announced via official 
                church communication channels.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-2">Final Statement</h4>
              <p>
                UPC Deparo Church recognizes the importance of your privacy and is committed to ensuring 
                that your personal data is handled with the highest level of care, in accordance with the 
                principles of transparency, accountability, and lawful processing as mandated by the Data 
                Privacy Act of 2012.
              </p>
            </div>
          </div>
        </div>
        
        <div className="border-t p-6">
          <div className="flex items-center mb-4">
            <input
              type="checkbox"
              id="accept-terms"
              checked={isAccepted}
              onChange={(e) => setIsAccepted(e.target.checked)}
              disabled={!hasScrolledToBottom || isSubmitting}
              className="h-4 w-4 text-teal-600 focus:ring-teal-500 border-gray-300 rounded disabled:opacity-50"
            />
            <label 
              htmlFor="accept-terms" 
              className={`ml-2 text-sm ${hasScrolledToBottom && !isSubmitting ? 'text-gray-900' : 'text-gray-400'}`}
            >
              I accept and agree to the Terms and Conditions.
            </label>
          </div>
          
          <div className="flex justify-between">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={handleAccept}
              disabled={!isAccepted || isSubmitting}
              className="px-6 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-2"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting ? 'Submitting...' : 'Proceed'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermsModal;