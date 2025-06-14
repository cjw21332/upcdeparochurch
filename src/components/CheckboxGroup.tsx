import React from 'react';

interface CheckboxOption {
  id: string;
  label: string;
  value: string;
}

interface CheckboxGroupProps {
  label: string;
  name: string;
  options: CheckboxOption[];
  selectedValues: string[];
  onChange: (value: string) => void;
}

const CheckboxGroup: React.FC<CheckboxGroupProps> = ({ 
  label, 
  options, 
  selectedValues, 
  onChange 
}) => {
  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const isSelected = selectedValues.includes(option.value);
          
          return (
            <label 
              key={option.id} 
              className="flex items-center space-x-2 cursor-pointer"
            >
              <input
                type="checkbox"
                id={option.id}
                value={option.value}
                checked={isSelected}
                onChange={() => onChange(option.value)}
                className="w-4 h-4 text-teal-500 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm text-gray-700">
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

export default CheckboxGroup;