
'use strict';
const { Model } = require('sequelize');
const { v4: uuidv4 } = require('uuid');

module.exports = (sequelize, DataTypes) => {
  class Student extends Model {
    static associate(models) {
      Student.belongsTo(models.Class, {
        foreignKey: 'kelasId',
        as: 'classDetails' // Alias untuk relasi, bisa di-include saat query
      });
    }
  }
  Student.init({
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      defaultValue: () => `s-${uuidv4()}` // Menggunakan UUID untuk ID
    },
    nis: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true
    },
    nama: {
      type: DataTypes.STRING,
      allowNull: false
    },
    tempatLahir: DataTypes.STRING,
    tglLahir: DataTypes.DATEONLY, // Menyimpan hanya tanggal, tanpa waktu
    jenisKelamin: DataTypes.ENUM('Laki-laki', 'Perempuan'),
    agama: DataTypes.STRING(50),
    alamat: DataTypes.TEXT,
    kelasId: {
      type: DataTypes.STRING, // Harus STRING karena Class.id juga STRING
      references: {
        model: 'Classes', // Nama tabel, bukan nama model
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL' // Atau 'CASCADE' jika ingin menghapus siswa saat kelas dihapus
    },
    fotoUrl: { // Path relatif ke foto, atau URL lengkap jika di cloud storage
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'Student',
    tableName: 'Students', // Eksplisit nama tabel
  });
  return Student;
};
