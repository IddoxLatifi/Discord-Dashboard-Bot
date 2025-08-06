// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const router = express.Router();
const { requirePermission, requireDashboardAccess } = require('../middleware/permissions');

const getBot = (req) => {
  return req.app.locals.bot;
};

router.get('/', requireDashboardAccess, (req, res) => {
  const { guildId } = req.query;
  
  res.render('modules/autoEmbed', {
    title: 'Auto Embed',
    guildId,
    activeGuild: guildId,
    userPermissions: req.userPermissions
  });
});

router.get('/config', requirePermission('autoEmbed', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;
    const { models } = require('../../database');

    const moduleConfig = await models.ModuleConfig.findOne({
      where: { guildId, module: 'autoEmbed' }
    });

    let config = {
      enabled: false,
      embeds: []
    };

    if (moduleConfig) {
      config = {
        enabled: moduleConfig.enabled,
        ...moduleConfig.config
      };
    }

    let currentEmbeds = [];
    if (bot.autoEmbed) {
      currentEmbeds = bot.autoEmbed.getEmbedsForGuild(guildId);
    }

    if (config.embeds && config.embeds.length > 0 && currentEmbeds.length === 0 && bot.autoEmbed) {
      // console.log(`🔄 Loading Auto Embed for guild ${guildId} from database`);
      await bot.autoEmbed.enableForGuild(guildId, config);
      currentEmbeds = bot.autoEmbed.getEmbedsForGuild(guildId);
    }

    res.json({
      config,
      currentEmbeds
    });
  } catch (error) {
    console.error('❌ Error getting Auto Embed config:', error);
    res.status(500).json({ error: 'Failed to get configuration' });
  }
});

router.post('/embed', requirePermission('autoEmbed', 'write'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;
    const embedData = req.body;

    if (!bot.autoEmbed) {
      return res.status(404).json({ error: 'Auto Embed module not available' });
    }

    if (!embedData.id) {
      embedData.id = bot.autoEmbed.generateEmbedId();
    }

    const errors = bot.autoEmbed.validateConfig({ embeds: [embedData] });
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Invalid embed data', details: errors });
    }

    const success = await bot.saveAutoEmbed(guildId, embedData);
    
    if (success) {
      res.json({ 
        success: true, 
        message: 'Embed saved successfully',
        embedId: embedData.id
      });
    } else {
      res.status(500).json({ error: 'Failed to save embed' });
    }
  } catch (error) {
    console.error('❌ Error saving embed:', error);
    res.status(500).json({ error: 'Failed to save embed' });
  }
});

router.delete('/embed/:embedId', requirePermission('autoEmbed', 'write'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;
    const { embedId } = req.params;

    if (!bot.autoEmbed) {
      return res.status(404).json({ error: 'Auto Embed module not available' });
    }

    const success = await bot.deleteAutoEmbed(guildId, embedId);
    
    if (success) {
      res.json({ 
        success: true, 
        message: 'Embed deleted successfully'
      });
    } else {
      res.status(500).json({ error: 'Failed to delete embed' });
    }
  } catch (error) {
    console.error('❌ Error deleting embed:', error);
    res.status(500).json({ error: 'Failed to delete embed' });
  }
});

router.post('/test', requirePermission('autoEmbed', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const embedData = req.body;

    if (!bot.autoEmbed) {
      return res.status(404).json({ error: 'Auto Embed module not available' });
    }

    const embed = bot.autoEmbed.createEmbed(embedData);
    
    res.json({
      success: true,
      embed: embed.toJSON()
    });
  } catch (error) {
    console.error('❌ Error testing embed:', error);
    res.status(500).json({ error: 'Failed to test embed' });
  }
});

router.get('/channels', requirePermission('autoEmbed', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;

    const guild = bot.client.guilds.cache.get(guildId);
    if (!guild) {
      return res.status(404).json({ error: 'Guild not found' });
    }

    const channels = guild.channels.cache
      .filter(channel => channel.type === 0)
      .map(channel => ({
        id: channel.id,
        name: channel.name,
        type: channel.type
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    res.json(channels);
  } catch (error) {
    console.error('❌ Error getting channels:', error);
    res.status(500).json({ error: 'Failed to get channels' });
  }
});

router.get('/server-data', requirePermission('autoEmbed', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId, type } = req.query;

    const guild = bot.client.guilds.cache.get(guildId);
    if (!guild) {
      return res.status(404).json({ error: 'Guild not found' });
    }

    let data = [];

    switch (type) {
      case 'emojis':
        data = guild.emojis.cache.map(emoji => ({
          id: emoji.id,
          name: emoji.name,
          url: emoji.imageURL({ size: 64 }),
          animated: emoji.animated
        })).sort((a, b) => a.name.localeCompare(b.name));
        break;
      
      case 'roles':
        data = guild.roles.cache
          .filter(role => !role.managed && role.name !== '@everyone')
          .map(role => ({
            id: role.id,
            name: role.name,
            color: role.hexColor
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
        break;
      
      case 'channels':
        data = guild.channels.cache
          .filter(channel => channel.type === 0) 
          .map(channel => ({
            id: channel.id,
            name: channel.name,
            type: channel.type
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
        break;
      
      default:
        return res.status(400).json({ error: 'Invalid type parameter' });
    }

    res.json(data);
  } catch (error) {
    console.error('❌ Error getting server data:', error);
    res.status(500).json({ error: 'Failed to get server data' });
  }
});

module.exports = router; 