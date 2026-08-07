

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { UploadCloud, Image as ImageIcon, CheckCircle, XCircle, Trash2, Users, AlertTriangle, Loader2, UserX, UserCheckIcon, Filter as FilterIcon, Download, Search as SearchIcon, ArrowDownToLine } from 'lucide-react';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';
import { Student } from '../../types';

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
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { 
      // FIX: Cast 'type' to literal type to fix TypeScript error
      type: "spring" as const, 
      stiffness: 120, 
      damping: 14 
    } 
  },
  exit: { opacity: 0, scale: 0.95, transition: { duration: 0.2 } }
};

interface UploadedFileStatus {
  id: string; 
  file: File;
  nis: string | null;
  status: 'pending' | 'uploading' | 'success' | 'error';
  message: string;
  previewUrl: string;
}

const MAX_STUDENT_PHOTO_SIZE_MB = 2; 
const MAX_STUDENT_PHOTO_SIZE_BYTES = MAX_STUDENT_PHOTO_SIZE_MB * 1024 * 1024;

const CardWrapper: React.FC<{title: string; icon?: React.ReactNode; children: React.ReactNode; count?: number; className?: string;}> = 
  ({ title, icon, children, count, className }) => (
    <motion.div 
        className={`bg-white p-6 rounded-xl shadow-lg ${className || ''}`}
        variants={itemVariants} 
    >
        <h2 className="text-xl sm:text-2xl font-semibold text-slate-700 mb-5 flex items-center">
            {icon} {title} {count !== undefined && <span className="ml-2 text-sm sm:text-base font-normal bg-sky-100 text-sky-700 px-2.5 py-0.5 rounded-full">{count}</span>}
        </h2>
        {children}
    </motion.div>
  );

const AdminUploadPhotosPage: React.FC = () => {
  const { uploadStudentPhoto, deleteStudentPhoto, students, classes, getClassNameById, getResolvedStudentPhotoUrl, isLoading: contextIsLoading, findStudentByNisInternal } = useGlobal();
  const [uploadedFileStatuses, setUploadedFileStatuses] = useState<UploadedFileStatus[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('');
  const [selectedPhotoStatusFilter, setSelectedPhotoStatusFilter] = useState<string>('');
  
  const [activeTab, setActiveTab] = useState<'upload' | 'download'>('upload');
  const [nisForDownload, setNisForDownload] = useState('');
  const [isDownloadingPhoto, setIsDownloadingPhoto] = useState(false);


  const studentNisSet = useMemo(() => new Set(students.map(s => s.nis)), [students]);

  const processAndUploadFile = useCallback(async (file: File, id: string) => {
    setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'uploading', message: 'Mengunggah...'} : uf ));

    const fileNameParts = file.name.split('.');
    const fileExtension = fileNameParts.pop()?.toLowerCase();
    const nisFromFile = fileNameParts.join('.'); 

    if (!file.type.startsWith('image/')) {
        setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'error', message: 'File bukan gambar.'} : uf ));
        return;
    }
    if (!['jpg', 'jpeg', 'png'].includes(fileExtension || '')) {
        setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'error', message: 'Format tidak didukung (hanya .jpg, .png).'} : uf ));
        return;
    }
    if (file.size > MAX_STUDENT_PHOTO_SIZE_BYTES) {
        setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'error', message: `Ukuran file maks ${MAX_STUDENT_PHOTO_SIZE_MB}MB.`} : uf ));
        return;
    }
    if (!/^\d+$/.test(nisFromFile)) {
      setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'error', message: 'Nama file harus NIS (angka).'} : uf ));
      return;
    }
    if (!studentNisSet.has(nisFromFile)) {
      setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'error', message: `NIS ${nisFromFile} tidak ditemukan.`} : uf ));
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Data = reader.result as string;
      const result = await uploadStudentPhoto(nisFromFile, base64Data);
      if (result) {
        setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'success', message: 'Foto berhasil diunggah.'} : uf ));
      } else {
        setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'error', message: 'Gagal mengunggah ke server.'} : uf ));
      }
    };
    reader.onerror = () => {
       setUploadedFileStatuses(prev => prev.map(uf => uf.id === id ? {...uf, status: 'error', message: 'Gagal membaca file.'} : uf ));
    };
    reader.readAsDataURL(file);
    
  }, [studentNisSet, uploadStudentPhoto]);

  const handleFilesSelected = (selectedFiles: FileList | null) => {
    if (selectedFiles && selectedFiles.length > 0) {
      const newFileEntries: UploadedFileStatus[] = Array.from(selectedFiles).map(file => {
        const id = `${file.name}-${file.lastModified}-${Math.random().toString(36).substr(2, 9)}`;
        const previewUrl = URL.createObjectURL(file);
        return { id, file, nis: file.name.split('.')[0], status: 'pending', message: 'Menunggu diproses...', previewUrl };
      });
      
      setUploadedFileStatuses(prev => [...newFileEntries, ...prev].slice(0, 20)); 
      newFileEntries.forEach(entry => processAndUploadFile(entry.file, entry.id));
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    handleFilesSelected(event.target.files);
    event.target.value = ''; 
  };

  const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    handleFilesSelected(event.dataTransfer.files);
  }, [handleFilesSelected]);

  const commonDragEvents = {
    onDragOver: (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); },
    onDragEnter: (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDragging(true); },
    onDragLeave: (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDragging(false); },
  };
  
  const filteredStudentsByClass = useMemo(() => {
    if (!selectedClassFilter) return students;
    return students.filter(s => s.kelasId === selectedClassFilter);
  }, [students, selectedClassFilter]);

  const studentsWithPhotoDisplay = useMemo(() => {
    return filteredStudentsByClass.filter(s => getResolvedStudentPhotoUrl(s));
  }, [filteredStudentsByClass, getResolvedStudentPhotoUrl]);

  const studentsWithoutPhotoDisplay = useMemo(() => {
    return filteredStudentsByClass.filter(s => !getResolvedStudentPhotoUrl(s));
  }, [filteredStudentsByClass, getResolvedStudentPhotoUrl]);

  
  const removeUploadedFileStatus = (idToRemove: string) => {
    setUploadedFileStatuses(prev => prev.filter(item => item.id !== idToRemove));
  };
  
  const handleDeletePhotoConfirmed = async (studentNis: string, studentName: string) => {
    const success = await deleteStudentPhoto(studentNis);
    if (success) {
      Swal.fire('Foto Dihapus', `Foto untuk NIS ${studentNis} (${studentName}) telah dihapus.`, 'success');
    }
  };

  const showGallery = selectedPhotoStatusFilter === '' || selectedPhotoStatusFilter === 'hasPhoto';
  const showNoPhotoList = selectedPhotoStatusFilter === '' || selectedPhotoStatusFilter === 'noPhoto';

  const handleDownloadIndividualPhoto = async () => {
    if (!nisForDownload.trim()) {
      Swal.fire('NIS Kosong', 'Harap masukkan NIS siswa.', 'warning');
      return;
    }
    if (!/^\d+$/.test(nisForDownload.trim())) {
        Swal.fire('Format NIS Salah', 'NIS harus berupa angka.', 'error');
        return;
    }

    setIsDownloadingPhoto(true);
    const student = findStudentByNisInternal(nisForDownload.trim());

    if (student) {
      const photoUrl = getResolvedStudentPhotoUrl(student);
      if (photoUrl) {
        try {
          // Fetch the image as a blob to enable download with custom name for all URLs (including data URIs)
          const response = await fetch(photoUrl);
          if (!response.ok) throw new Error(`Gagal mengambil foto: ${response.statusText}`);
          const blob = await response.blob();
          
          const tempLink = document.createElement('a');
          tempLink.href = URL.createObjectURL(blob);
          
          let extension = 'jpg'; // Default extension
          if (photoUrl.startsWith('data:image/')) {
            const mimeMatch = photoUrl.match(/^data:image\/([a-zA-Z+.-]+);/);
            if (mimeMatch && mimeMatch[1]) {
              extension = mimeMatch[1].split('+')[0]; // Handles svg+xml etc.
            }
          } else {
            const urlParts = photoUrl.split('.').pop();
            if (urlParts) {
                const queryParamIndex = urlParts.indexOf('?');
                extension = queryParamIndex !== -1 ? urlParts.substring(0, queryParamIndex) : urlParts;
            }
          }
          extension = ['jpeg', 'jpg', 'png', 'gif', 'webp'].includes(extension.toLowerCase()) ? extension.toLowerCase() : 'jpg';

          tempLink.download = `${student.nis}_${student.nama.replace(/\s+/g, '_')}.${extension}`;
          
          document.body.appendChild(tempLink);
          tempLink.click();
          document.body.removeChild(tempLink);
          URL.revokeObjectURL(tempLink.href);

          Swal.fire('Sukses', `Foto untuk ${student.nama} (${student.nis}) sedang diunduh.`, 'success');
        } catch (error: any) {
          console.error("Error downloading photo:", error);
          Swal.fire('Error', `Gagal mengunduh foto: ${error.message}`, 'error');
        }
      } else {
        Swal.fire('Tidak Ada Foto', `Siswa dengan NIS ${student.nis} (${student.nama}) tidak memiliki foto.`, 'info');
      }
    } else {
      Swal.fire('Siswa Tidak Ditemukan', `Siswa dengan NIS ${nisForDownload} tidak ditemukan.`, 'error');
    }
    setIsDownloadingPhoto(false);
  };
  
  const currentOverallLoading = contextIsLoading; 

  return (
    <motion.div 
      className="container mx-auto space-y-8"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="pb-4 border-b border-slate-200">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center">
          <ImageIcon size={32} className="mr-3 text-sky-600" /> Manajemen Foto Siswa
        </h1>
         {activeTab === 'upload' && (
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
                <div className="flex items-center p-3 bg-green-50 text-green-700 rounded-lg border border-green-200">
                    <UserCheckIcon size={20} className="mr-2" />
                    <span>{studentsWithPhotoDisplay.length} Siswa Sudah Memiliki Foto (Filter Aktif)</span>
                </div>
                <div className="flex items-center p-3 bg-amber-50 text-amber-700 rounded-lg border border-amber-200">
                    <UserX size={20} className="mr-2" />
                    <span>{studentsWithoutPhotoDisplay.length} Siswa Belum Memiliki Foto (Filter Aktif)</span>
                </div>
            </div>
        )}
      </motion.div>

      <motion.div variants={itemVariants} className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('upload')}
          disabled={currentOverallLoading}
          className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors focus:outline-none disabled:opacity-50
            ${activeTab === 'upload' ? 'border-sky-500 text-sky-600' : 'border-transparent text-slate-500 hover:text-sky-600 hover:border-sky-300'}`}
        >
          <UploadCloud size={18} />
          <span>Unggah Foto Massal</span>
        </button>
        <button
          onClick={() => setActiveTab('download')}
          disabled={currentOverallLoading}
          className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors focus:outline-none disabled:opacity-50
            ${activeTab === 'download' ? 'border-sky-500 text-sky-600' : 'border-transparent text-slate-500 hover:text-sky-600 hover:border-sky-300'}`}
        >
          <ArrowDownToLine size={18} />
          <span>Unduh Foto Individual</span>
        </button>
      </motion.div>

      <AnimatePresence mode="wait">
        {activeTab === 'upload' && (
          <motion.div
            key="upload-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            <CardWrapper title="Filter Tampilan Galeri & Daftar" icon={<FilterIcon size={22} className="mr-2.5 text-indigo-600"/>}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="classFilter" className="block text-sm font-medium text-slate-700 mb-1">Filter per Kelas</label>
                  <select 
                    id="classFilter" 
                    value={selectedClassFilter} 
                    onChange={(e) => setSelectedClassFilter(e.target.value)}
                    disabled={currentOverallLoading}
                    className="w-full py-2.5 pl-3 pr-10 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm appearance-none text-sm disabled:opacity-70"
                  >
                    <option value="">Semua Kelas</option>
                    {classes.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="photoStatusFilter" className="block text-sm font-medium text-slate-700 mb-1">Filter Status Foto</label>
                  <select 
                    id="photoStatusFilter" 
                    value={selectedPhotoStatusFilter} 
                    onChange={(e) => setSelectedPhotoStatusFilter(e.target.value)}
                    disabled={currentOverallLoading}
                    className="w-full py-2.5 pl-3 pr-10 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm appearance-none text-sm disabled:opacity-70"
                  >
                    <option value="">Semua Status Foto</option>
                    <option value="hasPhoto">Sudah Punya Foto</option>
                    <option value="noPhoto">Belum Punya Foto</option>
                  </select>
                </div>
              </div>
            </CardWrapper>

            <CardWrapper title="Area Unggah Foto" icon={<UploadCloud size={22} className="mr-2.5 text-sky-600"/>}>
              <motion.div 
                className={`border-2 ${isDragging ? 'border-sky-500 bg-sky-50 scale-105' : 'border-dashed border-slate-300 hover:border-sky-400'} rounded-lg p-8 text-center cursor-pointer transition-all duration-200 shadow-sm`}
                {...commonDragEvents}
                onDrop={handleDrop}
                onClick={() => document.getElementById('fileInputPhotoPage')?.click()}
                whileHover={{ borderColor: !isDragging ? '#38bdf8' : undefined, scale: isDragging ? 1.05 : 1.02 }} // sky-400 on hover
                transition={{ type: "spring", stiffness: 300, damping: 15 }}
                role="button"
                tabIndex={0}
                aria-label="Area unggah foto, klik atau seret file ke sini"
                onKeyPress={(e) => e.key === 'Enter' && document.getElementById('fileInputPhotoPage')?.click()}
                // disabled={currentOverallLoading} // This should not be on the div, but on the input. div should always be interactive for drop
              >
                <UploadCloud size={56} className={`mx-auto mb-4 transition-colors ${isDragging ? 'text-sky-600' : 'text-slate-400'}`} />
                <p className="text-xl font-semibold text-slate-700">Seret & lepas file foto di sini</p>
                <p className="text-slate-500">atau <span className="text-sky-600 font-medium">klik untuk memilih file</span></p>
                <p className="text-sm text-slate-500 mt-3">Pastikan nama file foto adalah <strong className="text-slate-700">NIS siswa</strong> (e.g., <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-xs">1001.jpg</code>)</p>
                <p className="text-xs text-slate-400 mt-1">Maks. ukuran per foto: <strong className="text-slate-600">{MAX_STUDENT_PHOTO_SIZE_MB}MB</strong>. Format: JPG, PNG. Mendukung unggah beberapa file.</p>
                <input type="file" id="fileInputPhotoPage" multiple accept="image/jpeg, image/png" onChange={handleFileChange} className="hidden" disabled={currentOverallLoading} />
              </motion.div>
            </CardWrapper>

            {uploadedFileStatuses.length > 0 && (
              <CardWrapper title="Riwayat Unggahan Sesi Ini" icon={<Loader2 size={22} className="mr-2.5 text-amber-600"/>}>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-2 custom-scrollbar">
                  <AnimatePresence>
                  {uploadedFileStatuses.map((item) => (
                    <motion.div 
                      key={item.id} 
                      variants={itemVariants} initial="hidden" animate="visible" exit="exit"
                      className="flex items-center p-3 border border-slate-200 rounded-md bg-slate-50 hover:shadow-sm transition-shadow"
                    >
                      <img src={item.previewUrl} alt={item.file.name} className="w-16 h-16 object-cover rounded-md mr-4 border border-slate-300" />
                      <div className="flex-grow">
                        <p className="font-semibold text-slate-800 truncate text-sm" title={item.file.name}>{item.file.name}</p>
                        <div className={`text-xs flex items-center mt-0.5 ${
                          item.status === 'success' ? 'text-green-600' : 
                          item.status === 'error' ? 'text-red-600' : 
                          item.status === 'uploading' ? 'text-sky-600' : 'text-amber-600' 
                        }`}>
                          {item.status === 'success' && <CheckCircle size={14} className="inline mr-1.5 flex-shrink-0" />}
                          {item.status === 'error' && <XCircle size={14} className="inline mr-1.5 flex-shrink-0" />}
                          {(item.status === 'pending' || item.status === 'uploading') && <Loader2 size={14} className="animate-spin inline mr-1.5 flex-shrink-0" />}
                          <span className="truncate" title={item.message}>{item.message}</span>
                        </div>
                         {item.status === 'error' && item.nis && !studentNisSet.has(item.nis) && (
                          <p className="text-xs text-sky-600 mt-0.5">Tips: Pastikan siswa dengan NIS <strong className="font-mono">{item.nis}</strong> sudah ada di <a href="#/admin/master/siswa" className="underline">Manajemen Siswa</a>.</p>
                        )}
                      </div>
                      <button 
                          onClick={() => removeUploadedFileStatus(item.id)}
                          className="ml-3 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors"
                          title="Hapus dari daftar ini"
                          aria-label={`Hapus ${item.file.name} dari daftar unggahan`}
                      >
                          <XCircle size={18} />
                      </button>
                    </motion.div>
                  ))}
                  </AnimatePresence>
                </div>
              </CardWrapper>
            )}
            
            {showGallery && (
              <CardWrapper title="Galeri Siswa Dengan Foto" icon={<ImageIcon size={22} className="mr-2.5 text-green-600"/>} count={studentsWithPhotoDisplay.length}>
                {currentOverallLoading && studentsWithPhotoDisplay.length === 0 && filteredStudentsByClass.length > 0 && ( 
                    <div className="text-center py-10"><Loader2 size={36} className="mx-auto animate-spin text-sky-500" /></div>
                )}
                {!currentOverallLoading && studentsWithPhotoDisplay.length === 0 && (
                  <motion.div 
                    className="text-center py-10 bg-slate-50 rounded-lg"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <ImageIcon size={48} className="mx-auto text-slate-400 mb-4" />
                    <p className="text-slate-600 text-md font-medium">Belum ada foto siswa yang sesuai dengan filter.</p>
                    <p className="text-slate-400 text-sm mt-1">Unggah foto atau ubah filter.</p>
                  </motion.div>
                )}
                {studentsWithPhotoDisplay.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                    <AnimatePresence>
                    {studentsWithPhotoDisplay.map(student => (
                        <motion.div 
                            key={student.id} 
                            variants={itemVariants} initial="hidden" animate="visible" exit="exit"
                            className="bg-white p-3 rounded-lg border border-slate-200 flex items-center space-x-3 group relative hover:shadow-md transition-shadow duration-200"
                        >
                            <img 
                              src={getResolvedStudentPhotoUrl(student)} 
                              alt={`Foto ${student.nama}`} 
                              className="w-16 h-20 object-cover rounded-md border border-slate-200 flex-shrink-0 group-hover:scale-105 transition-transform duration-300" 
                            />
                            <div className="flex-grow overflow-hidden">
                                <p className="text-sm font-semibold text-slate-800 truncate" title={student.nama}>{student.nama}</p>
                                <p className="text-xs text-slate-500">NIS: {student.nis}</p>
                                <p className="text-xs text-sky-600">{getClassNameById(student.kelasId)}</p>
                            </div>
                            <button 
                                onClick={() => {
                                    Swal.fire({
                                        title: `Hapus Foto ${student.nama}?`,
                                        text: "Foto akan dihapus dari sistem. Tindakan ini tidak dapat diurungkan.",
                                        imageUrl: getResolvedStudentPhotoUrl(student),
                                        imageHeight: 150,
                                        imageAlt: student.nama,
                                        icon: 'warning',
                                        showCancelButton: true,
                                        confirmButtonColor: '#d33',
                                        cancelButtonColor: '#3b82f6',
                                        confirmButtonText: 'Ya, hapus!',
                                        cancelButtonText: 'Batal'
                                    }).then((result) => {
                                        if (result.isConfirmed) {
                                            handleDeletePhotoConfirmed(student.nis, student.nama);
                                        }
                                    });
                                }}
                                disabled={currentOverallLoading}
                                className="absolute top-1.5 right-1.5 bg-red-600 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-1 disabled:opacity-50"
                                title="Hapus foto ini"
                                aria-label={`Hapus foto ${student.nama}`}
                            >
                                <Trash2 size={14} />
                            </button>
                        </motion.div>
                    ))}
                    </AnimatePresence>
                  </div>
                )}
              </CardWrapper>
            )}

            {showNoPhotoList && (
              <CardWrapper title="Siswa Tanpa Foto" icon={<UserX size={22} className="mr-2.5 text-amber-600"/>} count={studentsWithoutPhotoDisplay.length}>
                {currentOverallLoading && studentsWithoutPhotoDisplay.length === 0 && filteredStudentsByClass.length > 0 && ( 
                    <div className="text-center py-10"><Loader2 size={36} className="mx-auto animate-spin text-sky-500" /></div>
                )}
                {!currentOverallLoading && studentsWithoutPhotoDisplay.length === 0 && (
                  <motion.div 
                    className="text-center py-10 bg-slate-50 rounded-lg"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <UserCheckIcon size={48} className="mx-auto text-green-500 mb-4" />
                    <p className="text-slate-600 text-md font-medium">Semua siswa (sesuai filter) sudah memiliki foto!</p>
                    <p className="text-slate-400 text-sm mt-1">Kerja bagus!</p>
                  </motion.div>
                )}
                {studentsWithoutPhotoDisplay.length > 0 && (
                    <div className="max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                        <table className="min-w-full divide-y divide-slate-200">
                            <thead className="bg-slate-100 sticky top-0 z-10">
                                <tr>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">No</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">NIS</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Nama Siswa</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Kelas</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-100">
                                <AnimatePresence>
                                {studentsWithoutPhotoDisplay.map((student, index) => (
                                    <motion.tr 
                                        key={student.id} 
                                        variants={itemVariants} initial="hidden" animate="visible" exit="exit"
                                        className="hover:bg-slate-50/50 transition-colors"
                                    >
                                        <td className="px-4 py-2.5 whitespace-nowrap text-sm text-slate-500">{index + 1}</td>
                                        <td className="px-4 py-2.5 whitespace-nowrap text-sm font-medium text-slate-700">{student.nis}</td>
                                        <td className="px-4 py-2.5 whitespace-nowrap text-sm text-slate-600">{student.nama}</td>
                                        <td className="px-4 py-2.5 whitespace-nowrap text-sm text-sky-600">{getClassNameById(student.kelasId)}</td>
                                    </motion.tr>
                                ))}
                                </AnimatePresence>
                            </tbody>
                        </table>
                    </div>
                )}
              </CardWrapper>
            )}
          </motion.div>
        )}

        {activeTab === 'download' && (
          <motion.div
            key="download-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            <CardWrapper title="Unduh Foto Siswa Individual" icon={<ArrowDownToLine size={22} className="mr-2.5 text-sky-600"/>} className="max-w-2xl mx-auto">
              <p className="text-sm text-slate-600 mb-4">
                Masukkan Nomor Induk Siswa (NIS) untuk mencari dan mengunduh foto siswa yang bersangkutan.
              </p>
              <div className="space-y-4">
                <div>
                  <label htmlFor="nisForDownloadInput" className="block text-sm font-medium text-slate-700 mb-1">
                    Nomor Induk Siswa (NIS)
                  </label>
                  <input
                    type="text"
                    id="nisForDownloadInput"
                    value={nisForDownload}
                    onChange={(e) => setNisForDownload(e.target.value.replace(/\D/g, ''))} // Allow only digits
                    placeholder="Contoh: 10012345"
                    disabled={isDownloadingPhoto || currentOverallLoading}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-500 sm:text-sm transition-colors disabled:opacity-70"
                  />
                </div>
                <motion.button
                  onClick={handleDownloadIndividualPhoto}
                  disabled={isDownloadingPhoto || !nisForDownload.trim() || currentOverallLoading}
                  className="w-full flex items-center justify-center px-4 py-2.5 bg-sky-600 text-white rounded-lg shadow-md hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 transition-colors font-medium disabled:opacity-60 disabled:cursor-not-allowed"
                  whileHover={{ scale: (isDownloadingPhoto || !nisForDownload.trim() || currentOverallLoading) ? 1 : 1.03 }}
                  whileTap={{ scale: (isDownloadingPhoto || !nisForDownload.trim() || currentOverallLoading) ? 1 : 0.97 }}
                >
                  {isDownloadingPhoto ? (
                    <Loader2 size={20} className="animate-spin mr-2" />
                  ) : (
                    <SearchIcon size={20} className="mr-2" />
                  )}
                  Cari & Unduh Foto
                </motion.button>
              </div>
            </CardWrapper>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default AdminUploadPhotosPage;