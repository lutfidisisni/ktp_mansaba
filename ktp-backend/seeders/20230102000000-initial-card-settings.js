
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    const DEFAULT_CARD_ID = 1;
    const existingSettings = await queryInterface.rawSelect('CardSettings', {
      where: { id: DEFAULT_CARD_ID },
    }, ['id']);

    if (!existingSettings) {
      await queryInterface.bulkInsert('CardSettings', [{
        id: DEFAULT_CARD_ID,
        frontImageUrl: null, 
        backImageUrl: null,
        labelConfig: JSON.stringify({
            startX: 80, startY: 68, verticalSpacing: 13,
            style: { fontFamily: 'Arial', fontSize: 6, color: '#000000', fontWeight: 'normal' }
        }),
        dataConfig: JSON.stringify({
            startX: 168, startY: 68, verticalSpacing: 13, maxWidth: 150,
            style: { fontFamily: 'Arial', fontSize: 7, color: '#000000', fontWeight: 'normal' }
        }),
        colonConfig: JSON.stringify({ globalX: 160 }),
        fields: JSON.stringify([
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
        ]),
        createdAt: new Date(),
        updatedAt: new Date()
      }], {});
      console.log('Pengaturan kartu default berhasil dibuat.');
    } else {
      console.log('Pengaturan kartu default sudah ada, seeder dilewati.');
    }
  },

  async down (queryInterface, Sequelize) {
    const DEFAULT_CARD_ID = 1;
    await queryInterface.bulkDelete('CardSettings', { id: DEFAULT_CARD_ID }, {});
  }
};
