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
  
  res.render('modules/statusRotator', {
    title: 'Status Rotator',
    guildId,
    activeGuild: guildId,
    userPermissions: req.userPermissions
  });
});

router.get('/config', requirePermission('statusRotator', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;
    const { models } = require('../../database');

    const moduleConfig = await models.ModuleConfig.findOne({
      where: { guildId, module: 'statusRotator' }
    });

    let config = {
      enabled: false,
      statuses: [],
      interval: 30000
    };

    if (moduleConfig) {
      config = {
        enabled: moduleConfig.enabled,
        ...moduleConfig.config
      };
    }

    let currentStatus = { isEnabled: false, currentIndex: 0, statuses: [] };
    if (bot.statusRotator) {
      currentStatus = bot.statusRotator.getStatusForGuild(guildId);
    }

    if (config.enabled && !currentStatus.isEnabled && bot.statusRotator) {
      // console.log(`🔄 Loading Status Rotator for guild ${guildId} from database`);
      await bot.statusRotator.enableForGuild(guildId, config);
      currentStatus = bot.statusRotator.getStatusForGuild(guildId);
    }

    res.json({
      config,
      currentStatus
    });
  } catch (error) {
    console.error('❌ Error getting Status Rotator config:', error);
    res.status(500).json({ error: 'Failed to get configuration' });
  }
});

router.post('/config', requirePermission('statusRotator', 'write'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;
    const { enabled, statuses, interval } = req.body;

    if (bot.statusRotator) {
      const errors = bot.statusRotator.validateConfig({ statuses, interval });
      if (errors.length > 0) {
        return res.status(400).json({ error: 'Invalid configuration', details: errors });
      }
    }

    const config = {
      statuses: statuses || [],
      interval: interval || 30000
    };

    const success = await bot.updateModuleConfig(guildId, 'statusRotator', enabled, config);
    
    if (success) {
      res.json({ 
        success: true, 
        message: enabled ? 'Status Rotator enabled' : 'Status Rotator disabled'
      });
    } else {
      res.status(500).json({ error: 'Failed to update configuration' });
    }
  } catch (error) {
    console.error('❌ Error updating Status Rotator config:', error);
    res.status(500).json({ error: 'Failed to update configuration' });
  }
});

router.get('/test', requirePermission('statusRotator', 'read'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;

    if (!bot.statusRotator) {
      return res.status(404).json({ error: 'Status Rotator module not available' });
    }

    const status = bot.statusRotator.getStatusForGuild(guildId);
    
    if (!status.isEnabled || !status.statuses.length) {
      return res.json({ 
        current: null, 
        message: 'Status Rotator is not enabled or has no statuses configured' 
      });
    }

    const currentStatus = status.statuses[status.currentIndex];
    
    res.json({
      current: currentStatus,
      index: status.currentIndex,
      total: status.statuses.length
    });
  } catch (error) {
    console.error('❌ Error testing Status Rotator:', error);
    res.status(500).json({ error: 'Failed to test Status Rotator' });
  }
});

router.delete('/status/:statusIndex', requirePermission('statusRotator', 'write'), async (req, res) => {
  try {
    const bot = getBot(req);
    const { guildId } = req.query;
    const { statusIndex } = req.params;

    if (!bot.statusRotator) {
      return res.status(404).json({ error: 'Status Rotator module not available' });
    }

    const success = await bot.deleteStatusRotation(guildId, parseInt(statusIndex));
    
    if (success) {
      res.json({ 
        success: true, 
        message: 'Status rotation deleted successfully'
      });
    } else {
      res.status(500).json({ error: 'Failed to delete status rotation' });
    }
  } catch (error) {
    console.error('❌ Error deleting status rotation:', error);
    res.status(500).json({ error: 'Failed to delete status rotation' });
  }
});

module.exports = router; 