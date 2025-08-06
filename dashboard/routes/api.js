// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
const express = require('express');
const router = express.Router();
const redisManager = require('../../redis');

router.get('/logs', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const logs = await redisManager.getBotLogs(limit);
    res.json(logs);
  } catch (error) {
    console.error('❌ API logs error:', error);
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

router.get('/modules', async (req, res) => {
  try {
    const statuses = await redisManager.getAllModuleStatuses();
    res.json(statuses);
  } catch (error) {
    console.error('❌ API modules error:', error);
    res.status(500).json({ error: 'Failed to fetch module statuses' });
  }
});

router.get('/stats', (req, res) => {
  try {
    const bot = req.app.locals.bot;
    const stats = bot.getBotStats();
    res.json(stats);
  } catch (error) {
    console.error('❌ API stats error:', error);
    res.status(500).json({ error: 'Failed to fetch bot stats' });
  }
});

module.exports = router; 