// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
module.exports = (sequelize, DataTypes) => {
  return sequelize.define('Warning', {
    guildId: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Discord Guild (Server) ID'
    },
    userId: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Discord User ID'
    },
    moderatorId: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Discord Moderator/Bot ID who issued the warning'
    },
    reason: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Reason for the warning'
    },
    module: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Module that triggered the warning (antiSpam, profanity, invite, etc.)'
    },
    violationType: { 
      type: DataTypes.STRING, 
      allowNull: false,
      comment: 'Type of violation (spam, profanity, invite, etc.)'
    },
    expiresAt: { 
      type: DataTypes.DATE, 
      allowNull: false,
      comment: 'When the warning expires (3 months from creation)'
    },
    isActive: { 
      type: DataTypes.BOOLEAN, 
      defaultValue: true,
      comment: 'Whether the warning is still active'
    }
  }, {
    tableName: 'warnings',
    indexes: [
      {
        fields: ['guildId', 'userId']
      },
      {
        fields: ['expiresAt']
      },
      {
        fields: ['isActive']
      }
    ],
    timestamps: true,
    hooks: {
      beforeCreate: (warning) => {
        // Set expiration to 3 months 
        const expirationDate = new Date();
        expirationDate.setMonth(expirationDate.getMonth() + 3);
        warning.expiresAt = expirationDate;
      }
    }
  });
}; 