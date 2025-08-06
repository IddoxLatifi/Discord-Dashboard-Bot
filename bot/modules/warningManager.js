// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const { EmbedBuilder } = require('discord.js');
const { Op } = require('sequelize');
const { models } = require('../../database');

class WarningManager {
  constructor() {
    this.setupExpirationCheck();
  }

  async addWarning(guildId, userId, moderatorId, reason, module, violationType) {
    try {
      const expirationDate = new Date();
      expirationDate.setMonth(expirationDate.getMonth() + 3);
      
      const warning = await models.Warning.create({
        guildId,
        userId,
        moderatorId,
        reason,
        module,
        violationType,
        expiresAt: expirationDate
      });

      const totalWarnings = await this.getActiveWarningsCount(guildId, userId);
      
      return {
        warning,
        totalWarnings: totalWarnings,
        warningId: warning.id
      };
    } catch (error) {
      console.error('Error adding warning:', error);
      throw error;
    }
  }

  async getActiveWarnings(guildId, userId) {
    try {
              return await models.Warning.findAll({
          where: {
            guildId,
            userId,
            isActive: true,
            expiresAt: {
              [Op.gt]: new Date()
            }
          },
          order: [['createdAt', 'DESC']]
        });
    } catch (error) {
      console.error('Error getting active warnings:', error);
      return [];
    }
  }

  async getActiveWarningsCount(guildId, userId) {
    try {
      const count = await models.Warning.count({
        where: {
          guildId,
          userId,
          isActive: true,
          expiresAt: {
            [Op.gt]: new Date()
          }
        }
      });
      return count;
    } catch (error) {
      console.error('Error getting active warnings count:', error);
      return 0;
    }
  }

  async removeWarning(warningId, guildId) {
    try {
      const warning = await models.Warning.findOne({
        where: {
          id: warningId,
          guildId,
          isActive: true
        }
      });

      if (warning) {
        warning.isActive = false;
        await warning.save();
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error removing warning:', error);
      return false;
    }
  }

  async checkAndExpireWarnings() {
    try {
      const expiredWarnings = await models.Warning.findAll({
        where: {
          isActive: true,
          expiresAt: {
            [Op.lt]: new Date()
          }
        }
      });

      for (const warning of expiredWarnings) {
        warning.isActive = false;
        await warning.save();
        
        await this.sendWarningExpiredDM(warning);
      }

      if (expiredWarnings.length > 0) {
        // console.log(`✅ Expired ${expiredWarnings.length} warnings`);
      }
    } catch (error) {
      console.error('Error checking expired warnings:', error);
    }
  }

  async sendWarningExpiredDM(warning) {
    try {
      const guild = await this.getGuild(warning.guildId);
      if (!guild) return;

      const user = await this.getUser(warning.userId);
      if (!user) return;

      const embed = new EmbedBuilder()
        .setColor('#00ff00')
        .setTitle('✅ Warning Expired')
        .setDescription(`Your warning from **${guild.name}** has expired!`)
        .addFields(
          { name: 'Reason', value: warning.reason, inline: true },
          { name: 'Module', value: warning.module, inline: true },
          { name: 'Expired On', value: new Date().toLocaleDateString(), inline: true }
        )
        .setTimestamp();

      await user.send({ embeds: [embed] });
    } catch (error) {
      console.error('Could not send warning expired DM:', error);
    }
  }

  async getGuild(guildId) {
    if (!this.client) return null;
    try {
      return await this.client.guilds.fetch(guildId);
    } catch (error) {
      console.error('Error fetching guild:', error);
      return null;
    }
  }

  async getUser(userId) {
    if (!this.client) return null;
    try {
      return await this.client.users.fetch(userId);
    } catch (error) {
      console.error('Error fetching user:', error);
      return null;
    }
  }

  setupExpirationCheck() {
    setInterval(() => {
      this.checkAndExpireWarnings();
    }, 60 * 60 * 1000); 

    this.checkAndExpireWarnings();
  }

  async shouldBanUser(guildId, userId, maxViolations) {
    try {
      const activeWarningsCount = await this.getActiveWarningsCount(guildId, userId);
      return activeWarningsCount >= maxViolations;
    } catch (error) {
      console.error('Error checking if user should be banned:', error);
      return false;
    }
  }

  async sendWarningDM(user, guildName, reason, currentWarnings, maxViolations, action, duration = null) {
    try {
      const embed = new EmbedBuilder()
        .setColor(action === 'ban' ? '#ff0000' : '#ffa500')
        .setTitle(`🚫 ${action === 'ban' ? 'Banned' : 'Warned'} from ${guildName}`)
        .setDescription(`You have been ${action === 'ban' ? 'banned' : 'warned'} for: **${reason}**`)
        .addFields(
          { name: 'Current Warnings', value: `${currentWarnings}/${maxViolations}`, inline: true },
          { name: 'Action', value: action === 'ban' ? 'Ban (Permanent)' : `Mute (${duration} minutes)`, inline: true }
        )
        .addFields({
          name: '⚠️ Important',
          value: `Warnings expire automatically after 3 months. You will be notified when a warning expires.`,
          inline: false
        })
        .setTimestamp();

      await user.send({ embeds: [embed] });
    } catch (error) {
      console.error('Could not send warning DM:', error);
    }
  }
}

module.exports = WarningManager; 