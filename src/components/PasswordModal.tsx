import React, { useState } from 'react';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { apiService } from '../services/api';

interface PasswordModalProps {
  onAuthenticate: () => void;
}

const PasswordModal: React.FC<PasswordModalProps> = ({ onAuthenticate }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isShaking, setIsShaking] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const result = await apiService.login(password);
    setSubmitting(false);
    if (result.status === 'success') {
      setPassword('');
      onAuthenticate();
    } else {
      setError(result.message || 'Unable to sign in');
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
      setPassword('');
    }
  };

  const handleBackToForm = () => {
    window.location.href = '/';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div 
        className={`bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 transform transition-all duration-300 ${
          isShaking ? 'animate-pulse' : ''
        }`}
        style={{
          animation: isShaking ? 'shake 0.5s ease-in-out' : undefined
        }}
      >
        {/* Back Button */}
        <div className="flex justify-start mb-4">
          <button
            onClick={handleBackToForm}
            className="flex items-center gap-2 text-gray-600 hover:text-teal-600 transition-colors duration-200 text-sm"
          >
            <ArrowLeft size={16} />
            Back to Main Form
          </button>
        </div>

        {/* Header with Logo */}
        <div className="text-center mb-8">
          <div className="mx-auto flex items-center justify-center mb-4">
            <img 
              src="/images/logo1.png" 
              alt="UPC Deparo Church Logo" 
              className="h-20 w-20 object-contain"
            />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Admin Access</h2>
          <p className="text-gray-600">Enter the admin password to continue</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Admin Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                className={`w-full pl-4 pr-12 py-3 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                  error ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Enter admin password"
                autoComplete="current-password"
                maxLength={256}
                required
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="password-toggle absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {error && (
              <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                <span className="inline-block w-1 h-1 bg-red-500 rounded-full"></span>
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-gradient-to-r from-teal-500 to-teal-600 text-white py-3 px-6 rounded-lg font-semibold hover:from-teal-600 hover:to-teal-700 focus:ring-4 focus:ring-teal-200 transition-all duration-200 transform hover:scale-[1.02] shadow-lg"
          >
            {submitting ? 'Signing in…' : 'Access Dashboard'}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-xs text-gray-500">
            UPC Deparo Church Admin Dashboard
          </p>
        </div>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
      `}</style>
    </div>
  );
};

export default PasswordModal;
