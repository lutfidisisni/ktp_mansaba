

import React from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { Users, BookOpen, Printer, Settings, ArrowRight, Image as ImageIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

// Standardized Animation Variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.075,
      delayChildren: 0.1,
    }
  }
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      // FIX: Cast 'type' to literal type to fix TypeScript error
      type: "spring" as const,
      stiffness: 120,
      damping: 14,
    }
  }
};

const StatCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode; colorClasses: string, linkTo?: string }> = ({ title, value, icon, colorClasses, linkTo }) => {
  const baseBgClass = colorClasses.split(' ')[0]; 
  const textValueColorClass = colorClasses.split(' ')[1];

  const cardContent = (
    <motion.div 
      className="p-6 bg-white rounded-xl shadow-lg flex items-center space-x-4 h-full border border-slate-200 hover:shadow-xl transition-shadow duration-300"
      whileHover={{ y: -5, boxShadow: "0 10px 20px rgba(0,0,0,0.08)"}}
      // FIX: Cast 'type' to literal type to fix TypeScript error
      transition={{ type: "spring" as const, stiffness: 300, damping: 15 }}
    >
      <div className={`p-3 sm:p-4 rounded-full ${baseBgClass}`}>
        {React.cloneElement(icon as React.ReactElement, { size: window.innerWidth < 640 ? 24 : 32, className: "text-white"} as any)}
      </div>
      <div>
        <p className="text-sm text-slate-600">{title}</p>
        <p className={`text-2xl sm:text-3xl font-bold ${textValueColorClass}`}>{value}</p>
      </div>
    </motion.div>
  );
  
  const animatedCardContent = linkTo ? <Link to={linkTo} className="block h-full">{cardContent}</Link> : <div className="h-full">{cardContent}</div>;
  return <motion.div variants={itemVariants} className="h-full">{animatedCardContent}</motion.div>;
};


const ShortcutCard: React.FC<{ title: string; to: string; icon: React.ReactNode; description: string; color: string }> = ({ title, to, icon, description, color }) => (
 <motion.div variants={itemVariants} className="h-full">
    <Link to={to} className="block group h-full">
      <motion.div 
        className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300 h-full flex flex-col border-t-4"
        style={{ borderTopColor: color }}
        whileHover={{ y: -5, scale:1.02 }}
        // FIX: Cast 'type' to literal type to fix TypeScript error
        transition={{ type: "spring" as const, stiffness: 300, damping: 15 }}
      >
        <div className="flex items-center mb-3" style={{color}}>
          {React.cloneElement(icon as React.ReactElement, { size: 24} as any)}
          <h3 className="ml-3 text-xl font-semibold text-slate-800">{title}</h3>
        </div>
        <p className="text-sm text-slate-600 flex-grow mb-4">{description}</p>
        <div className="mt-auto text-sm font-medium flex items-center group-hover:underline" style={{color}}>
          Buka Menu <ArrowRight size={16} className="ml-1.5 transition-transform duration-200 group-hover:translate-x-1" />
        </div>
      </motion.div>
    </Link>
  </motion.div>
);


const AdminDashboardPage: React.FC = () => {
  const { students, classes, currentUser, getResolvedStudentPhotoUrl } = useGlobal();

  const studentsWithPhotosCount = students.filter(s => getResolvedStudentPhotoUrl(s)).length;

  return (
    <motion.div 
      className="space-y-10"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="pb-4 border-b border-slate-200">
        <h1 className="text-3xl md:text-4xl font-bold text-slate-800">Selamat Datang, <span className="text-sky-600">{currentUser?.username || 'Admin'}!</span></h1>
        <p className="text-slate-600 mt-1 text-md md:text-lg">Ringkasan sistem manajemen Kartu Tanda Siswa MA NU 01 Banyuputih.</p>
      </motion.div>

      {/* StatCards section - this div itself doesn't need itemVariants, its children (StatCard) do. */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Each StatCard applies itemVariants internally */}
        <StatCard title="Total Siswa Terdaftar" value={students.length} icon={<Users />} colorClasses="bg-sky-500 text-sky-700" linkTo="/admin/master/siswa"/>
        <StatCard title="Total Kelas Tersedia" value={classes.length} icon={<BookOpen />} colorClasses="bg-green-500 text-green-700" linkTo="/admin/master/kelas"/>
        <StatCard title="Siswa Dengan Foto" value={`${studentsWithPhotosCount} / ${students.length}`} icon={<ImageIcon />} colorClasses="bg-amber-500 text-amber-700" linkTo="/admin/master/foto"/>
      </div>

      <motion.div variants={itemVariants}> {/* "Akses Cepat" section as an item */}
        <h2 className="text-2xl md:text-3xl font-semibold text-slate-700 mb-6">Akses Cepat</h2>
        {/* ShortcutCards grid - this div itself doesn't need itemVariants, its children (ShortcutCard) do. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Each ShortcutCard applies itemVariants internally */}
          <ShortcutCard 
            title="Manajemen Siswa" 
            to="/admin/master/siswa" 
            icon={<Users />} 
            description="Tambah, edit, hapus, dan impor data siswa baru." 
            color="#0ea5e9" // sky-500
          />
          <ShortcutCard 
            title="Pengaturan Kartu" 
            to="/admin/pengaturan" 
            icon={<Settings />} 
            description="Kustomisasi desain dan tata letak semua elemen pada kartu siswa." 
            color="#f59e0b" // amber-500
          />
          <ShortcutCard 
            title="Manajemen Kelas" 
            to="/admin/master/kelas" 
            icon={<BookOpen />} 
            description="Kelola semua daftar kelas yang ada di sekolah." 
            color="#10b981" // emerald-500
          />
          <ShortcutCard 
            title="Cetak Kartu Siswa" 
            to="/admin/cetak" 
            icon={<Printer />} 
            description="Cetak kartu siswa per kelas atau pilih beberapa siswa secara individual." 
            color="#8b5cf6" // violet-500
          />
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AdminDashboardPage;