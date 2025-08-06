# 🤖 Discord Bot Dashboard

<div align="center">

![Discord Bot Dashboard](https://img.shields.io/badge/Discord%20Bot-Dashboard-blue?style=for-the-badge&logo=discord)
![Node.js](https://img.shields.io/badge/Node.js-18+-green?style=for-the-badge&logo=node.js)
![License](https://img.shields.io/badge/License-Custom-red?style=for-the-badge)

**A complete Discord Bot Dashboard with HTML interface and modular system**

[Features](#-features) • [Installation](#-installation) • [Domain Setup](#-domain-setup) • [Production Deployment](#-production-deployment) • [License](#-license)

</div>

---

## ✨ Features

### 🎯 **Core Features**
- **Complete Web Dashboard** - HTML-based interface for bot management
- **Modular System** - Plug-and-play modules for various functions
- **Real-time Updates** - Socket.IO for live dashboard updates
- **Responsive Design** - Works on desktop and mobile

### 🔧 **Available Modules**
- **🤖 Be Bot** - User simulation and message management
- **🔄 Status Rotator** - Automatic bot status rotation
- **📝 Auto Embed** - Scheduled embed messages
- **🛡️ Anti-Spam** - Comprehensive spam protection
- **⚠️ Warning Manager** - User warning management

### 🔐 **Advanced Permissions**
- **Granular Permission Distribution** - Permissions for individual members and roles
- **No Admin Rights Required** - Secure permission hierarchy
- **Role-based Access Control** - Flexible permission management

---

## 🚀 Installation

### Prerequisites
- **Node.js 18+** 
- **PostgreSQL** (local or remote)
- **Redis** (local or remote)
- **Discord Application** with bot token

### 1. Clone repository
```bash
git clone https://github.com/IddoxLatifi/Discord-Dashboard-Bot.git
cd Discord-Dashboard-Bot
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
```bash
cp env.example .env
```

Edit the `.env` file:
```env
# Discord Bot Configuration
DISCORD_TOKEN=your_discord_bot_token
DISCORD_CLIENT_ID=your_discord_client_id
DISCORD_CLIENT_SECRET=your_discord_client_secret

# Database Configuration
DATABASE_URL=postgresql://username:password@localhost:5432/discordbot

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Session Secret
SESSION_SECRET=your_random_session_secret

# Server Configuration
PORT=3000
NODE_ENV=development
```

**Important Notes:**
- **Add the Redirect Callback URL in your Discord Bot on the Discord Developer Portal `http://localhost:3000/callback`**
- **Redis URL**: If not set, defaults to `redis://localhost:6379`
- **Database URL**: Use the format `postgresql://username:password@host:port/database`
- **Session Secret**: Generate a strong random string for security

**Generate Session Secret:**
```bash
# Linux/macOS (Bash)
openssl rand -base64 32 | cut -c1-32

# Windows PowerShell
-join ((33..126) | Get-Random -Count 32 | ForEach-Object {[char]$_})
```

### 4. Setup database
```bash
# With Docker (recommended)
docker-compose up -d

# Or local PostgreSQL installation
```

### 5. Start bot
```bash
npm start
```

The bot is now accessible at `http://localhost:3000`!

---

### Preview 
<img width="1903" height="922" alt="2" src="https://github.com/user-attachments/assets/0466bb3f-29c9-4e5b-a1a8-4c0b9474a70e" />
<img width="1917" height="927" alt="3" src="https://github.com/user-attachments/assets/598389ef-9940-48a6-aaa8-66eac609d256" />
<img width="1904" height="911" alt="4" src="https://github.com/user-attachments/assets/0889bfea-184a-4dd3-a7b5-d1b245cc0615" />



## 🌐 Domain Setup

### Local Development
The dashboard is configured for local development by default:
- **Dashboard URL**: `http://localhost:3000`
- **Callback URL**: `http://localhost:3000/callback`

### Domain Configuration for Production

#### 1. Update Discord Application
Go to [Discord Developer Portal](https://discord.com/developers/applications):
- **OAuth2 Redirects**: `https://yourdomain.com/callback`
- **Bot Permissions**: Enable all required permissions

#### 2. Update environment variables
```env
# Production Configuration
NODE_ENV=production
CALLBACK_URL=https://yourdomain.com/callback
```

#### 3. Reverse Proxy (Nginx) Example
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 🚀 Production Deployment

### Database Migration to Cloud Services

#### PostgreSQL (e.g., Railway, Supabase, Neon)
```env
# Example: Railway PostgreSQL
DATABASE_URL=postgresql://postgres:password@containers-us-west-1.railway.app:5432/railway

# Example: Supabase PostgreSQL
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres

# Example: Neon PostgreSQL
DATABASE_URL=postgresql://[user]:[password]@[neon_host]/[dbname]
```

#### Redis (e.g., Upstash, Redis Cloud)
```env
# Example: Upstash Redis
REDIS_URL=redis://default:password@us1-capable-rat-12345.upstash.io:12345

# Example: Redis Cloud
REDIS_URL=redis://default:password@redis-12345.c123.us-east-1-1.ec2.cloud.redislabs.com:12345

# Example: Railway Redis
REDIS_URL=redis://default:password@containers-us-west-1.railway.app:12345
```

**Migration Steps:**
1. **Create cloud database accounts** (Railway, Supabase, Upstash, etc.)
2. **Get connection strings** from your cloud provider
3. **Update your `.env` file** with the new URLs
4. **Test connection** before deploying
5. **Backup local data** if migrating existing data

### SSL/HTTPS Setup
```bash
# With Let's Encrypt
sudo certbot --nginx -d yourdomain.com

# Or enable Cloudflare proxy
```

### PM2 Process Manager
```bash
npm install -g pm2
pm2 start index.js --name "discord-dashboard"
pm2 startup
pm2 save
```

### 🐳 **Docker Production Deployment**

**Option 1: Complete Docker Setup**
```bash
# Deploy everything with Docker
docker-compose -f docker-compose.prod.yml up -d

# Check status
docker-compose -f docker-compose.prod.yml ps

# View logs
docker-compose -f docker-compose.prod.yml logs -f app
```

**Option 2: Hybrid Setup (Databases in Docker, App with PM2)**
```bash
# Start only databases with Docker
docker-compose up -d

# Start application with PM2
pm2 start index.js --name "discord-dashboard"
```

**Docker Configuration Differences:**
- **Development** (`docker-compose.yml`): Only database services, app runs manually
- **Production** (`docker-compose.prod.yml`): Complete system with automatic app container

---

## 🛠️ Technology Stack

<div align="center">

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![Discord.js](https://img.shields.io/badge/Discord.js-5865F2?style=for-the-badge&logo=discord&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&logo=socket.io&logoColor=white)

</div>

---

## 📁 Project Structure

```
DiscordDashboardBot/
├── bot/                    # Discord Bot Core
│   ├── modules/           # Bot Modules (BeBot, StatusRotator, etc.)
│   └── bot.js            # Main Bot Class
├── dashboard/             # Web Dashboard
│   ├── routes/           # API Routes
│   ├── views/            # HTML Templates
│   └── dashboard.js      # Express Server
├── database/             # Database Models & Connection
├── redis/               # Redis Manager
└── index.js             # Application Entry Point
```

---

## 🔧 Custom Development

### Extend Modules
```javascript
// Example: Create new module
class CustomModule {
  constructor(client) {
    this.client = client;
  }
  
  async enableForGuild(guildId, config) {
    // Your logic here
  }
}
```

### Extend Dashboard
- **New Routes**: `dashboard/routes/`
- **New Views**: `dashboard/views/`
- **API Endpoints**: RESTful APIs for modules

---

## 📞 Support & Custom Development

### 🎯 **One-time Project**
This is a **one-time, complete project** without planned updates or patches. The code is functional and can be extended or modified as needed.

### 🛠️ **Custom Development**
For **custom modules** or **extended features** contact me directly:

<div align="center">

**Discord: [@apt_start_latifi](https://discord.gg/KcuMUUAP5T)**

[![Discord](https://img.shields.io/badge/Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/KcuMUUAP5T)

</div>

### 🚀 **Fork & Customize**
Anyone interested can build something great from this code! 
- ✅ Fork the repository
- ✅ Adapt it to your needs
- ✅ Extend it with new features
- ✅ Learn from the architecture

---

## 📄 License

<div align="center">

**Custom License - All Rights Reserved**

</div>

### 🔒 **License Terms**

**Copyright © 2024 @apt_start_latifi**

This code is **NOT** Open Source in the traditional sense. Usage is permitted under the following conditions:

#### ✅ **Allowed:**
- **Private Use** - For your own projects and servers
- **Learning & Studying** - Analyze and understand the code
- **Fork for own projects** - Adaptation for private use
- **Custom Development** - Extension for own needs

#### ❌ **Not allowed:**
- **Commercial Distribution** - Sale or commercial use
- **New GitHub Repositories** - Publication as own project
- **Code Copies** - Distribution without permission
- **Plagiarism** - Claiming own authorship

#### 📞 **Commercial Use:**
For commercial projects or public publication contact me directly on Discord.

---

## ⭐ **Credits**

<div align="center">

**Developed with ❤️ by [@apt_start_latifi](https://discord.gg/KcuMUUAP5T)**

[![Discord](https://img.shields.io/badge/Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/KcuMUUAP5T)

**A complete Discord Bot Dashboard System**

</div>

---

<div align="center">

**🚀 Start your own Discord Bot Dashboard now!**

[Installation](#-installation) • [Support](https://discord.gg/KcuMUUAP5T)


</div> 

<div align="center">
  <img src="https://github-readme-stats.vercel.app/api?username=IddoxLatifi&hide_title=false&hide_rank=false&show_icons=true&include_all_commits=true&count_private=true&disable_animations=false&theme=dracula&locale=en&hide_border=false&order=1" height="150" alt="stats graph"  />
  <img src="https://github-readme-stats.vercel.app/api/top-langs?username=IddoxLatifi&locale=en&hide_title=false&layout=compact&card_width=320&langs_count=5&theme=dracula&hide_border=false&order=2" height="150" alt="languages graph"  />
</div>



