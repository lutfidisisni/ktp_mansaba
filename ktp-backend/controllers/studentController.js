const { Student, Class, sequelize } = require('../models');
const { Op } = require('sequelize');
const xlsx = require('xlsx');

// Helper untuk validasi data siswa (disesuaikan untuk menerima kelasId yang sudah divalidasi)
const validateStudentData = (data, isEditing = false, existingNisList = [], currentNisForEdit = null) => {
    const errors = {};
    if (!data.nis || String(data.nis).trim() === '') errors.nis = 'NIS tidak boleh kosong.';
    else if (!/^\d+$/.test(String(data.nis).trim())) errors.nis = 'NIS harus berupa angka.';
    else {
        const nisToCheck = String(data.nis).trim();
        if (isEditing) {
            if (nisToCheck !== currentNisForEdit && existingNisList.includes(nisToCheck)) {
                errors.nis = `NIS ${nisToCheck} sudah terdaftar untuk siswa lain.`;
            }
        } else {
            if (existingNisList.includes(nisToCheck)) {
                errors.nis = `NIS ${nisToCheck} sudah terdaftar.`;
            }
        }
    }

    if (!data.nama || String(data.nama).trim() === '') errors.nama = 'NAMA_LENGKAP tidak boleh kosong.';
    
    // Validasi kelasId sekarang lebih sederhana karena sudah di-resolve sebelumnya
    if (!data.kelasId) errors.kelasId = 'NAMA_KELAS tidak valid atau tidak ditemukan.';
    
    if (data.tglLahir) {
        if (data.tglLahir instanceof Date && !isNaN(data.tglLahir)) {
             // Already a valid date
        } else if (typeof data.tglLahir === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(data.tglLahir)) {
            errors.tglLahir = 'Format TANGGAL_LAHIR harus YYYY-MM-DD atau tanggal valid Excel.';
        } else if (typeof data.tglLahir === 'number') { // Excel date serial number
            // Will be converted later, assume valid for now
        } else if (typeof data.tglLahir !== 'string' && typeof data.tglLahir !== 'number' && data.tglLahir !== null) {
            errors.tglLahir = 'Format TANGGAL_LAHIR tidak valid.';
        }
    }


    const validJenisKelamin = ['Laki-laki', 'Perempuan', 'L', 'P'];
    if (data.jenisKelamin && !validJenisKelamin.includes(data.jenisKelamin) && !validJenisKelamin.map(v => v.toLowerCase()).includes(String(data.jenisKelamin).toLowerCase()) ) {
        errors.jenisKelamin = "JENIS_KELAMIN harus 'Laki-laki' atau 'Perempuan' (atau 'L'/'P').";
    }

    return errors;
};

const convertExcelDate = (excelSerialDate) => {
    if (typeof excelSerialDate !== 'number' || isNaN(excelSerialDate)) return null;
    try {
        const date = new Date(Date.UTC(1900, 0, excelSerialDate - 1));
        const year = date.getUTCFullYear();
        const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
        const day = date.getUTCDate().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch (e) {
        return null;
    }
};

const getAllStudents = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, searchTerm, filterClassId } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = {};
    if (searchTerm) {
      whereClause = {
        ...whereClause,
        [Op.or]: [
          // Gunakan LOWER untuk case-insensitive search jika database Anda case-sensitive by default
          sequelize.where(sequelize.fn('LOWER', sequelize.col('Student.nama')), 'LIKE', '%' + searchTerm.toLowerCase() + '%'),
          { nis: { [Op.like]: `%${searchTerm}%` } } 
        ]
      };
    }
    if (filterClassId) {
      whereClause = { ...whereClause, kelasId: filterClassId };
    }

    const { count, rows } = await Student.findAndCountAll({
      where: whereClause,
      include: [{ model: Class, as: 'classDetails', attributes: ['id', 'nama'] }],
      order: [['nama', 'ASC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
    });

    res.status(200).json({
      totalItems: count,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      students: rows
    });
  } catch (error) {
    next(error);
  }
};

const createStudent = async (req, res, next) => {
  const studentData = req.body;
  try {
    const existingNisList = (await Student.findAll({ attributes: ['nis'] })).map(s => s.nis);
    const validationErrors = validateStudentData(studentData, false, existingNisList);
    if (Object.keys(validationErrors).length > 0) {
        return res.status(400).json({ message: 'Data tidak valid', errors: validationErrors });
    }

    const newStudent = await Student.create(studentData);
    const studentWithClass = await Student.findByPk(newStudent.id, {
        include: [{ model: Class, as: 'classDetails', attributes: ['id', 'nama'] }]
    });
    res.status(201).json(studentWithClass);
  } catch (error) {
    if (error.name === 'SequelizeForeignKeyConstraintError' && error.fields.includes('kelasId')) {
        return res.status(400).json({ message: 'ID Kelas tidak valid atau tidak ditemukan.', field: 'kelasId' });
    }
    next(error);
  }
};

const getStudentById = async (req, res, next) => {
  try {
    const student = await Student.findByPk(req.params.id, {
      include: [{ model: Class, as: 'classDetails', attributes: ['id', 'nama'] }]
    });
    if (!student) {
      return res.status(404).json({ message: 'Siswa tidak ditemukan' });
    }
    res.status(200).json(student);
  } catch (error) {
    next(error);
  }
};

const searchStudentPublic = async (req, res, next) => {
  const { q } = req.query;
  if (!q || q.trim() === '') {
    return res.status(400).json({ message: 'Harap masukkan NIS atau Nama Siswa untuk pencarian.' });
  }
  const trimmedQuery = q.trim();

  try {
    let student;
    if (/^\d+$/.test(trimmedQuery)) { // All digits, likely NIS
      student = await Student.findOne({
        where: { nis: trimmedQuery },
        include: [{ model: Class, as: 'classDetails', attributes: ['id', 'nama'] }]
      });
    } else { // Contains text, likely Name
      const students = await Student.findAll({
        where: {
          nama: {
            [Op.like]: `%${trimmedQuery}%`
          }
        },
        include: [{ model: Class, as: 'classDetails', attributes: ['id', 'nama'] }]
      });

      if (students.length === 1) {
        student = students[0];
      } else if (students.length > 1) {
        return res.status(409).json({ message: `Ditemukan beberapa siswa dengan nama tersebut. Harap gunakan NIS untuk hasil yang lebih spesifik.` });
      }
      // If students.length is 0, student remains undefined, will result in 404 below.
    }

    if (!student) {
      return res.status(404).json({ message: `Siswa dengan kriteria "${trimmedQuery}" tidak ditemukan.` });
    }

    const publicStudentData = {
        id: student.id, nis: student.nis, nama: student.nama,
        tempatLahir: student.tempatLahir, tglLahir: student.tglLahir,
        jenisKelamin: student.jenisKelamin, agama: student.agama,
        alamat: student.alamat, kelasId: student.kelasId, fotoUrl: student.fotoUrl,
        actualKelasName: student.classDetails ? student.classDetails.nama : null
    };
    res.status(200).json(publicStudentData);
  } catch (error) {
    next(error);
  }
};

const getStudentSuggestions = async (req, res, next) => {
  const { q } = req.query;
  if (!q || q.trim().length < 3 || /^\d+$/.test(q.trim())) {
    return res.status(200).json([]);
  }
  const trimmedQuery = q.trim();

  try {
    const students = await Student.findAll({
      where: {
        nama: {
          [Op.like]: `%${trimmedQuery}%`
        }
      },
      limit: 10,
      attributes: ['nis', 'nama'],
      order: [['nama', 'ASC']]
    });

    res.status(200).json(students);
  } catch (error) {
    next(error);
  }
};


const updateStudent = async (req, res, next) => {
  const studentData = req.body;
  try {
    const student = await Student.findByPk(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Siswa tidak ditemukan' });
    }

    const existingNisList = (await Student.findAll({ 
        attributes: ['nis'], 
        where: { id: { [Op.ne]: req.params.id } } 
    })).map(s => s.nis);

    const validationErrors = validateStudentData(studentData, true, existingNisList, student.nis);
    if (Object.keys(validationErrors).length > 0) {
        return res.status(400).json({ message: 'Data tidak valid', errors: validationErrors });
    }
    
    const { id, nis, ...updateableData } = studentData; // Ensure NIS cannot be updated this way
    await student.update(updateableData); // Update only allowed fields
    const updatedStudentWithClass = await Student.findByPk(student.id, {
        include: [{ model: Class, as: 'classDetails', attributes: ['id', 'nama'] }]
    });
    res.status(200).json(updatedStudentWithClass);
  } catch (error) {
     if (error.name === 'SequelizeForeignKeyConstraintError' && error.fields.includes('kelasId')) {
        return res.status(400).json({ message: 'ID Kelas tidak valid atau tidak ditemukan.', field: 'kelasId' });
    }
    next(error);
  }
};

const deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findByPk(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Siswa tidak ditemukan' });
    }
    await student.destroy();
    res.status(200).json({ message: 'Siswa berhasil dihapus' });
  } catch (error) {
    next(error);
  }
};

const importStudents = async (req, res, next) => {
    if (!req.file) {
        return res.status(400).json({ message: "Tidak ada file yang diunggah." });
    }

    try {
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer', cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = xlsx.utils.sheet_to_json(sheet, { header: 1, raw: false, dateNF: 'yyyy-mm-dd' });
        
        if (jsonData.length < 2) {
            return res.status(400).json({ message: "File XLSX kosong atau hanya berisi header." });
        }

        const headersExcel = jsonData[0].map(h => String(h).toUpperCase().trim().replace(/\s+/g, '_'));
        // Mapping from expected simplified headers to Excel headers for flexibility
        const headerMapping = {
            NIS: headersExcel.includes("NIS") ? "NIS" : null,
            NAMA_LENGKAP: headersExcel.includes("NAMA_LENGKAP") ? "NAMA_LENGKAP" : null,
            TEMPAT_LAHIR: headersExcel.includes("TEMPAT_LAHIR") ? "TEMPAT_LAHIR" : null,
            TANGGAL_LAHIR: headersExcel.includes("TANGGAL_LAHIR") ? "TANGGAL_LAHIR" : (headersExcel.includes("TANGGAL_LAHIR(YYYY-MM-DD)") ? "TANGGAL_LAHIR(YYYY-MM-DD)" : null),
            JENIS_KELAMIN: headersExcel.includes("JENIS_KELAMIN") ? "JENIS_KELAMIN" : (headersExcel.includes("JENIS_KELAMIN(LAKI-LAKI/PEREMPUAN)") ? "JENIS_KELAMIN(LAKI-LAKI/PEREMPUAN)" : null),
            AGAMA: headersExcel.includes("AGAMA") ? "AGAMA" : null,
            ALAMAT_LENGKAP: headersExcel.includes("ALAMAT_LENGKAP") ? "ALAMAT_LENGKAP" : null,
            NAMA_KELAS: headersExcel.includes("NAMA_KELAS") ? "NAMA_KELAS" : (headersExcel.includes("ID_KELAS") ? "ID_KELAS" : null) // Expect NAMA_KELAS, fallback to ID_KELAS
        };

        const requiredHeadersInternal = ['NIS', 'NAMA_LENGKAP', 'NAMA_KELAS']; // Internal keys we need
        for (const reqHeader of requiredHeadersInternal) {
            if (!headerMapping[reqHeader]) {
                 // Try to be more specific about which header is missing based on priority
                let missingExcelHeader = reqHeader;
                if(reqHeader === 'TANGGAL_LAHIR') missingExcelHeader = "TANGGAL_LAHIR atau TANGGAL_LAHIR(YYYY-MM-DD)";
                if(reqHeader === 'JENIS_KELAMIN') missingExcelHeader = "JENIS_KELAMIN atau JENIS_KELAMIN(LAKI-LAKI/PEREMPUAN)";
                if(reqHeader === 'NAMA_KELAS') missingExcelHeader = "NAMA_KELAS atau ID_KELAS";

                return res.status(400).json({ message: `Header "${missingExcelHeader}" tidak ditemukan di file XLSX.` });
            }
        }
        
        const studentsToImport = [];
        const importErrors = [];
        const existingNisList = (await Student.findAll({ attributes: ['nis'] })).map(s => String(s.nis));
        
        // Cache class names to IDs
        const classesFromDb = await Class.findAll({ attributes: ['id', 'nama'] });
        const classNameToIdMap = new Map();
        classesFromDb.forEach(cls => classNameToIdMap.set(String(cls.nama).trim().toLowerCase(), cls.id));

        for (let i = 1; i < jsonData.length; i++) {
            const row = jsonData[i];
            const studentDataRaw = {};
            headersExcel.forEach((excelHeader, index) => {
                studentDataRaw[excelHeader] = row[index] !== undefined ? row[index] : null;
            });

            let tglLahir = null;
            const tglLahirRaw = studentDataRaw[headerMapping.TANGGAL_LAHIR];
            if (tglLahirRaw) {
                 if (tglLahirRaw instanceof Date && !isNaN(tglLahirRaw)) {
                    const date = tglLahirRaw;
                    tglLahir = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
                } else if (typeof tglLahirRaw === 'number') {
                    tglLahir = convertExcelDate(tglLahirRaw);
                } else if (typeof tglLahirRaw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tglLahirRaw.trim())) {
                     tglLahir = tglLahirRaw.trim();
                } else if (typeof tglLahirRaw === 'string' && tglLahirRaw.trim() !== ''){
                     importErrors.push({ row: i + 1, nis: studentDataRaw[headerMapping.NIS] || 'N/A', field: 'TANGGAL_LAHIR', message: `Format tanggal tidak dikenali: ${tglLahirRaw}` });
                     continue;
                }
            }
            
            let jenisKelaminFormatted = null;
            const jenisKelaminRaw = studentDataRaw[headerMapping.JENIS_KELAMIN];
            if (jenisKelaminRaw) {
                const jkLower = String(jenisKelaminRaw).trim().toLowerCase();
                if (jkLower === 'l' || jkLower === 'laki-laki' || jkLower === 'laki laki') jenisKelaminFormatted = 'Laki-laki';
                else if (jkLower === 'p' || jkLower === 'perempuan') jenisKelaminFormatted = 'Perempuan';
                else {
                    importErrors.push({ row: i + 1, nis: studentDataRaw[headerMapping.NIS] || 'N/A', field: 'JENIS_KELAMIN', message: `Nilai tidak valid: ${jenisKelaminRaw}`});
                    continue;
                }
            }

            const namaKelasFromExcel = String(studentDataRaw[headerMapping.NAMA_KELAS] || '').trim();
            const kelasIdResolved = classNameToIdMap.get(namaKelasFromExcel.toLowerCase());

            const student = {
                nis: String(studentDataRaw[headerMapping.NIS] || '').trim(),
                nama: String(studentDataRaw[headerMapping.NAMA_LENGKAP] || '').trim(),
                tempatLahir: String(studentDataRaw[headerMapping.TEMPAT_LAHIR] || '').trim() || null,
                tglLahir: tglLahir,
                jenisKelamin: jenisKelaminFormatted,
                agama: String(studentDataRaw[headerMapping.AGAMA] || '').trim() || null,
                alamat: String(studentDataRaw[headerMapping.ALAMAT_LENGKAP] || '').trim() || null,
                kelasId: kelasIdResolved, // Use resolved ID
            };

            const validationErrors = validateStudentData(student, false, existingNisList);
            if (!kelasIdResolved && namaKelasFromExcel) { // Error if class name provided but not found
                 validationErrors.kelasId = `NAMA_KELAS "${namaKelasFromExcel}" tidak ditemukan.`;
            } else if (!namaKelasFromExcel && !kelasIdResolved) { // Error if NAMA_KELAS column is empty
                 validationErrors.kelasId = 'NAMA_KELAS tidak boleh kosong.';
            }


            if (Object.keys(validationErrors).length > 0) {
                const errorMessages = Object.entries(validationErrors)
                    .map(([field, msg]) => `${field.toUpperCase()}: ${msg}`)
                    .join('; ');
                importErrors.push({ row: i + 1, nis: student.nis || 'N/A', message: errorMessages });
            } else {
                studentsToImport.push(student);
                existingNisList.push(student.nis);
            }
        }

        let importedCount = 0;
        if (studentsToImport.length > 0) {
            const result = await Student.bulkCreate(studentsToImport, { validate: false, ignoreDuplicates: false });
            importedCount = result.length;
        }
        
        const summaryMessage = `Proses impor selesai. Berhasil mengimpor ${importedCount} siswa.`;
        if (importErrors.length > 0) {
            return res.status(207).json({ 
                message: summaryMessage + ` Terdapat ${importErrors.length} baris dengan error.`,
                importedCount,
                errors: importErrors,
                totalRowsProcessed: jsonData.length -1
            });
        }
        res.status(200).json({ message: summaryMessage, importedCount, errors: [], totalRowsProcessed: jsonData.length -1 });

    } catch (error) {
        console.error("Error importing students from XLSX:", error);
        next(error);
    }
};

const downloadImportTemplate = async (req, res, next) => {
    try {
        // Updated simplified headers for the template
        const headers = ["NIS", "NAMA_LENGKAP", "TEMPAT_LAHIR", "TANGGAL_LAHIR", "JENIS_KELAMIN", "AGAMA", "ALAMAT_LENGKAP", "NAMA_KELAS"];
        let exampleKelasNama = "Contoh Kelas X-1"; // Fallback example class name
        const firstClass = await Class.findOne({ order: [['nama', 'ASC']] });
        if (firstClass) {
            exampleKelasNama = firstClass.nama;
        }
        
        const exampleData = [
            ["123001", "Budi Santoso", "Jakarta", "2005-05-10", "Laki-laki", "Islam", "Jl. Mawar No. 1", exampleKelasNama],
            ["123002", "Ani Lestari", "Bandung", "2006-08-15", "Perempuan", "Kristen", "Jl. Melati No. 20", exampleKelasNama]
        ];

        const worksheetData = [headers, ...exampleData];
        const worksheet = xlsx.utils.aoa_to_sheet(worksheetData);
        
        const columnWidths = headers.map((header, i) => {
            let maxLength = String(header).length;
            worksheetData.forEach(row => {
                if (row[i]) {
                    const cellLength = String(row[i]).length;
                    if (cellLength > maxLength) maxLength = cellLength;
                }
            });
            return { wch: maxLength + 2 };
        });
        worksheet['!cols'] = columnWidths;

        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, "DataSiswa");

        const buffer = xlsx.write(workbook, { bookType: 'xlsx', type: 'buffer' });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=template_import_siswa.xlsx');
        res.send(buffer);

    } catch (error) {
        next(error);
    }
};

module.exports = {
  getAllStudents, createStudent, getStudentById, updateStudent, deleteStudent,
  importStudents, downloadImportTemplate, searchStudentPublic, getStudentSuggestions,
};