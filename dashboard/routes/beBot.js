// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const router = express.Router();
const { PermissionManager, requireDashboardAccess } = require('../middleware/permissions');

const requireBeBotAccess = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const guildId = req.query.guildId || req.params.guildId || req.body.guildId;

    if (!userId || !guildId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const permissionManager = new PermissionManager(req.app.locals.bot);
    const hasAccess = await permissionManager.hasModuleAccess(userId, guildId, 'beBot', 'read');

    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied to Be Bot module' });
    }

    const access = await permissionManager.hasDashboardAccess(userId, guildId);
    req.userPermissions = access;

    next();
  } catch (error) {
    console.error('Be Bot access check error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const requireBeBotWrite = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const guildId = req.query.guildId || req.params.guildId || req.body.guildId;

    if (!userId || !guildId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const permissionManager = new PermissionManager(req.app.locals.bot);
    const hasAccess = await permissionManager.hasModuleAccess(userId, guildId, 'beBot', 'write');

    if (!hasAccess) {
      return res.status(403).json({ error: 'Write access denied to Be Bot module' });
    }

    const access = await permissionManager.hasDashboardAccess(userId, guildId);
    req.userPermissions = access;

    next();
  } catch (error) {
    console.error('Be Bot write access check error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

router.get('/', requireDashboardAccess, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    
    const permissionManager = new PermissionManager(req.app.locals.bot);
    const hasAccess = await permissionManager.hasModuleAccess(req.user.id, guildId, 'beBot', 'read');
    
    if (!hasAccess) {
      return res.status(403).render('error', {
        title: 'Access Denied',
        message: 'You do not have permission to access the Be Bot module.'
      });
    }
    
    const guild = req.app.locals.bot.client.guilds.cache.get(guildId);
    
    res.render('modules/beBot', {
      title: 'Be Bot',
      guild,
      userPermissions: req.userPermissions,
      guildId,
      activeGuild: guildId
    });
  } catch (error) {
    console.error('Error loading Be Bot page:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load Be Bot page'
    });
  }
});

router.get('/channels', requireBeBotAccess, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const bot = req.app.locals.bot;
    
    if (!bot.client || !bot.client.readyAt) {
      return res.status(503).json({ error: 'Bot is not ready yet' });
    }
    
    const beBotModule = bot.modules.get('beBot');
    if (!beBotModule) {
      return res.status(404).json({ error: 'Be Bot module not available' });
    }
    
    const channels = await beBotModule.getGuildChannels(guildId);
    res.json(channels);
  } catch (error) {
    console.error('Error getting channels:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/messages/:channelId', requireBeBotAccess, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const channelId = req.params.channelId;
    const limit = parseInt(req.query.limit) || 50;
    
    const bot = req.app.locals.bot;
    
    if (!bot.client || !bot.client.readyAt) {
      return res.status(503).json({ error: 'Bot is not ready yet' });
    }
    
    const beBotModule = bot.modules.get('beBot');
    if (!beBotModule) {
      return res.status(404).json({ error: 'Be Bot module not available' });
    }
    
    const messages = await beBotModule.getChannelMessages(guildId, channelId, limit);
    
    res.json(messages);
  } catch (error) {
    console.error('Error getting messages:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/send-text', requireBeBotWrite, async (req, res) => {
  try {
    const { guildId, channelId, content } = req.body;
    const userId = req.user.id;
    
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Message content is required' });
    }
    
    const bot = req.app.locals.bot;
    
    if (!bot.client || !bot.client.readyAt) {
      return res.status(503).json({ error: 'Bot is not ready yet' });
    }
    
    const beBotModule = bot.modules.get('beBot');
    if (!beBotModule) {
      return res.status(404).json({ error: 'Be Bot module not available' });
    }
    
    const result = await beBotModule.sendTextMessage(guildId, channelId, content, userId);
    
    res.json(result);
  } catch (error) {
    console.error('Error sending text message:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/send-embed', requireBeBotWrite, async (req, res) => {
  try {
    const { guildId, channelId, embedData } = req.body;
    const userId = req.user.id;
    
    if (!embedData) {
      return res.status(400).json({ error: 'Embed data is required' });
    }
    
    const bot = req.app.locals.bot;
    
    if (!bot.client || !bot.client.readyAt) {
      return res.status(503).json({ error: 'Bot is not ready yet' });
    }
    
    const beBotModule = bot.modules.get('beBot');
    if (!beBotModule) {
      return res.status(404).json({ error: 'Be Bot module not available' });
    }
    
    const result = await beBotModule.sendEmbedMessage(guildId, channelId, embedData, userId);
    
    res.json(result);
  } catch (error) {
    console.error('Error sending embed message:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/server-data', requireBeBotAccess, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const type = req.query.type; 
    
    if (!type) {
      return res.status(400).json({ error: 'Type parameter is required' });
    }
    
    const bot = req.app.locals.bot;
    
    if (!bot.client || !bot.client.readyAt) {
      return res.status(503).json({ error: 'Bot is not ready yet' });
    }
    
    const beBotModule = bot.modules.get('beBot');
    if (!beBotModule) {
      return res.status(404).json({ error: 'Be Bot module not available' });
    }
    
    const data = await beBotModule.getServerData(guildId, type);
    
    res.json(data);
  } catch (error) {
    console.error('Error getting server data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/active-users', requireBeBotAccess, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const bot = req.app.locals.bot;
    
    if (!bot.client || !bot.client.readyAt) {
      return res.status(503).json({ error: 'Bot is not ready yet' });
    }
    
    const beBotModule = bot.modules.get('beBot');
    if (!beBotModule) {
      return res.status(404).json({ error: 'Be Bot module not available' });
    }
    
    const activeUsers = beBotModule.getActiveUsers(guildId);
    res.json(activeUsers);
  } catch (error) {
    console.error('Error getting active users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router; 