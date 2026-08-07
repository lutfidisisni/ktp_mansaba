
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { GoogleGenAI } from '@google/genai';
import { Sparkles, User, Search, RefreshCw, Save, Image as ImageIcon, Loader2, Info, CheckCircle, XCircle } from 'lucide-react';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';
import { Student } from '../../types';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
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
      type: "spring",
      stiffness: 120,
      damping: 14,
    }
  }
};

const AdminAiPhotoGeneratorPage: React.FC = () => {
  const { students, getClassNameById, uploadStudentPhoto, isLoading: contextIsLoading } = useGlobal();
  
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [prompt, setPrompt] = useState('Indonesian high school student, male, short black hair, wearing batik uniform, professional lighting, neutral background, passport photo style');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '3:4' | '4:3' | '9:16' | '16:9'>('3:4');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [generatedBase64, setGeneratedBase64] = useState<string | null>(null);
  
  // Search state
  const [searchTerm, setSearchTerm] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  const filteredStudents = useMemo(() => {
    if (searchTerm.length < 2) return [];
    return students
      .filter(s => !s.fotoUrl) // Prioritize students without photos
      .filter(s => 
        s.nama.toLowerCase().includes(searchTerm.toLowerCase()) || 
        s.nis.includes(searchTerm)
      )
      .slice(0, 10);
  }, [students, searchTerm]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleGenerate = async () => {
    if (!selectedStudent) {
      Swal.fire('Perhatian', 'Harap pilih siswa terlebih dahulu.', 'warning');
      return;
    }
    if (!prompt.trim()) {
      Swal.fire('Perhatian', 'Harap masukkan deskripsi (prompt).', 'warning');
      return;
    }

    setIsGenerating(true);
    setGeneratedImageUrl(null);
    setGeneratedBase64(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: prompt }]
        },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio,
          }
        }
      });

      let foundImage = false;
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            const base64 = part.inlineData.data;
            const mimeType = part.inlineData.mimeType || 'image/png';
            setGeneratedBase64(`data:${mimeType};base64,${base64}`);
            setGeneratedImageUrl(`data:${mimeType};base64,${base64}`);
            foundImage = true;
            break;
          }
        }
      }

      if (!foundImage) {
        throw new Error("Gagal mengekstrak gambar dari respon AI.");
      }

    } catch (error: any) {
      console.error("AI Generation Error:", error);
      Swal.fire('Gagal Menghasilkan Foto', error.message || 'Terjadi kesalahan saat memproses permintaan AI.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!selectedStudent || !generatedBase64) return;

    setIsSaving(true);
    try {
      const result = await uploadStudentPhoto(selectedStudent.nis, generatedBase64);
      if (result) {
        Swal.fire({
          icon: 'success',
          title: 'Foto Tersimpan!',
          text: `Foto AI berhasil disimpan untuk ${selectedStudent.nama}.`,
          timer: 2000,
          showConfirmButton: false
        });
        setGeneratedImageUrl(null);
        setGeneratedBase64(null);
        setSelectedStudent(null);
        setSearchTerm('');
      }
    } catch (error) {
      Swal.fire('Gagal Menyimpan', 'Terjadi kesalahan saat menyimpan foto ke server.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    setSearchTerm(`${student.nama} (${student.nis})`);
    setShowSuggestions(false);
    
    // Auto update prompt based on gender if default prompt is still there or empty
    const jk = student.jenisKelamin === 'Perempuan' ? 'female' : 'male';
    const newPrompt = `Indonesian student, ${jk}, short black hair, wearing batik school uniform, clean background, passport photo style, high quality, realistic`;
    setPrompt(newPrompt);
  };

  return (
    <motion.div 
      className="container mx-auto space-y-8 pb-10"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="pb-4 border-b border-slate-200">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center">
          <Sparkles size={32} className="mr-3 text-amber-500" /> Generator Foto AI
        </h1>
        <p className="text-slate-600 mt-1">Buat foto identitas siswa secara otomatis menggunakan teknologi AI Gemini.</p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Input Side */}
        <motion.div variants={itemVariants} className="bg-white p-6 rounded-xl shadow-lg space-y-6">
          <div className="relative" ref={suggestionsRef}>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Pilih Siswa (Belum Ada Foto)</label>
            <div className="relative">
              <input 
                type="text" 
                placeholder="Cari Nama atau NIS..." 
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setShowSuggestions(true); }}
                onFocus={() => setShowSuggestions(true)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm transition-all"
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
            </div>
            <AnimatePresence>
              {showSuggestions && filteredStudents.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-60 overflow-y-auto"
                >
                  {filteredStudents.map(s => (
                    <div 
                      key={s.id} 
                      onClick={() => handleSelectStudent(s)}
                      className="p-3 hover:bg-sky-50 cursor-pointer border-b border-slate-100 last:border-0"
                    >
                      <p className="font-medium text-slate-800">{s.nama}</p>
                      <p className="text-xs text-slate-500">NIS: {s.nis} | {getClassNameById(s.kelasId)}</p>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Deskripsi Penampilan (Prompt AI)</label>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm transition-all min-h-[120px] text-sm"
              placeholder="Jelaskan penampilan siswa (rambut, pakaian, latar belakang)..."
            />
            <p className="text-xs text-slate-500 mt-2 flex items-center">
              <Info size={14} className="mr-1" /> Prompt dalam Bahasa Inggris memberikan hasil yang lebih akurat.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Aspek Rasio</label>
              <select 
                value={aspectRatio} 
                onChange={(e) => setAspectRatio(e.target.value as any)}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-500 shadow-sm appearance-none bg-white"
              >
                <option value="1:1">1:1 (Kotak)</option>
                <option value="3:4">3:4 (Portrait Identitas)</option>
                <option value="4:3">4:3 (Landscape)</option>
                <option value="9:16">9:16 (Vertikal)</option>
                <option value="16:9">16:9 (Horizontal)</option>
              </select>
            </div>
            <div className="flex items-end">
              <motion.button
                onClick={handleGenerate}
                disabled={isGenerating || !selectedStudent}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold py-2.5 rounded-lg shadow-md hover:from-amber-600 hover:to-orange-700 transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? <RefreshCw className="mr-2 animate-spin" /> : <Sparkles className="mr-2" />}
                {isGenerating ? 'Sedang Memproses...' : 'Hasilkan Foto'}
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Preview Side */}
        <motion.div variants={itemVariants} className="flex flex-col">
          <div className="bg-slate-100 rounded-xl border-2 border-dashed border-slate-300 flex-grow flex flex-col items-center justify-center p-6 min-h-[400px] relative overflow-hidden">
            <AnimatePresence mode="wait">
              {isGenerating ? (
                <motion.div 
                  key="loading"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="text-center"
                >
                  <Loader2 size={64} className="mx-auto text-sky-500 animate-spin mb-4" />
                  <p className="text-slate-600 font-medium">AI sedang melukis foto siswa...</p>
                  <p className="text-xs text-slate-400 mt-2">Ini mungkin memerlukan waktu 5-10 detik.</p>
                </motion.div>
              ) : generatedImageUrl ? (
                <motion.div 
                  key="preview"
                  initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6 w-full flex flex-col items-center"
                >
                  <div className="relative group">
                    <img 
                      src={generatedImageUrl} 
                      alt="AI Generated" 
                      className="max-w-full rounded-lg shadow-2xl border-4 border-white object-contain"
                      style={{ maxHeight: '450px' }}
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
                      <p className="text-white text-sm font-medium">Pratinjau Foto AI</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-4 w-full max-w-sm">
                    <motion.button
                      onClick={() => setGeneratedImageUrl(null)}
                      className="flex-1 px-4 py-2.5 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors font-medium"
                      whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    >
                      Batal
                    </motion.button>
                    <motion.button
                      onClick={handleSave}
                      disabled={isSaving}
                      className="flex-3 flex-grow px-6 py-2.5 bg-sky-600 text-white rounded-lg shadow-lg hover:bg-sky-700 transition-colors font-bold flex items-center justify-center disabled:opacity-60"
                      whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    >
                      {isSaving ? <Loader2 size={20} className="mr-2 animate-spin" /> : <Save size={20} className="mr-2" />}
                      Simpan ke Data Siswa
                    </motion.button>
                  </div>
                </motion.div>
              ) : (
                <motion.div 
                  key="placeholder"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="text-center text-slate-400"
                >
                  <ImageIcon size={80} className="mx-auto mb-4 opacity-20" />
                  <p className="text-lg font-medium">Belum ada foto dihasilkan</p>
                  <p className="text-sm">Pilih siswa dan klik 'Hasilkan Foto' di sisi kiri.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          {selectedStudent && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 p-4 bg-sky-50 border border-sky-100 rounded-lg flex items-center"
            >
              <div className="p-2 bg-sky-100 rounded-full mr-3">
                <User size={20} className="text-sky-600" />
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Target Siswa</p>
                <p className="text-sm font-semibold text-slate-800">{selectedStudent.nama} <span className="text-slate-400">({selectedStudent.nis})</span></p>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>

      <motion.div variants={itemVariants} className="bg-amber-50 border border-amber-200 p-5 rounded-xl">
        <h3 className="text-amber-800 font-bold mb-2 flex items-center">
          <Info size={18} className="mr-2" /> Tips Penggunaan Prompt:
        </h3>
        <ul className="text-sm text-amber-700 space-y-2 list-disc pl-5">
          <li><strong>Gunakan Kata Kunci Spesifik:</strong> Sebutkan etnis, warna rambut, dan jenis pakaian (misal: "Indonesian youth", "Batik uniform").</li>
          <li><strong>Gaya Foto:</strong> Tambahkan kata kunci "passport photo", "id photo", "professional studio lighting" untuk hasil formal.</li>
          <li><strong>Latar Belakang:</strong> Sebutkan "neutral grey background" atau "solid blue background" jika diperlukan warna tertentu.</li>
          <li><strong>Resolusi:</strong> Foto yang dihasilkan AI ini dioptimalkan untuk keperluan identitas digital dan cetak kartu.</li>
        </ul>
      </motion.div>
    </motion.div>
  );
};

export default AdminAiPhotoGeneratorPage;
