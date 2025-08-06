// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const { EmbedBuilder } = require('discord.js');
const redisManager = require('../../redis');
const { models } = require('../../database');

class AutoEmbed {
  constructor(client) {
    this.client = client;
    this.schedules = new Map();
    this.embeds = new Map(); 
  }

  async enableForGuild(guildId, config) {
    try {
      this.disableForGuild(guildId);

      const embeds = config.embeds || [];
      
      this.embeds.set(guildId, new Map());
      
      if (embeds.length > 0) {
        for (const embedData of embeds) {
          this.embeds.get(guildId).set(embedData.id, embedData);
          
          if (embedData.schedules && embedData.schedules.length > 0) {
            for (const schedule of embedData.schedules) {
              await this.scheduleEmbed(guildId, embedData.id, schedule);
            }
          }
        }
      }

      await redisManager.setModuleStatus('autoEmbed', {
        enabled: embeds.length > 0,
        status: embeds.length > 0 ? `Active with ${embeds.length} embeds` : 'No embeds configured',
        guildId: guildId,
        embedCount: embeds.length
      });

      // console.log(`✅ Auto Embed enabled for guild ${guildId} with ${embeds.length} embeds`);
    } catch (error) {
      console.error(`❌ Error enabling Auto Embed for guild ${guildId}:`, error);
    }
  }

  async disableForGuild(guildId) {
    try {
      const guildSchedules = this.schedules.get(guildId);
      if (guildSchedules) {
        for (const interval of guildSchedules.values()) {
          clearInterval(interval);
        }
        this.schedules.delete(guildId);
      }

      this.embeds.delete(guildId);

      await redisManager.setModuleStatus('autoEmbed', {
        enabled: false,
        status: 'Disabled',
        guildId: guildId
      });

      // console.log(`✅ Auto Embed disabled for guild ${guildId}`);
    } catch (error) {
      console.error(`❌ Error disabling Auto Embed for guild ${guildId}:`, error);
    }
  }

  async scheduleEmbed(guildId, embedId, schedule) {
    try {
      const { channelId, time, days } = schedule;
      
      const nextRun = this.calculateNextRun(time, days);
      const delay = nextRun.getTime() - Date.now();
      
      if (delay <= 0) {
        console.warn(`⚠️ Schedule time has passed for embed ${embedId} in guild ${guildId}`);
        return;
      }
      const timeoutId = setTimeout(async () => {
        await this.sendEmbed(guildId, embedId, schedule);
        await this.scheduleEmbed(guildId, embedId, schedule);
      }, delay);

      if (!this.schedules.has(guildId)) {
        this.schedules.set(guildId, new Map());
      }
      this.schedules.get(guildId).set(`${embedId}-${channelId}-${time}`, timeoutId);

    } catch (error) {
      console.error(`❌ Error scheduling embed ${embedId} for guild ${guildId}:`, error);
    }
  }

  calculateNextRun(time, days) {
    const now = new Date();
    const [hours, minutes] = time.split(':').map(Number);
    
    let nextRun = new Date();
    nextRun.setHours(hours, minutes, 0, 0);
    
    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }
    
    if (days && days.length > 0) {
      while (!days.includes(nextRun.getDay())) {
        nextRun.setDate(nextRun.getDate() + 1);
      }
    }
    
    return nextRun;
  }

  async sendEmbed(guildId, embedId, schedule) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) {
        console.warn(`⚠️ Guild ${guildId} not found`);
        return;
      }

      const channel = guild.channels.cache.get(schedule.channelId);
      if (!channel) {
        console.warn(`⚠️ Channel ${schedule.channelId} not found in guild ${guildId}`);
        return;
      }

      const embedData = this.embeds.get(guildId)?.get(embedId);
      if (!embedData) {
        console.warn(`⚠️ Embed ${embedId} not found for guild ${guildId}`);
        return;
      }

      const embed = this.createEmbed(embedData);
      
      const messageContent = embedData.textAboveEmbed && embedData.textAboveEmbed.trim() 
        ? embedData.textAboveEmbed.trim() 
        : null;
      
      await channel.send({ 
        content: messageContent,
        embeds: [embed] 
      });

      // console.log(`✅ Sent auto embed ${embedId} to channel ${schedule.channelId} in guild ${guildId}`);
    } catch (error) {
      console.error(`❌ Error sending embed ${embedId} for guild ${guildId}:`, error);
    }
  }

  createEmbed(embedData) {
    const embed = new EmbedBuilder();

    if (embedData.title && embedData.title.trim()) {
      embed.setTitle(embedData.title);
    }

    if (embedData.description && embedData.description.trim()) {
      embed.setDescription(embedData.description);
    }

    if (embedData.color && embedData.color.trim()) {
      embed.setColor(embedData.color);
    }

    if (embedData.thumbnail && embedData.thumbnail.trim()) {
      embed.setThumbnail(embedData.thumbnail);
    }

    if (embedData.image && embedData.image.trim()) {
      embed.setImage(embedData.image);
    }

    if (embedData.author) {
      const authorData = {};
      
      if (embedData.author.name && embedData.author.name.trim()) {
        authorData.name = embedData.author.name;
      }
      
      if (embedData.author.iconURL && embedData.author.iconURL.trim()) {
        authorData.iconURL = embedData.author.iconURL;
      }
      
      if (embedData.author.url && embedData.author.url.trim()) {
        authorData.url = embedData.author.url;
      }
      
      if (authorData.name) {
        embed.setAuthor(authorData);
      }
    }

    if (embedData.footer) {
      const footerData = {};
      
      if (embedData.footer.text && embedData.footer.text.trim()) {
        footerData.text = embedData.footer.text;
      }
      
      if (embedData.footer.iconURL && embedData.footer.iconURL.trim()) {
        footerData.iconURL = embedData.footer.iconURL;
      }
      
      if (footerData.text) {
        embed.setFooter(footerData);
      }
    }

    if (embedData.timestamp) {
      embed.setTimestamp();
    }

    if (embedData.fields && embedData.fields.length > 0) {
      for (const field of embedData.fields) {
        if (field.name && field.name.trim() && field.value && field.value.trim()) {
          embed.addFields({
            name: field.name,
            value: field.value,
            inline: field.inline || false
          });
        }
      }
    }

    return embed;
  }

  getEmbedsForGuild(guildId) {
    const guildEmbeds = this.embeds.get(guildId);
    return guildEmbeds ? Array.from(guildEmbeds.values()) : [];
  }

  validateConfig(config) {
    const errors = [];

    if (!config.embeds || !Array.isArray(config.embeds)) {
      errors.push('Embeds must be an array');
      return errors;
    }

    for (const embed of config.embeds) {
      if (!embed.id) {
        errors.push('Each embed must have an ID');
      }
      if (!embed.title && !embed.description) {
        errors.push('Each embed must have either a title or description');
      }
      if (embed.fields && embed.fields.length > 5) {
        errors.push('Each embed can have at most 5 fields');
      }
      if (embed.schedules && embed.schedules.length > 10) {
        errors.push('Each embed can have at most 10 schedules');
      }
    }

    return errors;
  }

  generateEmbedId() {
    return `embed_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

module.exports = AutoEmbed; 