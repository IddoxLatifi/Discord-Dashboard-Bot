// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
module.exports = (sequelize, DataTypes) => {
  return sequelize.define('ModuleConfig', {
    guildId: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Discord Guild (Server) ID'
    },
    module: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Module name (e.g., statusRotator)'
    },
    enabled: { 
      type: DataTypes.BOOLEAN, 
      defaultValue: false,
      comment: 'Whether the module is enabled for this guild'
    },
    config: { 
      type: DataTypes.JSONB,
      defaultValue: {},
      comment: 'Module-specific configuration data'
    }
  }, {
    tableName: 'module_configs',
    indexes: [
      {
        unique: true,
        fields: ['guildId', 'module']
      }
    ],
    timestamps: true
  });
}; 