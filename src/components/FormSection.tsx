import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useForm, SubmitHandler } from 'react-hook-form';
import FormInput from './FormInput';
import RadioGroup from './RadioGroup';
import CheckboxGroup from './CheckboxGroup';
import SuccessModal from './SuccessModal';
import { apiService, FormData } from '../services/api';
import { AlertCircle, Wifi, WifiOff, RefreshCw } from 'lucide-react';

const FormSection: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'connected' | 'disconnected' | 'testing'>('checking');
  const [debugInfo, setDebugInfo] = useState<string>('');
  
  const { 
    register, 
    handleSubmit, 
    formState: { errors }, 
    reset,
    setValue,
    watch 
  } = useForm<FormData>({
    defaultValues: {
      infoInterests: [],
    }
  });

  // Check backend connection on component mount
  useEffect(() => {
    const checkConnection = async () => {
      try {
        console.log('🔍 Starting connection check...');
        setDebugInfo('Checking server connection...');
        
        // First try direct connection test
        const directTest = await apiService.testConnection();
        if (directTest) {
          setConnectionStatus('connected');
          setDebugInfo('Server connection successful');
          return;
        }
        
        // Then try health check
        await apiService.checkHealth();
        setConnectionStatus('connected');
        setDebugInfo('Health check successful');
      } catch (error) {
        console.warn('Backend connection check failed:', error);
        setConnectionStatus('disconnected');
        setDebugInfo(`Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    };

    checkConnection();
  }, []);

  const retryConnection = async () => {
    setConnectionStatus('testing');
    setDebugInfo('Retrying connection...');
    
    try {
      // Test direct connection
      const directTest = await apiService.testConnection();
      if (directTest) {
        setConnectionStatus('connected');
        setDebugInfo('Connection restored');
        return;
      }
      
      // Try health check
      await apiService.checkHealth();
      setConnectionStatus('connected');
      setDebugInfo('Connection restored');
    } catch (error) {
      setConnectionStatus('disconnected');
      setDebugInfo(`Still unable to connect: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const visitorTypeOptions = [
    { id: '1st-time', label: '1st Time Guest', value: '1st Time Guest' },
    { id: '2nd-time', label: '2nd Time Guest', value: '2nd Time Guest' },
    { id: 'regular', label: 'Regular Attender', value: 'Regular Attender' },
    { id: 'member', label: 'Church Family Member', value: 'Church Family Member' },
  ];

  const infoInterestOptions = [
    { id: 'christian', label: 'Becoming a Christian', value: 'Becoming a Christian' },
    { id: 'member', label: 'Becoming a Member', value: 'Becoming a Member' },
    { id: 'volunteer', label: 'Becoming a Volunteer', value: 'Becoming a Volunteer' },
    { id: 'baptism', label: 'Baptism & Counselling', value: 'Baptism & Counselling' },
  ];

  const handleCheckboxChange = (value: string) => {
    const currentInterests = watch('infoInterests');
    if (currentInterests.includes(value)) {
      setValue('infoInterests', currentInterests.filter(interest => interest !== value));
    } else {
      setValue('infoInterests', [...currentInterests, value]);
    }
  };

  const onSubmit: SubmitHandler<FormData> = async (data) => {
    setIsSubmitting(true);
    setSubmitError('');
    
    try {
      console.log('📝 Submitting form data:', data);
      
      const response = await apiService.submitInvitation(data);

      console.log('✅ Response received:', response);

      if (response.success) {
        setIsModalOpen(true);
        reset();
        setSubmitError('');
        setConnectionStatus('connected'); // Update connection status on successful submission
      } else {
        setSubmitError(response.message || 'Failed to submit form. Please try again.');
      }
    } catch (error) {
      console.error('❌ Form submission error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred. Please try again.';
      setSubmitError(errorMessage);
      
      // Update connection status if it seems like a connection issue
      if (errorMessage.includes('connect') || errorMessage.includes('timeout') || errorMessage.includes('Network')) {
        setConnectionStatus('disconnected');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Debug Info Panel (Development Only) */}
        {import.meta.env.DEV && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs"
          >
            <div className="font-semibold mb-1">Debug Info:</div>
            <div>{debugInfo}</div>
            <div className="mt-1">Status: {connectionStatus}</div>
          </motion.div>
        )}

        {/* Connection Status Indicator */}
        {connectionStatus !== 'checking' && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mb-4 p-3 rounded-lg flex items-center justify-between text-sm ${
              connectionStatus === 'connected' 
                ? 'bg-green-50 text-green-700 border border-green-200' 
                : connectionStatus === 'testing'
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : 'bg-yellow-50 text-yellow-700 border border-yellow-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {connectionStatus === 'connected' ? (
                <>
                  <Wifi size={16} />
                  <span>Connected to server</span>
                </>
              ) : connectionStatus === 'testing' ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Testing connection...</span>
                </>
              ) : (
                <>
                  <WifiOff size={16} />
                  <span>Server connection issues</span>
                </>
              )}
            </div>
            
            {connectionStatus === 'disconnected' && (
              <button
                onClick={retryConnection}
                className="text-xs bg-yellow-200 hover:bg-yellow-300 px-2 py-1 rounded transition-colors"
                disabled={connectionStatus === 'testing'}
              >
                Retry
              </button>
            )}
          </motion.div>
        )}

        {/* Header with background image */}
        <div 
          className="relative bg-cover bg-center rounded-t-lg overflow-hidden"
          style={{
            backgroundImage: 'url("https://images.pexels.com/photos/1587927/pexels-photo-1587927.jpeg?auto=compress&cs=tinysrgb&w=800")',
            height: '200px'
          }}
        >
          <div className="absolute inset-0 bg-black bg-opacity-60"></div>
          <div className="relative z-10 flex flex-col items-center justify-center h-full text-white text-center px-6">
            <div className="bg-teal-500 text-white px-8 py-3 rounded-lg font-bold text-xl mb-4">
              LET'S GET CONNECTED
            </div>
            <p className="text-sm leading-relaxed">
              Please provide us with your information<br />
              so we can get to know you better. Thank you!
            </p>
          </div>
        </div>

        {/* Form Container */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white rounded-b-lg shadow-lg p-6"
        >
          {submitError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-start gap-2"
            >
              <AlertCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-red-600 text-sm">{submitError}</p>
            </motion.div>
          )}
          
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormInput
              label="Name :"
              type="text"
              placeholder=""
              registration={register('name', { 
                required: 'Name is required',
                minLength: { value: 2, message: 'Name must be at least 2 characters' },
                maxLength: { value: 100, message: 'Name must be less than 100 characters' }
              })}
              error={errors.name}
            />
            
            <FormInput
              label="Phone :"
              type="tel"
              placeholder=""
              registration={register('phone', { 
                required: 'Phone number is required',
                pattern: { 
                  value: /^[\+]?[0-9\-\s\(\)]{7,20}$/,
                  message: 'Please enter a valid phone number'
                } 
              })}
              error={errors.phone}
            />
            
            <FormInput
              label="Email :"
              type="email"
              placeholder=""
              registration={register('email', { 
                required: 'Email is required',
                pattern: { 
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Please enter a valid email address'
                },
                maxLength: { value: 255, message: 'Email must be less than 255 characters' }
              })}
              error={errors.email}
            />
            
            <FormInput
              label="Address :"
              type="textarea"
              placeholder=""
              registration={register('address', {
                maxLength: { value: 500, message: 'Address must be less than 500 characters' }
              })}
              error={errors.address}
            />
            
            <RadioGroup
              label=""
              name="visitorType"
              options={visitorTypeOptions}
              register={register('visitorType', { required: 'Please select one option' })}
              error={errors.visitorType}
            />
            
            <CheckboxGroup
              label="I'd like more information about :"
              name="infoInterests"
              options={infoInterestOptions}
              selectedValues={watch('infoInterests')}
              onChange={handleCheckboxChange}
            />
            
            <div className="space-y-2">
              <label htmlFor="prayerRequest" className="block text-sm font-medium text-gray-700">
                Prayer Request
              </label>
              <textarea
                id="prayerRequest"
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all duration-200 min-h-24 resize-none"
                placeholder=""
                {...register('prayerRequest', {
                  maxLength: { value: 1000, message: 'Prayer request must be less than 1000 characters' }
                })}
              />
              {errors.prayerRequest && (
                <motion.p 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-red-500 text-xs"
                >
                  {errors.prayerRequest.message}
                </motion.p>
              )}
            </div>
            
            <div className="pt-4">
              <motion.button
                type="submit"
                disabled={isSubmitting}
                className={`w-full bg-teal-500 hover:bg-teal-600 text-white font-bold py-3 px-6 rounded-md transition-all duration-300 ${
                  isSubmitting ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'
                }`}
                whileHover={!isSubmitting ? { scale: 1.02 } : {}}
                whileTap={!isSubmitting ? { scale: 0.98 } : {}}
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Submitting...
                  </span>
                ) : (
                  'Submit'
                )}
              </motion.button>
            </div>
          </form>
        </motion.div>

        {/* Footer */}
        <div className="bg-teal-500 text-white text-center py-4 rounded-b-lg mt-0">
          <div className="flex justify-center space-x-4 mb-2">
            <a href="https://www.facebook.com/UPCDeparoChurch" target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center hover:bg-opacity-30 transition-all">
              <span className="text-sm font-bold">f</span>
            </a>
            <a href="https://www.instagram.com/_upcdeparochurch" target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center hover:bg-opacity-30 transition-all">
              <span className="text-sm font-bold">@</span>
            </a>
            <a href="https://www.tiktok.com/@upc.deparo.church" target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center hover:bg-opacity-30 transition-all">
              <span className="text-sm font-bold">♪</span>
            </a>
            <a href="https://www.youtube.com/@upcdeparochurch" target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center hover:bg-opacity-30 transition-all">
              <span className="text-sm font-bold">▶</span>
            </a>
          </div>
          <div className="text-xs">
            <p className="font-bold">UPC DEPARO CHURCH</p>
            <p>Block 9 Lot 17 Maranaw Street Deparo, North Caloocan City</p>
            <p>Contact No.: 0966 361 7117</p>
          </div>
        </div>
      </div>
      
      <SuccessModal isOpen={isModalOpen} setIsOpen={setIsModalOpen} />
    </div>
  );
};

export default FormSection;