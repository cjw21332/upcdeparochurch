import React, { useState } from 'react';
import { FieldError, UseFormRegisterReturn } from 'react-hook-form';
import { motion } from 'framer-motion';

interface RadioOption {
  id: string;
  label: string;
  value: string;
}

interface RadioGroupProps {
  label: string;
  name: string;
  options: RadioOption[];
  register: UseFormRegisterReturn;
  error?: FieldError;
}

const RadioGroup: React.FC<RadioGroupProps> = ({ 
  options, 
  register, 
  error 
}) => {
  const [selectedValue, setSelectedValue] = useState<string>('');

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedValue(event.target.value);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const isChecked = selectedValue === option.value;
          
          return (
            <label 
              key={option.id} 
              className="flex items-center space-x-2 cursor-pointer"
            >
              <input
                type="radio"
                id={option.id}
                value={option.value}
                className="w-4 h-4 text-teal-500 border-gray-300 focus:ring-teal-500"
                {...register}
                onChange={(e) => {
                  register.onChange(e);
                  handleChange(e);
                }}
              />
              <span className="text-sm text-gray-700">
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
      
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

export default RadioGroup;