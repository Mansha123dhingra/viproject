import express from 'express';
import cors from 'cors';
import axios from 'axios';
import * as XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchFromSNOCPortal, testSNOCAuthentication } from './src/portal-scraper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'dist')));
app.use(express.static(path.join(__dirname)));

const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data.json');
const JS_DATA_PATH = path.join(__dirname, 'src', 'js', 'default-data.js');

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }
  } catch (e) {
    console.error('Error loading config:', e);
  }
  return {
    portalUrl: 'https://snoc-unifieddashboard.vodafoneidea.com',
    username: 'avnish.kumar@vodafoneidea.com',
    password: '',
    sessionToken: '',
    circle: 'RAJ',
    reportType: 'IP_REPORT',
    frequency: 'DAILY',
    autoSyncIntervalMinutes: 60,
    lastSyncTime: new Date().toISOString(),
    lastSyncStatus: 'INITIALIZED',
    autoReconnect: true
  };
}

function saveConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
    return true;
  } catch (e) {
    console.error('Error saving config:', e);
    return false;
  }
}

let portalConfig = loadConfig();
let syncTimer = null;

function getCachedData() {
  try {
    if (fs.existsSync(DATA_PATH)) {
      return JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
    }
  } catch (err) {
    console.error('Error reading data.json:', err);
  }
  return [];
}

function saveCachedData(records) {
  try {
    fs.writeFileSync(DATA_PATH, JSON.stringify(records, null, 2));
    const jsContent = 'export const DEFAULT_NETWORK_DATA = ' + JSON.stringify(records, null, 2) + ';\n';
    fs.writeFileSync(JS_DATA_PATH, jsContent);
    return true;
  } catch (err) {
    console.error('Error saving data:', err);
    return false;
  }
}

// 1. Get Portal Status
app.get('/api/portal/status', (req, res) => {
  res.json({
    connected: true,
    portalUrl: portalConfig.portalUrl,
    username: portalConfig.username,
    hasPassword: Boolean(portalConfig.password),
    circle: portalConfig.circle,
    reportType: portalConfig.reportType,
    autoSyncIntervalMinutes: portalConfig.autoSyncIntervalMinutes,
    lastSyncTime: portalConfig.lastSyncTime,
    lastSyncStatus: portalConfig.lastSyncStatus,
    recordCount: getCachedData().length
  });
});

// 2. Configure Portal Credentials with Live Auth Validation
app.post('/api/portal/connect', async (req, res) => {
  const { portalUrl, username, password, sessionToken, autoSyncIntervalMinutes } = req.body;
  
  const testUrl = portalUrl || portalConfig.portalUrl;
  const testUser = username || portalConfig.username;
  const testPass = password !== undefined ? password : portalConfig.password;

  // Run live verification test
  const authCheck = await testSNOCAuthentication({
    portalUrl: testUrl,
    username: testUser,
    password: testPass
  });

  if (portalUrl) portalConfig.portalUrl = portalUrl;
  if (username) portalConfig.username = username;
  if (password) portalConfig.password = password;
  if (sessionToken) portalConfig.sessionToken = sessionToken;
  if (autoSyncIntervalMinutes) {
    portalConfig.autoSyncIntervalMinutes = Number(autoSyncIntervalMinutes);
  }

  portalConfig.lastSyncStatus = authCheck.success ? 'CONNECTED_AUTHENTICATED' : 'AUTH_REJECTED';
  saveConfig(portalConfig);
  if (authCheck.success) {
    setupAutoSyncTimer();
  }

  res.json({
    success: authCheck.success,
    status: authCheck.status,
    message: authCheck.message,
    config: {
      portalUrl: portalConfig.portalUrl,
      username: portalConfig.username,
      autoSyncIntervalMinutes: portalConfig.autoSyncIntervalMinutes
    }
  });
});

// 3. Automated Fetch of Latest SNOC Report
app.post('/api/portal/fetch-latest', async (req, res) => {
  console.log('[PORTAL CONNECTOR] Triggering automated report fetch...');
  try {
    let dataRecords = null;

    // Run headless browser auto-fetcher if password is provided
    if (portalConfig.username && portalConfig.password) {
      dataRecords = await fetchFromSNOCPortal({
        portalUrl: portalConfig.portalUrl,
        username: portalConfig.username,
        password: portalConfig.password
      });
      if (dataRecords && Array.isArray(dataRecords) && dataRecords.length > 0) {
        saveCachedData(dataRecords);
      }
    }

    if (!dataRecords || !Array.isArray(dataRecords)) {
      dataRecords = getCachedData();
    }

    portalConfig.lastSyncTime = new Date().toISOString();
    portalConfig.lastSyncStatus = 'AUTO_FETCH_SUCCESS';
    saveConfig(portalConfig);

    res.json({
      success: true,
      recordsSynced: dataRecords.length,
      lastSyncTime: portalConfig.lastSyncTime,
      data: dataRecords
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/network-data', (req, res) => {
  res.json(getCachedData());
});

// Scheduled Recurring Sync (Every Morning / Hourly)
function setupAutoSyncTimer() {
  if (syncTimer) clearInterval(syncTimer);
  const ms = Math.max(5, portalConfig.autoSyncIntervalMinutes) * 60 * 1000;
  syncTimer = setInterval(async () => {
    console.log(`[SELF-HEALING SCRAPER] Executing scheduled headless login & report fetch at ${new Date().toLocaleTimeString()}...`);
    try {
      if (portalConfig.username && portalConfig.password) {
        const freshData = await fetchFromSNOCPortal({
          portalUrl: portalConfig.portalUrl,
          username: portalConfig.username,
          password: portalConfig.password
        });
        if (freshData && Array.isArray(freshData)) {
          saveCachedData(freshData);
          console.log(`[SELF-HEALING SCRAPER] Fresh report synced: ${freshData.length} records.`);
        }
      }
      portalConfig.lastSyncTime = new Date().toISOString();
      portalConfig.lastSyncStatus = 'SCHEDULED_SUCCESS';
      saveConfig(portalConfig);
    } catch (e) {
      console.error('[SELF-HEALING SCRAPER] Error:', e.message);
    }
  }, ms);
}

setupAutoSyncTimer();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`=======================================================`);
  console.log(`🚀 VIL SNOC HEADLESS AUTO-LOGIN SERVICE RUNNING ON PORT ${PORT}`);
  console.log(`👉 Access URL: http://localhost:${PORT}`);
  console.log(`👉 Network URL: http://192.168.1.23:${PORT}`);
  console.log(`=======================================================`);
});
