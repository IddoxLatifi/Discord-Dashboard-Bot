const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const redisManager = require('../../redis');
const WarningManager = require('./warningManager');

class AntiSpam {
  constructor(client) {
    this.client = client;
    this.userMessages = new Map(); 
    this.configs = new Map(); 
    this.warningManager = new WarningManager();
    this.profanityList = new Set([
      'arsch', 'arschloch', 'fick', 'ficken', 'fotze', 'hurensohn', 'hure', 'schlampe', 'schwuchtel', 'wichser', 'wichsen',
      'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'motherfucker', 'cock', 'whore', 'slut', 'bastard'
    ]);
    
    this.warningManager.client = client;
  }

  async enableForGuild(guildId, config) {
    try {
      this.configs.set(guildId, config);
      
      await redisManager.setModuleStatus('antiSpam', {
        enabled: true,
        status: 'Active',
        guildId: guildId,
        spamEnabled: config.spam?.enabled || false,
        profanityEnabled: config.profanity?.enabled || false,
        antiInviteEnabled: config.antiInvite?.enabled || false
      });

      // console.log(`✅ Anti-Spam enabled for guild ${guildId}`);
    } catch (error) {
      console.error(`❌ Error enabling Anti-Spam for guild ${guildId}:`, error);
    }
  }

  getStatusForGuild(guildId) {
    const config = this.configs.get(guildId);
    if (!config) {
      return {
        enabled: false,
        status: 'Not configured',
        guildId: guildId
      };
    }

    return {
      enabled: true,
      status: 'Active',
      guildId: guildId,
      spamEnabled: config.spam?.enabled || false,
      profanityEnabled: config.profanity?.enabled || false,
      antiInviteEnabled: config.antiInvite?.enabled || false
    };
  }

  async disableForGuild(guildId) {
    try {
      this.configs.delete(guildId);
      
      await redisManager.setModuleStatus('antiSpam', {
        enabled: false,
        status: 'Disabled',
        guildId: guildId
      });

      // console.log(`✅ Anti-Spam disabled for guild ${guildId}`);
    } catch (error) {
      console.error(`❌ Error disabling Anti-Spam for guild ${guildId}:`, error);
    }
  }

  async handleMessage(message) {
    if (message.author.bot) return;
    
    const guildId = message.guild?.id;
    if (!guildId) return;

    const config = this.configs.get(guildId);
    if (!config) return;

    try {
      if (config.spam?.enabled) {
        await this.checkSpam(message, config.spam);
      }

      if (config.profanity?.enabled) {
        await this.checkProfanity(message, config.profanity);
      }

      if (config.antiInvite?.enabled) {
        await this.checkInvites(message, config.antiInvite);
      }
    } catch (error) {
      console.error(`❌ Error handling message in Anti-Spam for guild ${guildId}:`, error);
    }
  }

  async checkSpam(message, spamConfig) {
    const userId = message.author.id;
    const now = Date.now();
    const interval = spamConfig.interval || 10000; // 10 seconds default
    const maxMessages = spamConfig.maxMessages || 5;
    const maxRepeated = spamConfig.maxRepeated || 3;

    if (!this.userMessages.has(userId)) {
      this.userMessages.set(userId, []);
    }

    const userMessages = this.userMessages.get(userId);
    
    userMessages.push({
      content: message.content,
      timestamp: now
    });

    const cutoffTime = now - interval;
    const recentMessages = userMessages.filter(msg => msg.timestamp > cutoffTime);
    this.userMessages.set(userId, recentMessages);

    if (recentMessages.length > maxMessages) {
      await this.handleSpamViolation(message, spamConfig, 'message_flood');
      return;
    }

    const messageCounts = {};
    recentMessages.forEach(msg => {
      messageCounts[msg.content] = (messageCounts[msg.content] || 0) + 1;
    });

    const hasRepeated = Object.values(messageCounts).some(count => count > maxRepeated);
    if (hasRepeated) {
      await this.handleSpamViolation(message, spamConfig, 'repeated_messages');
      return;
    }
  }

  async checkProfanity(message, profanityConfig) {
    const content = message.content.toLowerCase();
    const customWords = profanityConfig.customWords || [];
    
    const hasProfanity = this.profanityList.has(content) || 
                        Array.from(this.profanityList).some(word => content.includes(word));
    
    const hasCustomProfanity = customWords.some(word => content.includes(word.toLowerCase()));

    if (hasProfanity || hasCustomProfanity) {
      await this.handleProfanityViolation(message, profanityConfig);
    }
  }

  async checkInvites(message, antiInviteConfig) {
    const content = message.content;
    const inviteRegex = /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discordapp\.com\/invite|discord\.com\/invite)\/[a-zA-Z0-9-]+/gi;
    
    if (inviteRegex.test(content)) {
      await this.handleInviteViolation(message, antiInviteConfig);
    }
  }

  async handleSpamViolation(message, spamConfig, violationType) {
    const userId = message.author.id;
    const guild = message.guild;
    const member = message.member;

    await this.deleteUserMessages(message.channel, userId, spamConfig.interval || 10000);

    const warningResult = await this.warningManager.addWarning(
      guild.id,
      userId,
      this.client.user.id,
      `Spam violation: ${violationType}`,
      'antiSpam',
      violationType
    );

    const currentWarnings = warningResult.totalWarnings;
    const maxViolations = spamConfig.maxViolations || 3;
    const action = spamConfig.action || 'mute';
    const muteDuration = spamConfig.muteDuration || 5;

    const shouldBan = await this.warningManager.shouldBanUser(guild.id, userId, maxViolations);
    
    let finalAction = action;
    if (shouldBan) {
      finalAction = 'ban';
    }

    try {
      if (finalAction === 'mute') {
        await member.timeout(muteDuration * 60 * 1000, `Spam violation: ${violationType} (Warning ${currentWarnings}/${maxViolations})`);
        await this.warningManager.sendWarningDM(
          message.author, 
          guild.name, 
          `Spam violation: ${violationType}`, 
          currentWarnings, 
          maxViolations, 
          'mute', 
          muteDuration
        );
      } else {
        await member.ban({ reason: `Spam violation: ${violationType} (${currentWarnings} warnings reached)` });
        await this.warningManager.sendWarningDM(
          message.author, 
          guild.name, 
          `Spam violation: ${violationType}`, 
          currentWarnings, 
          maxViolations, 
          'ban'
        );
      }

      await this.logViolation(guild, message.author, 'spam', violationType, finalAction, currentWarnings);
    } catch (error) {
      console.error(`❌ Error handling spam violation:`, error);
    }
  }

  async handleProfanityViolation(message, profanityConfig) {
    const userId = message.author.id;
    const guild = message.guild;
    const member = message.member;

    try {
      await message.delete();
    } catch (error) {
      console.error('Could not delete profanity message:', error);
    }

    const warningResult = await this.warningManager.addWarning(
      guild.id,
      userId,
      this.client.user.id,
      'Profanity violation',
      'antiSpam',
      'profanity_detected'
    );

    const currentWarnings = warningResult.totalWarnings;
    const maxViolations = profanityConfig.maxViolations || 3;
    const action = profanityConfig.action || 'mute';
    const muteDuration = profanityConfig.muteDuration || 5;

    const shouldBan = await this.warningManager.shouldBanUser(guild.id, userId, maxViolations);
    
    let finalAction = action;
    if (shouldBan) {
      finalAction = 'ban';
    }

    try {
      if (finalAction === 'mute') {
        await member.timeout(muteDuration * 60 * 1000, `Profanity violation (Warning ${currentWarnings}/${maxViolations})`);
        await this.warningManager.sendWarningDM(
          message.author, 
          guild.name, 
          'Profanity violation', 
          currentWarnings, 
          maxViolations, 
          'mute', 
          muteDuration
        );
      } else {
        await member.ban({ reason: `Profanity violation (${currentWarnings} warnings reached)` });
        await this.warningManager.sendWarningDM(
          message.author, 
          guild.name, 
          'Profanity violation', 
          currentWarnings, 
          maxViolations, 
          'ban'
        );
      }

      await this.logViolation(guild, message.author, 'profanity', 'profanity_detected', finalAction, currentWarnings);
    } catch (error) {
      console.error(`❌ Error handling profanity violation:`, error);
    }
  }

  async handleInviteViolation(message, antiInviteConfig) {
    const userId = message.author.id;
    const guild = message.guild;
    const member = message.member;

    try {
      await message.delete();
    } catch (error) {
      console.error('Could not delete invite message:', error);
    }

    const warningResult = await this.warningManager.addWarning(
      guild.id,
      userId,
      this.client.user.id,
      'Discord invite violation',
      'antiSpam',
      'discord_invite_detected'
    );

    const currentWarnings = warningResult.totalWarnings;
    const maxViolations = antiInviteConfig.maxViolations || 3;
    const action = antiInviteConfig.action || 'mute';
    const muteDuration = antiInviteConfig.muteDuration || 5;

    const shouldBan = await this.warningManager.shouldBanUser(guild.id, userId, maxViolations);
    
    let finalAction = action;
    if (shouldBan) {
      finalAction = 'ban';
    }

    try {
      if (finalAction === 'mute') {
        await member.timeout(muteDuration * 60 * 1000, `Discord invite violation (Warning ${currentWarnings}/${maxViolations})`);
        await this.warningManager.sendWarningDM(
          message.author, 
          guild.name, 
          'Discord invite violation', 
          currentWarnings, 
          maxViolations, 
          'mute', 
          muteDuration
        );
      } else {
        await member.ban({ reason: `Discord invite violation (${currentWarnings} warnings reached)` });
        await this.warningManager.sendWarningDM(
          message.author, 
          guild.name, 
          'Discord invite violation', 
          currentWarnings, 
          maxViolations, 
          'ban'
        );
      }

      await this.logViolation(guild, message.author, 'invite', 'discord_invite_detected', finalAction, currentWarnings);
    } catch (error) {
      console.error(`❌ Error handling invite violation:`, error);
    }
  }

  async deleteUserMessages(channel, userId, interval) {
    try {
      const messages = await channel.messages.fetch({ limit: 100 });
      const userMessages = messages.filter(msg => 
        msg.author.id === userId && 
        Date.now() - msg.createdTimestamp < interval
      );

      if (userMessages.size > 0) {
        await channel.bulkDelete(userMessages);
      }
    } catch (error) {
      console.error('Error deleting user messages:', error);
    }
  }



  async logViolation(guild, user, violationType, reason, action, warningCount = null) {
    const config = this.configs.get(guild.id);
    if (!config.logChannelId) return;

    try {
      const logChannel = guild.channels.cache.get(config.logChannelId);
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setColor(action === 'ban' ? '#ff0000' : '#ffa500')
        .setTitle(`🚫 Anti-Spam Violation`)
        .setDescription(`**User:** ${user.tag} (${user.id})`)
        .addFields(
          { name: 'Violation Type', value: violationType, inline: true },
          { name: 'Action', value: action, inline: true },
          { name: 'Reason', value: reason, inline: true }
        )
        .setThumbnail(user.displayAvatarURL())
        .setTimestamp();

      if (warningCount !== null) {
        embed.addFields({ name: 'Total Warnings', value: warningCount.toString(), inline: true });
      }

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      console.error('Error logging violation:', error);
    }
  }

  getConfigForGuild(guildId) {
    return this.configs.get(guildId) || {
      enabled: false,
      logChannelId: null,
      spam: {
        enabled: false,
        interval: 10000,
        maxMessages: 5,
        maxRepeated: 3,
        action: 'mute',
        muteDuration: 5,
        maxViolations: 3
      },
      profanity: {
        enabled: false,
        action: 'mute',
        muteDuration: 5,
        maxViolations: 3,
        customWords: []
      },
      antiInvite: {
        enabled: false,
        action: 'mute',
        muteDuration: 5,
        maxViolations: 3
      }
    };
  }

  validateConfig(config) {
    const errors = [];

    if (config.spam) {
      if (config.spam.interval && (typeof config.spam.interval !== 'number' || config.spam.interval < 1000)) {
        errors.push('Spam interval must be at least 1000ms (1 second)');
      }
      if (config.spam.maxMessages && (typeof config.spam.maxMessages !== 'number' || config.spam.maxMessages < 1)) {
        errors.push('Spam max messages must be at least 1');
      }
      if (config.spam.maxRepeated && (typeof config.spam.maxRepeated !== 'number' || config.spam.maxRepeated < 1)) {
        errors.push('Spam max repeated must be at least 1');
      }
      if (config.spam.muteDuration && (typeof config.spam.muteDuration !== 'number' || config.spam.muteDuration < 1)) {
        errors.push('Spam mute duration must be at least 1 minute');
      }
      if (config.spam.maxViolations && (typeof config.spam.maxViolations !== 'number' || config.spam.maxViolations < 1)) {
        errors.push('Spam max violations must be at least 1');
      }
    }

    if (config.profanity) {
      if (config.profanity.muteDuration && (typeof config.profanity.muteDuration !== 'number' || config.profanity.muteDuration < 1)) {
        errors.push('Profanity mute duration must be at least 1 minute');
      }
      if (config.profanity.maxViolations && (typeof config.profanity.maxViolations !== 'number' || config.profanity.maxViolations < 1)) {
        errors.push('Profanity max violations must be at least 1');
      }
      if (config.profanity.customWords && !Array.isArray(config.profanity.customWords)) {
        errors.push('Profanity custom words must be an array');
      }
    }

    if (config.antiInvite) {
      if (config.antiInvite.muteDuration && (typeof config.antiInvite.muteDuration !== 'number' || config.antiInvite.muteDuration < 1)) {
        errors.push('Anti-invite mute duration must be at least 1 minute');
      }
      if (config.antiInvite.maxViolations && (typeof config.antiInvite.maxViolations !== 'number' || config.antiInvite.maxViolations < 1)) {
        errors.push('Anti-invite max violations must be at least 1');
      }
    }

    return errors;
  }

  addProfanityWord(word) {
    this.profanityList.add(word.toLowerCase());
  }

  removeProfanityWord(word) {
    this.profanityList.delete(word.toLowerCase());
  }

  getProfanityList() {
    return Array.from(this.profanityList);
  }
}

module.exports = AntiSpam; 