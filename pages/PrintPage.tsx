
import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CardSettings as CardSettingsType, PrintStudent, Student, CardField } from '../types'; // Renamed CardSettings to CardSettingsType
import CardPreviewRenderer from '../components/CardPreviewRenderer';
import { Printer, ArrowLeft, AlertTriangle, Download, Loader2 } from 'lucide-react';
import { 
    CARD_PHYSICAL_WIDTH_CM, 
    CARD_PHYSICAL_HEIGHT_CM, 
    CARD_PREVIEW_WIDTH_PX,
    CARD_PREVIEW_HEIGHT_PX,
    HORIZONTAL_GAP_BETWEEN_CARD_FACES_MM,
    VERTICAL_GAP_BETWEEN_CARD_SETS_MM
} from '../constants';
import jsPDF from 'jspdf';
import Swal from 'sweetalert2';
import { useGlobal } from '../contexts/GlobalContext';


const defaultPrintPageCardSettings: CardSettingsType = {
  frontImageUrl: '',
  backImageUrl: '',
  labelConfig: {
    startX: 80, startY: 70, verticalSpacing: 12,
    style: { fontFamily: 'Arial', fontSize: 10, color: '#000000', fontWeight: 'normal' }
  },
  dataConfig: {
    startX: 150,
    style: { fontFamily: 'Arial', fontSize: 10, color: '#000000', fontWeight: 'normal' }
  },
  colonConfig: { globalX: 140 },
  fields: [],
};

const mapToPdfFont = (fontFamily: string): 'helvetica' | 'times' | 'courier' => {
  const lowerFontFamily = fontFamily.toLowerCase();
  if (['arial', 'verdana', 'inter', 'tahoma', 'helvetica', 'sans-serif'].some(f => lowerFontFamily.includes(f))) {
    return 'helvetica';
  }
  if (['times new roman', 'georgia', 'serif'].some(f => lowerFontFamily.includes(f))) {
    return 'times';
  }
  if (['courier new', 'courier', 'monospace'].some(f => lowerFontFamily.includes(f))) {
    return 'courier';
  }
  return 'helvetica'; 
};

const PrintPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { 
    getClassNameById: globalGetClassNameById, 
    getResolvedStudentPhotoUrl,
    cardSettings: contextCardSettings, // Get settings from context
    isLoading: contextIsLoading,
    isInitialLoading: contextIsInitialLoading,
    fetchInitialData,
    getToken, // Import getToken
  } = useGlobal();
  
  const { studentsToPrint = [], source = 'public' } = 
    (location.state as { studentsToPrint: PrintStudent[], cardSettings?: CardSettingsType, source: 'admin' | 'public' }) || 
    { studentsToPrint: [], source: 'public' };

  // Use cardSettings from context, or location state as fallback, then default
  const cardSettingsToUse = contextCardSettings || location.state?.cardSettings || defaultPrintPageCardSettings;

  // Fetch initial data (specifically card settings) if not available
  useEffect(() => {
    if (!contextCardSettings && !contextIsLoading && !contextIsInitialLoading) {
      fetchInitialData();
    }
  }, [contextCardSettings, contextIsLoading, contextIsInitialLoading, fetchInitialData]);

  useEffect(() => {
    if ((!studentsToPrint || studentsToPrint.length === 0) && !contextIsInitialLoading) {
      const timer = setTimeout(() => {
        navigate(source === 'admin' ? '/admin/cetak' : '/cetak-kartu', { replace: true });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [studentsToPrint, navigate, source, contextIsInitialLoading]);

  if (contextIsInitialLoading || (!contextCardSettings && contextIsLoading)) {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-4">
            <Loader2 size={64} className="text-sky-600 animate-spin mb-4" /> {/* Updated color */}
            <h1 className="text-2xl font-semibold text-slate-700">Memuat Pengaturan Kartu...</h1>
        </div>
    );
  }

  if (!studentsToPrint || studentsToPrint.length === 0) {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-4">
            <AlertTriangle size={64} className="text-yellow-500 mb-4" />
            <h1 className="text-2xl font-semibold text-slate-700 mb-2">Data Tidak Ditemukan</h1>
            <p className="text-slate-600 mb-6 text-center">
                Tidak ada data siswa yang dipilih untuk dicetak.<br/>Anda akan diarahkan kembali.
            </p>
            <button 
                onClick={() => navigate(source === 'admin' ? '/admin/cetak' : '/cetak-kartu', { replace: true })}
                className="px-6 py-2 bg-sky-600 text-white rounded-md hover:bg-sky-700 transition-colors flex items-center" /* Updated color */
            >
                <ArrowLeft size={18} className="mr-2" /> Kembali Sekarang
            </button>
        </div>
    );
  }

  const CARDS_PER_PAGE_ADMIN = 5; 
  const cardsPerPageForHtmlPreview = source === 'public' ? 1 : CARDS_PER_PAGE_ADMIN; 
  
  const pagesOfStudentGroups = [];
  for (let i = 0; i < studentsToPrint.length; i += cardsPerPageForHtmlPreview) {
    pagesOfStudentGroups.push(studentsToPrint.slice(i, i + cardsPerPageForHtmlPreview));
  }

  const cmToMm = (cm: number) => cm * 10;
  const ptToMm = (pt: number) => pt * 0.352778; 
  const pxToMm = (px: number, previewDimPx: number, physicalDimCm: number) => (px / previewDimPx) * cmToMm(physicalDimCm);

  const getAssetUrl = (relativePath?: string) => {
    if (!relativePath) return undefined;
    if (relativePath.startsWith('http') || relativePath.startsWith('data:')) {
      return relativePath;
    }
    const ASSET_BASE_URL_FROM_CONTEXT = import.meta.env.VITE_ASSET_BASE_URL !== undefined ? import.meta.env.VITE_ASSET_BASE_URL : '';
    return ASSET_BASE_URL_FROM_CONTEXT ? `${ASSET_BASE_URL_FROM_CONTEXT}/${relativePath.replace(/^\//, '')}` : `/${relativePath.replace(/^\//, '')}`;
  };

  const getImageFormat = (imageUrl?: string): 'PNG' | 'JPEG' => {
    if (!imageUrl) return 'JPEG'; 
    if (imageUrl.startsWith('data:image/png')) return 'PNG';
    if (imageUrl.startsWith('data:image/jpeg')) return 'JPEG';
    if (/\.png(\?.*)?$/i.test(imageUrl)) return 'PNG'; 
    if (/\.jpe?g(\?.*)?$/i.test(imageUrl)) return 'JPEG';
    return 'JPEG'; 
  };


  const handleDownloadPdf = async () => {
    if (!cardSettingsToUse) {
      Swal.fire('Error', 'Pengaturan kartu tidak termuat. Coba lagi.', 'error');
      return;
    }
    Swal.fire({
      title: 'Membuat PDF...',
      text: 'Harap tunggu sebentar, ini mungkin memakan waktu beberapa saat.',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      customClass: { popup: 'rounded-lg' }
    });

    const pdf = new jsPDF('p', 'mm', 'a4');
    const A4_WIDTH_MM = 210; const A4_HEIGHT_MM = 297;
    const CARD_WIDTH_MM = cmToMm(CARD_PHYSICAL_WIDTH_CM); const CARD_HEIGHT_MM = cmToMm(CARD_PHYSICAL_HEIGHT_CM);
    const GAP_HORIZONTAL_MM = HORIZONTAL_GAP_BETWEEN_CARD_FACES_MM; const GAP_VERTICAL_MM = VERTICAL_GAP_BETWEEN_CARD_SETS_MM; 
    const MAX_CARDS_PER_PAGE_PDF = source === 'public' ? 1 : CARDS_PER_PAGE_ADMIN;
    const contentBlockWidthMm = CARD_WIDTH_MM * 2 + GAP_HORIZONTAL_MM;
    const pageMarginX = (A4_WIDTH_MM - contentBlockWidthMm) / 2;
    // 5 kartu admin: 5 x 56mm + 4 x 1mm jarak = 284mm. Margin atas 6mm
    // membuat baris kelima berakhir di 290mm (sisa 7mm di bawah), jadi
    // muat 5 per halaman A4 tanpa mengubah ukuran kartu.
    const pageMarginTopMm = source === 'admin' ? 6 : 15;
    const pageMarginBottomMm = source === 'admin' ? 6 : 15;

    let currentY = pageMarginTopMm;
    let studentCounter = 0;

    for (const student of studentsToPrint) {
      if (studentCounter > 0 && studentCounter % MAX_CARDS_PER_PAGE_PDF === 0) {
        pdf.addPage();
        currentY = pageMarginTopMm;
      }
      if (studentCounter % MAX_CARDS_PER_PAGE_PDF !== 0 && studentCounter !== 0) currentY += GAP_VERTICAL_MM;
      if (currentY + CARD_HEIGHT_MM > A4_HEIGHT_MM - pageMarginBottomMm && !(studentCounter === 0 || studentCounter % MAX_CARDS_PER_PAGE_PDF === 0)) {
        pdf.addPage();
        currentY = pageMarginTopMm;
      }
      
      const cardSetX = pageMarginX; const cardSetY = currentY;

      const resolvedFrontBg = getAssetUrl(cardSettingsToUse.frontImageUrl);
      if (resolvedFrontBg) {
        try {
          const format = getImageFormat(resolvedFrontBg);
          const compression = format === 'JPEG' ? 'MEDIUM' : undefined;
          pdf.addImage(resolvedFrontBg, format, cardSetX, cardSetY, CARD_WIDTH_MM, CARD_HEIGHT_MM, null, compression);
        } catch (e) { console.error("Error adding front bg:", e); pdf.setFillColor(230,230,230); pdf.rect(cardSetX, cardSetY, CARD_WIDTH_MM, CARD_HEIGHT_MM, 'F'); }
      }

      for (let i = 0; i < cardSettingsToUse.fields.length; i++) {
        const field = cardSettingsToUse.fields[i];
        let dataValue: string | undefined = '';
        const resolvedStudentPhotoUrlFromFunc = getResolvedStudentPhotoUrl(student);

        if (field.dataKey === 'photo') {
          if (resolvedStudentPhotoUrlFromFunc) {
            const photoX = field.x || 0; const photoY = field.y || 0;
            const photoWidth = field.width || 80; const photoHeight = field.height || 100;
            const photoX_mm = cardSetX + pxToMm(photoX, CARD_PREVIEW_WIDTH_PX, CARD_PHYSICAL_WIDTH_CM);
            const photoY_mm = cardSetY + pxToMm(photoY, CARD_PREVIEW_HEIGHT_PX, CARD_PHYSICAL_HEIGHT_CM);
            const photoWidth_mm = pxToMm(photoWidth, CARD_PREVIEW_WIDTH_PX, CARD_PHYSICAL_WIDTH_CM);
            const photoHeight_mm = pxToMm(photoHeight, CARD_PREVIEW_HEIGHT_PX, CARD_PHYSICAL_HEIGHT_CM);
            try {
              const format = getImageFormat(resolvedStudentPhotoUrlFromFunc);
              const compression = format === 'JPEG' ? 'MEDIUM' : undefined;
              pdf.addImage(resolvedStudentPhotoUrlFromFunc, format, photoX_mm, photoY_mm, photoWidth_mm, photoHeight_mm, null, compression);
            } catch (e) { console.error("Error adding student photo:", e); }
          }
        } else if (field.dataKey === 'customFixedText') {
            const textX = field.isAbsolutePositioned ? (field.x || 0) : cardSettingsToUse.labelConfig.startX;
            const textY = field.isAbsolutePositioned ? (field.y || 0) : (cardSettingsToUse.labelConfig.startY + (i * cardSettingsToUse.labelConfig.verticalSpacing));
            const textX_mm = cardSetX + pxToMm(textX, CARD_PREVIEW_WIDTH_PX, CARD_PHYSICAL_WIDTH_CM);
            const textY_mm = cardSetY + pxToMm(textY, CARD_PREVIEW_HEIGHT_PX, CARD_PHYSICAL_HEIGHT_CM) + ptToMm(cardSettingsToUse.labelConfig.style.fontSize) * 0.8; 
            pdf.setFont(mapToPdfFont(cardSettingsToUse.labelConfig.style.fontFamily), cardSettingsToUse.labelConfig.style.fontWeight);
            pdf.setFontSize(cardSettingsToUse.labelConfig.style.fontSize);
            pdf.setTextColor(cardSettingsToUse.labelConfig.style.color);
            pdf.text(field.fixedTextValue || field.labelText || '', textX_mm, textY_mm);
        } else {
          const labelBaseY_px = cardSettingsToUse.labelConfig.startY + (i * cardSettingsToUse.labelConfig.verticalSpacing);
          const dataBaseY_px = (cardSettingsToUse.dataConfig.startY ?? cardSettingsToUse.labelConfig.startY) + (i * (cardSettingsToUse.dataConfig.verticalSpacing ?? cardSettingsToUse.labelConfig.verticalSpacing));
          const labelX_mm = cardSetX + pxToMm(cardSettingsToUse.labelConfig.startX, CARD_PREVIEW_WIDTH_PX, CARD_PHYSICAL_WIDTH_CM);
          const labelY_mm = cardSetY + pxToMm(labelBaseY_px, CARD_PREVIEW_HEIGHT_PX, CARD_PHYSICAL_HEIGHT_CM) + ptToMm(cardSettingsToUse.labelConfig.style.fontSize) * 0.8;
          pdf.setFont(mapToPdfFont(cardSettingsToUse.labelConfig.style.fontFamily), cardSettingsToUse.labelConfig.style.fontWeight);
          pdf.setFontSize(cardSettingsToUse.labelConfig.style.fontSize);
          pdf.setTextColor(cardSettingsToUse.labelConfig.style.color);
          pdf.text(field.labelText || '', labelX_mm, labelY_mm);
          
          if (cardSettingsToUse.colonConfig.globalX !== undefined) {
            const colonX_mm = cardSetX + pxToMm(cardSettingsToUse.colonConfig.globalX, CARD_PREVIEW_WIDTH_PX, CARD_PHYSICAL_WIDTH_CM);
            pdf.setFont(mapToPdfFont(cardSettingsToUse.dataConfig.style.fontFamily), cardSettingsToUse.dataConfig.style.fontWeight);
            pdf.setFontSize(cardSettingsToUse.dataConfig.style.fontSize); pdf.setTextColor(cardSettingsToUse.dataConfig.style.color);
            pdf.text(':', colonX_mm, labelY_mm);
          }

          if (field.dataKey === 'tglLahir' && student.tglLahir) { 
              try { 
                  const d = new Date(student.tglLahir); 
                  dataValue = !isNaN(d.getTime()) ? d.toLocaleDateString('id-ID', {day:'2-digit',month:'long',year:'numeric'}) : student.tglLahir; 
              } catch { dataValue = student.tglLahir; } 
          } else if (field.dataKey === 'tempatLahir') {
              const place = student.tempatLahir;
              let formattedDate = '';
              if (student.tglLahir) {
                  try {
                      const dateObj = new Date(student.tglLahir);
                      if (!isNaN(dateObj.getTime())) {
                          formattedDate = dateObj.toLocaleDateString('id-ID', {
                              day: '2-digit', month: 'long', year: 'numeric'
                          });
                      } else {
                          formattedDate = student.tglLahir; 
                      }
                  } catch {
                      formattedDate = student.tglLahir; 
                  }
              }
              if (place && formattedDate) {
                  dataValue = `${place}, ${formattedDate}`;
              } else if (place) {
                  dataValue = place;
              } else if (formattedDate) {
                  dataValue = formattedDate;
              } else {
                  dataValue = '';
              }
          } else if (field.dataKey === 'kelasName') { 
              dataValue = student.actualKelasName || globalGetClassNameById(student.kelasId); 
          } else { 
              dataValue = student[field.dataKey as keyof Student] as string; 
          }
          dataValue = dataValue || '';

          const dataX_mm = cardSetX + pxToMm(cardSettingsToUse.dataConfig.startX, CARD_PREVIEW_WIDTH_PX, CARD_PHYSICAL_WIDTH_CM);
          let dataY_mm = cardSetY + pxToMm(dataBaseY_px, CARD_PREVIEW_HEIGHT_PX, CARD_PHYSICAL_HEIGHT_CM) + ptToMm(cardSettingsToUse.dataConfig.style.fontSize) * 0.8;
          pdf.setFont(mapToPdfFont(cardSettingsToUse.dataConfig.style.fontFamily), cardSettingsToUse.dataConfig.style.fontWeight);
          pdf.setFontSize(cardSettingsToUse.dataConfig.style.fontSize); pdf.setTextColor(cardSettingsToUse.dataConfig.style.color);
          const maxWidthPx = cardSettingsToUse.dataConfig.maxWidth || (CARD_PREVIEW_WIDTH_PX - cardSettingsToUse.dataConfig.startX - 5); 
          const maxWidthMm = pxToMm(maxWidthPx, CARD_PREVIEW_WIDTH_PX, CARD_PHYSICAL_WIDTH_CM);
          const textLines = pdf.splitTextToSize(dataValue, maxWidthMm);
          const lineHeightMm = ptToMm(cardSettingsToUse.dataConfig.style.fontSize) * 1.2; 
          textLines.forEach((line: string, lineIndex: number) => { pdf.text(line, dataX_mm, dataY_mm + (lineIndex * lineHeightMm)); });
        }
      }

      const backCardX = cardSetX + CARD_WIDTH_MM + GAP_HORIZONTAL_MM;
      const resolvedBackBg = getAssetUrl(cardSettingsToUse.backImageUrl);

      if (resolvedBackBg) {
        try { 
            const format = getImageFormat(resolvedBackBg);
            const compression = format === 'JPEG' ? 'MEDIUM' : undefined;
            pdf.addImage(resolvedBackBg, format, backCardX, cardSetY, CARD_WIDTH_MM, CARD_HEIGHT_MM, null, compression); 
        }
        catch(e) { console.error("Error adding back bg:", e); pdf.setFillColor(230,230,230); pdf.rect(backCardX, cardSetY, CARD_WIDTH_MM, CARD_HEIGHT_MM, 'F');}
      }

      currentY += CARD_HEIGHT_MM; studentCounter++;
    }

    pdf.save('kartu-tanda-siswa.pdf');
    Swal.close(); 
    Swal.fire({icon: 'success', title: 'PDF Dibuat!', text: 'File PDF berhasil diunduh.', timer: 2500, showConfirmButton: false});
  };

  const contentBlockWidthCm = CARD_PHYSICAL_WIDTH_CM * 2 + (HORIZONTAL_GAP_BETWEEN_CARD_FACES_MM / 10); 
  const horizontalPaddingCm = (21 - contentBlockWidthCm) / 2; 
  const pageTopMarginCm = source === 'admin' ? 0.6 : 1.5;
  const pageBottomMarginCm = source === 'admin' ? 0.6 : 1.5;
  const pageContainerAlignItems: 'center' | 'flex-start' = source === 'public' ? 'flex-start' : 'center';
  const verticalGapDisplayCm = VERTICAL_GAP_BETWEEN_CARD_SETS_MM / 10;

  return (
    <div className="bg-slate-200">
      <div className="p-4 bg-white flex flex-col sm:flex-row justify-between items-center no-print sticky top-0 z-[101] shadow-lg border-b border-slate-300 gap-2">
        <button onClick={() => navigate(-1)} className="flex items-center px-4 py-2 bg-slate-200 text-slate-700 rounded-md hover:bg-slate-300 transition-colors w-full sm:w-auto justify-center">
          <ArrowLeft size={18} className="mr-2" /> Kembali
        </button>
        <h1 className="text-xl font-semibold text-slate-800 text-center order-first sm:order-none">Pratinjau Cetak ({studentsToPrint.length} Siswa)</h1>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button onClick={handleDownloadPdf} className="flex items-center justify-center px-5 py-2 bg-amber-500 text-white rounded-md hover:bg-amber-600 transition-colors shadow-sm" title="Unduh sebagai PDF">
                <Download size={18} className="mr-2" /> Unduh PDF
            </button>
            <button onClick={() => { if (window?.print) { if (Swal.isVisible()) Swal.close(); window.print(); } else { Swal.fire('Error','Fungsi cetak browser tidak tersedia.','error');}}} className="flex items-center justify-center px-5 py-2 bg-sky-600 text-white rounded-md hover:bg-sky-700 transition-colors shadow-sm">
                <Printer size={18} className="mr-2" /> Cetak Sekarang
            </button>
        </div>
      </div>

      {pagesOfStudentGroups.map((pageStudents, pageIndex) => (
        <div key={pageIndex} id={`print-page-a4-container-${pageIndex}`} className="print-page-container bg-white mx-auto my-5 shadow-xl border border-gray-300"
          style={{ width: '210mm', minHeight: '297mm', paddingTop: `${pageTopMarginCm}cm`, paddingLeft: `${horizontalPaddingCm}cm`, paddingRight: `${horizontalPaddingCm}cm`, paddingBottom: `${pageBottomMarginCm}cm`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: pageContainerAlignItems }}>
          {pageStudents.map((student, studentIndexInPage) => (
            <div key={student.id} className="print-card-set" style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'flex-start', marginBottom: studentIndexInPage < pageStudents.length - 1 ? `${verticalGapDisplayCm}cm` : '0', width: `${contentBlockWidthCm}cm`, height: `${CARD_PHYSICAL_HEIGHT_CM}cm`}}>
              <div style={{ marginRight: `${HORIZONTAL_GAP_BETWEEN_CARD_FACES_MM}mm` }}> 
                <CardPreviewRenderer settings={cardSettingsToUse} student={student} side="front" isPrintMode={true} elementId={`card-front-${pageIndex}-${student.id}`} />
              </div>
              <div>
                <CardPreviewRenderer settings={cardSettingsToUse} student={student} side="back" isPrintMode={true} elementId={`card-back-${pageIndex}-${student.id}`} />
              </div>
            </div>
          ))}
        </div>
      ))}
      <style>{`
        @page { size: A4; margin: 0; }
        @media print {
          body { background-color: white !important; margin: 0; padding: 0; }
          .no-print { display: none !important; }
          .print-page-container { margin: 0 !important; padding: ${pageTopMarginCm}cm ${horizontalPaddingCm}cm ${pageBottomMarginCm}cm ${horizontalPaddingCm}cm !important; box-shadow: none !important; border: none !important; display: flex !important; flex-direction: column !important; align-items: ${pageContainerAlignItems} !important; min-height: 297mm !important; width: 210mm !important;}
          .print-card-set { page-break-inside: avoid !important; }
        }
      `}</style>
    </div>
  );
};

export default PrintPage;
