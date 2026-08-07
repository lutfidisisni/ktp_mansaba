'use strict';

const { Class, Student, CardSetting, User, sequelize } = require('../models');

/**
 * Export seluruh data database ke format JSON
 */
exports.exportBackup = async (req, res) => {
  try {
    const classes = await Class.findAll({ raw: true });
    const students = await Student.findAll({ raw: true });
    const cardSettings = await CardSetting.findAll({ raw: true });
    const users = await User.findAll({
      attributes: ['id', 'username', 'password', 'createdAt', 'updatedAt'],
      raw: true
    });

    const backupPayload = {
      app: 'KTS MA NU 01 Banyuputih',
      version: '1.0',
      exportDate: new Date().toISOString(),
      summary: {
        totalClasses: classes.length,
        totalStudents: students.length,
        totalCardSettings: cardSettings.length,
        totalUsers: users.length
      },
      data: {
        classes,
        students,
        cardSettings,
        users
      }
    };

    const dateStr = new Date().toISOString().slice(0, 10);
    const timeStr = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
    const filename = `backup_kts_mansaba_${dateStr}_${timeStr}.json`;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).json(backupPayload);
  } catch (error) {
    console.error('Error saat export backup JSON:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal membuat file backup: ' + error.message
    });
  }
};

/**
 * Restore database dari payload JSON
 */
exports.restoreBackup = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const payload = req.body;

    // Normalisasi struktur payload
    const sourceData = payload.data || payload;
    const classes = sourceData.classes || [];
    const students = sourceData.students || [];
    const cardSettings = sourceData.cardSettings || [];
    const users = sourceData.users || [];
    const mode = req.body.mode || 'replace'; // 'replace' atau 'merge'

    if (!Array.isArray(classes) && !Array.isArray(students)) {
      await transaction.rollback();
      return res.status(400).json({
        status: 'error',
        message: 'Format file JSON tidak valid. Data kelas atau siswa tidak ditemukan.'
      });
    }

    if (mode === 'replace') {
      // Hapus data siswa terlebih dahulu karena memiliki foreign key ke kelas
      await Student.destroy({ where: {}, truncate: false, transaction });
      await Class.destroy({ where: {}, truncate: false, transaction });
    }

    let restoredClassesCount = 0;
    let restoredStudentsCount = 0;
    let restoredCardSettingsCount = 0;
    let restoredUsersCount = 0;

    // 1. Restore Classes
    if (classes.length > 0) {
      for (const cls of classes) {
        if (!cls.id || !cls.nama) continue;
        await Class.upsert({
          id: cls.id,
          nama: cls.nama,
          createdAt: cls.createdAt || new Date(),
          updatedAt: cls.updatedAt || new Date()
        }, { transaction });
        restoredClassesCount++;
      }
    }

    // 2. Restore Students
    if (students.length > 0) {
      for (const st of students) {
        if (!st.nis || !st.nama) continue;
        await Student.upsert({
          id: st.id,
          nis: st.nis,
          nama: st.nama,
          tempatLahir: st.tempatLahir || null,
          tglLahir: st.tglLahir || null,
          jenisKelamin: st.jenisKelamin || null,
          agama: st.agama || null,
          alamat: st.alamat || null,
          kelasId: st.kelasId || null,
          fotoUrl: st.fotoUrl || null,
          createdAt: st.createdAt || new Date(),
          updatedAt: st.updatedAt || new Date()
        }, { transaction });
        restoredStudentsCount++;
      }
    }

    // 3. Restore CardSettings
    if (cardSettings.length > 0) {
      for (const cs of cardSettings) {
        const id = cs.id || 1;
        await CardSetting.upsert({
          id: id,
          frontImageUrl: cs.frontImageUrl || null,
          backImageUrl: cs.backImageUrl || null,
          labelConfig: typeof cs.labelConfig === 'string' ? JSON.parse(cs.labelConfig) : cs.labelConfig,
          dataConfig: typeof cs.dataConfig === 'string' ? JSON.parse(cs.dataConfig) : cs.dataConfig,
          colonConfig: typeof cs.colonConfig === 'string' ? JSON.parse(cs.colonConfig) : cs.colonConfig,
          fields: typeof cs.fields === 'string' ? JSON.parse(cs.fields) : cs.fields,
          createdAt: cs.createdAt || new Date(),
          updatedAt: cs.updatedAt || new Date()
        }, { transaction });
        restoredCardSettingsCount++;
      }
    }

    // 4. Restore Users (Optional - preserve existing password hashes with hooks: false)
    if (users.length > 0) {
      for (const u of users) {
        if (!u.username || !u.password) continue;
        const existing = await User.findOne({ where: { username: u.username }, transaction });
        if (!existing) {
          await User.create({
            id: u.id,
            username: u.username,
            password: u.password,
            createdAt: u.createdAt || new Date(),
            updatedAt: u.updatedAt || new Date()
          }, { transaction, hooks: false });
          restoredUsersCount++;
        }
      }
    }

    await transaction.commit();

    return res.status(200).json({
      status: 'success',
      message: 'Restore data berhasil diselesaikan.',
      stats: {
        classes: restoredClassesCount,
        students: restoredStudentsCount,
        cardSettings: restoredCardSettingsCount,
        users: restoredUsersCount
      }
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error saat restore backup JSON:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal memulihkan data: ' + error.message
    });
  }
};
