
import React from 'react';
import { Student, CardSettings, CardField, PrintStudent } from '../types';
import { CARD_PREVIEW_WIDTH_PX, CARD_PREVIEW_HEIGHT_PX, CARD_PHYSICAL_WIDTH_CM, CARD_PHYSICAL_HEIGHT_CM } from '../constants';
import { useGlobal } from '../contexts/GlobalContext';

interface CardPreviewRendererProps {
  settings: CardSettings;
  student?: Student | PrintStudent;
  side: 'front' | 'back';
  isPrintMode?: boolean;
  onElementClick?: (elementId: string) => void; 
  onElementDrag?: (id: string, x: number, y: number) => void; 
  selectedElementId?: string; 
  elementId?: string; 
}

const CardPreviewRenderer: React.FC<CardPreviewRendererProps> = ({
  settings,
  student,
  side,
  isPrintMode = false,
  onElementClick,
  onElementDrag,
  selectedElementId,
  elementId, 
}) => {
  const { getClassNameById, getResolvedStudentPhotoUrl } = useGlobal(); // Use new photo resolver
  
  const backgroundImage = side === 'front' ? settings.frontImageUrl : settings.backImageUrl;
  // Ensure background URLs are absolute if they come from backend relative paths
  const resolvedBackgroundImage = (bgUrl?: string) => {
    if (!bgUrl) return undefined;
    if (bgUrl.startsWith('data:') || bgUrl.startsWith('http')) return bgUrl;
    // Assuming backend serves uploads from root, e.g., https://apiktp.manubanyuputih.id/uploads/card_backgrounds/...
    // If GlobalContext provides ASSET_BASE_URL or similar, use it.
    // For now, let's assume if it's not data/http, it's already a full URL or needs to be.
    // The backend controller for card background upload returns a relative path like 'uploads/card_backgrounds/filename.jpg'
    // So, it needs to be prefixed by ASSET_BASE_URL defined in GlobalContext (or a similar constant here)
    const ASSET_BASE_URL_LOCAL = import.meta.env.VITE_ASSET_BASE_URL !== undefined ? import.meta.env.VITE_ASSET_BASE_URL : ''; 
    return ASSET_BASE_URL_LOCAL ? `${ASSET_BASE_URL_LOCAL}/${bgUrl.replace(/^\//, '')}` : `/${bgUrl.replace(/^\//, '')}`;
  };
  
  const [draggingElement, setDraggingElement] = React.useState<string | null>(null);
  const [dragStartPos, setDragStartPos] = React.useState<{ x: number; y: number } | null>(null);
  const [elementStartPos, setElementStartPos] = React.useState<{ x: number; y: number } | null>(null);
  
  const cardStyle: React.CSSProperties = isPrintMode
    ? {
        width: `${CARD_PHYSICAL_WIDTH_CM}cm`,
        height: `${CARD_PHYSICAL_HEIGHT_CM}cm`,
        backgroundImage: backgroundImage ? `url(${resolvedBackgroundImage(backgroundImage)})` : undefined,
        backgroundColor: backgroundImage ? undefined : '#FFFFFF', 
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
        position: 'relative',
        overflow: 'visible', 
        border: '0.5pt solid #DDD', 
        WebkitPrintColorAdjust: 'exact', 
        printColorAdjust: 'exact',       
      }
    : {
        width: `${CARD_PREVIEW_WIDTH_PX}px`,
        height: `${CARD_PREVIEW_HEIGHT_PX}px`,
        backgroundImage: backgroundImage ? `url(${resolvedBackgroundImage(backgroundImage)})` : undefined,
        backgroundColor: backgroundImage ? undefined : '#E0E0E0', 
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 6px 18px rgba(0,0,0,0.15)',
        borderRadius: '10px',
        border: '1px solid #ccc'
      };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement | HTMLImageElement>, field: CardField) => {
    if (!onElementDrag || !field.isDraggable || !field.isAbsolutePositioned || side === 'back') return;
    e.preventDefault();
    setDraggingElement(field.id);
    const previewCardElement = document.getElementById(elementId || `card-preview-${side}`);
    if (previewCardElement) {
        const rect = previewCardElement.getBoundingClientRect();
        setDragStartPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setElementStartPos({ x: field.x || 0, y: field.y || 0 });
        if (onElementClick) onElementClick(field.id);
    }
  };
  
  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingElement || !dragStartPos || !elementStartPos || !onElementDrag) return;
      const previewCardElement = document.getElementById(elementId || `card-preview-${side}`);
      if (!previewCardElement) return;

      const rect = previewCardElement.getBoundingClientRect();
      const currentMouseX = e.clientX - rect.left;
      const currentMouseY = e.clientY - rect.top;

      const dx = currentMouseX - dragStartPos.x;
      const dy = currentMouseY - dragStartPos.y;
      
      let newX = elementStartPos.x + dx;
      let newY = elementStartPos.y + dy;

      const field = settings.fields.find(f => f.id === draggingElement);
      const elWidth = field?.width || 50;
      const elHeight = field?.height || 50;

      newX = Math.max(0, Math.min(newX, CARD_PREVIEW_WIDTH_PX - elWidth));
      newY = Math.max(0, Math.min(newY, CARD_PREVIEW_HEIGHT_PX - elHeight));

      onElementDrag(draggingElement, Math.round(newX), Math.round(newY));
    };

    const handleMouseUp = () => {
      setDraggingElement(null);
      setDragStartPos(null);
      setElementStartPos(null);
    };

    if (draggingElement) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingElement, dragStartPos, elementStartPos, onElementDrag, settings.fields, side, elementId]);


  const renderField = (field: CardField, index: number): React.ReactNode[] => {
    const elementsToRender: React.ReactNode[] = [];
    
    const resolvedStudentPhotoUrlFromFunc = student ? getResolvedStudentPhotoUrl(student) : undefined;
    
    const isSelected = !isPrintMode && selectedElementId === field.id && field.isAbsolutePositioned;
    
    const labelBaseY = settings.labelConfig.startY + (index * settings.labelConfig.verticalSpacing);
    const dataBaseY = (settings.dataConfig.startY ?? settings.labelConfig.startY) + 
                      (index * (settings.dataConfig.verticalSpacing ?? settings.labelConfig.verticalSpacing));


    if (field.dataKey === 'photo') {
      const photoSrc = resolvedStudentPhotoUrlFromFunc || 'https://via.placeholder.com/100x120/CCCCCC/FFFFFF?text=Foto';
      const photoX = field.x || 0;
      const photoY = field.y || 0;
      const photoWidth = field.width || 80;
      const photoHeight = field.height || 100;
      
      const photoElementStyle: React.CSSProperties = {
        position: 'absolute',
        left: isPrintMode ? `${(photoX / CARD_PREVIEW_WIDTH_PX) * CARD_PHYSICAL_WIDTH_CM}cm` : `${photoX}px`,
        top: isPrintMode ? `${(photoY / CARD_PREVIEW_HEIGHT_PX) * CARD_PHYSICAL_HEIGHT_CM}cm` : `${photoY}px`,
        width: isPrintMode ? `${(photoWidth / CARD_PREVIEW_WIDTH_PX) * CARD_PHYSICAL_WIDTH_CM}cm` : `${photoWidth}px`,
        height: isPrintMode ? `${(photoHeight / CARD_PREVIEW_HEIGHT_PX) * CARD_PHYSICAL_HEIGHT_CM}cm` : `${photoHeight}px`,
        objectFit: 'cover',
        cursor: (onElementClick || (onElementDrag && field.isDraggable)) && side === 'front' ? 'pointer' : 'default',
        border: isSelected && side === 'front' ? '1.5px solid #3b82f6' : '0.5px solid #bbb',
        userSelect: 'none',
        boxSizing: 'border-box',
        padding: isSelected && side === 'front' ? '2px' : '0px',
        backgroundColor: isSelected && side === 'front' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
        borderRadius: isSelected && side === 'front' ? '3px' : '0px'
      };
      elementsToRender.push(
        <img
          key={field.id}
          src={photoSrc}
          alt={field.labelText || 'Foto Siswa'}
          title={field.labelText || 'Foto Siswa'}
          style={photoElementStyle}
          onClick={() => onElementClick && field.isDraggable && side === 'front' && onElementClick(field.id)}
          onMouseDown={(e: React.MouseEvent<HTMLImageElement>) => handleMouseDown(e, field)}
          draggable="false"
          crossOrigin={isPrintMode ? "anonymous" : undefined}
        />
      );
    } else if (field.dataKey === 'customFixedText') {
        const labelY = field.isAbsolutePositioned ? (field.y || 0) : labelBaseY;
        const labelX = field.isAbsolutePositioned ? (field.x || 0) : settings.labelConfig.startX;

        const labelFontSizePt = settings.labelConfig.style.fontSize;
        const labelPreviewFontSizePx = labelFontSizePt * (96/72);

        const labelStyle: React.CSSProperties = {
            position: 'absolute',
            left: isPrintMode ? `${(labelX / CARD_PREVIEW_WIDTH_PX) * CARD_PHYSICAL_WIDTH_CM}cm` : `${labelX}px`,
            top: isPrintMode ? `${(labelY / CARD_PREVIEW_HEIGHT_PX) * CARD_PHYSICAL_HEIGHT_CM}cm` : `${labelY}px`,
            fontFamily: settings.labelConfig.style.fontFamily,
            fontSize: isPrintMode ? `${labelFontSizePt}pt` : `${labelPreviewFontSizePx}px`,
            color: settings.labelConfig.style.color,
            fontWeight: settings.labelConfig.style.fontWeight,
            userSelect: 'none',
            whiteSpace: 'nowrap',
            lineHeight: 1.2, 
        };
        elementsToRender.push(
            <div key={`${field.id}-fixedtext`} style={labelStyle} title={field.labelText || field.fixedTextValue}>
                {field.fixedTextValue || field.labelText || ''}
            </div>
        );
    } else { 
      const labelFontSizePt = settings.labelConfig.style.fontSize;
      const labelPreviewFontSizePx = labelFontSizePt * (96/72);
      const labelStyle: React.CSSProperties = {
        position: 'absolute',
        left: isPrintMode ? `${(settings.labelConfig.startX / CARD_PREVIEW_WIDTH_PX) * CARD_PHYSICAL_WIDTH_CM}cm` : `${settings.labelConfig.startX}px`,
        top: isPrintMode ? `${(labelBaseY / CARD_PREVIEW_HEIGHT_PX) * CARD_PHYSICAL_HEIGHT_CM}cm` : `${labelBaseY}px`,
        fontFamily: settings.labelConfig.style.fontFamily,
        fontSize: isPrintMode ? `${labelFontSizePt}pt` : `${labelPreviewFontSizePx}px`,
        color: settings.labelConfig.style.color,
        fontWeight: settings.labelConfig.style.fontWeight,
        userSelect: 'none',
        whiteSpace: 'nowrap',
        lineHeight: 1.2, 
      };
      elementsToRender.push(
        <div key={`${field.id}-label`} style={labelStyle} title={field.labelText}>
          {field.labelText || ''}
        </div>
      );

      let dataValue: string | undefined = '';
      if (student) {
        if (field.dataKey === 'tglLahir' && student.tglLahir) {
             try {
                const date = new Date(student.tglLahir);
                dataValue = !isNaN(date.getTime()) ? date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : student.tglLahir;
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
            dataValue = (student as PrintStudent).actualKelasName || getClassNameById(student.kelasId);
        } else { 
            dataValue = student[field.dataKey as keyof Student] as string;
        }
      }
      if (!dataValue && !student) { 
         dataValue = `[${field.labelText}]`;
      }

      const dataFontSizePt = settings.dataConfig.style.fontSize;
      const dataPreviewFontSizePx = dataFontSizePt * (96/72);
      const dataElementStyle: React.CSSProperties = {
        position: 'absolute',
        left: isPrintMode ? `${(settings.dataConfig.startX / CARD_PREVIEW_WIDTH_PX) * CARD_PHYSICAL_WIDTH_CM}cm` : `${settings.dataConfig.startX}px`,
        top: isPrintMode ? `${(dataBaseY / CARD_PREVIEW_HEIGHT_PX) * CARD_PHYSICAL_HEIGHT_CM}cm` : `${dataBaseY}px`,
        fontFamily: settings.dataConfig.style.fontFamily,
        fontSize: isPrintMode ? `${dataFontSizePt}pt` : `${dataPreviewFontSizePx}px`,
        color: settings.dataConfig.style.color,
        fontWeight: settings.dataConfig.style.fontWeight,
        userSelect: 'none',
        whiteSpace: isPrintMode ? 'normal' : 'nowrap', 
        maxWidth: settings.dataConfig.maxWidth ? (isPrintMode ? `${(settings.dataConfig.maxWidth / CARD_PREVIEW_WIDTH_PX) * CARD_PHYSICAL_WIDTH_CM}cm` : `${settings.dataConfig.maxWidth}px`) : 'auto',
        overflow: isPrintMode ? 'visible' : 'hidden', 
        textOverflow: isPrintMode ? 'clip' : 'ellipsis', 
        width: 'auto', 
        lineHeight: 1.2, 
      };
       elementsToRender.push(
        <div key={`${field.id}-data`} style={dataElementStyle} title={dataValue}>
          {dataValue || ''}
        </div>
      );

      if (settings.colonConfig.globalX !== undefined) {
        const colonY = labelBaseY; 
        const colonStyle: React.CSSProperties = {
            position: 'absolute',
            left: isPrintMode ? `${(settings.colonConfig.globalX / CARD_PREVIEW_WIDTH_PX) * CARD_PHYSICAL_WIDTH_CM}cm` : `${settings.colonConfig.globalX}px`,
            top: isPrintMode ? `${(colonY / CARD_PREVIEW_HEIGHT_PX) * CARD_PHYSICAL_HEIGHT_CM}cm` : `${colonY}px`,
            fontFamily: settings.dataConfig.style.fontFamily, 
            fontSize: isPrintMode ? `${dataFontSizePt}pt` : `${dataPreviewFontSizePx}px`,
            color: settings.dataConfig.style.color,
            fontWeight: settings.dataConfig.style.fontWeight,
            userSelect: 'none',
            whiteSpace: 'nowrap',
            lineHeight: 1.2, 
        };
        elementsToRender.push(
            <div key={`${field.id}-colon`} style={colonStyle}>:</div>
        );
      }
    }
    return elementsToRender;
  };
  
  const componentElements = side === 'front' && settings?.fields
    ? settings.fields.map((field, index) => renderField(field, index)).flat().filter(Boolean)
    : [];

  if (!settings) { // Handle case where settings might be null during initial load
    return (
        <div style={cardStyle} className="flex justify-center items-center">
            <p className="text-gray-500">Memuat pengaturan kartu...</p>
        </div>
    );
  }

  return (
    <div 
        id={elementId || `card-preview-${side}`} 
        style={cardStyle} 
        className={`card-preview-renderer select-none ${draggingElement && side === 'front' && settings.fields.find(f => f.id === draggingElement)?.isDraggable ? 'cursor-grabbing' : ''}`}
    >
      {componentElements}
    </div>
  );
};

export default CardPreviewRenderer;
