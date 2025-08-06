// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const { ActivityType } = require('discord.js');
const redisManager = require('../../redis');

class StatusRotator {
  constructor(client) {
    this.client = client;
    this.intervals = new Map(); 
    this.statuses = new Map(); 
    this.currentIndex = new Map(); 
  }

  async enableForGuild(guildId, config) {
    try {
      // Clear any existing interval
      this.disableForGuild(guildId);

      const statuses = config.statuses || [];
      if (statuses.length === 0) {
        console.warn(`⚠️ No statuses configured for guild ${guildId}`);
        return;
      }

      const interval = config.interval || 30000; // Default 30 seconds
      const minInterval = 5000; // Minimum 5 seconds

      if (interval < minInterval) {
        console.warn(`⚠️ Interval too low for guild ${guildId}, using minimum of ${minInterval}ms`);
      }

      this.statuses.set(guildId, statuses);
      this.currentIndex.set(guildId, 0);

      await this.setStatus(guildId, statuses[0]);

      const rotationInterval = setInterval(async () => {
        await this.rotateStatus(guildId);
      }, Math.max(interval, minInterval));

      this.intervals.set(guildId, rotationInterval);

      await redisManager.setModuleStatus('statusRotator', {
        enabled: true,
        status: `Active with ${statuses.length} statuses`,
        guildId: guildId,
        currentStatus: statuses[0],
        statusCount: statuses.length
      });

    } catch (error) {
      console.error(`❌ Error enabling Status Rotator for guild ${guildId}:`, error);
    }
  }

  async disableForGuild(guildId) {
    try {
      const interval = this.intervals.get(guildId);
      if (interval) {
        clearInterval(interval);
        this.intervals.delete(guildId);
      }

      this.statuses.delete(guildId);
      this.currentIndex.delete(guildId);

      await this.client.user.setActivity('Custom Bot by @apt_start_latifi', { type: ActivityType.Watching });

      await redisManager.setModuleStatus('statusRotator', {
        enabled: false,
        status: 'Disabled',
        guildId: guildId,
        statusCount: 0
      });

    } catch (error) {
      console.error(`❌ Error disabling Status Rotator for guild ${guildId}:`, error);
    }
  }

  async rotateStatus(guildId) {
    try {
      const statuses = this.statuses.get(guildId);
      if (!statuses || statuses.length === 0) return;

      let currentIdx = this.currentIndex.get(guildId) || 0;
      currentIdx = (currentIdx + 1) % statuses.length;
      this.currentIndex.set(guildId, currentIdx);

      const status = statuses[currentIdx];
      await this.setStatus(guildId, status);
    } catch (error) {
      console.error(`❌ Error rotating status for guild ${guildId}:`, error);
    }
  }

  async setStatus(guildId, statusConfig) {
    try {
      const { text, type, url } = statusConfig;
      
      if (!text) {
        console.warn(`⚠️ Status text is required for guild ${guildId}`);
        return;
      }

      const activityType = this.getActivityType(type);
      
      const activityOptions = {
        type: activityType
      };

      if (url && (activityType === ActivityType.Streaming || activityType === ActivityType.Watching)) {
        activityOptions.url = url;
      }

      await this.client.user.setActivity(text, activityOptions);
    } catch (error) {
      console.error(`❌ Error setting status for guild ${guildId}:`, error);
    }
  }

  getActivityType(type) {
    switch (type?.toLowerCase()) {
      case 'playing':
        return ActivityType.Playing;
      case 'streaming':
        return ActivityType.Streaming;
      case 'listening':
        return ActivityType.Listening;
      case 'watching':
        return ActivityType.Watching;
      case 'competing':
        return ActivityType.Competing;
      default:
        return ActivityType.Playing;
    }
  }

  getStatusForGuild(guildId) {
    const statuses = this.statuses.get(guildId) || [];
    const currentIdx = this.currentIndex.get(guildId) || 0;
    const isEnabled = this.intervals.has(guildId);
    
    return {
      statuses,
      currentIndex: currentIdx,
      isEnabled: isEnabled,
      enabled: isEnabled,
      status: isEnabled ? `Active with ${statuses.length} statuses` : 'Disabled',
      statusCount: statuses.length
    };
  }

  validateConfig(config) {
    const errors = [];

    if (!config.statuses || !Array.isArray(config.statuses)) {
      errors.push('Statuses must be an array');
      return errors;
    }

    if (config.statuses.length === 0) {
      errors.push('At least one status is required');
    }

    if (config.statuses.length > 5) {
      errors.push('Maximum 5 statuses allowed');
    }

    for (let i = 0; i < config.statuses.length; i++) {
      const status = config.statuses[i];
      
      if (!status.text || typeof status.text !== 'string') {
        errors.push(`Status ${i + 1}: Text is required and must be a string`);
      }

      if (status.text && status.text.length > 128) {
        errors.push(`Status ${i + 1}: Text must be 128 characters or less`);
      }

      if (status.type && !['playing', 'streaming', 'listening', 'watching', 'competing'].includes(status.type.toLowerCase())) {
        errors.push(`Status ${i + 1}: Invalid type. Must be one of: playing, streaming, listening, watching, competing`);
      }

      if (status.url && !this.isValidUrl(status.url)) {
        errors.push(`Status ${i + 1}: Invalid URL format`);
      }
    }

    if (config.interval && (typeof config.interval !== 'number' || config.interval < 5000)) {
      errors.push('Interval must be a number and at least 5000ms (5 seconds)');
    }

    return errors;
  }

  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  }
}

module.exports = StatusRotator; 