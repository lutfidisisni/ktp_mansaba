
'use strict';

const fs = require('fs');
const path = require('path');
const Sequelize = require('sequelize');
const process = require('process');
const basename = path.basename(__filename);
const env = process.env.NODE_ENV || 'development';
// Muat konfigurasi dari config.json, lalu override dengan .env jika ada
const configJson = require(__dirname + '/../config/config.json')[env];

const dbConfig = {
  username: process.env.DB_USER !== undefined ? process.env.DB_USER : configJson.username,
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : configJson.password,
  database: process.env.DB_NAME || configJson.database,
  host: process.env.DB_HOST || configJson.host,
  port: process.env.DB_PORT || configJson.port || 3306,
  dialect: process.env.DB_DIALECT || configJson.dialect,
  logging: env === 'development' ? console.log : false,
  ...(configJson.dialectOptions && { dialectOptions: configJson.dialectOptions }) // for SSL etc.
};

const db = {};

let sequelize;
if (dbConfig.use_env_variable) { // Jika menggunakan URL koneksi dari environment variable
  sequelize = new Sequelize(process.env[dbConfig.use_env_variable], dbConfig);
} else {
  sequelize = new Sequelize(dbConfig.database, dbConfig.username, dbConfig.password, dbConfig);
}

fs
  .readdirSync(__dirname)
  .filter(file => {
    return (
      file.indexOf('.') !== 0 &&
      file !== basename &&
      file.slice(-3) === '.js' &&
      file.indexOf('.test.js') === -1
    );
  })
  .forEach(file => {
    const model = require(path.join(__dirname, file))(sequelize, Sequelize.DataTypes);
    db[model.name] = model;
  });

Object.keys(db).forEach(modelName => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
