

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { Student, Kelas } from '../../types';
import Modal from '../../components/Modal';
import { PlusCircle, Edit, Trash2, Search, Upload, Download, Users, Filter as FilterIcon, ChevronLeft, ChevronRight, AlertTriangle, Loader2 } from 'lucide-react';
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

interface StudentFormProps {
  onSubmit: (student: Omit<Student, 'id' | 'fotoUrl'>) => Promise<void>;
  initialData?: Student | null;
  onCancel: () => void;
  classes: Kelas[];
  isEditing: boolean;
  existingNis: string[];
  isSubmitting: boolean;
}

const StudentForm: React.FC<StudentFormProps> = ({ onSubmit, initialData, onCancel, classes, isEditing, existingNis, isSubmitting }) => {
  const [formData, setFormData] = useState({
    nis: initialData?.nis || '',
    nama: initialData?.nama || '',
    tempatLahir: initialData?.tempatLahir || '',
    tglLahir: initialData?.tglLahir || '',
    jenisKelamin: initialData?.jenisKelamin || 'Laki-laki',
    agama: initialData?.agama || 'Islam',
    alamat: initialData?.alamat || '',
    kelasId: initialData?.kelasId || (classes.length > 0 ? classes[0].id : ''),
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof formData, string>>>({});

  const validateField = (name: keyof typeof formData, value: string): string => {
    if (!value.trim() && name !== 'tempatLahir' && name !== 'tglLahir' && name !== 'agama' && name !== 'alamat') {
         // FIX: Convert `name` to string before calling `replace` to avoid type errors.
         return `Kolom ${String(name).replace(/([A-Z])/g, ' $1').toLowerCase()} tidak boleh kosong.`;
    }
    if (name === 'nis') {
        if (!/^\d+$/.test(value)) return "NIS harus berupa angka.";
    }
     if (name === 'tglLahir' && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return 'Format tanggal lahir harus YYYY-MM-DD.';
    }
    return "";
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target as { name: keyof typeof formData, value: string };
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({...prev, [name]: validateField(name, value)}));
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target as { name: keyof typeof formData, value: string };
    setErrors(prev => ({...prev, [name]: validateField(name, value)}));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentErrors: Partial<Record<keyof typeof formData, string>> = {};
    let isValid = true;
    (Object.keys(formData) as Array<keyof typeof formData>).forEach(key => {
        const error = validateField(key, formData[key]);
        if (error) {
            currentErrors[key] = error;
            isValid = false;
        }
    });
    setErrors(currentErrors);

    if (isValid) {
      await onSubmit(formData);
    } else {
      Swal.fire('Error Validasi', 'Harap periksa kembali data yang Anda masukkan.', 'error');
    }
  };

  const commonInputClasses = "mt-1 block w-full px-3 py-2 border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:border-sky-500 sm:text-sm transition-colors";
  const errorInputClasses = "border-red-500 focus:ring-red-400";
  const validInputClasses = "focus:ring-sky-400"; 

  return (
    <form onSubmit={handleSubmit} className="space-y-3 md:space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 md:gap-y-4">
        {(Object.keys(formData) as Array<keyof typeof formData>).map(key => {
          // FIX: Convert `key` to string before calling `replace` to avoid type errors.
          const label = String(key).replace(/([A-Z])/g, ' $1');
          const fieldLabel = label.charAt(0).toUpperCase() + label.slice(1);
          const isTextArea = key === 'alamat';
          const isSelect = key === 'jenisKelamin' || key === 'kelasId';
          // FIX: Convert `key` to string before calling `includes` to satisfy type constraints.
          const isOptional = ['tempatLahir', 'tglLahir', 'agama', 'alamat'].includes(String(key));
          
          return (
            <div key={key} className={key === 'alamat' ? 'md:col-span-2' : ''}>
              <label htmlFor={key} className="block text-sm font-medium text-slate-700 mb-1">
                {fieldLabel}{!isOptional && <span className="text-red-500">*</span>}
              </label>
              {isTextArea ? (
                <textarea name={key} id={key} value={formData[key]} onChange={handleChange} onBlur={handleBlur} rows={3} className={`${commonInputClasses} ${errors[key] ? errorInputClasses : validInputClasses}`} disabled={isSubmitting} />
              ) : isSelect ? (
                <select name={key} id={key} value={formData[key]} onChange={handleChange} onBlur={handleBlur} className={`${commonInputClasses} ${errors[key] ? errorInputClasses : validInputClasses}`} disabled={isSubmitting}>
                  {key === 'jenisKelamin' ? (<><option value="Laki-laki">Laki-laki</option><option value="Perempuan">Perempuan</option></>) 
                   : (classes.length > 0 ? (classes.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)) 
                   : ( <option value="" disabled>Tidak ada kelas</option> ))}
                </select>
              ) : (
                <input type={key === 'tglLahir' ? 'date' : 'text'} name={key} id={key} value={formData[key]} onChange={handleChange} onBlur={handleBlur} className={`${commonInputClasses} ${errors[key] ? errorInputClasses : validInputClasses}`} 
                  disabled={(isEditing && key === 'nis') || isSubmitting}
                />
              )}
              {errors[key] && <p className="text-xs text-red-500 mt-1">{errors[key]}</p>}
            </div>
          );
        })}
      </div>
      <div className="flex justify-end space-x-3 pt-4">
        <motion.button type="button" onClick={onCancel} disabled={isSubmitting} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-slate-400 disabled:opacity-50">Batal</motion.button>
        <motion.button type="submit" disabled={isSubmitting} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="px-5 py-2.5 text-sm font-medium text-white bg-sky-600 rounded-lg shadow-md hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-sky-500 disabled:opacity-50 flex items-center justify-center min-w-[130px]">
         {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : (initialData ? 'Update Siswa' : 'Tambah Siswa')}
        </motion.button>
      </div>
    </form>
  );
};


const AdminManageStudentsPage: React.FC = () => {
  const { students, classes, addStudent, updateStudent, deleteStudent, getClassNameById, isLoading, importStudents, downloadImportTemplate } = useGlobal();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const existingNisList = useMemo(() => students.map(s => s.nis), [students]);

  const filteredStudents = useMemo(() => {
    return students
      .filter(s => filterClassId ? s.kelasId === filterClassId : true)
      .filter(s => 
        s.nama.toLowerCase().includes(searchTerm.toLowerCase()) || 
        s.nis.includes(searchTerm)
      )
      .sort((a,b) => a.nama.localeCompare(b.nama));
  }, [students, searchTerm, filterClassId]);

  const [localCurrentPage, setLocalCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const paginatedStudents = useMemo(() => {
    const startIndex = (localCurrentPage - 1) * itemsPerPage;
    return filteredStudents.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredStudents, localCurrentPage, itemsPerPage]);
  const localTotalPages = Math.ceil(filteredStudents.length / itemsPerPage);


  const openModalForCreate = () => {
    if (classes.length === 0) {
        Swal.fire('Perhatian', 'Harap tambahkan data kelas terlebih dahulu.', 'warning');
        return;
    }
    setEditingStudent(null);
    setIsModalOpen(true);
  };

  const openModalForEdit = (student: Student) => {
    if (classes.length === 0) {
        Swal.fire('Perhatian', 'Data kelas tidak ditemukan.', 'warning');
        return;
    }
    setEditingStudent(student);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingStudent(null);
  };

  const handleFormSubmit = async (studentData: Omit<Student, 'id' | 'fotoUrl'>) => {
    setIsSubmitting(true);
    let success = false;
    if (editingStudent) {
      const result = await updateStudent({ ...editingStudent, ...studentData });
      if (result) {
        Swal.fire({icon:'success', title:'Sukses', text:'Data siswa berhasil diperbarui.', timer:1500, showConfirmButton: false, toast:true, position:'top-end'});
        success = true;
      }
    } else {
      const result = await addStudent(studentData);
      if (result) {
        Swal.fire({icon:'success', title:'Sukses', text:'Siswa baru berhasil ditambahkan.', timer:1500, showConfirmButton: false, toast:true, position:'top-end'});
        success = true;
      }
    }
    setIsSubmitting(false);
    if (success) closeModal();
  };

  const handleDeleteStudent = (student: Student) => {
    Swal.fire({
      title: `Hapus Siswa "${student.nama}"?`,
      text: "Data siswa yang dihapus tidak dapat dikembalikan!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444', // red-500
      cancelButtonColor: '#3b82f6', // sky-500
      confirmButtonText: 'Ya, hapus!',
      cancelButtonText: 'Batal'
    }).then(async (result) => {
      if (result.isConfirmed) {
        setIsSubmitting(true);
        const success = await deleteStudent(student.id);
        setIsSubmitting(false);
        if (success) {
          Swal.fire({icon:'success', title:'Terhapus!', text:`Data siswa "${student.nama}" telah dihapus.`, timer:1500, showConfirmButton: false, toast:true, position:'top-end'});
        }
      }
    });
  };

  const handleImportExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsSubmitting(true);
      await importStudents(file);
      setIsSubmitting(false);
    }
    event.target.value = ''; 
  };

  const handleDownloadTemplateClicked = async () => {
    setIsSubmitting(true);
    await downloadImportTemplate();
    setIsSubmitting(false);
  };
  
  const tableRowVariants = {
    hidden: { opacity: 0, x: -20 },
    // FIX: Cast 'type' to literal type to fix TypeScript error
    visible: (i:number) => ({ opacity: 1, x: 0, transition: { delay: i * 0.03, type: "spring" as const, stiffness: 100 } }),
    exit: { opacity: 0, x: 50, transition: { duration: 0.2 } }
  };
  
  const currentLoadingState = isLoading || isSubmitting;
  
  const ActionButton: React.FC<{onClick?: () => void; disabled: boolean; title: string; icon: React.ReactNode; colorClass: string; isLabel?: boolean; htmlFor?: string}> = 
  ({onClick, disabled, title, icon, colorClass, isLabel, htmlFor}) => {
    const commonClasses = `flex items-center px-4 py-2.5 text-white rounded-lg shadow-md transition-colors text-sm font-medium disabled:opacity-60 ${colorClass}`;
    if (isLabel) {
      return (
        <motion.label htmlFor={htmlFor} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className={`${commonClasses} ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
          {disabled && !isLoading ? <Loader2 size={18} className="mr-1.5 animate-spin"/> : icon} {title}
        </motion.label>
      );
    }
    return (
      <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={onClick} disabled={disabled} className={commonClasses}>
        {disabled && !isLoading && onClick !== openModalForCreate ? <Loader2 size={18} className="mr-1.5 animate-spin"/> : icon} {title}
      </motion.button>
    );
  };

  return (
    <motion.div 
      className="container mx-auto space-y-8"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="pb-4 border-b border-slate-200">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center"><Users size={32} className="mr-3 text-sky-600" /> Manajemen Siswa</h1>
      </motion.div>
      
      <motion.div variants={itemVariants} className="bg-white rounded-xl shadow-lg p-6">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
            <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-3 w-full md:w-auto">
                <div className="relative w-full sm:w-auto">
                    <input type="text" placeholder="Cari NIS atau Nama..." value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setLocalCurrentPage(1); }}
                        className="pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 w-full shadow-sm"
                        aria-label="Cari siswa" disabled={currentLoadingState} />
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
                </div>
                <div className="relative w-full sm:w-auto">
                    <select value={filterClassId} onChange={(e) => { setFilterClassId(e.target.value); setLocalCurrentPage(1); }}
                        className="py-2.5 pl-3 pr-8 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 w-full shadow-sm appearance-none"
                        aria-label="Filter per kelas" disabled={currentLoadingState}>
                        <option value="">Semua Kelas</option>
                        {classes.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                    </select>
                    <FilterIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                </div>
            </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
            <ActionButton onClick={handleDownloadTemplateClicked} disabled={currentLoadingState} title="Template XLSX" icon={<Download size={18} className="mr-1.5" />} colorClass="bg-green-600 hover:bg-green-700" />
            <ActionButton isLabel htmlFor="import-excel" disabled={currentLoadingState} title="Import Data" icon={<Upload size={18} className="mr-1.5" />} colorClass="bg-amber-500 hover:bg-amber-600"/>
            <input type="file" id="import-excel" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={handleImportExcel} className="hidden" disabled={currentLoadingState} />
            <ActionButton onClick={openModalForCreate} disabled={currentLoadingState} title="Tambah Manual" icon={<PlusCircle size={18} className="mr-1.5" />} colorClass="bg-sky-600 hover:bg-sky-700" />
        </div>
      </motion.div>


      {isLoading && students.length === 0 ? (
         <motion.div variants={itemVariants} className="text-center py-16"><Loader2 size={48} className="mx-auto animate-spin text-sky-500" /></motion.div>
      ): !isLoading && filteredStudents.length === 0 ? (
         <motion.div variants={itemVariants} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-16 bg-white rounded-xl shadow-lg p-6">
            <Users size={64} className="mx-auto text-slate-400 mb-6" />
            <p className="text-slate-600 text-xl font-medium">Belum ada data siswa yang sesuai.</p>
            <p className="text-slate-400 text-md mt-2">Coba ubah filter atau tambahkan data siswa baru.</p>
        </motion.div>
      ) : (
        <motion.div variants={itemVariants} className="bg-white shadow-xl rounded-xl p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr>{['No', 'NIS', 'Nama Lengkap', 'Kelas', 'Tempat, Tgl Lahir', 'JK', 'Aksi'].map(col => (<th key={col} className="px-5 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">{col}</th>))}</tr></thead>
              <tbody className="bg-white divide-y divide-slate-100">
                <AnimatePresence>
                {paginatedStudents.map((s, index) => (
                  <motion.tr key={s.id} custom={(localCurrentPage - 1) * itemsPerPage + index} variants={tableRowVariants} initial="hidden" animate="visible" exit="exit" className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap text-sm text-slate-500">{(localCurrentPage - 1) * itemsPerPage + index + 1}</td>
                    <td className="px-5 py-4 whitespace-nowrap text-sm font-medium text-slate-800">{s.nis}</td>
                    <td className="px-5 py-4 whitespace-nowrap text-sm text-slate-700 max-w-xs truncate" title={s.nama}>{s.nama}</td>
                    <td className="px-5 py-4 whitespace-nowrap text-sm text-slate-600">{getClassNameById(s.kelasId)}</td>
                    <td className="px-5 py-4 whitespace-nowrap text-sm text-slate-600 max-w-xs truncate" title={`${s.tempatLahir}, ${s.tglLahir}`}>{`${s.tempatLahir || ''}, ${s.tglLahir ? new Date(s.tglLahir).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric'}) : ''}`}</td>
                    <td className="px-5 py-4 whitespace-nowrap text-sm text-slate-600">{s.jenisKelamin}</td>
                    <td className="px-5 py-4 whitespace-nowrap text-right text-sm font-medium space-x-1.5">
                      <motion.button onClick={() => openModalForEdit(s)} disabled={currentLoadingState} whileHover={{ scale: 1.1, rotate: 3 }} whileTap={{ scale: 0.9 }} className="text-sky-600 hover:text-sky-700 p-1.5 hover:bg-sky-100 rounded-full transition-all disabled:opacity-50" title="Edit Siswa"><Edit size={16} /></motion.button>
                      <motion.button onClick={() => handleDeleteStudent(s)} disabled={currentLoadingState} whileHover={{ scale: 1.1, rotate: -3 }} whileTap={{ scale: 0.9 }} className="text-red-500 hover:text-red-700 p-1.5 hover:bg-red-100 rounded-full transition-all disabled:opacity-50" title="Hapus Siswa"><Trash2 size={16} /></motion.button>
                    </td>
                  </motion.tr>
                ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          {localTotalPages > 1 && (
            <div className="px-5 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center sm:justify-between">
              <span className="text-xs sm:text-sm text-slate-700 mb-2 sm:mb-0">
                Menampilkan <span className="font-semibold text-slate-900">{paginatedStudents.length}</span> dari <span className="font-semibold text-slate-900">{filteredStudents.length}</span> hasil
              </span>
              <div className="inline-flex mt-2 sm:mt-0">
                <button onClick={() => setLocalCurrentPage(p => Math.max(1, p - 1))} disabled={localCurrentPage === 1 || currentLoadingState}
                  className="text-sm bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold py-1.5 px-3 rounded-l-lg transition-colors disabled:opacity-50">
                  <ChevronLeft size={16}/>
                </button>
                <span className="text-sm text-slate-700 bg-slate-100 py-1.5 px-3 border-t border-b border-slate-200">Hal {localCurrentPage} dari {localTotalPages}</span>
                <button onClick={() => setLocalCurrentPage(p => Math.min(localTotalPages, p + 1))} disabled={localCurrentPage === localTotalPages || currentLoadingState}
                  className="text-sm bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold py-1.5 px-3 rounded-r-lg transition-colors disabled:opacity-50">
                  <ChevronRight size={16}/>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}

      <Modal isOpen={isModalOpen} onClose={closeModal} title={editingStudent ? 'Edit Data Siswa' : 'Tambah Siswa Baru'} size="xl">
        <StudentForm onSubmit={handleFormSubmit} initialData={editingStudent} onCancel={closeModal} classes={classes} isEditing={!!editingStudent} existingNis={existingNisList} isSubmitting={isSubmitting} />
      </Modal>
    </motion.div>
  );
};

export default AdminManageStudentsPage;