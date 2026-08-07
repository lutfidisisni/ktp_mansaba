import React, { useState, useRef } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { 
  Database, 
  Download, 
  Upload, 
  FileJson, 
  AlertTriangle, 
  CheckCircle, 
  RefreshCw, 
  Users, 
  BookOpen, 
  Sliders, 
  ShieldCheck,
  Info
} from 'lucide-react';
import Swal from 'sweetalert2';
import { motion } from 'framer-motion';

const BackupRestorePage: React.FC = () => {
  const { 
    students, 
    classes, 
    cardSettings, 
    exportBackupJSON, 
    restoreBackupJSON 
  } = useGlobal();

  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedPreview, setParsedPreview] = useState<any | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<'replace' | 'merge'>('replace');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle Export / Unduh Backup
  const handleExport = async () => {
    setIsExporting(true);
    try {
      const data = await exportBackupJSON();
      if (!data) {
        throw new Error('Gagal mengambil data backup dari server.');
      }

      // Buat file Blob dan trigger download langsung di browser
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const timeStr = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_kts_mansaba_${dateStr}_${timeStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      Swal.fire({
        title: 'Backup Berhasil!',
        text: `File backup JSON berhasil diunduh (${data.summary?.totalStudents || students.length} siswa, ${data.summary?.totalClasses || classes.length} kelas).`,
        icon: 'success',
        confirmButtonColor: '#0284c7'
      });
    } catch (error: any) {
      Swal.fire({
        title: 'Gagal Mengunduh',
        text: error.message || 'Terjadi kesalahan saat mengekspor data.',
        icon: 'error',
        confirmButtonColor: '#0284c7'
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Handle File Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    setParsedPreview(null);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!file.name.endsWith('.json')) {
      setParseError('Harap pilih file dengan format .json');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        const sourceData = parsed.data || parsed;
        const totalStudents = Array.isArray(sourceData.students) ? sourceData.students.length : 0;
        const totalClasses = Array.isArray(sourceData.classes) ? sourceData.classes.length : 0;
        const hasCardSettings = !!sourceData.cardSettings;
        const exportDate = parsed.exportDate || parsed.createdAt || 'Tidak diketahui';

        if (totalStudents === 0 && totalClasses === 0) {
          setParseError('File JSON tidak memuat data siswa atau kelas yang valid.');
          setParsedPreview(null);
          return;
        }

        setParsedPreview({
          exportDate,
          totalStudents,
          totalClasses,
          hasCardSettings,
          raw: parsed
        });
      } catch (err: any) {
        setParseError('Format file JSON rusak atau tidak dapat dibaca: ' + err.message);
        setParsedPreview(null);
      }
    };
    reader.readAsText(file);
  };

  // Handle Restore
  const handleRestore = async () => {
    if (!parsedPreview || !parsedPreview.raw) {
      Swal.fire('Peringatan', 'Silakan pilih file backup JSON yang valid terlebih dahulu.', 'warning');
      return;
    }

    const confirmText = restoreMode === 'replace'
      ? `Tindakan ini akan <b>MENGGANTIKAN</b> seluruh data saat ini (${students.length} siswa, ${classes.length} kelas) dengan data dari file backup (${parsedPreview.totalStudents} siswa, ${parsedPreview.totalClasses} kelas).`
      : `Tindakan ini akan <b>MENGGABUNGKAN</b> data backup ke database saat ini. Data dengan NIS yang sama akan diperbarui.`;

    const result = await Swal.fire({
      title: 'Konfirmasi Restore Database',
      html: `
        <div class="text-left text-sm space-y-2">
          <p>${confirmText}</p>
          <div class="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-800 text-xs">
            <strong>Perhatian:</strong> Pastikan Anda telah mengunduh backup terkini sebelum melakukan restore jika sewaktu-waktu ingin mengembalikan data sebelumnya.
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Lanjutkan Restore',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b'
    });

    if (!result.isConfirmed) return;

    setIsRestoring(true);
    try {
      const response = await restoreBackupJSON(parsedPreview.raw, restoreMode);
      if (response && response.status === 'success') {
        Swal.fire({
          title: 'Restore Selesai!',
          html: `
            <div class="text-left text-sm">
              <p class="mb-2 text-emerald-700 font-semibold">Data berhasil dipulihkan ke database!</p>
              <ul class="list-disc pl-5 space-y-1 text-slate-600">
                <li>Kelas dipulihkan: <b>${response.stats?.classes ?? parsedPreview.totalClasses}</b></li>
                <li>Siswa dipulihkan: <b>${response.stats?.students ?? parsedPreview.totalStudents}</b></li>
                <li>Pengaturan Kartu: <b>${response.stats?.cardSettings ? 'Tersinkronisasi' : 'OK'}</b></li>
              </ul>
            </div>
          `,
          icon: 'success',
          confirmButtonColor: '#0284c7'
        });

        // Reset form
        setSelectedFile(null);
        setParsedPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        throw new Error(response?.message || 'Gagal memulihkan database.');
      }
    } catch (error: any) {
      Swal.fire({
        title: 'Restore Gagal',
        text: error.message || 'Terjadi kesalahan saat memulihkan data.',
        icon: 'error',
        confirmButtonColor: '#0284c7'
      });
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="p-2.5 bg-sky-100 text-sky-700 rounded-lg">
                <Database size={24} />
              </div>
              <h1 className="text-2xl font-bold text-slate-800">Backup & Restore Database</h1>
            </div>
            <p className="text-slate-500 text-sm">
              Kelola pencadangan data siswa, kelas, dan pengaturan kartu dalam format JSON untuk keamanan data atau migrasi server.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
              <ShieldCheck size={16} /> JSON Portabel & Aman
            </span>
          </div>
        </div>
      </div>

      {/* Ringkasan Data Saat Ini */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center gap-4">
          <div className="p-3 bg-blue-100 text-blue-700 rounded-lg">
            <Users size={24} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">Data Siswa Aktif</p>
            <p className="text-2xl font-bold text-slate-800">{students.length} <span className="text-sm font-normal text-slate-500">Siswa</span></p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-700 rounded-lg">
            <BookOpen size={24} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">Daftar Kelas</p>
            <p className="text-2xl font-bold text-slate-800">{classes.length} <span className="text-sm font-normal text-slate-500">Kelas</span></p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center gap-4">
          <div className="p-3 bg-purple-100 text-purple-700 rounded-lg">
            <Sliders size={24} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">Pengaturan Kartu</p>
            <p className="text-2xl font-bold text-slate-800">
              {cardSettings ? 'Tersimpan' : 'Default'} <span className="text-sm font-normal text-slate-500">Template</span>
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Kolom 1: Export / Cadangkan */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
              <Download className="text-sky-600" size={20} />
              <h2 className="text-lg font-bold text-slate-800">1. Unduh File Backup (Export)</h2>
            </div>

            <p className="text-slate-600 text-sm mb-4">
              Ekspor seluruh data aplikasi ke dalam satu file berkas <code>.json</code>. File ini memuat data:
            </p>

            <div className="bg-slate-50 rounded-lg p-4 mb-6 border border-slate-100 space-y-2.5 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-emerald-600" /> Data Siswa ({students.length} baris)
                </span>
                <span className="text-slate-400">NIS, Nama, Foto, Alamat</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-emerald-600" /> Data Kelas ({classes.length} kelas)
                </span>
                <span className="text-slate-400">Nama Kelas & ID</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-emerald-600" /> Desain Kartu & Koordinat
                </span>
                <span className="text-slate-400">Layout Depan/Belakang</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-emerald-600" /> Data Admin & Hash Password
                </span>
                <span className="text-slate-400">Akun Pengguna</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleExport}
            disabled={isExporting}
            className="w-full flex items-center justify-center gap-2 px-5 py-3.5 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white rounded-lg font-medium shadow-sm transition duration-150"
          >
            {isExporting ? (
              <>
                <RefreshCw size={18} className="animate-spin" />
                Mengekspor Data...
              </>
            ) : (
              <>
                <Download size={18} />
                Unduh File Backup JSON (.json)
              </>
            )}
          </button>
        </div>

        {/* Kolom 2: Restore / Pulihkan */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
              <Upload className="text-emerald-600" size={20} />
              <h2 className="text-lg font-bold text-slate-800">2. Pulihkan Data (Restore)</h2>
            </div>

            <p className="text-slate-600 text-sm mb-4">
              Pilih file cadangan <code>.json</code> yang telah diunduh sebelumnya untuk mengembalikan data:
            </p>

            {/* File Input Box */}
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition ${
                selectedFile 
                  ? 'border-emerald-400 bg-emerald-50/50' 
                  : 'border-slate-300 hover:border-sky-400 bg-slate-50/50'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept=".json" 
                className="hidden" 
              />
              <FileJson className={`mx-auto mb-2 ${selectedFile ? 'text-emerald-600' : 'text-slate-400'}`} size={36} />
              {selectedFile ? (
                <div>
                  <p className="text-sm font-semibold text-emerald-800">{selectedFile.name}</p>
                  <p className="text-xs text-slate-500">{(selectedFile.size / 1024).toFixed(1)} KB - Klik untuk ganti file</p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-slate-700">Klik atau seret file JSON ke sini</p>
                  <p className="text-xs text-slate-400 mt-1">Hanya menerima file .json hasil export</p>
                </div>
              )}
            </div>

            {/* Error Message */}
            {parseError && (
              <div className="mt-3 p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs flex items-center gap-2">
                <AlertTriangle size={16} className="shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {/* Preview Metadata */}
            {parsedPreview && (
              <motion.div 
                initial={{ opacity: 0, y: 5 }} 
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 bg-sky-50 border border-sky-100 rounded-xl space-y-2 text-xs"
              >
                <div className="flex items-center gap-1.5 font-semibold text-sky-900 mb-1">
                  <Info size={15} /> Informasi File Backup
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-700">
                  <div>Tanggal Backup: <span className="font-semibold text-slate-900">{parsedPreview.exportDate ? new Date(parsedPreview.exportDate).toLocaleString('id-ID') : '-'}</span></div>
                  <div>Siswa: <span className="font-semibold text-sky-700">{parsedPreview.totalStudents} orang</span></div>
                  <div>Kelas: <span className="font-semibold text-sky-700">{parsedPreview.totalClasses} kelas</span></div>
                  <div>Desain Kartu: <span className="font-semibold text-emerald-700">{parsedPreview.hasCardSettings ? 'Termasuk' : 'Tidak'}</span></div>
                </div>

                {/* Mode Selection */}
                <div className="pt-3 border-t border-sky-200/60 mt-2">
                  <label className="block font-medium text-slate-800 mb-1.5">Metode Restore:</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input 
                        type="radio" 
                        name="restoreMode" 
                        value="replace" 
                        checked={restoreMode === 'replace'} 
                        onChange={() => setRestoreMode('replace')}
                        className="text-sky-600 focus:ring-sky-500" 
                      />
                      <span>Timpa Semua Data (Clean)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input 
                        type="radio" 
                        name="restoreMode" 
                        value="merge" 
                        checked={restoreMode === 'merge'} 
                        onChange={() => setRestoreMode('merge')}
                        className="text-sky-600 focus:ring-sky-500" 
                      />
                      <span>Gabungkan / Update</span>
                    </label>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          <button
            onClick={handleRestore}
            disabled={!parsedPreview || isRestoring}
            className={`w-full mt-6 flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg font-medium shadow-sm transition duration-150 ${
              parsedPreview && !isRestoring
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isRestoring ? (
              <>
                <RefreshCw size={18} className="animate-spin" />
                Memulihkan Database...
              </>
            ) : (
              <>
                <Upload size={18} />
                Mulai Proses Restore Data
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BackupRestorePage;
