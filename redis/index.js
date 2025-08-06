// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const redis = require('redis');
const { promisify } = require('util');

class RedisManager {
  constructor() {
    this.client = null;
    this.publisher = null;
    this.subscriber = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      this.client = redis.createClient({
        url: process.env.REDIS_URL,
        retry_strategy: (options) => {
          if (options.error && options.error.code === 'ECONNREFUSED') {
            console.error('❌ Redis server refused connection');
            return new Error('Redis server refused connection');
          }
          if (options.total_retry_time > 1000 * 60 * 60) {
            return new Error('Retry time exhausted');
          }
          if (options.attempt > 10) {
            return undefined;
          }
          return Math.min(options.attempt * 100, 3000);
        }
      });

      this.publisher = redis.createClient({
        url: process.env.REDIS_URL
      });

      this.subscriber = redis.createClient({
        url: process.env.REDIS_URL
      });

      await this.client.connect();
      await this.publisher.connect();
      await this.subscriber.connect();

      this.isConnected = true;
      console.log('✅ Redis connected successfully');

      this.client.on('error', (err) => {
        console.error('❌ Redis client error:', err);
        this.isConnected = false;
      });

      this.client.on('reconnecting', () => {
        // console.log('🔄 Redis reconnecting...');
      });

      this.client.on('connect', () => {
        // console.log('✅ Redis client connected');
        this.isConnected = true;
      });

      return true;
    } catch (error) {
      console.error('❌ Redis connection failed:', error);
      this.isConnected = false;
      return false;
    }
  }

  async setSession(sessionId, data, ttl = 86400) {
    if (!this.isConnected) return false;
    try {
      await this.client.setEx(`session:${sessionId}`, ttl, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('❌ Redis setSession error:', error);
      return false;
    }
  }

  async getSession(sessionId) {
    if (!this.isConnected) return null;
    try {
      const data = await this.client.get(`session:${sessionId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('❌ Redis getSession error:', error);
      return null;
    }
  }

  async deleteSession(sessionId) {
    if (!this.isConnected) return false;
    try {
      await this.client.del(`session:${sessionId}`);
      return true;
    } catch (error) {
      console.error('❌ Redis deleteSession error:', error);
      return false;
    }
  }

  async cacheDiscordData(key, data, ttl = 300) {
    if (!this.isConnected) return false;
    try {
      await this.client.setEx(`discord:${key}`, ttl, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('❌ Redis cacheDiscordData error:', error);
      return false;
    }
  }

  async getCachedDiscordData(key) {
    if (!this.isConnected) return null;
    try {
      const data = await this.client.get(`discord:${key}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('❌ Redis getCachedDiscordData error:', error);
      return null;
    }
  }

  async setStatusRotatorConfig(guildId, config) {
    if (!this.isConnected) return false;
    try {
      await this.client.set(`status_rotator:${guildId}`, JSON.stringify(config));
      return true;
    } catch (error) {
      console.error('❌ Redis setStatusRotatorConfig error:', error);
      return false;
    }
  }

  async getStatusRotatorConfig(guildId) {
    if (!this.isConnected) return null;
    try {
      const data = await this.client.get(`status_rotator:${guildId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('❌ Redis getStatusRotatorConfig error:', error);
      return null;
    }
  }

  async publish(channel, message) {
    if (!this.isConnected) return false;
    try {
      await this.publisher.publish(channel, JSON.stringify(message));
      return true;
    } catch (error) {
      console.error('❌ Redis publish error:', error);
      return false;
    }
  }

  async subscribe(channel, callback) {
    if (!this.isConnected) return false;
    try {
      await this.subscriber.subscribe(channel, (message) => {
        try {
          const parsedMessage = JSON.parse(message);
          callback(parsedMessage);
        } catch (error) {
          callback(message);
        }
      });
      return true;
    } catch (error) {
      console.error('❌ Redis subscribe error:', error);
      return false;
    }
  }

  async addBotLog(log) {
    if (!this.isConnected) return false;
    try {
      const timestamp = Date.now();
      const logEntry = {
        timestamp,
        ...log
      };
      
      await this.client.lPush('bot:logs', JSON.stringify(logEntry));
      await this.client.lTrim('bot:logs', 0, 999);
      
      await this.publish('bot:logs', logEntry);
      
      return true;
    } catch (error) {
      console.error('❌ Redis addBotLog error:', error);
      return false;
    }
  }

  async getBotLogs(limit = 100) {
    if (!this.isConnected) return [];
    try {
      const logs = await this.client.lRange('bot:logs', 0, limit - 1);
      return logs.map(log => JSON.parse(log)).reverse();
    } catch (error) {
      console.error('❌ Redis getBotLogs error:', error);
      return [];
    }
  }

  async setModuleStatus(moduleName, status) {
    if (!this.isConnected) return false;
    try {
      await this.client.set(`module:${moduleName}:status`, JSON.stringify(status));
      await this.publish('module:status', { module: moduleName, status });
      return true;
    } catch (error) {
      console.error('❌ Redis setModuleStatus error:', error);
      return false;
    }
  }

  async getModuleStatus(moduleName) {
    if (!this.isConnected) return null;
    try {
      const data = await this.client.get(`module:${moduleName}:status`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('❌ Redis getModuleStatus error:', error);
      return null;
    }
  }

  async getAllModuleStatuses() {
    if (!this.isConnected) return {};
    try {
      const keys = await this.client.keys('module:*:status');
      const statuses = {};
      
      for (const key of keys) {
        const moduleName = key.split(':')[1];
        const data = await this.client.get(key);
        if (data) {
          statuses[moduleName] = JSON.parse(data);
        }
      }
      
      return statuses;
    } catch (error) {
      console.error('❌ Redis getAllModuleStatuses error:', error);
      return {};
    }
  }

  async disconnect() {
    try {
      if (this.client) await this.client.quit();
      if (this.publisher) await this.publisher.quit();
      if (this.subscriber) await this.subscriber.quit();
      this.isConnected = false;
      // console.log('✅ Redis disconnected');
    } catch (error) {
      console.error('❌ Redis disconnect error:', error);
    }
  }
}

const redisManager = new RedisManager();

module.exports = redisManager; 