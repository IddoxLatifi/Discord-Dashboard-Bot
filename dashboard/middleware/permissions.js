// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const { models } = require('../../database');

class PermissionManager {
  constructor(bot) {
    this.bot = bot;
  }

  async hasDashboardAccess(userId, guildId) {
    try {
      const guild = this.bot.client.guilds.cache.get(guildId);
      if (!guild) {
        console.error(`Guild ${guildId} not found`);
        return { hasAccess: false };
      }

      if (guild.ownerId === userId) {
        return { hasAccess: true, isOwner: true, isAdmin: true };
      }

      const userPermission = await models.Permission.findOne({
        where: { guildId, type: 'user', targetId: userId }
      });

      if (userPermission) {
        return {
          hasAccess: true,
          isOwner: userPermission.isOwner,
          isAdmin: userPermission.isAdmin,
          modules: userPermission.modules
        };
      }

      try {
        const member = await guild.members.fetch(userId);
        if (!member) return { hasAccess: false };

        for (const role of member.roles.cache.values()) {
          const rolePermission = await models.Permission.findOne({
            where: { guildId, type: 'role', targetId: role.id }
          });

          if (rolePermission) {
            return {
              hasAccess: true,
              isOwner: rolePermission.isOwner,
              isAdmin: rolePermission.isAdmin,
              modules: rolePermission.modules
            };
          }
        }
      } catch (memberError) {
        console.error(`Error fetching member ${userId} for guild ${guildId}:`, memberError);
        return { hasAccess: false };
      }

      return { hasAccess: false };
    } catch (error) {
      console.error('Error checking dashboard access:', error);
      return { hasAccess: false };
    }
  }

  async hasModuleAccess(userId, guildId, moduleName, action = 'read') {
    try {
      const access = await this.hasDashboardAccess(userId, guildId);
      
      if (!access.hasAccess) return false;
      if (access.isOwner || access.isAdmin) return true;

      if (access.modules && access.modules[moduleName]) {
        return access.modules[moduleName][action] === true;
      }

      return false;
    } catch (error) {
      console.error('Error checking module access:', error);
      return false;
    }
  }

  async getGuildPermissions(guildId) {
    try {
      return await models.Permission.findAll({
        where: { guildId },
        order: [['createdAt', 'DESC']]
      });
    } catch (error) {
      console.error('Error getting guild permissions:', error);
      return [];
    }
  }

  async setPermission(guildId, type, targetId, targetName, permissions) {
    try {
      const [permission, created] = await models.Permission.findOrCreate({
        where: { guildId, type, targetId },
        defaults: {
          targetName,
          modules: permissions.modules || {},
          isAdmin: permissions.isAdmin || false,
          isOwner: permissions.isOwner || false
        }
      });

      if (!created) {
        await permission.update({
          targetName,
          modules: permissions.modules || permission.modules,
          isAdmin: permissions.isAdmin || permission.isAdmin,
          isOwner: permissions.isOwner || permission.isOwner
        });
      }

      return permission;
    } catch (error) {
      console.error('Error setting permission:', error);
      throw error;
    }
  }

  async removePermission(guildId, type, targetId) {
    try {
      const deleted = await models.Permission.destroy({
        where: { guildId, type, targetId }
      });
      return deleted > 0;
    } catch (error) {
      console.error('Error removing permission:', error);
      throw error;
    }
  }

  getAvailableModules() {
    return [
      { name: 'statusRotator', displayName: 'Status Rotator', description: 'Automatic bot status rotation' },
      { name: 'autoEmbed', displayName: 'Auto Embed', description: 'Create and schedule custom embeds' },
      { name: 'beBot', displayName: 'Be Bot', description: 'Act as a Discord user - view channels and send messages' },
      { name: 'antiSpam', displayName: 'Anti-Spam', description: 'Protect against spam, profanity, and Discord invites' }
    ];
  }
}

const requirePermission = (moduleName, action = 'read') => {
  return async (req, res, next) => {
    try {
      const userId = req.user?.id;
      const guildId = req.query.guildId || req.params.guildId;

      if (!userId || !guildId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const permissionManager = new PermissionManager(req.app.locals.bot);
      const hasAccess = await permissionManager.hasModuleAccess(userId, guildId, moduleName, action);

      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      next();
    } catch (error) {
      console.error('Permission middleware error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };
};

const requireDashboardAccess = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    let guildId = req.query.guildId || req.params.guildId;

    if (!userId) {
      return res.redirect('/login');
    }

    if (!guildId) {
      const bot = req.app.locals.bot;
      const permissionManager = new PermissionManager(bot);
      
      const botGuilds = bot.client.guilds.cache;
      
      for (const [guildIdCandidate, guild] of botGuilds) {
        const access = await permissionManager.hasDashboardAccess(userId, guildIdCandidate);
        if (access.hasAccess) {
          guildId = guildIdCandidate;
          break;
        }
      }
      
      if (!guildId) {
        return res.render('login', { 
          title: 'Access Denied',
          error: 'You do not have permission to access the dashboard. Contact your server owner to request access.'
        });
      }
      
      return res.redirect(`/dashboard?guildId=${guildId}`);
    }

    const permissionManager = new PermissionManager(req.app.locals.bot);
    const access = await permissionManager.hasDashboardAccess(userId, guildId);

    if (!access.hasAccess) {
      return res.status(403).render('error', {
        title: 'Access Denied',
        message: 'You do not have permission to access this dashboard.'
      });
    }

    req.userPermissions = access;
    next();
  } catch (error) {
    console.error('Dashboard access middleware error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to verify access permissions.'
    });
  }
};

module.exports = {
  PermissionManager,
  requirePermission,
  requireDashboardAccess
}; 