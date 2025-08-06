// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const { Sequelize } = require('sequelize');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'dev.db');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: dbPath,
  logging: false,
  define: {
    timestamps: true
  }
});

const ModuleConfig = require('./models/ModuleConfig')(sequelize, Sequelize.DataTypes);
const Permission = require('./models/Permission')(sequelize, Sequelize.DataTypes);
const Warning = require('./models/Warning')(sequelize, Sequelize.DataTypes);

const models = {
  ModuleConfig,
  Permission,
  Warning
};

const initializeDatabase = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
    
    await sequelize.sync({ alter: true });
    console.log('✅ Database models synchronized.');
    
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
};

module.exports = {
  sequelize,
  models,
  initializeDatabase
}; 