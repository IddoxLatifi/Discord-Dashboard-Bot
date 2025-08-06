// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const DiscordStrategy = require('passport-discord').Strategy;
const exphbs = require('express-handlebars');
const path = require('path');
const http = require('http');
const socketIo = require('socket.io');
const redisManager = require('../redis');
require('dotenv').config();

class Dashboard {
  constructor(bot) {
    this.bot = bot;
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = socketIo(this.server);
    this.port = process.env.PORT || 3000;
    
    this.setupMiddleware();
    this.setupPassport();
    this.setupSocketIO();
    this.setupRoutes();
    this.setupViewEngine();
  }

  setupMiddleware() {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    this.app.use('/public', express.static(path.join(__dirname, '../public')));

    const RedisStore = require('connect-redis').default;
    this.app.use(session({
      store: new RedisStore({ client: redisManager.client }),
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
      }
    }));

    this.app.use(passport.initialize());
    this.app.use(passport.session());
    this.app.use((req, res, next) => {
      res.locals.user = req.user;
      res.locals.isAuthenticated = req.isAuthenticated();
      res.locals.bot = this.bot;
      req.app.locals.bot = this.bot;
      next();
    });
  }

  setupPassport() {
    if (!process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_CLIENT_SECRET) {
      console.error('❌ Discord OAuth2 configuration missing!');
      console.error('Please set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in your .env file');
      console.error('You can get these from: https://discord.com/developers/applications');
      process.exit(1);
    }

    passport.use(new DiscordStrategy({
      clientID: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      callbackURL: 'http://localhost:3000/callback',
      scope: ['identify', 'guilds']
    }, async (accessToken, refreshToken, profile, done) => {
      try {
        const user = {
          id: profile.id,
          username: profile.username,
          discriminator: profile.discriminator,
          avatar: profile.avatar,
          guilds: profile.guilds
        };
        
        return done(null, user);
      } catch (error) {
        return done(error, null);
      }
    }));

    passport.serializeUser((user, done) => {
      done(null, user);
    });

    passport.deserializeUser((user, done) => {
      done(null, user);
    });
  }

  setupSocketIO() {
    this.io.on('connection', (socket) => {
      // console.log('🔌 Client connected:', socket.id);

      socket.join('dashboard');

      this.sendInitialData(socket);

      socket.on('disconnect', () => {
        // console.log('🔌 Client disconnected:', socket.id);
      });
    });
    redisManager.subscribe('bot:logs', (log) => {
      this.io.to('dashboard').emit('bot:log', log);
    });

    redisManager.subscribe('module:status', (data) => {
      this.io.to('dashboard').emit('module:status', data);
    });

    redisManager.subscribe('bot:stats', (stats) => {
      this.io.to('dashboard').emit('bot:stats', stats);
    });
  }

  async sendInitialData(socket) {
    try {
      const logs = await redisManager.getBotLogs(50);
      socket.emit('bot:logs', logs);

      const moduleStatuses = await redisManager.getAllModuleStatuses();
      socket.emit('module:statuses', moduleStatuses);

      const botStats = this.bot.getBotStats();
      socket.emit('bot:stats', botStats);
    } catch (error) {
      console.error('❌ Error sending initial data:', error);
    }
  }

  setupViewEngine() {
    this.app.engine('html', exphbs.engine({
      extname: '.html',
      defaultLayout: 'layout',
      layoutsDir: path.join(__dirname, 'views'),
      partialsDir: path.join(__dirname, 'views/partials'),
      helpers: {
        eq: function(a, b) {
          return a === b;
        },
        neq: function(a, b) {
          return a !== b;
        },
        formatDate: function(date) {
          return new Date(date).toLocaleDateString();
        },
        formatNumber: function(num) {
          return num.toLocaleString();
        }
      }
    }));

    this.app.set('view engine', 'html');
    this.app.set('views', path.join(__dirname, 'views'));
  }

  setupRoutes() {
    const authRoutes = require('./routes/auth');
    const modulesRoutes = require('./routes/modules');
    const statusRotatorRoutes = require('./routes/statusRotator');
    const autoEmbedRoutes = require('./routes/autoEmbed');
    const beBotRoutes = require('./routes/beBot');
    const antiSpamRoutes = require('./routes/antiSpam');
    const apiRoutes = require('./routes/api');
    const permissionsRoutes = require('./routes/permissions');

    this.app.use('/', authRoutes);
    this.app.use('/modules', modulesRoutes);
    this.app.use('/module/status-rotator', statusRotatorRoutes);
    this.app.use('/module/auto-embed', autoEmbedRoutes);
    this.app.use('/module/be-bot', beBotRoutes);
    this.app.use('/anti-spam', antiSpamRoutes);
    this.app.use('/api', apiRoutes);
    this.app.use('/permissions', permissionsRoutes);

    this.app.get('/dashboard', this.requireAuth, require('./middleware/permissions').requireDashboardAccess, async (req, res) => {
      try {
        const botStats = this.bot.getBotStats();
        const moduleStatuses = await redisManager.getAllModuleStatuses();
        
        const allModules = Object.keys(moduleStatuses);
        const loadedModules = allModules.filter(module => {
          const status = moduleStatuses[module];
          return status && (status.enabled || (status.embedCount && status.embedCount > 0) || (status.statusCount && status.statusCount > 0));
        });
        const errorModules = allModules.filter(module => moduleStatuses[module]?.error);
        const errorCount = errorModules.length;
        
        const userPermissions = req.userPermissions;
        
        res.render('dashboard', {
          title: 'Dashboard',
          botStats,
          moduleStats: {
            all: allModules.length,
            loaded: loadedModules.length,
            errors: errorCount
          },
          moduleStatuses,
          activeGuild: req.query.guildId || this.bot.client.guilds.cache.first()?.id || '',
          userPermissions
        });
      } catch (error) {
        console.error('❌ Dashboard error:', error);
        res.status(500).render('error', { 
          title: 'Error',
          message: 'Failed to load dashboard' 
        });
      }
    });

    this.app.get('/', (req, res) => {
      if (req.isAuthenticated()) {
        res.redirect('/dashboard');
      } else {
        res.redirect('/login');
      }
    });

    this.app.use((req, res) => {
      res.status(404).render('error', {
        title: '404 Not Found',
        message: 'The page you are looking for does not exist.'
      });
    });

    this.app.use((err, req, res, next) => {
      console.error('❌ Server error:', err);
      res.status(500).render('error', {
        title: 'Server Error',
        message: 'Something went wrong on our end.'
      });
    });
  }

  requireAuth(req, res, next) {
    if (req.isAuthenticated()) {
      return next();
    }
    res.redirect('/login');
  }

  start() {
    this.server.listen(this.port, () => {
      // console.log(`🌐 Dashboard server running on http://localhost:${this.port}`);
    });
  }
}

module.exports = Dashboard; 