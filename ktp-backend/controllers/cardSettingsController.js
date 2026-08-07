
const { CardSetting } = require('../models');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const writeFileAsync = promisify(fs.writeFile);
const unlinkAsync = promisify(fs.unlink);

const CARD_BACKGROUND_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'card_backgrounds');

// Pastikan direktori uploads ada
if (!fs.existsSync(CARD_BACKGROUND_UPLOAD_DIR)){
    fs.mkdirSync(CARD_BACKGROUND_UPLOAD_DIR, { recursive: true });
}

const DEFAULT_CARD_ID = 1; // ID tetap untuk pengaturan kartu

// Helper: Fungsi untuk membuat pengaturan default jika tidak ada
const ensureDefaultSettings = async () => {
    let settings = await CardSetting.findByPk(DEFAULT_CARD_ID);
    if (!settings) {
        settings = await CardSetting.create({
            id: DEFAULT_CARD_ID, // Eksplisit set ID
            frontImageUrl: null, // Atau path ke default image jika ada
            backImageUrl: null,  // Atau path ke default image jika ada
            labelConfig: {
                startX: 80, startY: 68, verticalSpacing: 13,
                style: { fontFamily: 'Arial', fontSize: 6, color: '#000000', fontWeight: 'normal' }
            },
            dataConfig: {
                startX: 168, startY: 68, verticalSpacing: 13, maxWidth: 150,
                style: { fontFamily: 'Arial', fontSize: 7, color: '#000000', fontWeight: 'normal' }
            },
            colonConfig: { globalX: 160 },
            fields: [
                { id: 'field-nis', dataKey: 'nis', labelText: 'NIS' },
                { id: 'field-nama', dataKey: 'nama', labelText: 'Nama' },
                { id: 'field-ttl', dataKey: 'tempatLahir', labelText: 'Tempat, Tgl Lahir' },
                { id: 'field-jk', dataKey: 'jenisKelamin', labelText: 'Jenis Kelamin' },
                { id: 'field-agama', dataKey: 'agama', labelText: 'Agama' },
                { id: 'field-alamat', dataKey: 'alamat', labelText: 'Alamat' },
                { 
                  id: 'field-photo', dataKey: 'photo', labelText: 'Foto Siswa', 
                  isAbsolutePositioned: true, x: 7, y: 73, width: 62, height: 73, isDraggable: true 
                }
            ]
        });
    }
    return settings;
};


// @desc    Get current card settings
// @route   GET /api/v1/card-settings
// @access  Public (dibutuhkan untuk preview publik juga)
const getCardSettings = async (req, res, next) => {
  try {
    const settings = await ensureDefaultSettings();
    res.status(200).json(settings);
  } catch (error) {
    next(error);
  }
};

// @desc    Update card settings
// @route   PUT /api/v1/card-settings
// @access  Private (Admin)
const updateCardSettings = async (req, res, next) => {
  const { frontImageUrl, backImageUrl, labelConfig, dataConfig, colonConfig, fields } = req.body;
  
  // Validasi dasar
  if (!labelConfig || !dataConfig || !colonConfig || !fields) {
      return res.status(400).json({ message: "Data pengaturan tidak lengkap." });
  }

  try {
    let settings = await CardSetting.findByPk(DEFAULT_CARD_ID);
    if (!settings) {
      // Jika karena suatu hal record default terhapus, buat lagi
      settings = await ensureDefaultSettings(); 
    }
    
    // Update hanya field yang ada di body, biarkan yang lain (misal ID)
    settings.frontImageUrl = frontImageUrl !== undefined ? frontImageUrl : settings.frontImageUrl;
    settings.backImageUrl = backImageUrl !== undefined ? backImageUrl : settings.backImageUrl;
    settings.labelConfig = labelConfig;
    settings.dataConfig = dataConfig;
    settings.colonConfig = colonConfig;
    settings.fields = fields;

    await settings.save();
    res.status(200).json(settings);
  } catch (error) {
    next(error);
  }
};

// @desc    Upload background image for card (front or back)
// @route   POST /api/v1/card-settings/upload-background/:type (type: 'front' or 'back')
// @access  Private (Admin)
const uploadCardBackground = async (req, res, next) => {
    const { type } = req.params; // 'front' or 'back'
    const { imageBase64 } = req.body; // Menerima base64 dari frontend

    if (!imageBase64) {
        return res.status(400).json({ message: 'Tidak ada data gambar (base64) yang dikirim.' });
    }
    if (type !== 'front' && type !== 'back') {
        return res.status(400).json({ message: "Tipe gambar tidak valid (harus 'front' atau 'back')." });
    }

    try {
        let settings = await ensureDefaultSettings();

        // Ekstrak tipe data dan data base64
        const matches = imageBase64.match(/^data:(image\/(?:png|jpeg|jpg));base64,(.*)$/);
        if (!matches || matches.length !== 3) {
          return res.status(400).json({ message: 'Format data base64 tidak valid.' });
        }
        
        const mimeType = matches[1];
        const base64Data = matches[2];
        const extension = mimeType.split('/')[1];
        const filename = `card_bg_${type}_${Date.now()}.${extension}`;
        const filepath = path.join(CARD_BACKGROUND_UPLOAD_DIR, filename);

        // Hapus file lama jika ada
        const oldImageUrl = type === 'front' ? settings.frontImageUrl : settings.backImageUrl;
        if (oldImageUrl && oldImageUrl.startsWith('uploads/card_backgrounds/')) {
            const oldFilePath = path.join(__dirname, '..', oldImageUrl);
            if (fs.existsSync(oldFilePath)) {
                try { await unlinkAsync(oldFilePath); } catch (e) { console.warn("Gagal hapus bg lama:", e.message); }
            }
        }

        // Simpan file baru
        await writeFileAsync(filepath, base64Data, 'base64');
        const publicImageUrl = `uploads/card_backgrounds/${filename}`;

        if (type === 'front') {
            settings.frontImageUrl = publicImageUrl;
        } else {
            settings.backImageUrl = publicImageUrl;
        }
        await settings.save();

        res.status(200).json({ 
            message: `Gambar latar ${type === 'front' ? 'depan' : 'belakang'} berhasil diunggah.`, 
            imageUrl: publicImageUrl,
            settings: settings // Kirim kembali settings yang sudah diupdate
        });

    } catch (error) {
        // Jika error, coba hapus file yang mungkin terbuat
        if (filename && fs.existsSync(path.join(CARD_BACKGROUND_UPLOAD_DIR, filename))) {
            try { await unlinkAsync(path.join(CARD_BACKGROUND_UPLOAD_DIR, filename)); } catch (e) {}
        }
        next(error);
    }
};


module.exports = {
  getCardSettings,
  updateCardSettings,
  uploadCardBackground,
};
