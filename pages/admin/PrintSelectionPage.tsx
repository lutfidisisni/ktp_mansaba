

import React, { useState, useMemo, useCallback } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { Student, PrintStudent, CardSettings, TextElementStyle } from '../../types';
import { useNavigate } from 'react-router-dom';
import { Printer, Users, UserCheck, Search, Filter as FilterIcon, AlertTriangle, CheckSquare, Square, Layers } from 'lucide-react';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';
import { DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE_PT, DEFAULT_FONT_COLOR, DEFAULT_FONT_WEIGHT } from '../../constants';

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
const sectionCardVariants = itemVariants; 

const AdminPrintSelectionPage: React.FC = () => {
  const { students, classes, cardSettings, getResolvedStudentPhotoUrl, getClassNameById } = useGlobal();
  const navigate = useNavigate();

  const [selectedClassForBatch, setSelectedClassForBatch] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClassForMultiple, setFilterClassForMultiple] = useState<string>('');

  const studentsWithResolvedData = useMemo((): PrintStudent[] => {
    return students.map(s => ({
      ...s,
      actualFotoUrl: getResolvedStudentPhotoUrl(s), 
      actualKelasName: getClassNameById(s.kelasId),
    }));
  }, [students, getResolvedStudentPhotoUrl, getClassNameById]);

  const studentsInSelectedClassForBatch = useMemo(() => {
    if (!selectedClassForBatch) return [];
    return studentsWithResolvedData.filter(s => s.kelasId === selectedClassForBatch);
  }, [studentsWithResolvedData, selectedClassForBatch]);

  const filteredStudentsForMultipleSelection = useMemo(() => {
    return studentsWithResolvedData
      .filter(s => filterClassForMultiple ? s.kelasId === filterClassForMultiple : true)
      .filter(s => 
        s.nama.toLowerCase().includes(searchTerm.toLowerCase()) || 
        s.nis.includes(searchTerm)
      )
      .sort((a,b) => a.nama.localeCompare(b.nama));
  }, [studentsWithResolvedData, searchTerm, filterClassForMultiple]);

  const handleToggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(studentId)) {
        newSet.delete(studentId);
      } else {
        newSet.add(studentId);
      }
      return newSet;
    });
  };

  const handleSelectAllFiltered = () => {
    const allFilteredIds = filteredStudentsForMultipleSelection.map(s => s.id);
    const allCurrentlySelectedInFilter = allFilteredIds.every(id => selectedStudentIds.has(id));

    if (allCurrentlySelectedInFilter) {
        setSelectedStudentIds(prev => {
            const newSet = new Set(prev);
            allFilteredIds.forEach(id => newSet.delete(id));
            return newSet;
        });
    } else {
        setSelectedStudentIds(prev => new Set([...Array.from(prev), ...allFilteredIds]));
    }
  };

  const handlePrint = (studentsToPrint: PrintStudent[]) => {
    if (studentsToPrint.length === 0) {
      Swal.fire({icon:'warning', title:'Tidak Ada Siswa', text:'Pilih siswa atau kelas terlebih dahulu untuk dicetak.', confirmButtonColor: '#3b82f6'});
      return;
    }
    if (!cardSettings || (!cardSettings.frontImageUrl && !cardSettings.backImageUrl && cardSettings.fields.length === 0)) {
        Swal.fire({
            icon: 'warning', 
            title:'Pengaturan Kartu Kosong', 
            text:'Desain kartu (latar belakang atau elemen) belum diatur. Apakah Anda ingin melanjutkan dengan kartu kosong?',
            showCancelButton: true,
            confirmButtonText: 'Ya, Lanjutkan',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#3b82f6', 
            cancelButtonColor: '#ef4444'
        }).then(result => {
            if(result.isConfirmed) {
                 navigate('/print-preview', { state: { studentsToPrint, cardSettings, source: 'admin' } });
            }
        });
        return;
    }
    navigate('/print-preview', { state: { studentsToPrint, cardSettings, source: 'admin' } });
  };
  
  const tableRowVariants = {
    initial: { opacity: 0 },
    animate: (i:number) => ({ opacity: 1, transition: { delay: i * 0.02 } }), // Faster stagger for table rows
    exit: { opacity: 0 }
  };

  return (
    <motion.div 
      className="container mx-auto space-y-8"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="pb-4 border-b border-slate-200">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center">
          <Printer size={32} className="mr-3 text-sky-600" /> Cetak Kartu Tanda Siswa
        </h1>
      </motion.div>

      <motion.div variants={sectionCardVariants} className="bg-white p-6 rounded-xl shadow-lg">
        <h2 className="text-2xl font-semibold text-slate-700 mb-5 flex items-center">
          <Layers size={26} className="mr-3 text-green-600" /> Opsi Cetak Massal per Kelas
        </h2>
        {classes.length === 0 ? (
             <div className="flex items-center p-4 bg-yellow-50 border border-yellow-300 rounded-md text-yellow-700">
                <AlertTriangle size={20} className="mr-3 flex-shrink-0"/> 
                <span>Tidak ada data kelas. Harap tambahkan kelas terlebih dahulu di <a href="#/admin/master/kelas" className="font-semibold underline hover:text-yellow-800">Manajemen Kelas</a>.</span>
            </div>
        ) : (
        <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-4">
          <div className="relative w-full sm:flex-grow">
            <select 
              value={selectedClassForBatch} 
              onChange={(e) => setSelectedClassForBatch(e.target.value)}
              className="w-full py-2.5 pl-3 pr-10 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm appearance-none"
              aria-label="Pilih kelas untuk dicetak massal"
            >
              <option value="">-- Pilih Kelas --</option>
              {classes.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select>
            <FilterIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
          </div>
          <motion.button 
            onClick={() => handlePrint(studentsInSelectedClassForBatch)} 
            disabled={!selectedClassForBatch || studentsInSelectedClassForBatch.length === 0}
            className="w-full sm:w-auto px-6 py-2.5 bg-green-600 text-white rounded-lg shadow-md hover:bg-green-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center font-medium"
            whileHover={{scale: (!selectedClassForBatch || studentsInSelectedClassForBatch.length === 0) ? 1 : 1.03}}
            whileTap={{scale: (!selectedClassForBatch || studentsInSelectedClassForBatch.length === 0) ? 1 : 0.97}}
          >
            <Printer size={18} className="mr-2" /> Cetak Kelas ({studentsInSelectedClassForBatch.length} Siswa)
          </motion.button>
        </div>
        )}
        {selectedClassForBatch && studentsInSelectedClassForBatch.length === 0 && (
            <p className="text-sm text-orange-600 mt-2.5 animate-pulse">Tidak ada siswa di kelas yang dipilih.</p>
        )}
      </motion.div>

      <motion.div variants={sectionCardVariants} className="bg-white p-6 rounded-xl shadow-lg">
        <h2 className="text-2xl font-semibold text-slate-700 mb-5 flex items-center">
          <UserCheck size={26} className="mr-3 text-purple-600" /> Opsi Cetak Siswa Individual / Multiple
        </h2>
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-3 w-full md:w-auto">
            <div className="relative w-full sm:w-auto">
              <input 
                type="text" 
                placeholder="Cari NIS atau Nama..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm"
                aria-label="Cari siswa untuk dipilih"
              />
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
            </div>
            <div className="relative w-full sm:w-auto">
                <select 
                  value={filterClassForMultiple} 
                  onChange={(e) => setFilterClassForMultiple(e.target.value)}
                  className="w-full py-2.5 pl-3 pr-10 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm appearance-none"
                  aria-label="Filter kelas untuk pemilihan siswa"
                >
                  <option value="">Semua Kelas</option>
                  {classes.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
                <FilterIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <motion.button 
            onClick={() => handlePrint(studentsWithResolvedData.filter(s => selectedStudentIds.has(s.id)))} 
            disabled={selectedStudentIds.size === 0}
            className="w-full md:w-auto px-6 py-2.5 bg-purple-600 text-white rounded-lg shadow-md hover:bg-purple-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center font-medium"
            whileHover={{scale: selectedStudentIds.size === 0 ? 1 : 1.03}}
            whileTap={{scale: selectedStudentIds.size === 0 ? 1 : 0.97}}
          >
            <Printer size={18} className="mr-2" /> Cetak Terpilih ({selectedStudentIds.size} Siswa)
          </motion.button>
        </div>

        {students.length === 0 ? (
            <div className="flex items-center p-4 bg-yellow-50 border border-yellow-300 rounded-md text-yellow-700">
                <AlertTriangle size={20} className="mr-3 flex-shrink-0"/> 
                <span>Tidak ada data siswa. Harap tambahkan siswa terlebih dahulu di <a href="#/admin/master/siswa" className="font-semibold underline hover:text-yellow-800">Manajemen Siswa</a>.</span>
            </div>
        ) : filteredStudentsForMultipleSelection.length === 0 ? (
          <p className="text-center text-slate-500 py-6">Tidak ada siswa yang cocok dengan filter pencarian.</p>
        ) : (
          <div className="max-h-[450px] overflow-y-auto border border-slate-200 rounded-lg shadow-sm">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-100 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <button onClick={handleSelectAllFiltered} title="Pilih/Batal Pilih Semua Hasil Filter" className="p-1 hover:bg-slate-200 rounded">
                        {filteredStudentsForMultipleSelection.length > 0 && filteredStudentsForMultipleSelection.every(s => selectedStudentIds.has(s.id)) ? <CheckSquare size={18} className="text-sky-600" /> : <Square size={18} className="text-slate-400"/>}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">NIS</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Nama</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Kelas</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                <AnimatePresence>
                {filteredStudentsForMultipleSelection.map((student, index) => (
                  <motion.tr 
                    key={student.id} 
                    custom={index}
                    variants={tableRowVariants} initial="initial" animate="animate" exit="exit"
                    className={`${selectedStudentIds.has(student.id) ? 'bg-sky-50' : ''} hover:bg-slate-50/70 transition-colors cursor-pointer`}
                    onClick={() => handleToggleStudentSelection(student.id)}
                  >
                    <td className="px-4 py-3">
                        {selectedStudentIds.has(student.id) ? <CheckSquare size={18} className="text-sky-600" /> : <Square size={18} className="text-slate-400"/>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-800 font-medium">{student.nis}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-700 max-w-xs truncate" title={student.nama}>{student.nama}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">{student.actualKelasName}</td>
                  </motion.tr>
                ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};

export default AdminPrintSelectionPage;