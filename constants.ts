
export const CARD_PREVIEW_WIDTH_PX = 325; // Approx 8.6cm at 96DPI (3.779 px/mm)
export const CARD_PREVIEW_HEIGHT_PX = 204; // Approx 5.4cm at 96DPI (3.779 px/mm) - slightly adjusted for common aspect ratio. Original brief was 5.6cm, this is closer to CR80 height.

export const CARD_PHYSICAL_WIDTH_CM = 8.7; // Updated from 8.6
export const CARD_PHYSICAL_HEIGHT_CM = 5.6; // Updated from 5.4

export const AVAILABLE_FONTS = [
  'Arial', 'Verdana', 'Times New Roman', 'Courier New', 'Georgia', 'Inter', 'Tahoma', 'Helvetica'
];

export const DEFAULT_FONT_SIZE_PT = 10;
export const DEFAULT_FONT_COLOR = '#000000';
export const DEFAULT_FONT_FAMILY = 'Arial';
export const DEFAULT_FONT_WEIGHT = 'normal';

// ADMIN_USERNAME and ADMIN_PASSWORD removed as login is now handled by backend

export const HORIZONTAL_GAP_BETWEEN_CARD_FACES_MM = 10; // 1cm gap for PDF layout
export const VERTICAL_GAP_BETWEEN_CARD_SETS_MM = 1;     // 0.1cm gap for PDF layout (MODIFIED from 5 to 1)