
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CardSetting extends Model {
    static associate(models) {
      // define association here
    }
  }
  CardSetting.init({
    id: { // Hanya satu baris, ID bisa tetap 1
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: false, // Karena kita hanya mau satu baris dengan ID tetap
      defaultValue: 1
    },
    frontImageUrl: { // Bisa path relatif atau base64 (jika kecil)
      type: DataTypes.TEXT,
      allowNull: true
    },
    backImageUrl: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    labelConfig: {
      type: DataTypes.JSON,
      allowNull: false
    },
    dataConfig: {
      type: DataTypes.JSON,
      allowNull: false
    },
    colonConfig: {
      type: DataTypes.JSON,
      allowNull: false
    },
    fields: { // Array dari CardField
      type: DataTypes.JSON,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'CardSetting',
    tableName: 'CardSettings', // Eksplisit nama tabel
  });
  return CardSetting;
};
