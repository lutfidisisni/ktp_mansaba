

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { Student, PrintStudent } from '../../types';
import { Printer, Users, UserCheck, Search, Filter as FilterIcon, Tags, CheckSquare, Square, Loader2, Download, ArrowLeft, Eye } from 'lucide-react';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';
import jsPDF from 'jspdf';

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

const AdminPrintLabelsPage: React.FC = () => {
  const { students, classes, getClassNameById, isLoading: contextIsLoading } = useGlobal();
  
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClassId, setFilterClassId] = useState<string>('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [viewMode, setViewMode] = useState<'selection' | 'preview'>('selection');

  const studentsWithResolvedData = useMemo((): PrintStudent[] => {
    return students.map(s => ({
      ...s,
      actualKelasName: getClassNameById(s.kelasId),
    }));
  }, [students, getClassNameById]);

  const filteredStudentsForSelection = useMemo(() => {
    return studentsWithResolvedData
      .filter(s => filterClassId ? s.kelasId === filterClassId : true)
      .filter(s => 
        s.nama.toLowerCase().includes(searchTerm.toLowerCase()) || 
        s.nis.includes(searchTerm)
      )
      .sort((a,b) => a.nama.localeCompare(b.nama));
  }, [studentsWithResolvedData, searchTerm, filterClassId]);

  const selectedStudentsForPreview = useMemo(() => {
    return studentsWithResolvedData.filter(s => selectedStudentIds.has(s.id))
                                   .sort((a,b) => a.nama.localeCompare(b.nama));
  }, [studentsWithResolvedData, selectedStudentIds]);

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
    const allFilteredIds = filteredStudentsForSelection.map(s => s.id);
    const allCurrentlySelectedInFilter = allFilteredIds.length > 0 && allFilteredIds.every(id => selectedStudentIds.has(id));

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

  const handleShowPreview = () => {
    if (selectedStudentIds.size === 0) {
      Swal.fire({icon:'warning', title:'Tidak Ada Siswa', text:'Pilih siswa terlebih dahulu untuk melihat pratinjau label.', confirmButtonColor: '#3b82f6'});
      return;
    }
    setViewMode('preview');
  };
  
  const handleBrowserPrint = () => {
    document.body.classList.add('printing-labels-active');
    window.print();
    // Consider using onafterprint event for more robust cleanup
    setTimeout(() => { // Fallback cleanup
        document.body.classList.remove('printing-labels-active');
    }, 500);
  };

  useEffect(() => {
    const afterPrintHandler = () => {
        document.body.classList.remove('printing-labels-active');
    };
    window.addEventListener('afterprint', afterPrintHandler);
    return () => {
        window.removeEventListener('afterprint', afterPrintHandler);
    };
  }, []);


  const handleDownloadPdfLabels = async (studentsToPrint: PrintStudent[]) => {
    if (studentsToPrint.length === 0) {
      Swal.fire({icon:'warning', title:'Tidak Ada Siswa', text:'Pilih siswa terlebih dahulu untuk mengunduh PDF label.', confirmButtonColor: '#3b82f6'});
      return;
    }
    setIsGeneratingPdf(true);
    Swal.fire({
      title: 'Membuat PDF Label...',
      text: 'Harap tunggu sebentar.',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });

    try {
      const pdf = new jsPDF('l', 'mm', 'a4'); // Landscape 'l'
      // A4_WIDTH_MM = 297; // Landscape width
      // A4_HEIGHT_MM = 210; // Landscape height
      
      const LABEL_WIDTH_MM = 65;
      const LABEL_HEIGHT_MM = 25;
      const MARGIN_TOP_MM = 10;
      const MARGIN_LEFT_MM = 10;
      const GAP_X_MM = 3;
      const GAP_Y_MM = 3;

      // New layout: 4 columns x 6 rows for 24 labels per page
      const LABELS_PER_ROW = 4;
      const LABELS_PER_COL = 6; 
      const TOTAL_LABELS_PER_PAGE = LABELS_PER_ROW * LABELS_PER_COL; // 24 labels
      
      let currentX = MARGIN_LEFT_MM;
      let currentY = MARGIN_TOP_MM;
      let pageLabelCount = 0;

      for (let i = 0; i < studentsToPrint.length; i++) {
        const student = studentsToPrint[i];

        if (pageLabelCount === TOTAL_LABELS_PER_PAGE) { // Page is full
          pdf.addPage();
          currentX = MARGIN_LEFT_MM;
          currentY = MARGIN_TOP_MM;
          pageLabelCount = 0;
        } else if (pageLabelCount > 0 && pageLabelCount % LABELS_PER_ROW === 0) { // New row needed
          currentX = MARGIN_LEFT_MM;
          currentY += LABEL_HEIGHT_MM + GAP_Y_MM;
        }
        
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(14); // Student name font size
        const studentNameLines = pdf.splitTextToSize(student.nama, LABEL_WIDTH_MM - 6); 
        pdf.text(studentNameLines[0], currentX + 3, currentY + 6.5); // Adjusted Y for name

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(12.5); // NIS and Class font size
        pdf.text(`NIS: ${student.nis}`, currentX + 3, currentY + 13.5);  // Adjusted Y for NIS
        pdf.text(`Kelas: ${student.actualKelasName || 'N/A'}`, currentX + 3, currentY + 19.5); // Adjusted Y for Class
        
        pdf.setDrawColor(0); 
        pdf.setLineWidth(0.2); 
        pdf.rect(currentX, currentY, LABEL_WIDTH_MM, LABEL_HEIGHT_MM);

        currentX += LABEL_WIDTH_MM + GAP_X_MM;
        pageLabelCount++;
      }

      pdf.save('label-siswa.pdf');
      Swal.close();
      Swal.fire({icon: 'success', title: 'PDF Label Dibuat!', text: 'File PDF label berhasil diunduh.', timer: 2500, showConfirmButton: false});
    } catch (error) {
      console.error("Error generating PDF labels:", error);
      Swal.fire('Error', 'Terjadi kesalahan saat membuat PDF label.', 'error');
    } finally {
      setIsGeneratingPdf(false);
    }
  };
  
  const tableRowVariants = {
    initial: { opacity: 0 },
    animate: (i:number) => ({ opacity: 1, transition: { delay: i * 0.02 } }),
    exit: { opacity: 0 }
  };

  const currentLoadingState = contextIsLoading || isGeneratingPdf;

  if (viewMode === 'preview') {
    return (
        <motion.div 
            id="print-labels-page-container"
            className="container mx-auto space-y-8"
            initial="hidden" animate="visible" variants={containerVariants}
        >
            <motion.div variants={itemVariants} className="pb-4 border-b border-slate-200 no-print no-print-labels">
                <h1 className="text-3xl font-bold text-slate-800 flex items-center">
                <Tags size={32} className="mr-3 text-sky-600" /> Pratinjau Cetak Label
                </h1>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-white p-4 rounded-xl shadow-lg no-print no-print-labels print-controls-labels">
                 <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                    <button 
                        onClick={() => setViewMode('selection')}
                        className="flex items-center px-5 py-2.5 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors font-medium w-full sm:w-auto justify-center"
                    >
                        <ArrowLeft size={18} className="mr-2" /> Kembali ke Seleksi
                    </button>
                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                        <button 
                            onClick={() => handleDownloadPdfLabels(selectedStudentsForPreview)} 
                            disabled={selectedStudentsForPreview.length === 0 || currentLoadingState}
                            className="w-full sm:w-auto px-6 py-2.5 bg-amber-500 text-white rounded-lg shadow-md hover:bg-amber-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center font-medium"
                        >
                            {currentLoadingState && isGeneratingPdf ? <Loader2 size={18} className="mr-2 animate-spin" /> : <Download size={18} className="mr-2" />} 
                            Unduh PDF ({selectedStudentsForPreview.length})
                        </button>
                        <button 
                            onClick={handleBrowserPrint} 
                            disabled={selectedStudentsForPreview.length === 0 || currentLoadingState}
                            className="w-full sm:w-auto px-6 py-2.5 bg-sky-600 text-white rounded-lg shadow-md hover:bg-sky-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center font-medium"
                        >
                            <Printer size={18} className="mr-2" /> Cetak Sekarang (Browser)
                        </button>
                    </div>
                </div>
            </motion.div>

            {/* HTML Preview Area - Styled by index.html @media print */}
            <div 
              id="print-labels-preview-area" 
              className="bg-slate-100 p-[10mm] rounded-lg shadow-inner flex flex-wrap gap-[3mm] justify-start content-start box-border"
              style={{ width: '297mm', minHeight: '210mm', height: 'auto' }} // Simulate A4 Landscape for on-screen preview
            >
                {selectedStudentsForPreview.map(student => (
                    <div key={student.id} className="print-label-item-html bg-white border border-gray-300 w-[65mm] h-[25mm] p-[2.5mm] box-border flex flex-col justify-start items-start overflow-hidden">
                        <span className="label-name text-base font-semibold mb-1 block w-full whitespace-nowrap overflow-hidden text-ellipsis">{student.nama}</span>
                        <span className="label-detail text-sm block w-full">NIS: {student.nis}</span>
                        <span className="label-detail text-sm block w-full">Kelas: {student.actualKelasName || 'N/A'}</span>
                    </div>
                ))}
            </div>
            <p className="text-xs text-center text-slate-500 mt-2 no-print no-print-labels">Pratinjau ini menggunakan ukuran standar kertas A4 Landscape. Gunakan tombol "Cetak Sekarang (Browser)" atau "Unduh PDF".</p>
        </motion.div>
    );
  }


  // Selection Mode
  return (
    <motion.div 
      id="print-labels-page-container" 
      className="container mx-auto space-y-8"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="pb-4 border-b border-slate-200 no-print-labels">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center">
          <Tags size={32} className="mr-3 text-sky-600" /> Cetak Label Siswa
        </h1>
        <p className="text-slate-600 mt-1 text-md">Pilih siswa untuk mencetak label nama, NIS, dan kelas. Ukuran A4 Landscape, 24 label per halaman (4x6).</p>
      </motion.div>

      <motion.div variants={sectionCardVariants} className="bg-white p-6 rounded-xl shadow-lg no-print-labels">
        <h2 className="text-2xl font-semibold text-slate-700 mb-5 flex items-center">
          <FilterIcon size={26} className="mr-3 text-indigo-600" /> Filter & Pilih Siswa
        </h2>
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-3 w-full md:w-auto">
            <div className="relative w-full sm:w-auto">
              <input 
                type="text" 
                placeholder="Cari NIS atau Nama..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                disabled={currentLoadingState}
                className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm"
                aria-label="Cari siswa untuk dipilih"
              />
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
            </div>
            <div className="relative w-full sm:w-auto">
                <select 
                  value={filterClassId} 
                  onChange={(e) => setFilterClassId(e.target.value)}
                  disabled={currentLoadingState}
                  className="w-full py-2.5 pl-3 pr-10 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm appearance-none"
                  aria-label="Filter kelas untuk pemilihan siswa"
                >
                  <option value="">Semua Kelas</option>
                  {classes.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
                <FilterIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <motion.button 
                onClick={() => handleDownloadPdfLabels(selectedStudentsForPreview)} 
                disabled={selectedStudentIds.size === 0 || currentLoadingState}
                className="w-full sm:w-auto px-6 py-2.5 bg-amber-500 text-white rounded-lg shadow-md hover:bg-amber-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center font-medium"
                whileHover={{scale: (selectedStudentIds.size === 0 || currentLoadingState) ? 1 : 1.03}}
                whileTap={{scale: (selectedStudentIds.size === 0 || currentLoadingState) ? 1 : 0.97}}
            >
                {currentLoadingState && isGeneratingPdf ? <Loader2 size={18} className="mr-2 animate-spin" /> : <Download size={18} className="mr-2" />} 
                Unduh PDF ({selectedStudentIds.size})
            </motion.button>
            <motion.button 
                onClick={handleShowPreview} 
                disabled={selectedStudentIds.size === 0 || currentLoadingState}
                className="w-full sm:w-auto px-6 py-2.5 bg-sky-600 text-white rounded-lg shadow-md hover:bg-sky-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center font-medium"
                whileHover={{scale: (selectedStudentIds.size === 0 || currentLoadingState) ? 1 : 1.03}}
                whileTap={{scale: (selectedStudentIds.size === 0 || currentLoadingState) ? 1 : 0.97}}
            >
                <Eye size={18} className="mr-2" /> Lihat & Cetak Label ({selectedStudentIds.size})
            </motion.button>
          </div>
        </div>

        {contextIsLoading && students.length === 0 ? (
          <div className="text-center py-10"><Loader2 size={36} className="mx-auto animate-spin text-sky-500" /></div>
        ) : !contextIsLoading && students.length === 0 ? (
          <p className="text-center text-slate-500 py-6">Tidak ada data siswa. Harap tambahkan siswa terlebih dahulu.</p>
        ) : filteredStudentsForSelection.length === 0 ? (
          <p className="text-center text-slate-500 py-6">Tidak ada siswa yang cocok dengan filter pencarian.</p>
        ) : (
          <div className="max-h-[450px] overflow-y-auto border border-slate-200 rounded-lg shadow-sm">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-100 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <button 
                        onClick={handleSelectAllFiltered} 
                        disabled={currentLoadingState}
                        title={filteredStudentsForSelection.length > 0 && filteredStudentsForSelection.every(s => selectedStudentIds.has(s.id)) ? "Batal Pilih Semua Hasil Filter" : "Pilih Semua Hasil Filter"} 
                        className="p-1 hover:bg-slate-200 rounded disabled:opacity-50"
                    >
                        {filteredStudentsForSelection.length > 0 && filteredStudentsForSelection.every(s => selectedStudentIds.has(s.id)) ? <CheckSquare size={18} className="text-sky-600" /> : <Square size={18} className="text-slate-400"/>}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">NIS</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Nama</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Kelas</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                <AnimatePresence>
                {filteredStudentsForSelection.map((student, index) => (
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

export default AdminPrintLabelsPage;