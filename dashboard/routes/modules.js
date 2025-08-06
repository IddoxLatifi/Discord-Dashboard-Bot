// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const router = express.Router();
const { requirePermission } = require('../middleware/permissions');

const getBot = (req) => {
  return req.app.locals.bot;
};

router.get('/:guildId', requirePermission('modules', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.params;
    const { models } = require('../../database');

    const moduleConfigs = await models.ModuleConfig.findAll({
      where: { guildId }
    });

    const modules = [
      {
        name: 'statusRotator',
        displayName: 'Status Rotator',
        description: 'Automatically rotate bot status messages',
        enabled: false,
        config: {}
      },
      {
        name: 'autoEmbed',
        displayName: 'Auto Embed',
        description: 'Create and schedule custom Discord embeds',
        enabled: false,
        config: {}
      },
      {
        name: 'beBot',
        displayName: 'Be Bot',
        description: 'Act as a bot - view channels and send messages',
        enabled: false,
        config: {}
      },
      {
        name: 'antiSpam',
        displayName: 'Anti-Spam',
        description: 'Protect against spam, profanity, and Discord invites',
        enabled: false,
        config: {}
      }
    ];

    for (const module of modules) {
      const config = moduleConfigs.find(c => c.module === module.name);
      if (config) {
        module.enabled = config.enabled;
        module.config = config.config;
      }
    }

    res.json({ modules });
  } catch (error) {
    console.error('❌ Error getting modules:', error);
    res.status(500).json({ error: 'Failed to get modules' });
  }
});

router.post('/:guildId/:moduleName', requirePermission('modules', 'write'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId, moduleName } = req.params;
    const { enabled, config } = req.body;

    const success = await bot.updateModuleConfig(guildId, moduleName, enabled, config);
    
    if (success) {
      res.json({ success: true, message: 'Module configuration updated' });
    } else {
      res.status(500).json({ error: 'Failed to update module configuration' });
    }
  } catch (error) {
    console.error('❌ Error updating module:', error);
    res.status(500).json({ error: 'Failed to update module' });
  }
});

router.get('/:guildId/:moduleName/status', requirePermission('modules', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId, moduleName } = req.params;

    let status = { enabled: false };

    switch (moduleName) {
      case 'statusRotator':
        if (bot.statusRotator) {
          status = bot.statusRotator.getStatusForGuild(guildId);
        }
        break;
      case 'autoEmbed':
        if (bot.autoEmbed) {
          const embeds = bot.autoEmbed.getEmbedsForGuild(guildId);
          status = {
            enabled: embeds.length > 0,
            embedCount: embeds.length,
            status: embeds.length > 0 ? `Active with ${embeds.length} embeds` : 'No embeds configured'
          };
        }
        break;
      case 'beBot':
        if (bot.beBot) {
          const connections = bot.beBot.getActiveConnections(guildId);
          status = {
            enabled: true,
            connectionCount: connections.length,
            status: connections.length > 0 ? `Active with ${connections.length} connections` : 'Ready for use'
          };
        }
        break;
      case 'antiSpam':
        if (bot.antiSpam) {
          status = bot.antiSpam.getStatusForGuild(guildId);
        }
        break;
      default:
        return res.status(404).json({ error: 'Module not found' });
    }

    res.json(status);
  } catch (error) {
    console.error('❌ Error getting module status:', error);
    res.status(500).json({ error: 'Failed to get module status' });
  }
});

module.exports = router; 