// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const passport = require('passport');
const router = express.Router();

router.get('/login', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.render('login', { title: 'Login' });
});

router.get('/auth/discord', (req, res, next) => {
  if (!process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_CLIENT_SECRET) {
    return res.status(500).render('error', {
      title: 'Configuration Error',
      message: 'Discord OAuth2 is not properly configured. Please check your environment variables.'
    });
  }
  

  
  passport.authenticate('discord', {
    scope: ['identify', 'guilds']
  })(req, res, next);
});

router.get('/callback', (req, res, next) => {
  
  passport.authenticate('discord', {
    failureRedirect: '/auth/error',
    failureFlash: true
  })(req, res, next);
}, async (req, res) => {
  
  try {
    const bot = req.app.locals.bot;
    const { PermissionManager } = require('../middleware/permissions');
    const permissionManager = new PermissionManager(bot);
    
    const userGuilds = bot.client.guilds.cache.filter(guild => {
      if (guild.ownerId === req.user.id) return true;
      
      const member = guild.members.cache.get(req.user.id);
      if (!member) return false;
      
      return true; 
    });
    
    if (userGuilds.size === 0) {
      return res.render('login', { 
        title: 'Access Denied',
        error: 'You are not a member of any server where this bot is present.'
      });
    }
    
    for (const [guildId, guild] of userGuilds) {
      try {
        const access = await permissionManager.hasDashboardAccess(req.user.id, guildId);
        if (access.hasAccess) {
          return res.redirect(`/dashboard?guildId=${guildId}`);
        }
      } catch (error) {
        console.error(`Error checking access for guild ${guildId}:`, error);
        continue; 
      }
    }
    
    res.render('login', { 
      title: 'Access Denied',
      error: 'You do not have permission to access the dashboard. Contact your server owner to request access.'
    });
    
  } catch (error) {
    console.error('Error checking user access:', error);
    res.render('login', { 
      title: 'Error',
      error: 'An error occurred while checking your access. Please try again.'
    });
  }
});

router.get('/auth/error', (req, res) => {
  res.status(500).render('error', {
    title: 'Authentication Error',
    message: 'Failed to authenticate with Discord. Please try again or contact support if the problem persists.'
  });
});

router.get('/auth/help', (req, res) => {
  res.render('oauth-help', {
    title: 'OAuth2 Configuration Help',
    clientID: process.env.DISCORD_CLIENT_ID,
    callbackURL: process.env.CALLBACK_URL,
  });
});

router.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      console.error('❌ Logout error:', err);
    }
    res.redirect('/login');
  });
});

module.exports = router; 