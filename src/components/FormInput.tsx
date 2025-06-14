import React from 'react';
import { FieldError, UseFormRegisterReturn } from 'react-hook-form';
import { motion } from 'framer-motion';

interface FormInputProps {
  label: string;
  type: 'text' | 'email' | 'tel' | 'textarea';
  placeholder?: string;
  registration: UseFormRegisterReturn;
  error?: FieldError;
}

const FormInput: React.FC<FormInputProps> = ({ 
  label, 
  type, 
  placeholder, 
  registration, 
  error 
}) => {
  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      
      {type === 'textarea' ? (
        <textarea
          className={`w-full border border-gray-300 rounded-md px-3 py-2 text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all duration-200 min-h-16 resize-none ${
            error ? 'border-red-400 focus:ring-red-400' : ''
          }`}
          placeholder={placeholder}
          {...registration}
        />
      ) : (
        <input
          type={type}
          className={`w-full border border-gray-300 rounded-md px-3 py-2 text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all duration-200 ${
            error ? 'border-red-400 focus:ring-red-400' : ''
          }`}
          placeholder={placeholder}
          {...registration}
        />
      )}
      
      {error && (
        <motion.p 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-red-500 text-xs"
        >
          {error.message}
        </motion.p>
      )}
    </div>
  );
};

export default FormInput;