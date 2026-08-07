

import React, { useState, useEffect } from 'react';
import { useGlobal } from '../contexts/GlobalContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { Lock, User, Eye, EyeOff, GraduationCap,LogIn } from 'lucide-react';
import Swal from 'sweetalert2';
import { motion } from 'framer-motion';

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login, isAuthenticated, isLoading: contextIsLoading } = useGlobal();
  const [localIsLoading, setLocalIsLoading] = useState(false);
  // Removed animationPhase state

  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || '/admin/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  // Removed useEffect for animationPhase timer

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalIsLoading(true);
    const success = await login(username, password);
    if (success) {
      Swal.fire({
        icon: 'success',
        title: 'Login Berhasil!',
        text: 'Selamat datang kembali, Admin!',
        timer: 1500,
        showConfirmButton: false,
        position: 'top-end',
        toast: true,
      });
    }
    setLocalIsLoading(false);
  };
  
  const currentLoadingState = localIsLoading || contextIsLoading;

  // Animation Variants
  const cardVariants = {
    hidden: { opacity: 0, scale: 0.9 },
    // FIX: Cast 'type' to literal type to fix TypeScript error
    visible: { opacity: 1, scale: 1, transition: { duration: 0.5, type: "spring" as const, stiffness: 100 } },
  };

  const brandingContainerVariants = {
    initial: { opacity: 0, y: -40 }, // Start slightly above and faded
    // FIX: Cast 'ease' to literal type to fix TypeScript error
    animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } }, // Animate to final position
  };

  const formContainerVariants = {
    initial: { opacity: 0, y: 40 }, // Start below and faded
    animate: { 
      opacity: 1, 
      y: 0, 
      // FIX: Cast 'ease' to literal type to fix TypeScript error
      transition: { 
        duration: 0.6, 
        ease: "easeOut" as const, 
        delay: 0.3, // Delay for branding to mostly appear
        staggerChildren: 0.1 
      } 
    },
  };
  
  const formItemVariants = { // For individual form items (inputs, button)
    initial: { opacity: 0, y: 20 },
    // FIX: Cast 'ease' to literal type to fix TypeScript error
    animate: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" as const } },
  };

  const footerTextVariants = {
    initial: { opacity: 0, y: 10 },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        delay: 0.3 + (0.1 * 2) + 0.4 + 0.1, // (formContainerDelay + lastItemStaggerDelay + itemDuration + buffer)
        duration: 0.5,
      },
    },
  };

  const inputFocusHoverVariants = {
    focus: {
      borderColor: "#0ea5e9", // sky-500
      boxShadow: "0 0 0 2px #7dd3fc", // ring-sky-300 (lighter sky)
    },
    blur: {
      borderColor: "#cbd5e1", // slate-300
    },
    hover: { 
      scale: 1.02,
      // FIX: Cast 'type' to literal type to fix TypeScript error
      transition: { type: "spring" as const, stiffness: 400, damping: 10 }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-600 to-cyan-700 p-4 overflow-hidden">
      <motion.div 
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        className="bg-white p-10 sm:p-14 rounded-xl shadow-2xl w-full max-w-md"
      >
        {/* Branding section - animates in and STAYS */}
        <motion.div
          variants={brandingContainerVariants}
          initial="initial"
          animate="animate"
          className="text-center mb-8" // Adjusted margin
        >
          <GraduationCap size={56} className="mx-auto text-sky-600 mb-4" />
          <h1 className="text-4xl font-bold text-slate-800">Admin Login</h1>
          <p className="text-slate-500 mt-2">Sistem Manajemen Kartu Tanda Siswa</p>
          <p className="text-sm text-sky-600 font-semibold mt-1">MA NU 01 Banyuputih</p>
        </motion.div>

        {/* Form section - animates in below branding */}
        <motion.form 
          onSubmit={handleSubmit} 
          className="space-y-6"
          variants={formContainerVariants}
          initial="initial"
          animate="animate" // Use the "animate" key
        >
          <motion.div variants={formItemVariants} whileHover="hover">
            <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1.5">
              Username
            </label>
            <motion.div className="relative" variants={inputFocusHoverVariants}>
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-slate-400" />
              </div>
              <motion.input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                variants={inputFocusHoverVariants}
                whileFocus="focus"
                initial="blur"
                className="w-full pl-11 pr-3 py-3 border border-slate-300 rounded-lg shadow-sm focus:outline-none transition-colors duration-150"
                placeholder="Masukkan username"
                disabled={currentLoadingState}
              />
            </motion.div>
          </motion.div>

          <motion.div variants={formItemVariants} whileHover="hover">
            <label htmlFor="password"className="block text-sm font-medium text-slate-700 mb-1.5">
              Password
            </label>
            <motion.div className="relative" variants={inputFocusHoverVariants}>
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-slate-400" />
              </div>
              <motion.input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                variants={inputFocusHoverVariants}
                whileFocus="focus"
                initial="blur"
                className="w-full pl-11 pr-10 py-3 border border-slate-300 rounded-lg shadow-sm focus:outline-none transition-colors duration-150"
                placeholder="Masukkan password"
                disabled={currentLoadingState}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-700 transition-colors"
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                disabled={currentLoadingState}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </motion.div>
          </motion.div>

          <motion.button
            type="submit"
            disabled={currentLoadingState}
            variants={formItemVariants} // Apply to button as well
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 400, damping: 17 }}
            className="w-full bg-sky-600 hover:bg-sky-700 text-white font-semibold py-3.5 px-4 rounded-lg shadow-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 transition-all duration-150 ease-in-out disabled:opacity-60 flex items-center justify-center text-base"
          >
            {currentLoadingState ? (
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : <LogIn size={20} className="mr-2" /> }
            Login
          </motion.button>
        </motion.form>
        
        <motion.p 
            variants={footerTextVariants}
            initial="initial"
            animate="animate" // Use the "animate" key
            className="text-center text-xs text-slate-400 mt-8"
          >
            Hubungi admin sekolah untuk mendapatkan akun.
        </motion.p>
      </motion.div>
    </div>
  );
};

export default LoginPage;