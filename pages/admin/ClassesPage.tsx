

import React, { useState } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { Kelas } from '../../types';
import Modal from '../../components/Modal';
import { PlusCircle, Edit, Trash2, BookOpen, Users, Loader2 } from 'lucide-react';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';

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

interface ClassFormProps {
  onSubmit: (nama: string) => Promise<void>;
  initialData?: Kelas | null;
  onCancel: () => void;
  isSubmitting: boolean;
}

const ClassForm: React.FC<ClassFormProps> = ({ onSubmit, initialData, onCancel, isSubmitting }) => {
  const [nama, setNama] = useState(initialData?.nama || '');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      setError('Nama kelas tidak boleh kosong.');
      return;
    }
    setError('');
    await onSubmit(nama.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor="className" className="block text-sm font-medium text-slate-700 mb-1.5">
          Nama Kelas <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          id="className"
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          className={`mt-1 block w-full px-3 py-2.5 border ${error ? 'border-red-500' : 'border-slate-300'} rounded-lg shadow-sm focus:outline-none focus:ring-2 ${error ? 'focus:ring-red-400' : 'focus:ring-sky-400'} focus:border-sky-500 sm:text-sm transition-all`}
          placeholder="Contoh: X-MIPA 1, XI-IPS 2"
          disabled={isSubmitting}
        />
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </div>
      <div className="flex justify-end space-x-3 pt-2">
        <motion.button 
          type="button" 
          onClick={onCancel} 
          disabled={isSubmitting}
          className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-slate-400 transition-colors disabled:opacity-50"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          Batal
        </motion.button>
        <motion.button 
          type="submit" 
          disabled={isSubmitting}
          className="px-5 py-2.5 text-sm font-medium text-white bg-sky-600 rounded-lg shadow-md hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-sky-500 transition-colors disabled:opacity-50 flex items-center justify-center min-w-[120px]"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : (initialData ? 'Update Kelas' : 'Tambah Kelas')}
        </motion.button>
      </div>
    </form>
  );
};


const AdminManageClassesPage: React.FC = () => {
  const { classes, addClass, updateClass, deleteClass, students, isLoading } = useGlobal();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Kelas | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openModalForCreate = () => {
    setEditingClass(null);
    setIsModalOpen(true);
  };

  const openModalForEdit = (kelas: Kelas) => {
    setEditingClass(kelas);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingClass(null); 
  };

  const handleFormSubmit = async (nama: string) => {
    setIsSubmitting(true);
    let success = false;
    if (editingClass) {
      const result = await updateClass({ ...editingClass, nama });
      if (result) {
        Swal.fire({ icon: 'success', title: 'Sukses', text: 'Data kelas berhasil diperbarui.', timer:1500, showConfirmButton: false, toast: true, position: 'top-end'});
        success = true;
      }
    } else {
      const result = await addClass({ nama });
      if (result) {
        Swal.fire({ icon: 'success', title: 'Sukses', text: 'Kelas baru berhasil ditambahkan.', timer:1500, showConfirmButton: false, toast: true, position: 'top-end'});
        success = true;
      }
    }
    setIsSubmitting(false);
    if (success) closeModal();
  };

  const handleDeleteClass = (classId: string, className: string) => {
    const studentsInClass = students.filter(s => s.kelasId === classId).length;
    if (studentsInClass > 0) {
        Swal.fire('Error', `Tidak dapat menghapus kelas "${className}" karena masih ada ${studentsInClass} siswa di dalamnya. Pindahkan atau hapus siswa terlebih dahulu.`, 'error');
        return;
    }

    Swal.fire({
      title: `Hapus Kelas "${className}"?`,
      text: "Data kelas yang dihapus tidak dapat dikembalikan!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444', // red-500
      cancelButtonColor: '#3b82f6', // sky-500
      confirmButtonText: 'Ya, hapus!',
      cancelButtonText: 'Batal',
    }).then(async (result) => {
      if (result.isConfirmed) {
        setIsSubmitting(true);
        const success = await deleteClass(classId);
        setIsSubmitting(false);
        if (success) {
          Swal.fire({ icon: 'success', title: 'Terhapus!', text: `Kelas "${className}" telah dihapus.`, timer:1500, showConfirmButton: false, toast: true, position: 'top-end'});
        }
      }
    });
  };
  
  const tableRowVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: (i:number) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.05, // Slower stagger for rows for better visibility
        // FIX: Cast 'type' to literal type to fix TypeScript error
        type: "spring" as const,
        stiffness: 100
      }
    }),
    exit: { opacity: 0, x: -50, transition: { duration: 0.2 } }
  };

  return (
    <motion.div 
      className="container mx-auto"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row justify-between items-center mb-8 pb-4 border-b border-slate-200">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center mb-4 sm:mb-0">
          <BookOpen size={32} className="mr-3 text-sky-600" /> Manajemen Kelas
        </h1>
        <motion.button
          variants={itemVariants} // Also apply to button if it's a direct child of container for staggering
          onClick={openModalForCreate}
          disabled={isLoading || isSubmitting}
          className="flex items-center px-5 py-2.5 bg-sky-600 text-white rounded-lg shadow-md hover:bg-sky-700 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 font-medium disabled:opacity-60"
          whileHover={{ scale: 1.05, y:-2 }}
          whileTap={{ scale: 0.95 }}
        >
          <PlusCircle size={20} className="mr-2" /> Tambah Kelas Baru
        </motion.button>
      </motion.div>

      {isLoading && classes.length === 0 ? (
        <motion.div variants={itemVariants} className="text-center py-16"><Loader2 size={48} className="mx-auto animate-spin text-sky-500" /></motion.div>
      ) : !isLoading && classes.length === 0 ? (
        <motion.div 
          variants={itemVariants}
          className="text-center py-16 bg-white rounded-xl shadow-lg p-6"
        >
            <BookOpen size={64} className="mx-auto text-slate-400 mb-6" />
            <p className="text-slate-600 text-xl font-medium">Belum ada data kelas.</p>
            <p className="text-slate-400 text-md mt-2">Silakan tambahkan kelas baru menggunakan tombol di atas.</p>
        </motion.div>
      ) : (
        <motion.div variants={itemVariants} className="bg-white shadow-xl rounded-xl p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">No</th>
                  <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Nama Kelas</th>
                  <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center"><Users size={14} className="mr-1.5"/>Jumlah Siswa</th>
                  <th scope="col" className="px-6 py-4 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Aksi</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                <AnimatePresence>
                {classes.map((kelas, index) => {
                  const studentCount = students.filter(s => s.kelasId === kelas.id).length;
                  return (
                    <motion.tr 
                      key={kelas.id}
                      custom={index}
                      variants={tableRowVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{index + 1}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-800">{kelas.nama}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{studentCount}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                        <motion.button 
                            onClick={() => openModalForEdit(kelas)} 
                            disabled={isLoading || isSubmitting}
                            className="text-sky-600 hover:text-sky-700 p-1.5 hover:bg-sky-100 rounded-full transition-all disabled:opacity-50" 
                            title="Edit Kelas"
                            whileHover={{ scale: 1.1, rotate: 3 }} whileTap={{ scale: 0.9 }}
                        >
                          <Edit size={18} />
                        </motion.button>
                        <motion.button 
                            onClick={() => handleDeleteClass(kelas.id, kelas.nama)} 
                            disabled={isLoading || isSubmitting || studentCount > 0}
                            className={`p-1.5 hover:bg-red-100 rounded-full transition-all ${studentCount > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-red-500 hover:text-red-700'}`} 
                            title={studentCount > 0 ? "Hapus siswa di kelas ini dulu" : "Hapus Kelas"}
                            whileHover={studentCount === 0 ? { scale: 1.1, rotate: -3 } : {}} 
                            whileTap={studentCount === 0 ? { scale: 0.9 } : {}}
                        >
                          <Trash2 size={18} />
                        </motion.button>
                      </td>
                    </motion.tr>
                  );
                })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      <Modal isOpen={isModalOpen} onClose={closeModal} title={editingClass ? 'Edit Kelas' : 'Tambah Kelas Baru'} size="md">
        <ClassForm 
          onSubmit={handleFormSubmit} 
          initialData={editingClass} 
          onCancel={closeModal} 
          isSubmitting={isSubmitting}
        />
      </Modal>
    </motion.div>
  );
};

export default AdminManageClassesPage;