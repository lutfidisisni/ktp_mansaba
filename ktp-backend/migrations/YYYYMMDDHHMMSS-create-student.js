
'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Students', {
      id: {
        allowNull: false,
        primaryKey: true,
        type: Sequelize.STRING
      },
      nis: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },
      nama: {
        type: Sequelize.STRING,
        allowNull: false
      },
      tempatLahir: {
        type: Sequelize.STRING
      },
      tglLahir: {
        type: Sequelize.DATEONLY
      },
      jenisKelamin: {
        type: Sequelize.ENUM('Laki-laki', 'Perempuan')
      },
      agama: {
        type: Sequelize.STRING(50)
      },
      alamat: {
        type: Sequelize.TEXT
      },
      kelasId: {
        type: Sequelize.STRING, // Harus STRING
        references: {
          model: 'Classes', // Nama tabel
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      fotoUrl: {
        type: Sequelize.STRING,
        allowNull: true
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('Students');
  }
};
