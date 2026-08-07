export interface Student {
  id: string;
  nis: string;
  nama: string;
  tempatLahir: string;
  tglLahir: string; // YYYY-MM-DD
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  agama: string;
  alamat: string;
  kelasId: string; // Refers to Kelas.id
  fotoUrl?: string; // base64 or URL. Prioritize base64 from uploadedPhotos
}

export interface Kelas {
  id: string;
  nama: string;
}

export interface TextElementStyle {
  fontFamily: string;
  fontSize: number; // pt
  color: string;
  fontWeight: 'normal' | 'bold';
}

export interface CardField {
  id: string; // Unique ID for this field instance
  dataKey: keyof Student | 'kelasName' | 'photo' | 'customFixedText'; // Identifies the data source
  
  labelText?: string; // e.g., "NIS", "Nama Siswa". Used for the label part of the field.
  fixedTextValue?: string; // Actual text if dataKey is 'customFixedText'

  // Properties for images (dataKey: 'photo') or elements with absolute positioning
  isAbsolutePositioned?: boolean; // If true, uses x, y, width, height below. Otherwise, flows.
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  isDraggable?: boolean; // Typically for absolutely positioned items
}

export interface CardSettings {
  frontImageUrl?: string;
  backImageUrl?: string;

  labelConfig: {
    startX: number;
    startY: number;
    verticalSpacing: number;
    style: TextElementStyle;
  };

  dataConfig: {
    startX: number;
    startY?: number; // Optional: Y position for the first data field. If undefined, aligns with labelConfig.startY
    verticalSpacing?: number; // Optional: Vertical spacing for data fields. If undefined, aligns with labelConfig.verticalSpacing
    maxWidth?: number; // Optional: Max width for data text in pixels (for preview)
    style: TextElementStyle;
  };
  
  colonConfig: {
    globalX: number;
    // Colon style (font, size, color) will inherit from dataConfig.style
  };

  fields: CardField[];
}

export interface PrintStudent extends Student {
  // Resolved data for printing
  actualFotoUrl?: string; // Resolved photo URL (prioritizing uploaded photos)
  actualKelasName?: string; // Resolved class name
}

// For drag and drop palette in card settings editor
export interface DraggableItem {
  id: string; // e.g., 'el-nama'
  type: 'studentDataField' | 'customTextField' | 'photoField'; // Aligned with CardField's purpose
  label: string; // "Nama Siswa", "Teks Kustom", "Foto Siswa"
  dataKey: keyof Student | 'kelasName' | 'photo' | 'customFixedText';
  defaultLabelText?: string; // For studentDataField, e.g., "Nama"
  defaultFixedText?: string; // For customTextField
  defaultWidth?: number; // For photoField
  defaultHeight?: number; // For photoField
}