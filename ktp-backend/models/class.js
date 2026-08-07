
'use strict';
const { Model } = require('sequelize');
const { v4: uuidv4 } = require('uuid');

module.exports = (sequelize, DataTypes) => {
  class Class extends Model {
    static associate(models) {
      Class.hasMany(models.Student, {
        foreignKey: 'kelasId',
        as: 'students'
      });
    }
  }
  Class.init({
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      defaultValue: () => `k-${uuidv4()}` // Menggunakan UUID untuk ID
    },
    nama: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    }
  }, {
    sequelize,
    modelName: 'Class',
    tableName: 'Classes', // Eksplisit nama tabel
  });
  return Class;
};
