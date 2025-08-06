// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const { Client, GatewayIntentBits, ActivityType } = require('discord.js');
const { models } = require('../database');
require('dotenv').config();

class DiscordBot {
  constructor() {
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
      ]
    });
    
    this.modules = new Map();
    this.statusRotator = null;
    this.autoEmbed = null;
    this.beBot = null;
    this.antiSpam = null;
    
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    this.client.once('ready', () => {
      console.log(`🤖 Bot logged in as ${this.client.user.tag}`);
      this.loadModules();
    });

    this.client.on('error', (error) => {
      console.error('❌ Discord client error:', error);
    });

    this.client.on('guildCreate', (guild) => {
      // console.log(`📥 Bot joined guild: ${guild.name} (${guild.id})`);
    });

    this.client.on('guildDelete', (guild) => {
      // console.log(`📤 Bot left guild: ${guild.name} (${guild.id})`);
      this.unloadModulesForGuild(guild.id);
    });

    this.client.on('messageCreate', (message) => {
      if (this.antiSpam) {
        this.antiSpam.handleMessage(message);
      }
    });
  }

  async loadModules() {
    try {
      const StatusRotator = require('./modules/statusRotator');
      this.statusRotator = new StatusRotator(this.client);
      
      const AutoEmbed = require('./modules/autoEmbed');
      this.autoEmbed = new AutoEmbed(this.client);
      
      const BeBot = require('./modules/beBot');
      this.beBot = new BeBot(this.client);
      
      const AntiSpam = require('./modules/antiSpam');
      this.antiSpam = new AntiSpam(this.client);
      
      this.modules.set('beBot', this.beBot);
      this.modules.set('statusRotator', this.statusRotator);
      this.modules.set('autoEmbed', this.autoEmbed);
      this.modules.set('antiSpam', this.antiSpam);
      
      const enabledConfigs = await models.ModuleConfig.findAll({
        where: { enabled: true }
      });

      for (const config of enabledConfigs) {
        await this.loadModuleForGuild(config.guildId, config.module, config.config);
      }

      for (const [guildId, guild] of this.client.guilds.cache) {
        await this.beBot.enableForGuild(guildId, {});
      }

      await this.updateModuleStatusesInRedis();

      console.log(`✅ Loaded ${enabledConfigs.length} enabled modules`);
    } catch (error) {
      console.error('❌ Error loading modules:', error);
    }
  }

  async updateModuleStatusesInRedis() {
    try {
      const redisManager = require('../redis');
      
      if (this.statusRotator) {
        const statusRotatorStatus = this.statusRotator.getStatusForGuild() || {
          enabled: false,
          status: 'No statuses configured',
          guildId: null,
          statusCount: 0
        };
        await redisManager.setModuleStatus('statusRotator', statusRotatorStatus);
      }

      if (this.autoEmbed) {
        const embeds = this.autoEmbed.getEmbedsForGuild() || [];
        const autoEmbedStatus = {
          enabled: embeds.length > 0,
          status: embeds.length > 0 ? `Active with ${embeds.length} embeds` : 'No embeds configured',
          guildId: null,
          embedCount: embeds.length
        };
        await redisManager.setModuleStatus('autoEmbed', autoEmbedStatus);
      }

      if (this.antiSpam) {
        let antiSpamStatus = {
          enabled: false,
          status: 'Disabled',
          guildId: null,
          spamEnabled: false,
          profanityEnabled: false,
          antiInviteEnabled: false
        };

        for (const [guildId, guild] of this.client.guilds.cache) {
          const guildStatus = this.antiSpam.getStatusForGuild(guildId);
          if (guildStatus.enabled) {
            antiSpamStatus = guildStatus;
            break;
          }
        }
        await redisManager.setModuleStatus('antiSpam', antiSpamStatus);
      }

      if (this.beBot) {
        let totalActiveUsers = 0;
        for (const [guildId, guild] of this.client.guilds.cache) {
          const activeUsers = this.beBot.getActiveUsers(guildId) || [];
          totalActiveUsers += activeUsers.length;
        }
        
        const beBotStatus = {
          enabled: true,
          status: totalActiveUsers > 0 ? `Active with ${totalActiveUsers} users` : 'Ready for use',
          guildId: null,
          userCount: totalActiveUsers
        };
        await redisManager.setModuleStatus('beBot', beBotStatus);
      }

    } catch (error) {
      console.error('❌ Error updating module statuses in Redis:', error);
    }
  }

  async loadModuleForGuild(guildId, moduleName, config) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) {
        console.warn(`⚠️ Guild ${guildId} not found, skipping module load`);
        return;
      }

      switch (moduleName) {
        case 'statusRotator':
          if (this.statusRotator) {
            await this.statusRotator.enableForGuild(guildId, config);
          }
          break;
        case 'autoEmbed':
          if (this.autoEmbed) {
            await this.autoEmbed.enableForGuild(guildId, config);
          }
          break;
        case 'beBot':
          if (this.beBot) {
            await this.beBot.enableForGuild(guildId, config);
          }
          break;
        case 'antiSpam':
          if (this.antiSpam) {
            await this.antiSpam.enableForGuild(guildId, config);
          }
          break;
        default:
          console.warn(`⚠️ Unknown module: ${moduleName}`);
      }
    } catch (error) {
      console.error(`❌ Error loading module ${moduleName} for guild ${guildId}:`, error);
    }
  }

  async unloadModulesForGuild(guildId) {
    try {
      if (this.statusRotator) {
        await this.statusRotator.disableForGuild(guildId);
      }
      if (this.autoEmbed) {
        await this.autoEmbed.disableForGuild(guildId);
      }
      if (this.beBot) {
        await this.beBot.disableForGuild(guildId);
      }
      if (this.antiSpam) {
        await this.antiSpam.disableForGuild(guildId);
      }
      // console.log(`✅ Unloaded modules for guild ${guildId}`);
    } catch (error) {
      console.error(`❌ Error unloading modules for guild ${guildId}:`, error);
    }
  }

  async updateModuleConfig(guildId, moduleName, enabled, config = {}) {
    try {
      let moduleConfig = await models.ModuleConfig.findOne({
        where: { guildId, module: moduleName }
      });

      if (!moduleConfig) {
        const conflictingRecord = await models.ModuleConfig.findOne({
          where: { guildId }
        });

        if (conflictingRecord) {
          // console.log(`🔄 Found conflicting record for guildId ${guildId}, updating module to ${moduleName}`);
          await conflictingRecord.update({ module: moduleName, enabled, config });
          moduleConfig = conflictingRecord;
        } else {
          try {
            moduleConfig = await models.ModuleConfig.create({
              guildId,
              module: moduleName,
              enabled,
              config
            });
          } catch (createError) {
            console.error(`❌ Error creating module config:`, createError);
            
            if (createError.name === 'SequelizeUniqueConstraintError') {
              // console.log(`🔄 Unique constraint error, trying to find existing record...`);
              moduleConfig = await models.ModuleConfig.findOne({
                where: { guildId, module: moduleName }
              });
              
              if (!moduleConfig) {
                const existingByGuildId = await models.ModuleConfig.findOne({
                  where: { guildId }
                });
                
                if (existingByGuildId) {
                  // console.log(`🔄 Found record by guildId only, updating module field...`);
                  await existingByGuildId.update({ module: moduleName, enabled, config });
                  moduleConfig = existingByGuildId;
                } else {
                  throw createError; 
                }
              }
            } else {
              throw createError; 
            }
          }
        }
      } else {
        await moduleConfig.update({ enabled, config });
      }

      if (enabled) {
        await this.loadModuleForGuild(guildId, moduleName, config);
      } else {
        await this.unloadModulesForGuild(guildId);
      }

      return true;
    } catch (error) {
      console.error(`❌ Error updating module config:`, error);
      return false;
    }
  }

  async saveAutoEmbed(guildId, embedData) {
    try {
      // console.log(`🔧 Attempting to save embed for guild ${guildId}`);
      
      let moduleConfig = await models.ModuleConfig.findOne({
        where: { guildId, module: 'autoEmbed' }
      });

      let config = { embeds: [] };
      if (moduleConfig) {
        config = moduleConfig.config || { embeds: [] };
      }

      const existingIndex = config.embeds.findIndex(e => e.id === embedData.id);
      if (existingIndex >= 0) {
        config.embeds[existingIndex] = embedData;
        // console.log(`🔄 Updated existing embed ${embedData.id}`);
      } else {
        config.embeds.push(embedData);
        // console.log(`➕ Added new embed ${embedData.id}`);
      }

      const success = await this.updateModuleConfig(guildId, 'autoEmbed', true, config);
      
      if (success) {
        if (!this.autoEmbed.embeds.has(guildId)) {
          this.autoEmbed.embeds.set(guildId, new Map());
        }
        this.autoEmbed.embeds.get(guildId).set(embedData.id, embedData);

        const guildSchedules = this.autoEmbed.schedules.get(guildId);
        if (guildSchedules) {
          for (const [key, interval] of guildSchedules.entries()) {
            if (key.startsWith(embedData.id)) {
              clearTimeout(interval);
              guildSchedules.delete(key);
            }
          }
        }

        if (embedData.schedules && embedData.schedules.length > 0) {
          for (const schedule of embedData.schedules) {
            await this.autoEmbed.scheduleEmbed(guildId, embedData.id, schedule);
          }
        }
        const embedCount = this.autoEmbed.embeds.get(guildId).size;
        const redisManager = require('../redis');
        await redisManager.setModuleStatus('autoEmbed', {
          enabled: embedCount > 0,
          status: embedCount > 0 ? `Active with ${embedCount} embeds` : 'No embeds configured',
          guildId: guildId,
          embedCount: embedCount
        });

        // console.log(`✅ Successfully saved embed for guild ${guildId}`);
        return true;
      } else {
        return false;
      }
    } catch (error) {
      console.error(`❌ Error saving embed for guild ${guildId}:`, error);
      return false;
    }
  }

  async deleteAutoEmbed(guildId, embedId) {
    try {
      const moduleConfig = await models.ModuleConfig.findOne({
        where: { guildId, module: 'autoEmbed' }
      });

      if (moduleConfig) {
        let config = moduleConfig.config || { embeds: [] };
        config.embeds = config.embeds.filter(e => e.id !== embedId);
        
        const success = await this.updateModuleConfig(guildId, 'autoEmbed', config.embeds.length > 0, config);
        
        if (success) {
          const guildEmbeds = this.autoEmbed.embeds.get(guildId);
          if (guildEmbeds) {
            guildEmbeds.delete(embedId);
          }

          const guildSchedules = this.autoEmbed.schedules.get(guildId);
          if (guildSchedules) {
            for (const [key, interval] of guildSchedules.entries()) {
              if (key.startsWith(embedId)) {
                clearInterval(interval);
                guildSchedules.delete(key);
              }
            }
          }

          const embedCount = this.autoEmbed.embeds.get(guildId)?.size || 0;
          const redisManager = require('../redis');
          await redisManager.setModuleStatus('autoEmbed', {
            enabled: embedCount > 0,
            status: embedCount > 0 ? `Active with ${embedCount} embeds` : 'No embeds configured',
            guildId: guildId,
            embedCount: embedCount
          });

          return true;
        }
      }

      return false;
    } catch (error) {
      console.error(`❌ Error deleting embed ${embedId} for guild ${guildId}:`, error);
      return false;
    }
  }

  async deleteStatusRotation(guildId, statusIndex) {
    try {
      // console.log(`🔧 Attempting to delete status rotation at index ${statusIndex} for guild ${guildId}`);
      
      const moduleConfig = await models.ModuleConfig.findOne({
        where: { guildId, module: 'statusRotator' }
      });

      if (moduleConfig) {
        let config = moduleConfig.config || { statuses: [] };
        
        if (statusIndex >= 0 && statusIndex < config.statuses.length) {
          config.statuses.splice(statusIndex, 1);
          // console.log(`🗑️ Removed status at index ${statusIndex}`);
          
          const success = await this.updateModuleConfig(guildId, 'statusRotator', config.statuses.length > 0, config);
          
          if (success) {
            if (this.statusRotator) {
              const guildStatuses = this.statusRotator.statuses.get(guildId);
              if (guildStatuses) {
                guildStatuses.splice(statusIndex, 1);
              }
              
              const currentIndex = this.statusRotator.currentIndex.get(guildId) || 0;
              if (currentIndex >= config.statuses.length && config.statuses.length > 0) {
                this.statusRotator.currentIndex.set(guildId, 0);
              }
            }

            const statusCount = config.statuses.length;
            const redisManager = require('../redis');
            await redisManager.setModuleStatus('statusRotator', {
              enabled: statusCount > 0,
              status: statusCount > 0 ? `Active with ${statusCount} statuses` : 'No statuses configured',
              guildId: guildId,
              statusCount: statusCount
            });

            // console.log(`✅ Successfully deleted status rotation for guild ${guildId}`);
            return true;
          }
        } else {
          console.warn(`⚠️ Status index ${statusIndex} out of bounds for guild ${guildId}`);
        }
      }

      return false;
    } catch (error) {
      console.error(`❌ Error deleting status rotation at index ${statusIndex} for guild ${guildId}:`, error);
      return false;
    }
  }

  getBotStats() {
    return {
      guilds: this.client.guilds.cache.size,
      users: this.client.users.cache.size,
      ping: this.client.ws.ping,
      uptime: Math.floor(this.client.uptime / 60000), // Convert to minutes
      readyAt: this.client.readyAt
    };
  }

  async isUserAdmin(userId, guildId) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) return false;

      const member = await guild.members.fetch(userId);
      return member.permissions.has('Administrator');
    } catch (error) {
      console.error('❌ Error checking admin permissions:', error);
      return false;
    }
  }

  async getUserGuilds(userId) {
    try {
      const user = await this.client.users.fetch(userId);
      const guilds = [];

      for (const guild of this.client.guilds.cache.values()) {
        try {
          const member = await guild.members.fetch(userId);
          if (member.permissions.has('Administrator')) {
            guilds.push({
              id: guild.id,
              name: guild.name,
              icon: guild.iconURL(),
              memberCount: guild.memberCount
            });
          }
        } catch (error) {
          continue;
        }
      }

      return guilds;
    } catch (error) {
      console.error('❌ Error getting user guilds:', error);
      return [];
    }
  }

  start() {
    this.client.login(process.env.DISCORD_BOT_TOKEN);
  }
}

module.exports = DiscordBot; 