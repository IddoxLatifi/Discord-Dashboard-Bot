// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const router = express.Router();
const { PermissionManager } = require('../middleware/permissions');

const requireOwner = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const guildId = req.query.guildId || req.params.guildId || req.body.guildId;


    if (!userId || !guildId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const guild = req.app.locals.bot.client.guilds.cache.get(guildId);
    if (!guild) {
      return res.status(404).json({ error: 'Guild not found' });
    }


    if (guild.ownerId !== userId) {
      return res.status(403).json({ error: 'Only server owners can manage permissions' });
    }

    next();
  } catch (error) {
    console.error('❌ Owner check error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

router.get('/', requireOwner, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const permissionManager = new PermissionManager(req.app.locals.bot);
    
    const permissions = await permissionManager.getGuildPermissions(guildId);
    const availableModules = permissionManager.getAvailableModules();
    
    const guild = req.app.locals.bot.client.guilds.cache.get(guildId);
    
    res.render('permissions', {
      title: 'Permissions Management',
      guild,
      permissions,
      availableModules: JSON.stringify(availableModules)
    });
  } catch (error) {
    console.error('Error loading permissions page:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load permissions page'
    });
  }
});

router.get('/server-data', requireOwner, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const type = req.query.type; 
    
    const guild = req.app.locals.bot.client.guilds.cache.get(guildId);
    if (!guild) {
      return res.status(404).json({ error: 'Guild not found' });
    }

    if (type === 'members') {
      const members = await guild.members.fetch();
      const memberList = Array.from(members.values()).map(member => ({
        id: member.id,
        name: member.user.username,
        displayName: `${member.displayName} (${member.user.username})`,
        avatar: member.user.displayAvatarURL({ size: 32 })
      }));
      res.json(memberList);
    } else if (type === 'roles') {
      const roles = Array.from(guild.roles.cache.values())
        .filter(role => !role.managed && role.name !== '@everyone')
        .map(role => ({
          id: role.id,
          name: role.name,
          color: role.hexColor,
          position: role.position
        }))
        .sort((a, b) => b.position - a.position);
      res.json(roles);
    } else {
      res.status(400).json({ error: 'Invalid type parameter' });
    }
  } catch (error) {
    console.error('Error getting server data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', requireOwner, async (req, res) => {
  try {
    const { guildId, type, targetId, targetName, permissions } = req.body;
    
    if (!guildId || !type || !targetId || !targetName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const permissionManager = new PermissionManager(req.app.locals.bot);
    const permission = await permissionManager.setPermission(guildId, type, targetId, targetName, permissions);
    
    res.json({ 
      success: true, 
      message: 'Permission updated successfully',
      permission 
    });
  } catch (error) {
    console.error('Error setting permission:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:type/:targetId', requireOwner, async (req, res) => {
  try {
    const { type, targetId } = req.params;
    const guildId = req.query.guildId;
    
    const permissionManager = new PermissionManager(req.app.locals.bot);
    const deleted = await permissionManager.removePermission(guildId, type, targetId);
    
    if (deleted) {
      res.json({ success: true, message: 'Permission removed successfully' });
    } else {
      res.status(404).json({ error: 'Permission not found' });
    }
  } catch (error) {
    console.error('Error removing permission:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/list', requireOwner, async (req, res) => {
  try {
    const guildId = req.query.guildId;
    const permissionManager = new PermissionManager(req.app.locals.bot);
    const permissions = await permissionManager.getGuildPermissions(guildId);
    
    res.json(permissions);
  } catch (error) {
    console.error('Error getting permissions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router; 