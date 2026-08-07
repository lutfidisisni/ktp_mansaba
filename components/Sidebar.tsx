
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Users, BookOpen, Image as ImageIcon, Settings, Printer, LogOut, ChevronLeft, ChevronRight, GraduationCap, Pin, Tags, Sparkles, Database } from 'lucide-react'; // Added Sparkles and Database icon
import { useGlobal } from '../contexts/GlobalContext';
import { motion, AnimatePresence } from 'framer-motion';

interface SidebarProps {
  isPinned: boolean; // True if the user has explicitly pinned the sidebar open
  togglePin: () => void; // Function to toggle the pinned state
}

const NavItem: React.FC<{ to: string; icon: React.ReactNode; label: string; isSidebarEffectivelyOpen: boolean; exact?: boolean }> = 
  ({ to, icon, label, isSidebarEffectivelyOpen, exact = false }) => {
  const location = useLocation();
  const isActive = exact ? location.pathname === to : location.pathname.startsWith(to);

  return (
    <Link
      to={to}
      title={label}
      className={`flex items-center p-3 my-1 rounded-lg transition-colors duration-200 ease-in-out
                  ${isSidebarEffectivelyOpen ? 'justify-start' : 'justify-center'}
                  ${isActive ? 'bg-sky-600 text-white shadow-md' : 'text-slate-700 hover:bg-sky-100 hover:text-sky-700'}`}
    >
      {icon}
      <AnimatePresence>
        {isSidebarEffectivelyOpen && (
          <motion.span
            initial={{ opacity: 0, width: 0, marginLeft: 0 }}
            animate={{ opacity: 1, width: 'auto', marginLeft: '0.75rem' }}
            exit={{ opacity: 0, width: 0, marginLeft: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="whitespace-nowrap font-medium"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
};

const Sidebar: React.FC<SidebarProps> = ({ isPinned, togglePin }) => {
  const { logout } = useGlobal();
  const [isHovering, setIsHovering] = useState(false);

  const isEffectivelyOpen = isPinned || isHovering;

  const menuGroups = [
    {
      name: 'Utama',
      items: [
        { to: '/admin/dashboard', icon: <Home size={20} />, label: 'Dasbor', exact: true },
      ]
    },
    {
      name: 'Master Data',
      items: [
        { to: '/admin/master/kelas', icon: <BookOpen size={20} />, label: 'Manajemen Kelas' },
        { to: '/admin/master/siswa', icon: <Users size={20} />, label: 'Manajemen Siswa' },
        { to: '/admin/master/foto', icon: <ImageIcon size={20} />, label: 'Upload Foto Siswa' },
        { to: '/admin/master/ai-foto', icon: <Sparkles size={20} />, label: 'Generator Foto AI' }, // New item
      ]
    },
    {
      name: 'Pengaturan',
      items: [
        { to: '/admin/pengaturan', icon: <Settings size={20} />, label: 'Pengaturan Kartu' },
        { to: '/admin/backup-restore', icon: <Database size={20} />, label: 'Backup & Restore' },
      ]
    },
    {
      name: 'Proses Kartu',
      items: [
        { to: '/admin/cetak', icon: <Printer size={20} />, label: 'Cetak Kartu Siswa' },
        { to: '/admin/cetak-label', icon: <Tags size={20} />, label: 'Cetak Label' },
      ]
    }
  ];

  const getPinButtonAriaLabel = () => {
    if (isPinned) return "Lepas sematan sidebar";
    if (isHovering) return "Sematkan sidebar ini agar tetap terbuka";
    return "Buka dan sematkan sidebar";
  };

  const getPinButtonIcon = () => {
    if (isPinned) return <ChevronLeft size={22} />;
    if (isHovering) return <Pin size={22} className="text-sky-600" />; // Icon Pin when hovered and not pinned
    return <ChevronRight size={22} />;
  };

  return (
    <motion.div
      initial={false}
      animate={{ width: isEffectivelyOpen ? '260px' : '80px' }}
      transition={{ duration: 0.3, type: "spring", stiffness: 300, damping: 30 }}
      className="bg-white h-screen flex flex-col shadow-xl no-print fixed left-0 top-0 z-50 border-r border-slate-200"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <div className={`flex items-center p-4 h-16 border-b border-slate-200 ${isEffectivelyOpen ? 'justify-between' : 'justify-center'}`}>
        {isEffectivelyOpen && (
          <Link to="/admin/dashboard" className="flex items-center group">
            <GraduationCap size={32} className="text-sky-600 group-hover:text-sky-700 transition-colors" />
            <AnimatePresence>
              {isEffectivelyOpen && (
                <motion.span
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, delay: 0.1 }}
                  className="ml-2 text-xl font-bold text-slate-800 group-hover:text-sky-700 transition-colors"
                >
                  KTS Admin
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
        )}
         {!isEffectivelyOpen && ( 
           <GraduationCap size={32} className="text-sky-600" />
        )}
        <button
          onClick={togglePin}
          className="p-2 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-300"
          aria-label={getPinButtonAriaLabel()}
        >
          {getPinButtonIcon()}
        </button>
      </div>

      <nav className="flex-grow p-3 space-y-2 overflow-y-auto">
        {menuGroups.map((group, groupIndex) => (
          <div key={group.name}>
            {isEffectivelyOpen && <h3 className="px-3 pt-3 pb-1 text-xs font-semibold text-slate-500 uppercase tracking-wider">{group.name}</h3>}
            {!isEffectivelyOpen && groupIndex > 0 && <hr className="my-3 border-slate-200"/>}
            {group.items.map((item) => (
              <NavItem key={item.to} {...item} isSidebarEffectivelyOpen={isEffectivelyOpen} />
            ))}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200">
        <button
          onClick={logout}
          title="Logout"
          className={`flex items-center w-full p-3 rounded-lg transition-colors duration-200 ease-in-out text-red-600 hover:bg-red-100 hover:text-red-700
                      ${isEffectivelyOpen ? 'justify-start' : 'justify-center'}`}
        >
          <LogOut size={20} />
          <AnimatePresence>
          {isEffectivelyOpen && (
            <motion.span
              initial={{ opacity: 0, width: 0, marginLeft: 0 }}
              animate={{ opacity: 1, width: 'auto', marginLeft: '0.75rem' }}
              exit={{ opacity: 0, width: 0, marginLeft: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="whitespace-nowrap font-medium"
            >
              Logout
            </motion.span>
          )}
          </AnimatePresence>
        </button>
      </div>
    </motion.div>
  );
};

export default Sidebar;
