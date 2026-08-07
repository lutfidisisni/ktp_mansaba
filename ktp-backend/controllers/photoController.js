
const { Student } = require('../models');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const writeFileAsync = promisify(fs.writeFile);
const unlinkAsync = promisify(fs.unlink);

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'student_photos');

// Pastikan direktori uploads ada
if (!fs.existsSync(UPLOAD_DIR)){
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// @desc    Upload photo for a student by NIS
// @route   POST /api/v1/photos/:nis
// @access  Private (Admin)
const uploadStudentPhoto = async (req, res, next) => {
  const { nis } = req.params;
  const { photoBase64 } = req.body; // Menerima base64 dari frontend

  if (!photoBase64) {
    return res.status(400).json({ message: 'Tidak ada data foto (base64) yang dikirim.' });
  }

  try {
    const student = await Student.findOne({ where: { nis } });
    if (!student) {
      return res.status(404).json({ message: `Siswa dengan NIS ${nis} tidak ditemukan.` });
    }

    // Ekstrak tipe data dan data base64
    const matches = photoBase64.match(/^data:(image\/(?:png|jpeg|jpg));base64,(.*)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ message: 'Format data base64 tidak valid.' });
    }
    
    const mimeType = matches[1];
    const base64Data = matches[2];
    const extension = mimeType.split('/')[1];
    const filename = `${nis}_${Date.now()}.${extension}`;
    const filepath = path.join(UPLOAD_DIR, filename);

    // Hapus foto lama jika ada (opsional, tergantung kebutuhan)
    if (student.fotoUrl) {
      const oldFilePath = path.join(__dirname, '..', student.fotoUrl); // Asumsi fotoUrl adalah path relatif
      if (fs.existsSync(oldFilePath) && student.fotoUrl.startsWith('uploads/student_photos/')) { // Hanya hapus jika di direktori yang benar
        try {
            await unlinkAsync(oldFilePath);
        } catch (delErr) {
            console.warn(`Gagal menghapus foto lama ${oldFilePath}:`, delErr.message);
        }
      }
    }
    
    // Simpan file baru
    await writeFileAsync(filepath, base64Data, 'base64');
    
    const publicFotoUrl = `uploads/student_photos/${filename}`; // Path relatif untuk disimpan di DB dan diakses dari frontend
    student.fotoUrl = publicFotoUrl;
    await student.save();

    res.status(200).json({ 
        message: 'Foto berhasil diunggah.', 
        nis: student.nis, 
        fotoUrl: publicFotoUrl, // Kirim URL relatif yang bisa diakses client
        studentId: student.id 
    });

  } catch (error) {
    console.error("Error uploading photo:", error);
    // Jika terjadi error saat menyimpan file, coba hapus file yang mungkin sebagian terbuat
    // (Ini contoh sederhana, error handling bisa lebih robust)
    if (filename && fs.existsSync(path.join(UPLOAD_DIR, filename))) {
        try { await unlinkAsync(path.join(UPLOAD_DIR, filename)); } catch (e) {}
    }
    next(error);
  }
};


// @desc    Get student photo by NIS (Served statically, but this endpoint can provide metadata or redirect)
// @route   GET /api/v1/photos/:nis
// @access  Public (jika foto disimpan di server dan disajikan statis)
const getStudentPhotoByNis = async (req, res, next) => {
  const { nis } = req.params;
  try {
    const student = await Student.findOne({ where: { nis } });
    if (!student || !student.fotoUrl) {
      // Kirim gambar placeholder jika foto tidak ada
      // return res.status(404).json({ message: 'Foto siswa tidak ditemukan.' });
      const placeholderPath = path.join(__dirname, '..', 'public_assets', 'placeholder-photo.png'); // Sediakan placeholder
      if (fs.existsSync(placeholderPath)) {
        return res.sendFile(placeholderPath);
      } else {
        return res.status(404).send('Foto siswa tidak ditemukan dan placeholder tidak tersedia.');
      }
    }
    // Frontend seharusnya mengakses via URL statis: `${BACKEND_URL}/${student.fotoUrl}`
    // Endpoint ini bisa digunakan untuk mengembalikan path atau info lainnya
    res.status(200).json({ nis: student.nis, fotoUrl: student.fotoUrl }); 
    // Atau jika ingin menyajikan file langsung dari sini (kurang efisien dibanding static serving)
    // const imagePath = path.join(__dirname, '..', student.fotoUrl);
    // if (fs.existsSync(imagePath)) {
    //   res.sendFile(imagePath);
    // } else {
    //   res.status(404).json({ message: 'File foto tidak ditemukan di server.' });
    // }
  } catch (error) {
    next(error);
  }
};


// @desc    Delete photo for a student by NIS
// @route   DELETE /api/v1/photos/:nis
// @access  Private (Admin)
const deleteStudentPhoto = async (req, res, next) => {
  const { nis } = req.params;
  try {
    const student = await Student.findOne({ where: { nis } });
    if (!student) {
      return res.status(404).json({ message: `Siswa dengan NIS ${nis} tidak ditemukan.` });
    }

    if (student.fotoUrl) {
      const filePath = path.join(__dirname, '..', student.fotoUrl); // Asumsi fotoUrl adalah path relatif
      if (fs.existsSync(filePath) && student.fotoUrl.startsWith('uploads/student_photos/')) {
        try {
            await unlinkAsync(filePath);
            console.log(`Foto ${filePath} berhasil dihapus.`);
        } catch (delErr) {
             console.error(`Gagal menghapus file foto ${filePath}:`, delErr.message);
             // Tetap lanjutkan untuk menghapus referensi di DB
        }
      } else {
        console.warn(`File foto tidak ditemukan di path: ${filePath} atau bukan di direktori yang aman.`);
      }
      student.fotoUrl = null;
      await student.save();
      res.status(200).json({ message: 'Foto siswa berhasil dihapus.' });
    } else {
      res.status(404).json({ message: 'Siswa ini tidak memiliki foto untuk dihapus.' });
    }
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadStudentPhoto,
  getStudentPhotoByNis,
  deleteStudentPhoto,
};
