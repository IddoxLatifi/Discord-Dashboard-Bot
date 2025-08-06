// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
module.exports = (sequelize, DataTypes) => {
  return sequelize.define('Permission', {
    guildId: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Discord Guild (Server) ID'
    },
    type: { 
      type: DataTypes.ENUM('user', 'role'), 
      allowNull: false,
      comment: 'Permission type: user or role'
    },
    targetId: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Discord User ID or Role ID'
    },
    targetName: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Display name of user or role'
    },
    modules: { 
      type: DataTypes.JSONB,
      defaultValue: {},
      comment: 'Module permissions: {moduleName: {read: true, write: true}}'
    },
    isAdmin: { 
      type: DataTypes.BOOLEAN, 
      defaultValue: false,
      comment: 'Full admin access to all modules and settings'
    },
    isOwner: { 
      type: DataTypes.BOOLEAN, 
      defaultValue: false,
      comment: 'Server owner - can manage permissions'
    }
  }, {
    tableName: 'permissions',
    indexes: [
      {
        unique: true,
        fields: ['guildId', 'type', 'targetId']
      },
      {
        fields: ['guildId']
      }
    ],
    timestamps: true
  });
}; 