// Copyright (c) 2025 IddoxLatifi | https://discord.gg/KcuMUUAP5T
// All rights reserved.
require('dotenv').config();
const { initializeDatabase } = require('./database');
const redisManager = require('./redis');
const DiscordBot = require('./bot/bot');
const Dashboard = require('./dashboard/dashboard');

async function startApplication() {
    console.log('🚀 Starting Discord Bot Dashboard...\n');

    console.log('🔴 Initializing Redis...');
    const redisConnected = await redisManager.connect();
    if (!redisConnected) {
        console.error('❌ Failed to connect to Redis. Exiting...');
        process.exit(1);
    }

    console.log('📊 Initializing database...');
    const dbInitialized = await initializeDatabase();
    if (!dbInitialized) {
        console.error('❌ Failed to initialize database. Exiting...');
        process.exit(1);
    }

    console.log('🤖 Creating Discord bot...');
    const bot = new DiscordBot();

    console.log('🌐 Creating dashboard server...');
    const dashboard = new Dashboard(bot);

    dashboard.app.set('bot', bot);

    console.log('🤖 Starting Discord bot...');
    bot.start();

    console.log('🌐 Starting dashboard server...');
    dashboard.start();

    console.log('\n✅ Application started successfully!');
    console.log(`🌐 Dashboard: http://localhost:${process.env.PORT || 3000}`);
    console.log('🤖 Bot is connecting to Discord...\n');
    console.log('📌 Created by @apt_start_latifi |Join my Discord for Help : https://discord.gg/KcuMUUAP5T\n');

    process.on('SIGINT', async () => {
        console.log('\n🛑 Shutting down gracefully...');
        
        if (bot.client) {
            bot.client.destroy();
        }
        
        process.exit(0);
    });

    process.on('SIGTERM', async () => {
        console.log('\n🛑 Shutting down gracefully...');
        
        if (bot.client) {
            bot.client.destroy();
        }
        
        process.exit(0);
    });
}

process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

startApplication().catch((error) => {
    console.error('❌ Failed to start application:', error);
    process.exit(1);
}); 