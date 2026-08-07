
'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('CardSettings', {
      id: {
        allowNull: false,
        primaryKey: true,
        type: Sequelize.INTEGER,
        defaultValue: 1, // Pastikan default value di migrasi jika model punya
        autoIncrement: false
      },
      frontImageUrl: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      backImageUrl: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      labelConfig: {
        type: Sequelize.JSON,
        allowNull: false
      },
      dataConfig: {
        type: Sequelize.JSON,
        allowNull: false
      },
      colonConfig: {
        type: Sequelize.JSON,
        allowNull: false
      },
      fields: {
        type: Sequelize.JSON,
        allowNull: false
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
    await queryInterface.dropTable('CardSettings');
  }
};
