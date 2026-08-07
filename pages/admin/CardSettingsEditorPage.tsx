

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useGlobal } from '../../contexts/GlobalContext';
import { CardSettings, CardField, Student, DraggableItem, TextElementStyle } from '../../types';
import CardPreviewRenderer from '../../components/CardPreviewRenderer';
import { Settings, Save, Upload, Eye, Type, Image as ImageIcon, List, ArrowUpCircle, ArrowDownCircle, Info, Trash2, PlusSquare, AlignLeft, Palette as PaletteIcon, Pilcrow, Columns, Baseline, Edit, ChevronDown, Maximize, CaseSensitive, Loader2 } from 'lucide-react';
import { AVAILABLE_FONTS, DEFAULT_FONT_COLOR, DEFAULT_FONT_FAMILY, DEFAULT_FONT_WEIGHT, CARD_PREVIEW_WIDTH_PX, CARD_PREVIEW_HEIGHT_PX, CARD_PHYSICAL_WIDTH_CM, CARD_PHYSICAL_HEIGHT_CM, DEFAULT_FONT_SIZE_PT } from '../../constants';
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

const sampleStudentForPreview: Student = {
  id: 'sample-student-id', nis: '001234500', nama: 'Nama Siswa Contoh Panjang Sekali',
  tempatLahir: 'Kota Kelahiran Contoh', tglLahir: '2005-07-15', 
  jenisKelamin: 'Perempuan', agama: 'Islam',
  alamat: 'Jl. Pendidikan Karakter No. 123, Desa Ilmu Pengetahuan, Kec. Cita-Cita Luhur', 
  kelasId: 'k-sample', 
  fotoUrl: `https://picsum.photos/seed/${Math.random()}/200/250`
};

const availablePaletteItems: DraggableItem[] = [
    { id: 'el-nama', type: 'studentDataField', label: 'Nama Siswa', dataKey: 'nama', defaultLabelText: "Nama" },
    { id: 'el-nis', type: 'studentDataField', label: 'NIS', dataKey: 'nis', defaultLabelText: "NIS" },
    { id: 'el-ttl', type: 'studentDataField', label: 'Tempat, Tgl Lahir', dataKey: 'tempatLahir', defaultLabelText: "Tempat, Tgl Lahir" }, 
    { id: 'el-jk', type: 'studentDataField', label: 'Jenis Kelamin', dataKey: 'jenisKelamin', defaultLabelText: "Jenis Kelamin" },
    { id: 'el-agama', type: 'studentDataField', label: 'Agama', dataKey: 'agama', defaultLabelText: "Agama" },
    { id: 'el-alamat', type: 'studentDataField', label: 'Alamat', dataKey: 'alamat', defaultLabelText: "Alamat" },
    { id: 'el-kelas', type: 'studentDataField', label: 'Kelas', dataKey: 'kelasName', defaultLabelText: "Kelas" }, 
    { id: 'el-foto', type: 'photoField', label: 'Foto Siswa', dataKey: 'photo', defaultWidth: 62, defaultHeight: 73 },
    { id: 'el-custom-text', type: 'customTextField', label: 'Teks Kustom', dataKey: 'customFixedText', defaultFixedText: "Teks Kustom Anda" },
];

interface CollapsibleSectionProps {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  rightContent?: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = React.memo(({ title, icon, children, defaultOpen = false, rightContent }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    const handleContentInteraction = useCallback((e: React.SyntheticEvent) => {
        e.stopPropagation();
    }, []);

    return (
        <div className="border border-slate-200 rounded-lg bg-white">
            <button
                className="w-full flex justify-between items-center p-3 text-left text-slate-700 hover:bg-slate-50 focus:outline-none focus:bg-slate-50 transition-colors rounded-t-lg"
                onClick={() => setIsOpen(!isOpen)}
                aria-expanded={isOpen}
                aria-controls={`collapsible-content-${title.replace(/\s+/g, '-')}`}
            >
                <div className="flex items-center">
                    {icon && <span className="mr-2 text-sky-600">{icon}</span>}
                    <span className="font-medium text-sm">{title}</span>
                </div>
                <div className="flex items-center">
                    {rightContent && <div className="mr-2" onClick={handleContentInteraction} onMouseDown={handleContentInteraction} onMouseUp={handleContentInteraction}>{rightContent}</div>}
                    <ChevronDown size={20} className={`transform transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                </div>
            </button>
            <AnimatePresence initial={false}>
                {isOpen && (
                    <motion.div
                        id={`collapsible-content-${title.replace(/\s+/g, '-')}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: 'easeInOut' }}
                        className="overflow-hidden"
                    >
                        <div 
                            className="p-4 border-t border-slate-200"
                            onClick={handleContentInteraction}
                            onMouseDown={handleContentInteraction}
                            onMouseUp={handleContentInteraction}
                        >
                            {children}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
});

const inputStyle = "w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-500 text-sm";
const labelStyle = "block text-sm font-medium text-slate-700 mb-0.5";

interface ConfigInputGroupProps {
  config: CardSettings['labelConfig'] | CardSettings['dataConfig'] | CardSettings['colonConfig'];
  onConfigChange: (configKey: 'labelConfig' | 'dataConfig' | 'colonConfig', propKey: string, rawValue: string | number | boolean) => void;
  configKey: 'labelConfig' | 'dataConfig' | 'colonConfig';
  title: string;
  icon: React.ReactNode;
  labelConfigForDefaults?: CardSettings['labelConfig']; 
};

const ConfigInputGroupComponent: React.FC<ConfigInputGroupProps> = React.memo(({ 
    config, onConfigChange, configKey, title, icon, labelConfigForDefaults 
}) => {
    const isStyleable = 'style' in config;
    const isLabelConfig = configKey === 'labelConfig';
    const isDataConfig = configKey === 'dataConfig';

    const handleChange = useCallback((propKey: string, e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        onConfigChange(configKey, propKey, e.target.value);
    }, [onConfigChange, configKey]);

    return (
      <CollapsibleSection title={title} icon={icon} defaultOpen={configKey === 'labelConfig'}>
        <div className="space-y-3">
          {('startX' in config) && (
             <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelStyle}>Posisi X Awal (px)</label>
                  <input type="number" value={config.startX} onChange={(e) => handleChange('startX', e)} className={inputStyle}/>
                </div>
                {(isLabelConfig || isDataConfig) && 'startY' in config && (
                  <div>
                    <label className={labelStyle}>Posisi Y Awal (px)</label>
                    <input type="number" value={config.startY ?? (isDataConfig && labelConfigForDefaults ? labelConfigForDefaults.startY : 0)} onChange={(e) => handleChange('startY', e)} className={inputStyle}/>
                  </div>
                )}
            </div>
          )}
          
          {(isLabelConfig || isDataConfig) && 'verticalSpacing' in config && (
            <div>
              <label className={labelStyle}>Jarak Vertikal (px)</label>
              <input type="number" value={config.verticalSpacing ?? (isDataConfig && labelConfigForDefaults ? labelConfigForDefaults.verticalSpacing : 0)} onChange={(e) => handleChange('verticalSpacing', e)} className={inputStyle}/>
            </div>
          )}

          {isDataConfig && 'maxWidth' in config && (
            <div>
              <label className={labelStyle}>Lebar Maks. Teks (px)</label>
              <input type="number" value={config.maxWidth || 120} onChange={(e) => handleChange('maxWidth', e)} className={inputStyle}/>
            </div>
          )}

          {'globalX' in config && ( 
             <div>
                <label className={labelStyle}>Posisi X Titik Dua (px)</label>
                <input type="number" value={(config as CardSettings['colonConfig']).globalX} onChange={(e) => handleChange('globalX', e)} className={inputStyle}/>
             </div>
          )}

          {isStyleable && (
            <>
              <div>
                <label className={labelStyle}>Jenis Font</label>
                <select value={config.style.fontFamily} onChange={(e) => handleChange('fontFamily', e)} className={inputStyle}>
                  {AVAILABLE_FONTS.map(font => <option key={font} value={font}>{font}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelStyle}>Ukuran Font (pt)</label>
                  <input type="number" step="0.5" value={config.style.fontSize} onChange={(e) => handleChange('fontSize', e)} className={inputStyle}/>
                </div>
                <div>
                  <label className={labelStyle}>Warna Font</label>
                  <input type="color" value={config.style.color} onChange={(e) => handleChange('color', e)} className={`${inputStyle} h-[38px] p-1`}/>
                </div>
              </div>
              <div>
                  <label className={labelStyle}>Ketebalan Font</label>
                  <select value={config.style.fontWeight || 'normal'} onChange={(e) => handleChange('fontWeight', e)} className={inputStyle}>
                      <option value="normal">Normal</option>
                      <option value="bold">Tebal (Bold)</option>
                  </select>
              </div>
            </>
          )}
           {configKey === 'colonConfig' && <p className="text-xs text-slate-500 mt-1">Gaya font titik dua mengikuti Pengaturan Data.</p>}
        </div>
      </CollapsibleSection>
    );
});


const AdminCardSettingsPage: React.FC = () => {
  const { cardSettings: initialCardSettingsFromContext, updateCardSettings: apiUpdateCardSettings, uploadCardBackground, getClassNameById, isLoading, isInitialLoading } = useGlobal();
  
  const [currentSettings, setCurrentSettings] = useState<CardSettings | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'front' | 'back'>('front');
  const [localLoading, setLocalLoading] = useState(false);

  useEffect(() => {
    if (initialCardSettingsFromContext) {
      setCurrentSettings(JSON.parse(JSON.stringify(initialCardSettingsFromContext)));
    }
  }, [initialCardSettingsFromContext]);

  const previewStudentData = useMemo(() => ({
    ...sampleStudentForPreview,
    actualKelasName: getClassNameById(sampleStudentForPreview.kelasId) || "Kelas Contoh XII-A",
  }), [getClassNameById]);


  const handleImageUpload = useCallback(async (side: 'front' | 'back', event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { 
        Swal.fire('Ukuran File Terlalu Besar', 'Ukuran file maksimal adalah 2MB.', 'warning');
        return;
      }
      setLocalLoading(true);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = reader.result as string;
        const newImageUrl = await uploadCardBackground(side, base64Data);
        if (newImageUrl && currentSettings) {
           setCurrentSettings(prev => prev ? ({ ...prev, [side === 'front' ? 'frontImageUrl' : 'backImageUrl']: newImageUrl.split('/').pop() }) : null );
           Swal.fire('Sukses', `Latar ${side === 'front' ? 'depan' : 'belakang'} berhasil diunggah.`, 'success');
        } else if (!newImageUrl) {
           Swal.fire('Gagal', `Gagal mengunggah latar ${side === 'front' ? 'depan' : 'belakang'}.`, 'error');
        }
        setLocalLoading(false);
      };
      reader.readAsDataURL(file);
    }
     event.target.value = ''; 
  }, [uploadCardBackground, currentSettings]);

  const addFieldToCard = useCallback((item: DraggableItem) => {
    if (!currentSettings) return;
    if (activeTab === 'back') {
        Swal.fire('Info', 'Komponen hanya dapat ditambahkan ke sisi depan kartu.', 'info');
        return;
    }
    const newField: CardField = {
      id: `field-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      dataKey: item.dataKey,
      labelText: item.defaultLabelText || item.label, 
      fixedTextValue: item.dataKey === 'customFixedText' ? item.defaultFixedText : undefined,
      isAbsolutePositioned: item.type === 'photoField' || item.type === 'customTextField',
      x: (item.type === 'photoField' || item.type === 'customTextField') ? 20 : undefined, 
      y: (item.type === 'photoField' || item.type === 'customTextField') ? 20 : undefined,
      width: item.defaultWidth,
      height: item.defaultHeight,
      isDraggable: item.type === 'photoField' || item.type === 'customTextField',
    };
    setCurrentSettings(prev => prev ? ({ ...prev, fields: [...prev.fields, newField] }) : null);
    if (newField.isAbsolutePositioned) {
        setSelectedFieldId(newField.id); 
    }
  }, [activeTab, currentSettings]);

  const updateFieldProperty = useCallback((id: string, property: keyof CardField, value: any) => {
    setCurrentSettings(prev => prev ? ({
      ...prev,
      fields: prev.fields.map(f => f.id === id ? { ...f, [property]: value } : f)
    }) : null);
  }, []);
  
  const handleElementDrag = useCallback((id: string, x: number, y: number) => {
    setCurrentSettings(prev => {
        if (!prev) return null;
        const fieldIndex = prev.fields.findIndex(f => f.id === id);
        if (fieldIndex === -1 || !prev.fields[fieldIndex].isAbsolutePositioned) return prev;

        const newFields = [...prev.fields];
        newFields[fieldIndex] = { ...newFields[fieldIndex], x, y };
        return { ...prev, fields: newFields };
    });
  }, []);

  const removeField = useCallback((id: string) => {
    if (!currentSettings) return;
    const fieldLabel = currentSettings.fields.find(f => f.id === id)?.labelText || 'elemen ini';
    Swal.fire({
        title: 'Hapus Elemen?',
        text: `Anda yakin ingin menghapus elemen "${fieldLabel}" dari kartu?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Ya, hapus!',
        cancelButtonText: 'Batal'
    }).then(result => {
        if (result.isConfirmed) {
            setCurrentSettings(prev => prev ? ({ ...prev, fields: prev.fields.filter(f => f.id !== id) }) : null);
            if (selectedFieldId === id) setSelectedFieldId(null);
             Swal.fire({icon:'success', title:'Elemen Dihapus', timer:1000, showConfirmButton:false, toast:true, position:'top-end'});
        }
    });
  }, [currentSettings, selectedFieldId]);

  const moveFieldLayer = useCallback((fieldId: string, direction: 'up' | 'down') => {
    setCurrentSettings(prev => {
        if (!prev) return null;
        const fields = [...prev.fields];
        const index = fields.findIndex(f => f.id === fieldId);
        
        const flowFields = fields.filter(f => !f.isAbsolutePositioned);
        const flowIndex = flowFields.findIndex(f => f.id === fieldId);

        if (index === -1 || fields[index].isAbsolutePositioned || flowIndex === -1) return prev; 

        let newFlowFields = [...flowFields];
        if (direction === 'up' && flowIndex < newFlowFields.length - 1) { 
             [newFlowFields[flowIndex], newFlowFields[flowIndex+1]] = [newFlowFields[flowIndex+1], newFlowFields[flowIndex]];
        } else if (direction === 'down' && flowIndex > 0) { 
             [newFlowFields[flowIndex], newFlowFields[flowIndex-1]] = [newFlowFields[flowIndex-1], newFlowFields[flowIndex]];
        } else {
            return prev; 
        }
        
        const absoluteFields = fields.filter(f => f.isAbsolutePositioned);
        const finalFields = [...newFlowFields, ...absoluteFields];
        return { ...prev, fields: finalFields };
    });
  }, []);
  
  const handleSaveSettings = useCallback(async () => {
    if (!currentSettings) return;
    setLocalLoading(true);
    const success = await apiUpdateCardSettings(currentSettings);
    setLocalLoading(false);
    if (success) {
      Swal.fire({icon:'success', title:'Pengaturan Disimpan!', text:'Pengaturan kartu berhasil disimpan ke server.', timer:1500, showConfirmButton:false});
    }
  }, [currentSettings, apiUpdateCardSettings]);
  
  const selectedField = useMemo(() => currentSettings?.fields.find(f => f.id === selectedFieldId), [currentSettings?.fields, selectedFieldId]);
  
  const handleGlobalConfigChange = useCallback((
    configType: 'labelConfig' | 'dataConfig' | 'colonConfig',
    propKey: string, 
    rawValue: string | number | boolean 
  ) => {
    setCurrentSettings(prev => {
      if (!prev) return null;
      const newSettings = JSON.parse(JSON.stringify(prev)); 

      let targetConfigObject: any;
      let styleObjectToUpdate: TextElementStyle | undefined;

      if (configType === 'labelConfig') {
        targetConfigObject = newSettings.labelConfig;
        styleObjectToUpdate = newSettings.labelConfig.style;
      } else if (configType === 'dataConfig') {
        targetConfigObject = newSettings.dataConfig;
        styleObjectToUpdate = newSettings.dataConfig.style;
      } else { 
        targetConfigObject = newSettings.colonConfig;
      }

      const directNumericProps = ['startX', 'startY', 'verticalSpacing', 'maxWidth', 'globalX'];
      const styleStringProps = ['fontFamily', 'color', 'fontWeight'] as (keyof TextElementStyle)[];
      const styleNumericProps = ['fontSize'] as (keyof TextElementStyle)[];
      let valueToSet: string | number = String(rawValue); 

      if (directNumericProps.includes(propKey) || (styleObjectToUpdate && styleNumericProps.includes(propKey as keyof TextElementStyle))) {
        const numVal = propKey === 'fontSize' ? parseFloat(String(rawValue)) : parseInt(String(rawValue), 10);
        if (!isNaN(numVal)) {
            valueToSet = numVal;
        } else if (String(rawValue).trim() === '') {
            valueToSet = (propKey === 'fontSize') ? DEFAULT_FONT_SIZE_PT : 0;
        } else {
            return prev; 
        }
      }
      
      if (directNumericProps.includes(propKey)) {
        (targetConfigObject as any)[propKey] = valueToSet;
      } else if (styleObjectToUpdate) {
        if (styleStringProps.includes(propKey as keyof TextElementStyle)) {
            (styleObjectToUpdate as any)[propKey] = String(rawValue);
        } else if (styleNumericProps.includes(propKey as keyof TextElementStyle)) {
             (styleObjectToUpdate as any)[propKey] = valueToSet as number;
        }
      }
      return newSettings;
    });
  }, []);
  
  const designIcon = useMemo(() => <ImageIcon size={18}/>, []);
  const labelConfigIcon = useMemo(() => <Pilcrow size={18} />, []);
  const dataConfigIcon = useMemo(() => <Baseline size={18} />, []);
  const colonConfigIcon = useMemo(() => <Columns size={18} />, []);
  const addElementIcon = useMemo(() => <PlusSquare size={18}/>, []);
  const elementsListIcon = useMemo(() => <List size={18}/>, []);
  const editPropertiesIcon = useMemo(() => <Edit size={18}/>, []);

  if (isInitialLoading || !currentSettings) {
     return (
        <div className="flex justify-center items-center h-[calc(100vh-150px)]">
            <Loader2 className="h-12 w-12 animate-spin text-sky-600" />
            <p className="ml-3 text-lg text-slate-600">Memuat pengaturan kartu...</p>
        </div>
    );
  }

  const currentLoadingState = isLoading || localLoading;

  return (
    <motion.div 
      className="container mx-auto"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row justify-between items-center mb-8 pb-4 border-b border-slate-200">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center mb-4 sm:mb-0">
            <Settings size={32} className="mr-3 text-sky-600" /> Pengaturan Kartu
        </h1>
        <motion.button 
            onClick={handleSaveSettings} 
            disabled={currentLoadingState}
            className="flex items-center px-5 py-2.5 bg-green-600 text-white rounded-lg shadow-md hover:bg-green-700 transition-colors font-medium disabled:opacity-60"
            whileHover={{ scale: 1.05, y:-2 }} whileTap={{ scale: 0.95 }}
        >
          {currentLoadingState ? <Loader2 size={20} className="mr-2 animate-spin" /> : <Save size={20} className="mr-2" />} 
          Simpan Pengaturan
        </motion.button>
      </motion.div>

      <div className="flex flex-col lg:flex-row gap-6">
        <motion.div 
            variants={itemVariants}
            className="lg:w-[380px] xl:w-[450px] bg-white p-6 rounded-xl shadow-xl space-y-4 flex-shrink-0"
        >
          <CollapsibleSection title="Desain Latar Belakang Kartu" icon={designIcon} defaultOpen={true}>
            <div className="space-y-3">
              <div>
                <label className={labelStyle}>Gambar Latar Depan (.jpg, .png, maks 2MB)</label>
                <div className="flex items-center space-x-2 mt-1">
                    <input type="file" accept="image/jpeg, image/png" onChange={(e) => handleImageUpload('front', e)} id="frontImageUploadKTS" className="hidden"/>
                    <label htmlFor="frontImageUploadKTS" className={`flex-grow px-3 py-2 text-sm rounded-lg text-center truncate transition-colors ${currentLoadingState ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'text-sky-700 bg-sky-100 hover:bg-sky-200 cursor-pointer'}`}>
                        {currentLoadingState && localLoading ? <Loader2 size={16} className="inline animate-spin mr-1" /> : null}
                        {currentSettings.frontImageUrl ? (currentSettings.frontImageUrl.startsWith('data:') || currentSettings.frontImageUrl.startsWith('http') ? 'Latar Depan Terpilih' : currentSettings.frontImageUrl.split('/').pop()?.substring(0,25)+'...') : 'Pilih Latar Depan'}
                    </label>
                    {currentSettings.frontImageUrl && <button onClick={() => setCurrentSettings(prev=> prev ? ({...prev, frontImageUrl:''}) : null)} disabled={currentLoadingState} className="p-1.5 text-red-500 hover:bg-red-100 rounded-full transition-colors disabled:opacity-50" title="Hapus latar depan"><Trash2 size={16}/></button>}
                </div>
              </div>
              <div>
                <label className={labelStyle}>Gambar Latar Belakang (.jpg, .png, maks 2MB)</label>
                 <div className="flex items-center space-x-2 mt-1">
                    <input type="file" accept="image/jpeg, image/png" onChange={(e) => handleImageUpload('back', e)} id="backImageUploadKTS" className="hidden"/>
                     <label htmlFor="backImageUploadKTS" className={`flex-grow px-3 py-2 text-sm rounded-lg text-center truncate transition-colors ${currentLoadingState ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'text-sky-700 bg-sky-100 hover:bg-sky-200 cursor-pointer'}`}>
                        {currentLoadingState && localLoading ? <Loader2 size={16} className="inline animate-spin mr-1" /> : null}
                        {currentSettings.backImageUrl ? (currentSettings.backImageUrl.startsWith('data:') || currentSettings.backImageUrl.startsWith('http') ? 'Latar Belakang Terpilih' : currentSettings.backImageUrl.split('/').pop()?.substring(0,25)+'...') : 'Pilih Latar Belakang'}
                    </label>
                    {currentSettings.backImageUrl && <button onClick={() => setCurrentSettings(prev=> prev ? ({...prev, backImageUrl:''}) : null)} disabled={currentLoadingState} className="p-1.5 text-red-500 hover:bg-red-100 rounded-full transition-colors disabled:opacity-50" title="Hapus latar belakang"><Trash2 size={16}/></button>}
                </div>
              </div>
            </div>
          </CollapsibleSection>
          
          {activeTab === 'front' && (
            <>
              <ConfigInputGroupComponent key="label-config-group" config={currentSettings.labelConfig} onConfigChange={handleGlobalConfigChange} configKey="labelConfig" title="Pengaturan Label" icon={labelConfigIcon} />
              <ConfigInputGroupComponent key="data-config-group" config={currentSettings.dataConfig} onConfigChange={handleGlobalConfigChange} configKey="dataConfig" title="Pengaturan Data" icon={dataConfigIcon} labelConfigForDefaults={currentSettings.labelConfig} />
              <ConfigInputGroupComponent key="colon-config-group" config={currentSettings.colonConfig} onConfigChange={handleGlobalConfigChange} configKey="colonConfig" title="Pengaturan Titik Dua (:)" icon={colonConfigIcon} />
              
              <CollapsibleSection title="Tambah Elemen ke Kartu" icon={addElementIcon}>
                <div className="grid grid-cols-2 gap-2.5">
                    {availablePaletteItems.map(item => (
                        <motion.button 
                            key={item.id}
                            onClick={() => addFieldToCard(item)}
                            disabled={currentLoadingState}
                            className="flex items-center text-sm px-3 py-2.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 focus:bg-slate-200 focus:outline-none focus:ring-1 focus:ring-sky-400 transition-all duration-150 disabled:opacity-60"
                            title={`Tambah ${item.label}`}
                            whileHover={{scale:1.03}} whileTap={{scale:0.97}}
                        >
                            {item.type === 'photoField' ? <ImageIcon size={16} className="mr-1.5 flex-shrink-0 text-sky-700"/> : <Type size={16} className="mr-1.5 flex-shrink-0 text-sky-700"/>}
                            <span className="truncate text-left">{item.label}</span>
                        </motion.button>
                    ))}
                </div>
              </CollapsibleSection>
              
              <CollapsibleSection title="Elemen pada Kartu (Sisi Depan)" icon={elementsListIcon} defaultOpen={true}>
                {currentSettings.fields.length === 0 ? (
                    <p className="text-sm text-slate-500 py-2 text-center">Belum ada elemen ditambahkan.</p>
                ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                        {currentSettings.fields.map((field, idx) => {
                            const flowFieldsOnly = currentSettings.fields.filter(f => !f.isAbsolutePositioned);
                            const isFirstFlowField = !field.isAbsolutePositioned && flowFieldsOnly.length > 0 && flowFieldsOnly[0].id === field.id;
                            const isLastFlowField = !field.isAbsolutePositioned && flowFieldsOnly.length > 0 && flowFieldsOnly[flowFieldsOnly.length - 1].id === field.id;
                            
                            return (
                                <div 
                                    key={field.id} 
                                    onClick={() => field.isAbsolutePositioned ? setSelectedFieldId(field.id) : setSelectedFieldId(null)}
                                    className={`flex items-center justify-between p-2.5 rounded-lg transition-colors text-sm ${
                                    field.isAbsolutePositioned ? 'cursor-pointer' : 'cursor-default'}
                                    ${(selectedFieldId === field.id && field.isAbsolutePositioned) ? 'bg-sky-100 ring-1 ring-sky-400' : 'hover:bg-slate-100'}`}
                                >
                                    <div className="flex items-center truncate">
                                        {field.dataKey === 'photo' ? <ImageIcon size={15} className="mr-2 flex-shrink-0 text-slate-600"/> : <Type size={15} className="mr-2 flex-shrink-0 text-slate-600"/>}
                                        <span className="truncate" title={field.labelText || field.fixedTextValue}>
                                            {field.labelText || field.fixedTextValue || 'Elemen Kustom'}
                                        </span>
                                    </div>
                                    <div className="flex items-center space-x-0.5">
                                    {!field.isAbsolutePositioned && (
                                        <>
                                        <button onClick={(e) => { e.stopPropagation(); moveFieldLayer(field.id, 'down');}} disabled={isFirstFlowField || currentLoadingState} className="p-1 text-slate-500 hover:text-sky-600 rounded-full hover:bg-sky-50 disabled:opacity-40 disabled:cursor-not-allowed" title="Pindah Ke Atas"><ArrowUpCircle size={16}/></button>
                                        <button onClick={(e) => { e.stopPropagation(); moveFieldLayer(field.id, 'up');}} disabled={isLastFlowField || currentLoadingState} className="p-1 text-slate-500 hover:text-sky-600 rounded-full hover:bg-sky-50 disabled:opacity-40 disabled:cursor-not-allowed" title="Pindah Ke Bawah"><ArrowDownCircle size={16}/></button>
                                        </>
                                    )}
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); removeField(field.id); }} 
                                        disabled={currentLoadingState}
                                        className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-100 rounded-full ml-1 flex-shrink-0 disabled:opacity-50" 
                                        title="Hapus elemen ini">
                                        <Trash2 size={15} />
                                    </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
              </CollapsibleSection>

              <AnimatePresence>
              {selectedField && selectedField.isAbsolutePositioned && activeTab === 'front' && (
                <motion.div 
                    key={selectedField.id + "-edit"} 
                    initial={{opacity:0, height:0, y: -10}} animate={{opacity:1, height:'auto', y:0}} exit={{opacity:0, height:0, y: -10}}
                    transition={{duration:0.3, ease:"easeInOut"}}
                    className="overflow-hidden"
                >
                <CollapsibleSection 
                    title={`Edit Properti: ${selectedField.labelText || 'Elemen Kustom'}`} 
                    icon={editPropertiesIcon}
                    defaultOpen 
                 >
                  <div className="space-y-2.5 text-sm pt-2">
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className={labelStyle}>Posisi X (px)</label>
                            <input type="number" step="1" value={selectedField.x || 0} onChange={(e) => updateFieldProperty(selectedFieldId!, 'x', parseInt(e.target.value) || 0)} className={inputStyle} disabled={currentLoadingState}/>
                        </div>
                        <div>
                            <label className={labelStyle}>Posisi Y (px)</label>
                            <input type="number" step="1" value={selectedField.y || 0} onChange={(e) => updateFieldProperty(selectedFieldId!, 'y', parseInt(e.target.value) || 0)} className={inputStyle} disabled={currentLoadingState}/>
                        </div>
                    </div>
                    { selectedField.dataKey === 'photo' && (
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className={labelStyle}>Lebar (px)</label>
                                <input type="number" value={selectedField.width || 80} onChange={(e) => updateFieldProperty(selectedFieldId!, 'width', parseInt(e.target.value) || 0)} className={inputStyle} disabled={currentLoadingState}/>
                            </div>
                            <div>
                                <label className={labelStyle}>Tinggi (px)</label>
                                <input type="number" value={selectedField.height || 100} onChange={(e) => updateFieldProperty(selectedFieldId!, 'height', parseInt(e.target.value) || 0)} className={inputStyle} disabled={currentLoadingState}/>
                            </div>
                        </div>
                    )}
                     {selectedField.dataKey === 'customFixedText' && (
                       <div>
                            <label className={labelStyle}>Isi Teks Kustom</label>
                            <textarea 
                                value={selectedField.fixedTextValue || ''} 
                                onChange={(e) => updateFieldProperty(selectedFieldId!, 'fixedTextValue', e.target.value)} 
                                className={`${inputStyle} min-h-[40px]`}
                                rows={2}
                                disabled={currentLoadingState}
                            />
                        </div>
                     )}
                    <p className="text-xs text-slate-500 pt-2">Tips: Klik & geser elemen di pratinjau untuk memindahkannya.</p>
                  </div>
                </CollapsibleSection>
                </motion.div>
              )}
              </AnimatePresence>
            </>
          )}
          {activeTab === 'back' && (
             <div className="mt-4 p-4 bg-sky-50 border border-sky-200 rounded-lg text-sm text-sky-700">
                <div className="flex items-start">
                    <Info size={20} className="mr-2.5 mt-0.5 flex-shrink-0" />
                    <div>
                        Sisi belakang kartu hanya akan menampilkan gambar latar belakang yang telah Anda unggah di bagian "Desain Latar Belakang Kartu". 
                        <br/>Tidak ada elemen data dinamis yang dapat ditambahkan atau diatur untuk sisi belakang.
                    </div>
                </div>
            </div>
          )}

        </motion.div>

        <motion.div 
            variants={itemVariants}
            className="lg:flex-1 space-y-4"
        >
            <div className="flex items-center space-x-2 bg-white p-3 rounded-lg shadow-md">
                <span className="text-sm font-medium text-slate-700 mr-2">Pratinjau Kartu:</span>
                <motion.button onClick={() => setActiveTab('front')} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === 'front' ? 'bg-sky-500 text-white shadow-sm' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'}`} whileHover={{scale:1.05}} whileTap={{scale:0.95}}>Sisi Depan</motion.button>
                <motion.button onClick={() => setActiveTab('back')} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === 'back' ? 'bg-sky-500 text-white shadow-sm' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'}`} whileHover={{scale:1.05}} whileTap={{scale:0.95}}>Sisi Belakang</motion.button>
            </div>
          <div className="flex justify-center items-start p-4 bg-slate-50 rounded-lg shadow-inner" style={{minHeight: CARD_PREVIEW_HEIGHT_PX + 40}}>
            <CardPreviewRenderer 
              settings={currentSettings} 
              student={previewStudentData} 
              side={activeTab}
              onElementClick={activeTab === 'front' ? setSelectedFieldId : undefined}
              onElementDrag={activeTab === 'front' ? handleElementDrag : undefined}
              selectedElementId={activeTab === 'front' ? selectedFieldId : undefined}
            />
          </div>
          <p className="text-xs text-center text-slate-500">Ukuran pratinjau: {CARD_PREVIEW_WIDTH_PX}px &times; {CARD_PREVIEW_HEIGHT_PX}px (mewakili {CARD_PHYSICAL_WIDTH_CM}cm &times; {CARD_PHYSICAL_HEIGHT_CM}cm).</p>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default AdminCardSettingsPage;