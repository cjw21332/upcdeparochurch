import React from 'react';

interface ChurchLogoProps {
  size?: number;
  className?: string;
}

const ChurchLogo: React.FC<ChurchLogoProps> = ({ size = 48, className = '' }) => {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <img 
        src="/src/uploads/logo1.png" 
        alt="UPC Deparo Church Logo" 
        width={size} 
        height={size}
        className="object-contain"
        style={{ width: size, height: size }}
      />
    </div>
  );
};

export default ChurchLogo;