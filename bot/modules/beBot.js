// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const { EmbedBuilder } = require('discord.js');
const redisManager = require('../../redis');

class BeBot {
  constructor(client) {
    this.client = client;
    this.activeUsers = new Map(); 
  }

  async enableForGuild(guildId, config) {
    try {
      await redisManager.setModuleStatus('beBot', {
        enabled: true,
        status: 'Active - User simulation mode',
        guildId: guildId
      });

    } catch (error) {
      console.error(`❌ Error enabling Be Bot for guild ${guildId}:`, error);
    }
  }

  async disableForGuild(guildId) {
    try {
      for (const [userId, session] of this.activeUsers.entries()) {
        if (session.guildId === guildId) {
          this.activeUsers.delete(userId);
        }
      }

      await redisManager.setModuleStatus('beBot', {
        enabled: false,
        status: 'Disabled',
        guildId: guildId
      });

    } catch (error) {
      console.error(`❌ Error disabling Be Bot for guild ${guildId}:`, error);
    }
  }

  async getGuildChannels(guildId) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      const channels = guild.channels.cache
        .filter(channel => channel.type === 0) 
        .map(channel => ({
          id: channel.id,
          name: channel.name,
          topic: channel.topic,
          position: channel.position,
          parentId: channel.parentId,
          parentName: channel.parent ? channel.parent.name : null
        }))
        .sort((a, b) => {
          if (a.parentId !== b.parentId) {
            if (!a.parentId) return -1;
            if (!b.parentId) return 1;
            return a.parentName.localeCompare(b.parentName);
          }
          return a.position - b.position;
        });

      return channels;
    } catch (error) {
      console.error(`❌ Error getting channels for guild ${guildId}:`, error);
      throw error;
    }
  }

  async getChannelMessages(guildId, channelId, limit = 50) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      const channel = guild.channels.cache.get(channelId);
      if (!channel) {
        throw new Error('Channel not found');
      }

      const messages = await channel.messages.fetch({ limit });
      
      return messages.map(msg => ({
        id: msg.id,
        content: msg.content,
        author: {
          id: msg.author.id,
          username: msg.author.username,
          displayName: msg.member?.displayName || msg.author.username,
          avatar: msg.author.avatar,
          avatarURL: msg.author.displayAvatarURL({ size: 32 }),
          discriminator: msg.author.discriminator,
          bot: msg.author.bot
        },
        timestamp: msg.createdTimestamp,
        embeds: msg.embeds,
        attachments: msg.attachments.map(att => ({
          id: att.id,
          name: att.name,
          url: att.url,
          size: att.size,
          contentType: att.contentType
        })),
        reactions: msg.reactions.cache.map(reaction => ({
          emoji: reaction.emoji.name,
          count: reaction.count,
          users: reaction.users.cache.map(user => ({
            id: user.id,
            username: user.username
          }))
        }))
      })).reverse(); 
    } catch (error) {
      console.error(`❌ Error getting messages for channel ${channelId}:`, error);
      throw error;
    }
  }

  async sendTextMessage(guildId, channelId, content, userId) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      const channel = guild.channels.cache.get(channelId);
      if (!channel) {
        throw new Error('Channel not found');
      }

      this.activeUsers.set(userId, {
        guildId,
        channelId,
        lastActivity: Date.now()
      });

      const message = await channel.send(content);
      
      return {
        success: true,
        messageId: message.id,
        timestamp: message.createdTimestamp
      };
    } catch (error) {
      console.error(`❌ Error sending text message to channel ${channelId}:`, error);
      throw error;
    }
  }

  async sendEmbedMessage(guildId, channelId, embedData, userId) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      const channel = guild.channels.cache.get(channelId);
      if (!channel) {
        throw new Error('Channel not found');
      }

      this.activeUsers.set(userId, {
        guildId,
        channelId,
        lastActivity: Date.now()
      });

      const embed = this.createEmbed(embedData);
      
      const messageContent = embedData.textAboveEmbed && embedData.textAboveEmbed.trim() 
        ? embedData.textAboveEmbed.trim() 
        : null;
      
      const message = await channel.send({ 
        content: messageContent,
        embeds: [embed] 
      });
      
      return {
        success: true,
        messageId: message.id,
        timestamp: message.createdTimestamp
      };
    } catch (error) {
      console.error(`❌ Error sending embed message to channel ${channelId}:`, error);
      throw error;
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

  async getServerData(guildId, type) {
    try {
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      switch (type) {
        case 'emojis':
          return Array.from(guild.emojis.cache.values()).map(emoji => ({
            id: emoji.id,
            name: emoji.name,
            url: emoji.url,
            animated: emoji.animated
          }));

        case 'roles':
          return Array.from(guild.roles.cache.values())
            .filter(role => !role.managed && role.name !== '@everyone')
            .map(role => ({
              id: role.id,
              name: role.name,
              color: role.hexColor,
              position: role.position
            }))
            .sort((a, b) => b.position - a.position);

        case 'channels':
          return guild.channels.cache
            .filter(channel => channel.type === 0)
            .map(channel => ({
              id: channel.id,
              name: channel.name,
              topic: channel.topic
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

        default:
          throw new Error('Invalid data type');
      }
    } catch (error) {
      console.error(`❌ Error getting server data for guild ${guildId}:`, error);
      throw error;
    }
  }

  validateConfig(config) {
    return [];
  }

  getActiveUsers(guildId) {
    const guildUsers = [];
    for (const [userId, session] of this.activeUsers.entries()) {
      if (session.guildId === guildId) {
        guildUsers.push({
          userId,
          channelId: session.channelId,
          lastActivity: session.lastActivity
        });
      }
    }
    return guildUsers;
  }
}

module.exports = BeBot; 