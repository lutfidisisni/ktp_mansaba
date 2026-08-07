
'use strict';
const bcrypt = require('bcryptjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    const adminUsername = process.env.INITIAL_ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'password123'; // Ganti dengan password yang kuat
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(adminPassword, salt);

    // Cek apakah user admin sudah ada
    const existingAdmin = await queryInterface.rawSelect('Users', {
      where: { username: adminUsername },
    }, ['id']);

    if (!existingAdmin) {
      await queryInterface.bulkInsert('Users', [{
        username: adminUsername,
        password: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date()
      }], {});
      console.log(`User admin "${adminUsername}" berhasil dibuat dengan password default.`);
    } else {
      console.log(`User admin "${adminUsername}" sudah ada, seeder dilewati.`);
    }
  },

  async down (queryInterface, Sequelize) {
    const adminUsername = process.env.INITIAL_ADMIN_USERNAME || 'admin';
    await queryInterface.bulkDelete('Users', { username: adminUsername }, {});
  }
};
