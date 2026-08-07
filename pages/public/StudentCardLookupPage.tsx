import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { useNavigate, Link } from 'react-router-dom';
import { CreditCard, Search, Printer, GraduationCap, AlertTriangle, UserCog, Loader2, Download as DownloadIcon, Fingerprint, ImageDown, Camera } from 'lucide-react';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';
import { PrintStudent } from '../../types';

type ActiveTab = 'card' | 'photo';

interface StudentSuggestion {
  nis: string;
  nama: string;
}

const PublicStudentServicesPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [localIsLoading, setLocalIsLoading] = useState(false);
  const { searchStudentPublic, getStudentSuggestionsPublic, cardSettings, getResolvedStudentPhotoUrl, isLoading: contextIsLoading, isInitialLoading: contextIsInitialLoading, fetchInitialData } = useGlobal();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ActiveTab>('card');
  
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [studentNameForPreview, setStudentNameForPreview] = useState<string | null>(null);
  const [foundStudentNis, setFoundStudentNis] = useState<string | null>(null);
  const [photoSearchMessage, setPhotoSearchMessage] = useState<string | null>(null);
  
  // Autocomplete state
  const [suggestions, setSuggestions] = useState<StudentSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isFetchingSuggestions, setIsFetchingSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cardSettings && !contextIsInitialLoading && !contextIsLoading && activeTab === 'card') {
      fetchInitialData();
    }
  }, [cardSettings, contextIsInitialLoading, contextIsLoading, fetchInitialData, activeTab]);

  useEffect(() => {
    setPhotoPreviewUrl(null);
    setStudentNameForPreview(null);
    setPhotoSearchMessage(null);
    setFoundStudentNis(null);
    setShowSuggestions(false);
  }, [activeTab, query]);
  
  // --- Autocomplete Logic ---
  const debounce = <F extends (...args: any[]) => any>(func: F, delay: number) => {
      let timeoutId: ReturnType<typeof setTimeout>;
      return (...args: Parameters<F>): void => {
          clearTimeout(timeoutId);
          timeoutId = setTimeout(() => func(...args), delay);
      };
  };

  const fetchSuggestions = useCallback(async (searchQuery: string) => {
      if (searchQuery.length < 3 || /^\d+$/.test(searchQuery)) {
          setSuggestions([]);
          setShowSuggestions(false);
          return;
      }
      setIsFetchingSuggestions(true);
      const result = await getStudentSuggestionsPublic(searchQuery);
      setSuggestions(result || []);
      setShowSuggestions(true);
      setIsFetchingSuggestions(false);
      setActiveIndex(-1);
  }, [getStudentSuggestionsPublic]);

  const debouncedFetchSuggestions = useCallback(debounce(fetchSuggestions, 300), [fetchSuggestions]);

  useEffect(() => {
      debouncedFetchSuggestions(query);
  }, [query, debouncedFetchSuggestions]);

  useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
          if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
              setShowSuggestions(false);
          }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
          document.removeEventListener("mousedown", handleClickOutside);
      };
  }, []);

  const handleSelectSuggestion = (student: StudentSuggestion) => {
      setQuery(student.nis);
      setSuggestions([]);
      setShowSuggestions(false);
      performSearch(student.nis);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (showSuggestions && suggestions.length > 0) {
          if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex(prev => (prev + 1) % suggestions.length);
          } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex(prev => (prev - 1 + suggestions.length) % suggestions.length);
          } else if (e.key === 'Enter') {
              e.preventDefault();
              if (activeIndex > -1) {
                  handleSelectSuggestion(suggestions[activeIndex]);
              } else {
                  handleSubmit(e as any);
              }
          } else if (e.key === 'Escape') {
              setShowSuggestions(false);
          }
      }
  };
  // --- End Autocomplete Logic ---


  const handleActualPhotoDownload = async (photoUrl: string, studentName: string, studentNis: string) => {
    setLocalIsLoading(true);
    try {
      const response = await fetch(photoUrl);
      if (!response.ok) throw new Error(`Gagal mengambil foto: ${response.statusText}`);
      const blob = await response.blob();
      
      const tempLink = document.createElement('a');
      tempLink.href = URL.createObjectURL(blob);
      
      let extension = 'jpg'; 
      if (photoUrl.startsWith('data:image/')) {
        const mimeMatch = photoUrl.match(/^data:image\/([a-zA-Z+.-]+);/);
        if (mimeMatch && mimeMatch[1]) extension = mimeMatch[1].split('+')[0];
      } else {
        const urlParts = photoUrl.split('.').pop();
        if (urlParts) {
            const queryParamIndex = urlParts.indexOf('?');
            extension = queryParamIndex !== -1 ? urlParts.substring(0, queryParamIndex) : urlParts;
        }
      }
      extension = ['jpeg', 'jpg', 'png', 'gif', 'webp'].includes(extension.toLowerCase()) ? extension.toLowerCase() : 'jpg';

      tempLink.download = `${studentNis}_${studentName.replace(/\s+/g, '_')}.${extension}`;
      
      document.body.appendChild(tempLink);
      tempLink.click();
      document.body.removeChild(tempLink);
      URL.revokeObjectURL(tempLink.href);

      Swal.fire({icon: 'success', title: 'Sukses', text: `Foto untuk ${studentName} (${studentNis}) berhasil diunduh.`, timer: 2000, showConfirmButton: false});
    } catch (error: any) {
      console.error("Error downloading photo:", error);
      Swal.fire('Error', `Gagal mengunduh foto: ${error.message}`, 'error');
    }
    setLocalIsLoading(false);
  };

  const performSearch = async (searchQuery: string) => {
    const currentQuery = searchQuery.trim();
    if (!currentQuery) {
      Swal.fire('Input Kosong', 'Harap masukkan NIS atau Nama Siswa Anda.', 'error');
      return;
    }

    setLocalIsLoading(true);
    setPhotoPreviewUrl(null);
    setStudentNameForPreview(null);
    setPhotoSearchMessage(null);
    setFoundStudentNis(null);

    const student = await searchStudentPublic(currentQuery);

    if (student) {
      setFoundStudentNis(student.nis);
      if (activeTab === 'card') {
        if (!cardSettings) {
          Swal.fire({
            icon: 'info',
            title: 'Pengaturan Kartu Belum Siap',
            html: 'Pengaturan kartu sedang dimuat atau belum tersedia. Silakan coba lagi sesaat.',
            confirmButtonText: 'OK',
          });
          setLocalIsLoading(false);
          return;
        }
        if (!cardSettings.frontImageUrl && !cardSettings.backImageUrl && (!cardSettings.fields || cardSettings.fields.length === 0)) {
          Swal.fire({
            icon: 'info',
            title: 'Desain Kartu Belum Siap',
            html: 'Saat ini desain kartu belum sepenuhnya diatur oleh Admin.<br/>Anda masih bisa melihat pratinjau, namun mungkin terlihat kosong.',
            confirmButtonText: 'OK, Lanjutkan',
          }).then(() => {
            navigate('/print-preview', { state: { studentsToPrint: [student], cardSettings, source: 'public' } });
          });
        } else {
          navigate('/print-preview', { state: { studentsToPrint: [student], cardSettings, source: 'public' } });
        }
      } else if (activeTab === 'photo') {
        const photoUrl = getResolvedStudentPhotoUrl(student);
        setStudentNameForPreview(student.nama);
        if (photoUrl) {
          setPhotoPreviewUrl(photoUrl);
          setPhotoSearchMessage(null);
        } else {
          setPhotoPreviewUrl(null);
          setPhotoSearchMessage(`Siswa ${student.nama} (${student.nis}) tidak memiliki foto terunggah.`);
        }
      }
    } else {
      setStudentNameForPreview(null);
      setPhotoPreviewUrl(null);
      if (activeTab === 'photo' && !Swal.isVisible()) {
        setPhotoSearchMessage(`Siswa dengan kriteria "${currentQuery}" tidak ditemukan.`);
      }
    }
    setLocalIsLoading(false);
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    performSearch(query);
  };
  
  const pageVariants = {
    initial: { opacity: 0, scale: 0.9 },
    in: { opacity: 1, scale: 1, transition: { duration: 0.4, type: "spring" as const, stiffness:100 } },
    out: { opacity: 0, scale: 0.9, transition: { duration: 0.2 } },
  };

  const currentLoadingState = localIsLoading || contextIsLoading || (contextIsInitialLoading && (activeTab === 'card' && !cardSettings));

  if (contextIsInitialLoading && (activeTab === 'card' && !cardSettings)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-sky-500 to-cyan-600 p-4">
        <Loader2 className="h-16 w-16 animate-spin text-white mb-4" />
        <p className="text-white text-xl">Memuat pengaturan...</p>
      </div>
    );
  }
  
  const pageTitle = activeTab === 'card' ? "Cetak Kartu Siswa" : "Unduh Foto Siswa";
  const inputIcon = activeTab === 'card' ? <CreditCard className="h-6 w-6 text-slate-400" /> : <Fingerprint className="h-6 w-6 text-slate-400" />;
  const buttonText = activeTab === 'card' ? "Tampilkan & Cetak Kartu" : "Cari Foto";
  const buttonIcon = <Search size={22} className="mr-2.5"/>;
  const gradientClass = activeTab === 'card' ? "from-sky-500 to-cyan-600" : "from-teal-500 to-green-600";
  const selectionClass = activeTab === 'card' ? "selection:bg-cyan-200 selection:text-cyan-900" : "selection:bg-green-200 selection:text-green-900";
  const buttonColorClass = activeTab === 'card' ? "bg-sky-600 hover:bg-sky-700 focus:ring-sky-500" : "bg-teal-600 hover:bg-teal-700 focus:ring-teal-500";
  const focusRingClass = activeTab === 'card' ? "focus:ring-sky-400 focus:border-sky-500" : "focus:ring-teal-400 focus:border-teal-500";
  const mainIcon = activeTab === 'card' ? <GraduationCap size={64} className="mx-auto text-sky-600 mb-5" /> : <Camera size={64} className="mx-auto text-teal-600 mb-5" />;
  const footerTextColor = activeTab === 'card' ? "text-sky-100" : "text-teal-100";


  return (
    <motion.div 
      initial="initial" animate="in" exit="out" variants={pageVariants}
      className={`min-h-screen flex flex-col items-center justify-center bg-gradient-to-br ${gradientClass} p-4 ${selectionClass}`}
    >
      <motion.div 
        className="bg-white p-8 sm:p-10 md:p-12 rounded-xl shadow-2xl w-full max-w-lg text-center"
        key={activeTab} 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1, duration: 0.4, ease: "easeOut" }}
      >
        <div className="mb-6 flex justify-center space-x-2">
            <button
                onClick={() => { setActiveTab('card'); setQuery(''); }}
                className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ease-in-out
                            ${activeTab === 'card' ? 'bg-sky-600 text-white shadow-md' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                disabled={currentLoadingState}
            >
                Cetak Kartu
            </button>
            <button
                onClick={() => { setActiveTab('photo'); setQuery(''); }}
                className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ease-in-out
                            ${activeTab === 'photo' ? 'bg-teal-600 text-white shadow-md' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                disabled={currentLoadingState}
            >
                Unduh Foto
            </button>
        </div>

        {mainIcon}
        <h1 className="text-3xl md:text-4xl font-bold text-slate-800 mb-2">{pageTitle}</h1>
        <p className="text-slate-600 mb-1 text-lg">MA NU 01 Banyuputih</p>
        <p className="text-sm text-slate-500 mb-10">Kabupaten Batang</p>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="queryInputPublic" className="sr-only">
              Masukkan NIS atau Nama Anda
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                {inputIcon}
              </div>
              <input
                id="queryInputPublic"
                type="text"
                inputMode="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                autoComplete="off"
                required
                disabled={currentLoadingState}
                className={`w-full pl-14 pr-4 py-3.5 border border-slate-300 rounded-lg shadow-sm focus:ring-2 ${focusRingClass} transition-all duration-150 text-lg placeholder-slate-400`}
                placeholder="Masukkan NIS atau Nama Anda"
              />
              <AnimatePresence>
                {showSuggestions && (
                  <motion.div
                    ref={suggestionsRef}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="absolute z-10 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto text-left"
                  >
                    {isFetchingSuggestions ? (
                      <div className="p-3 text-center text-slate-500 flex items-center justify-center">
                        <Loader2 size={16} className="animate-spin mr-2" /> Mencari...
                      </div>
                    ) : suggestions.length > 0 ? (
                      <ul>
                        {suggestions.map((s, index) => (
                          <li
                            key={s.nis}
                            onClick={() => handleSelectSuggestion(s)}
                            onMouseOver={() => setActiveIndex(index)}
                            className={`px-4 py-2.5 cursor-pointer hover:bg-sky-100 ${index === activeIndex ? 'bg-sky-100' : ''}`}
                          >
                            <span className="font-medium text-slate-800">{s.nama}</span> - <span className="text-slate-500">{s.nis}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="p-3 text-center text-slate-500">
                        Tidak ada siswa yang cocok.
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <motion.button
            type="submit"
            disabled={currentLoadingState}
            whileHover={{ scale: !currentLoadingState ? 1.03 : 1, y: !currentLoadingState ? -2 : 0 }}
            whileTap={{ scale: !currentLoadingState ? 0.98 : 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 15 }}
            className={`w-full text-white font-semibold py-3.5 px-4 rounded-lg shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-150 ease-in-out disabled:opacity-70 disabled:cursor-wait flex items-center justify-center text-lg ${buttonColorClass}`}
          >
            {currentLoadingState && !photoPreviewUrl ? (
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : buttonIcon }
            {buttonText}
          </motion.button>
        </form>

        {activeTab === 'photo' && (photoPreviewUrl || photoSearchMessage) && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.3 }}
            className="mt-8 pt-6 border-t border-slate-200"
          >
            {photoPreviewUrl && studentNameForPreview && foundStudentNis && (
              <div className="space-y-4">
                <p className="text-md font-medium text-slate-700">Foto untuk: <span className="font-semibold">{studentNameForPreview}</span> (NIS: {foundStudentNis})</p>
                <img 
                    src={photoPreviewUrl} 
                    alt={`Foto ${studentNameForPreview}`} 
                    className="mx-auto rounded-lg shadow-md max-w-xs max-h-60 border border-slate-300" 
                />
                <motion.button
                  onClick={() => handleActualPhotoDownload(photoPreviewUrl, studentNameForPreview, foundStudentNis)}
                  disabled={currentLoadingState}
                  whileHover={{ scale: !currentLoadingState ? 1.03 : 1, y: !currentLoadingState ? -2 : 0 }}
                  whileTap={{ scale: !currentLoadingState ? 0.98 : 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className={`w-full mt-4 text-white font-semibold py-3 px-4 rounded-lg shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-150 ease-in-out disabled:opacity-70 disabled:cursor-wait flex items-center justify-center text-md bg-green-600 hover:bg-green-700 focus:ring-green-500`}
                >
                  {currentLoadingState ? (
                     <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : <DownloadIcon size={20} className="mr-2.5"/> }
                  Unduh Foto Sekarang
                </motion.button>
              </div>
            )}
            {photoSearchMessage && !photoPreviewUrl && (
              <p className={`text-sm ${photoSearchMessage.includes("tidak ditemukan") ? 'text-red-600' : 'text-slate-600'}`}>{photoSearchMessage}</p>
            )}
          </motion.div>
        )}


        <p className="text-xs text-slate-500 mt-8 leading-relaxed">
          {activeTab === 'card' 
            ? "Pastikan NIS atau Nama yang Anda masukkan sudah benar. Jika mengalami kendala, silakan hubungi bagian Tata Usaha (TU) sekolah untuk bantuan lebih lanjut."
            : "Pastikan NIS atau Nama yang Anda masukkan sudah benar. Jika foto tidak ditemukan atau mengalami kendala lain, silakan hubungi bagian Tata Usaha (TU) sekolah."
          }
        </p>
      </motion.div>
      <footer className={`mt-10 text-center ${footerTextColor} text-opacity-80 text-sm space-y-2`}>
        <p>&copy; {new Date().getFullYear()} MA NU 01 Banyuputih. Hak Cipta Dilindungi.</p>
        <Link to="/login" className={`inline-flex items-center ${footerTextColor} text-opacity-70 hover:text-white hover:underline transition-opacity`}>
            <UserCog size={14} className="mr-1.5" />
            Admin Login
        </Link>
      </footer>
    </motion.div>
  );
};

export default PublicStudentServicesPage;