// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const router = express.Router();
const { requirePermission, requireDashboardAccess } = require('../middleware/permissions');

const getBot = (req) => {
  return req.app.locals.bot;
};

router.get('/', requireDashboardAccess, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const bot = getBot(req);
    
    const guild = bot.client.guilds.cache.get(guildId);
    if (!guild) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Guild not found'
      });
    }

    const config = bot.antiSpam ? bot.antiSpam.getConfigForGuild(guildId) : {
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

    const channels = guild.channels.cache
      .filter(channel => channel.type === 0) 
      .map(channel => ({
        id: channel.id,
        name: channel.name,
        type: channel.type
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    res.render('modules/antiSpam', {
      title: 'Anti-Spam Configuration',
      guild,
      guildId,
      activeGuild: guildId,
      userPermissions: req.userPermissions,
      config: JSON.stringify(config),
      channels: JSON.stringify(channels)
    });
  } catch (error) {
    console.error('Error loading Anti-Spam page:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load Anti-Spam configuration page'
    });
  }
});

router.get('/config', requirePermission('antiSpam', 'read'), async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const bot = getBot(req);
    
    const config = bot.antiSpam ? bot.antiSpam.getConfigForGuild(guildId) : {
      enabled: false,
      logChannelId: null,
      spam: { enabled: false },
      profanity: { enabled: false },
      antiInvite: { enabled: false }
    };
    
    res.json({ config });
  } catch (error) {
    console.error('Error getting Anti-Spam config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/config', requirePermission('antiSpam', 'write'), async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const config = req.body;
    const bot = getBot(req);

    if (bot.antiSpam) {
      const errors = bot.antiSpam.validateConfig(config);
      if (errors.length > 0) {
        return res.status(400).json({ 
          error: 'Configuration validation failed',
          details: errors 
        });
      }
    }

    const success = await bot.updateModuleConfig(guildId, 'antiSpam', config.enabled, config);
    
    if (success) {
      res.json({ 
        success: true, 
        message: 'Anti-Spam configuration updated successfully' 
      });
    } else {
      res.status(500).json({ error: 'Failed to update Anti-Spam configuration' });
    }
  } catch (error) {
    console.error('Error updating Anti-Spam config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/profanity/add', requirePermission('antiSpam', 'write'), async (req, res) => {
  try {
    const { word } = req.body;
    const bot = getBot(req);

    if (!word || typeof word !== 'string') {
      return res.status(400).json({ error: 'Word is required and must be a string' });
    }

    if (bot.antiSpam) {
      bot.antiSpam.addProfanityWord(word);
    }

    res.json({ 
      success: true, 
      message: `Word "${word}" added to profanity list` 
    });
  } catch (error) {
    console.error('Error adding profanity word:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/profanity/remove', requirePermission('antiSpam', 'write'), async (req, res) => {
  try {
    const { word } = req.query;
    const bot = getBot(req);

    if (!word || typeof word !== 'string') {
      return res.status(400).json({ error: 'Word is required and must be a string' });
    }

    if (bot.antiSpam) {
      bot.antiSpam.removeProfanityWord(word);
    }

    res.json({ 
      success: true, 
      message: `Word "${word}" removed from profanity list` 
    });
  } catch (error) {
    console.error('Error removing profanity word:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/profanity/list', requirePermission('antiSpam', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    
    const profanityList = bot.antiSpam ? bot.antiSpam.getProfanityList() : [];
    
    res.json({ profanityList });
  } catch (error) {
    console.error('Error getting profanity list:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router; 