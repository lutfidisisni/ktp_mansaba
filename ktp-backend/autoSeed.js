'use strict';

const fs = require('fs');
const path = require('path');
const { Class, Student, CardSetting, User, sequelize } = require('./models');

/**
 * Otomatis melakukan seeding database jika database masih kosong saat backend dinyalakan
 */
async function autoSeedDatabase() {
  try {
    // Pastikan skema tabel sudah siap di database
    await sequelize.sync();

    const studentCount = await Student.count();
    const classCount = await Class.count();

    if (studentCount > 0 && classCount > 0) {
      console.log(`[AutoSeeder] Database sudah terisi (${studentCount} siswa, ${classCount} kelas). Seeding dilewati.`);
      return;
    }

    console.log('[AutoSeeder] Database kosong terdeteksi! Memulai proses seeding otomatis dari initial_seed.json...');
    const seedFilePath = path.join(__dirname, 'data', 'initial_seed.json');

    if (!fs.existsSync(seedFilePath)) {
      console.warn('[AutoSeeder] File data/initial_seed.json tidak ditemukan. Seeding dilewati.');
      return;
    }

    const rawData = fs.readFileSync(seedFilePath, 'utf8');
    const seedData = JSON.parse(rawData);
    const data = seedData.data || seedData;

    const classes = data.classes || [];
    const students = data.students || [];
    const cardSettings = data.cardSettings || [];
    const users = data.users || [];

    const transaction = await sequelize.transaction();
    try {
      // 1. Seed Classes
      for (const cls of classes) {
        if (!cls.id || !cls.nama) continue;
        await Class.upsert({
          id: cls.id,
          nama: cls.nama,
          createdAt: cls.createdAt || new Date(),
          updatedAt: cls.updatedAt || new Date()
        }, { transaction });
      }
      console.log(`[AutoSeeder] Berhasil memuat ${classes.length} kelas.`);

      // 2. Seed Students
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
      }
      console.log(`[AutoSeeder] Berhasil memuat ${students.length} data siswa.`);

      // 3. Seed CardSettings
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
      }
      console.log(`[AutoSeeder] Berhasil memuat template pengaturan kartu.`);

      // 4. Seed Users
      for (const u of users) {
        if (!u.username || !u.password) continue;
        const existingUser = await User.findOne({ where: { username: u.username }, transaction });
        if (!existingUser) {
          await User.create({
            id: u.id,
            username: u.username,
            password: u.password,
            createdAt: u.createdAt || new Date(),
            updatedAt: u.updatedAt || new Date()
          }, { transaction, hooks: false });
        }
      }
      console.log(`[AutoSeeder] Berhasil memuat akun pengguna.`);

      await transaction.commit();
      console.log('[AutoSeeder] 🎉 Auto-seeding database selesai dengan sukses!');
    } catch (err) {
      await transaction.rollback();
      console.error('[AutoSeeder] Gagal melakukan auto-seeding:', err);
    }
  } catch (error) {
    console.error('[AutoSeeder] Error saat menjalankan auto-seeder:', error);
  }
}

module.exports = { autoSeedDatabase };
