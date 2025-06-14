import React from 'react';
import { motion } from 'framer-motion';
import { Facebook, Youtube, Instagram, Music } from 'lucide-react';
import ChurchLogo from './ChurchLogo';

const Footer: React.FC = () => {
  const socialLinks = [
    { 
      name: 'Facebook', 
      url: 'https://www.facebook.com/UPCDeparoChurch', 
      icon: <Facebook size={20} />,
      color: 'bg-blue-600 hover:bg-blue-500' 
    },
    { 
      name: 'YouTube', 
      url: 'https://www.youtube.com/@upcdeparochurch', 
      icon: <Youtube size={20} />,
      color: 'bg-red-600 hover:bg-red-500' 
    },
    { 
      name: 'Instagram', 
      url: 'https://www.instagram.com/_upcdeparochurch', 
      icon: <Instagram size={20} />,
      color: 'bg-pink-600 hover:bg-pink-500' 
    },
    { 
      name: 'TikTok', 
      url: 'https://www.tiktok.com/@upc.deparo.church', 
      icon: <Music size={20} />,
      color: 'bg-gray-700 hover:bg-gray-600' 
    },
  ];

  return (
    <footer className="bg-slate-900 py-12 px-4 sm:px-6 lg:px-8 border-t border-white/10">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-4">
            <ChurchLogo size={48} />
            <div className="text-center md:text-left">
              <h3 className="font-poppins font-bold text-white text-lg">UPC DEPARO CHURCH</h3>
              <p className="text-sm text-gray-400 italic max-w-xs">The Whole Gospel, To the Whole World, By the Whole Church</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {socialLinks.map((link) => (
              <motion.a
                key={link.name}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={link.name}
                className={`w-12 h-12 rounded-full ${link.color} flex items-center justify-center text-white shadow-lg transition-all duration-300`}
                whileHover={{ scale: 1.1, y: -2 }}
                whileTap={{ scale: 0.9 }}
              >
                {link.icon}
              </motion.a>
            ))}
          </div>
        </div>
        
        <div className="mt-8 pt-8 border-t border-white/10 text-center">
          <p className="text-sm text-gray-400">
            © {new Date().getFullYear()} UPC Deparo Church. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;