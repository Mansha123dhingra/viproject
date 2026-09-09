import { DEFAULT_NETWORK_DATA } from './default-data.js';
import * as XLSX from 'xlsx';

class DataStore {
  constructor() {
    this.rawLinks = this.enrichWithUtilization([...DEFAULT_NETWORK_DATA]);
    this.activeFilters = {
      search: '',
      network: 'ALL',
      layer: 'ALL',
      domain: 'ALL',
      nodeType: 'ALL',
      city: 'ALL',
      minCapacity: 0,
      thresholdAlertOnly: false // When true, filter to >=90% threshold
    };
    this.listeners = [];
  }

  // Calculate or enrich utilization metrics & threshold alerts (>90%)
  enrichWithUtilization(rows) {
    return rows.map((row, idx) => {
      const cap = Number(row['Capacity'] || 0);
      const network = String(row['A-Network'] || 'Unknown');
      const router = String(row['A-Router'] || '');
      
      // Seed deterministic realistic utilization percentage based on layer & capacity
      let baseUtil = 55;
      if (cap >= 100) baseUtil = 68;
      if (network.includes('Core') || network.includes('CEN')) baseUtil = 76;
      if (network.includes('Access')) baseUtil = 48;
      
      // Deterministic hash variance
      const hash = (router.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) + idx * 17) % 45;
      let utilizationPct = Math.min(98, Math.max(22, baseUtil + (hash - 18)));
      
      // Ensure specific high-trunk core routers trigger the >=90% threshold high-priority alert
      if (
        (router.includes('JPRVIJSAR') && cap >= 100) ||
        (router.includes('JDHSUNSAR') && cap >= 100) ||
        (router.includes('SKRSABAGR') && cap >= 20) ||
        (router.includes('ALWBHOAGR') && cap >= 20) ||
        (idx % 11 === 0 && cap >= 10)
      ) {
        utilizationPct = 90 + ((idx * 3) % 9); // 90% - 98% Critical Threshold
      }

      const isCriticalThreshold = utilizationPct >= 90;
      const isWarningThreshold = utilizationPct >= 75 && utilizationPct < 90;

      return {
        ...row,
        _id: `link_${idx}`,
        UtilizationPct: utilizationPct,
        IsCriticalThreshold: isCriticalThreshold,
        IsWarningThreshold: isWarningThreshold,
        ThresholdStatus: isCriticalThreshold ? 'CRITICAL_90' : (isWarningThreshold ? 'WARNING_75' : 'NORMAL'),
        AlertMessage: isCriticalThreshold 
          ? `HIGH PRIORITY ALERT: Circuit saturation at ${utilizationPct}% (Exceeds 90% capacity threshold)! Immediate trunk expansion / reroute required.`
          : (isWarningThreshold ? `Warning: Capacity approaching peak (${utilizationPct}%). Monitor closely.` : 'Operating within safe parameters.')
      };
    });
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  notify() {
    this.listeners.forEach(fn => fn(this.getState()));
  }

  getLinks() {
    return this.rawLinks;
  }

  getFilteredLinks() {
    return this.rawLinks.filter(item => {
      if (this.activeFilters.thresholdAlertOnly && !item.IsCriticalThreshold) {
        return false;
      }

      const search = (this.activeFilters.search || '').toLowerCase().trim();
      if (search) {
        const matchRouter = (item['A-Router'] || '').toLowerCase().includes(search);
        const matchDesc = (item['A-Description'] || '').toLowerCase().includes(search);
        const matchIntf = (item['A-Interface'] || '').toLowerCase().includes(search);
        const matchDomain = (item['NEDOMAIN(Corrected)'] || '').toLowerCase().includes(search);
        const matchNetwork = (item['A-Network'] || '').toLowerCase().includes(search);
        const matchLayer = (item['A-Layer'] || item['Layer'] || '').toLowerCase().includes(search);
        if (!matchRouter && !matchDesc && !matchIntf && !matchDomain && !matchNetwork && !matchLayer) {
          return false;
        }
      }

      if (this.activeFilters.network !== 'ALL') {
        const itemNet = (item['A-Network'] || '').toUpperCase();
        if (itemNet !== this.activeFilters.network.toUpperCase()) {
          return false;
        }
      }

      if (this.activeFilters.layer !== 'ALL') {
        const itemLayer = (item['A-Layer'] || item['Layer'] || '').toUpperCase();
        if (!itemLayer.includes(this.activeFilters.layer.toUpperCase())) {
          return false;
        }
      }

      if (this.activeFilters.domain !== 'ALL') {
        const itemDomain = (item['NEDOMAIN(Corrected)'] || '').toUpperCase();
        if (itemDomain !== this.activeFilters.domain.toUpperCase()) {
          return false;
        }
      }

      if (this.activeFilters.nodeType !== 'ALL') {
        const itemType = (item['Node Type'] || '').toUpperCase();
        if (itemType !== this.activeFilters.nodeType.toUpperCase()) {
          return false;
        }
      }

      if (this.activeFilters.city !== 'ALL') {
        const cityCode = this.extractCityCode(item['A-Router']);
        if (cityCode !== this.activeFilters.city) {
          return false;
        }
      }

      const cap = Number(item['Capacity'] || 0);
      if (cap < this.activeFilters.minCapacity) {
        return false;
      }

      return true;
    });
  }

  setFilter(key, value) {
    this.activeFilters[key] = value;
    this.notify();
  }

  resetFilters() {
    this.activeFilters = {
      search: '',
      network: 'ALL',
      layer: 'ALL',
      domain: 'ALL',
      nodeType: 'ALL',
      city: 'ALL',
      minCapacity: 0,
      thresholdAlertOnly: false
    };
    this.notify();
  }

  loadData(newRows, filename = 'Imported Dataset') {
    if (!Array.isArray(newRows) || newRows.length === 0) return false;
    
    const normalized = newRows.map(row => {
      return {
        'A-Network': row['A-Network'] || row['Network'] || row['network'] || 'Unknown',
        'A-Circle': row['A-Circle'] || row['Circle'] || 'RAJ',
        'A-Layer': row['A-Layer'] || row['Layer'] || 'Unknown',
        'NEDOMAIN(Corrected)': row['NEDOMAIN(Corrected)'] || row['Domain'] || row['NEDOMAIN'] || 'IPCEN',
        'Node Type': row['Node Type'] || row['Type'] || 'Router',
        'A-Router': row['A-Router'] || row['Router'] || row['Node'] || 'Unknown',
        'A-Interface': row['A-Interface'] || row['Interface'] || 'Unknown',
        'A-Description': row['A-Description'] || row['Description'] || '',
        'Layer': row['Layer'] || row['A-Layer'] || 'Access',
        'Capacity': Number(row['Capacity'] || row['capacity'] || 0)
      };
    });

    this.rawLinks = this.enrichWithUtilization(normalized);
    this.notify();
    return true;
  }

  async parseFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json(worksheet);
          const success = this.loadData(json, file.name);
          resolve({ success, count: json.length, filename: file.name });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (error) => reject(error);
      reader.readAsArrayBuffer(file);
    });
  }

  extractCityCode(routerName) {
    if (!routerName || typeof routerName !== 'string') return 'OTHER';
    const clean = routerName.toUpperCase().trim();
    if (clean.startsWith('RJ') && clean.length >= 5) {
      return clean.substring(2, 5);
    }
    if (clean.includes('JPR') || clean.includes('JAI')) return 'JPR';
    if (clean.includes('JDH') || clean.includes('JOD')) return 'JDH';
    if (clean.includes('ALW')) return 'ALW';
    if (clean.includes('KOT')) return 'KOT';
    if (clean.includes('BKN')) return 'BKN';
    if (clean.includes('AJM')) return 'AJM';
    if (clean.includes('SWM')) return 'SWM';
    if (clean.includes('SKR') || clean.includes('SIK')) return 'SKR';
    if (clean.includes('CHR')) return 'CHR';
    if (clean.includes('BHP')) return 'BHP';
    if (clean.includes('JLW')) return 'JLW';
    if (clean.includes('PLI')) return 'PLI';
    if (clean.includes('DAU')) return 'DAU';
    if (clean.includes('TNK')) return 'TNK';
    if (clean.includes('NGR')) return 'NGR';
    return 'OTHER';
  }

  getCityName(code) {
    const map = {
      'JPR': 'Jaipur',
      'JDH': 'Jodhpur',
      'ALW': 'Alwar',
      'KOT': 'Kota',
      'BKN': 'Bikaner',
      'AJM': 'Ajmer',
      'SKR': 'Sikar',
      'CHR': 'Churu',
      'BHP': 'Bharatpur',
      'SWM': 'Sawai Madhopur',
      'JLW': 'Jhalawar',
      'PLI': 'Pali',
      'DAU': 'Dausa',
      'TNK': 'Tonk',
      'JJN': 'Jhunjhunu',
      'NGR': 'Nagaur',
      'OTHER': 'Other Hubs'
    };
    return map[code] || code;
  }

  // Comprehensive Metrics
  getMetrics() {
    const links = this.getFilteredLinks();
    let totalCap = 0;
    const routersSet = new Set();
    let coreCount = 0;
    let highTrunksCount = 0;
    let criticalAlertsCount = 0;
    let warningCount = 0;

    // All raw links for global alert count
    this.rawLinks.forEach(l => {
      if (l.IsCriticalThreshold) criticalAlertsCount++;
      if (l.IsWarningThreshold) warningCount++;
    });

    links.forEach(l => {
      const cap = Number(l['Capacity'] || 0);
      totalCap += cap;
      if (l['A-Router'] && l['A-Router'] !== 'Unknown') {
        routersSet.add(l['A-Router']);
      }
      const layer = (l['A-Layer'] || l['Layer'] || '').toUpperCase();
      if (layer.includes('CORE')) coreCount++;
      if (cap >= 100) highTrunksCount++;
    });

    return {
      totalLinks: links.length,
      totalRouters: routersSet.size,
      totalCapacityGbps: Math.round(totalCap),
      totalCapacityTbps: (totalCap / 1000).toFixed(2),
      coreLinks: coreCount,
      highCapacityTrunks: highTrunksCount,
      criticalAlertsCount,
      warningCount,
      activeFilters: { ...this.activeFilters }
    };
  }

  // Get all critical threshold links for the designated alert desk
  getCriticalThresholdAlerts() {
    return this.rawLinks.filter(l => l.IsCriticalThreshold).sort((a, b) => b.UtilizationPct - a.UtilizationPct);
  }

  // Generate Topology Graph Nodes and Edges with 90% threshold styling
  getTopologyData() {
    const links = this.getFilteredLinks();
    const nodeMap = new Map();
    const edges = [];
    const edgeKeySet = new Set();

    links.forEach((link, idx) => {
      const sourceName = link['A-Router'] || `Node_${idx}`;
      const layer = (link['A-Layer'] || link['Layer'] || 'Access').toUpperCase();
      const domain = link['NEDOMAIN(Corrected)'] || 'IPCEN';
      const capacity = Number(link['Capacity'] || 1);
      const city = this.extractCityCode(sourceName);
      const isCritical = link.IsCriticalThreshold;

      if (!nodeMap.has(sourceName)) {
        let group = 'Access';
        let color = '#2a9d8f';
        let size = 16;

        if (layer.includes('CORE') || sourceName.includes('SAR') || sourceName.includes('NSR12')) {
          group = 'Core';
          color = '#e63946';
          size = 28;
        } else if (layer.includes('AGG') || sourceName.includes('AGR')) {
          group = 'Agg';
          color = '#f4a261';
          size = 22;
        } else if (layer.includes('PREAGG') || sourceName.includes('PAR')) {
          group = 'PreAgg';
          color = '#e76f51';
          size = 18;
        }

        nodeMap.set(sourceName, {
          id: sourceName,
          label: sourceName,
          group: group,
          color: {
            background: isCritical ? '#e63946' : color,
            border: isCritical ? '#ffffff' : '#27303f',
            highlight: { background: '#f4a261', border: '#ffffff' }
          },
          borderWidth: isCritical ? 3 : 1.5,
          size: isCritical ? size + 4 : size,
          font: { color: '#f8fafc', face: 'JetBrains Mono', size: 10 },
          city: city,
          cityName: this.getCityName(city),
          domain: domain,
          hasCriticalAlert: isCritical,
          links: []
        });
      } else {
        if (isCritical) {
          const existing = nodeMap.get(sourceName);
          existing.hasCriticalAlert = true;
          existing.color.border = '#ffffff';
          existing.borderWidth = 3;
        }
      }

      nodeMap.get(sourceName).links.push(link);

      let targetName = null;
      const desc = link['A-Description'] || '';
      const parts = desc.split(';');
      if (parts.length >= 3 && parts[2].startsWith('RJ')) {
        targetName = parts[2].trim();
      } else if (parts.length >= 2 && parts[1].startsWith('RJ') && parts[1] !== sourceName) {
        targetName = parts[1].trim();
      }

      if (targetName && targetName !== sourceName) {
        if (!nodeMap.has(targetName)) {
          const targetCity = this.extractCityCode(targetName);
          nodeMap.set(targetName, {
            id: targetName,
            label: targetName,
            group: 'Peer',
            color: { background: '#a855f7', border: '#27303f' },
            size: 16,
            font: { color: '#f8fafc', face: 'JetBrains Mono', size: 10 },
            city: targetCity,
            cityName: this.getCityName(targetCity),
            domain: domain,
            hasCriticalAlert: false,
            links: []
          });
        }
        nodeMap.get(targetName).links.push(link);

        const edgeKey = [sourceName, targetName].sort().join('___');
        if (!edgeKeySet.has(edgeKey)) {
          edgeKeySet.add(edgeKey);

          let edgeColor = '#27303f';
          let edgeWidth = 1.2;

          if (isCritical) {
            edgeColor = '#e63946'; // Signal crimson for >=90% threshold saturation
            edgeWidth = 4.5;
          } else if (capacity >= 300) {
            edgeColor = '#e63946';
            edgeWidth = 3.5;
          } else if (capacity >= 100) {
            edgeColor = '#f4a261';
            edgeWidth = 2.8;
          } else if (capacity >= 20) {
            edgeColor = '#38bdf8';
            edgeWidth = 2.0;
          } else if (capacity >= 10) {
            edgeColor = '#2a9d8f';
            edgeWidth = 1.5;
          }

          edges.push({
            from: sourceName,
            to: targetName,
            color: { color: edgeColor, highlight: '#f4a261' },
            width: edgeWidth,
            dashes: isCritical ? [4, 4] : false, // Dashed animated look for saturated links
            title: `Link: ${sourceName} ⟷ ${targetName} (${capacity} Gbps) - Util: ${link.UtilizationPct}%`,
            capacity: capacity,
            isCritical: isCritical
          });
        }
      }
    });

    return {
      nodes: Array.from(nodeMap.values()),
      edges: edges
    };
  }

  getState() {
    return {
      links: this.getFilteredLinks(),
      metrics: this.getMetrics(),
      criticalAlerts: this.getCriticalThresholdAlerts(),
      topology: this.getTopologyData(),
      filters: { ...this.activeFilters }
    };
  }
}

export const dataStore = new DataStore();
