import Chart from 'chart.js/auto';

export class ChartsManager {
  constructor() {
    this.charts = {};
  }

  destroyChart(id) {
    if (this.charts[id]) {
      this.charts[id].destroy();
      delete this.charts[id];
    }
  }

  isMobile() {
    return window.innerWidth <= 768;
  }

  getGlobalDefaults() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#94a3b8',
            font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' },
            boxWidth: 12,
            padding: 12
          }
        },
        tooltip: {
          backgroundColor: '#12151a',
          titleColor: '#f8fafc',
          bodyColor: '#94a3b8',
          borderColor: '#27303f',
          borderWidth: 1,
          padding: 10,
          titleFont: { family: 'Space Grotesk', weight: '700', size: 12 },
          bodyFont: { family: 'JetBrains Mono', size: 11 }
        }
      }
    };
  }

  renderAll(dataStore) {
    this.renderNetworkCategoryChart(dataStore);
    this.renderCircleCategoryChart(dataStore);
    this.renderLayerCategoryChart(dataStore);
    this.renderRouterCategoryChart(dataStore);
    this.renderDomainChart(dataStore);
    this.renderNodeTypeChart(dataStore);
    this.renderInterfaceTypeChart(dataStore);
    this.render90PercentThresholdChart(dataStore);
    this.renderQoSTelemetryChart(dataStore);
  }

  // 1. NETWORK CATEGORY
  renderNetworkCategoryChart(dataStore) {
    const canvas = document.getElementById('chart-category-network');
    if (!canvas) return;
    this.destroyChart('catNetwork');

    const links = dataStore.getFilteredLinks();
    const netCaps = {};
    const netCounts = {};

    links.forEach(l => {
      const net = String(l['A-Network'] || 'Unknown');
      const cap = Number(l['Capacity'] || 0);
      netCaps[net] = (netCaps[net] || 0) + cap;
      netCounts[net] = (netCounts[net] || 0) + 1;
    });

    const labels = Object.keys(netCaps);
    const caps = Object.values(netCaps);
    const counts = labels.map(k => netCounts[k]);
    const mobile = this.isMobile();

    this.charts['catNetwork'] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Capacity (Gbps)',
            data: caps,
            backgroundColor: '#e63946',
            borderRadius: 3,
            yAxisID: 'y'
          },
          {
            label: 'Link Count',
            data: counts,
            backgroundColor: '#2a9d8f',
            borderRadius: 3,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        ...this.getGlobalDefaults(),
        scales: {
          x: {
            ticks: {
              color: '#64748b',
              font: { family: 'JetBrains Mono', size: mobile ? 9 : 10, weight: '600' },
              maxRotation: mobile ? 45 : 0
            },
            grid: { display: false }
          },
          y: {
            position: 'left',
            ticks: { color: '#e63946', font: { family: 'JetBrains Mono', size: 10, weight: '600' } },
            grid: { color: '#1c222c' }
          },
          y1: {
            position: 'right',
            ticks: { color: '#2a9d8f', font: { family: 'JetBrains Mono', size: 10, weight: '600' } },
            grid: { display: false }
          }
        }
      }
    });
  }

  // 2. CIRCLE & REGIONAL HUBS
  renderCircleCategoryChart(dataStore) {
    const canvas = document.getElementById('chart-category-circle');
    if (!canvas) return;
    this.destroyChart('catCircle');

    const links = dataStore.getFilteredLinks();
    const hubStats = {};

    links.forEach(l => {
      const cityCode = dataStore.extractCityCode(l['A-Router']);
      const name = dataStore.getCityName(cityCode);
      const cap = Number(l['Capacity'] || 0);
      if (!hubStats[name]) hubStats[name] = { cap: 0, count: 0 };
      hubStats[name].cap += cap;
      hubStats[name].count += 1;
    });

    const sortedHubs = Object.entries(hubStats)
      .sort((a, b) => b[1].cap - a[1].cap)
      .slice(0, 7);

    const labels = sortedHubs.map(h => h[0]);
    const caps = sortedHubs.map(h => h[1].cap);
    const mobile = this.isMobile();

    this.charts['catCircle'] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Total Hub Bandwidth (Gbps)',
          data: caps,
          backgroundColor: [
            '#e63946',
            '#f4a261',
            '#2a9d8f',
            '#38bdf8',
            '#a855f7',
            '#ec4899',
            '#64748b'
          ],
          borderRadius: 3
        }]
      },
      options: {
        ...this.getGlobalDefaults(),
        indexAxis: 'y',
        scales: {
          x: {
            ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { color: '#1c222c' }
          },
          y: {
            ticks: { color: '#94a3b8', font: { family: 'Space Grotesk', size: mobile ? 10 : 11, weight: '600' } },
            grid: { display: false }
          }
        }
      }
    });
  }

  // 3. LAYER CATEGORY
  renderLayerCategoryChart(dataStore) {
    const canvas = document.getElementById('chart-category-layer');
    if (!canvas) return;
    this.destroyChart('catLayer');

    const links = dataStore.getFilteredLinks();
    const layerStats = {};

    links.forEach(l => {
      const layer = String(l['A-Layer'] || l['Layer'] || 'Access').trim();
      const cap = Number(l['Capacity'] || 0);
      layerStats[layer] = (layerStats[layer] || 0) + cap;
    });

    const labels = Object.keys(layerStats);
    const caps = Object.values(layerStats);

    this.charts['catLayer'] = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: caps,
          backgroundColor: ['#e63946', '#f4a261', '#2a9d8f', '#38bdf8', '#a855f7'],
          borderColor: '#12151a',
          borderWidth: 2,
          hoverOffset: 4
        }]
      },
      options: {
        ...this.getGlobalDefaults(),
        cutout: '65%',
        plugins: {
          ...this.getGlobalDefaults().plugins,
          legend: {
            position: 'right',
            labels: { color: '#94a3b8', font: { family: 'Space Grotesk', size: 11, weight: '600' }, padding: 10 }
          }
        }
      }
    });
  }

  // 4. ROUTER CATEGORY
  renderRouterCategoryChart(dataStore) {
    const canvas = document.getElementById('chart-category-router');
    if (!canvas) return;
    this.destroyChart('catRouter');

    const links = dataStore.getFilteredLinks();
    const routerCaps = {};

    links.forEach(l => {
      const router = String(l['A-Router'] || 'Unknown').trim();
      const cap = Number(l['Capacity'] || 0);
      routerCaps[router] = (routerCaps[router] || 0) + cap;
    });

    const topRouters = Object.entries(routerCaps)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const labels = topRouters.map(r => r[0]);
    const caps = topRouters.map(r => r[1]);
    const mobile = this.isMobile();

    this.charts['catRouter'] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Total Capacity Provisioned (Gbps)',
          data: caps,
          backgroundColor: '#38bdf8',
          borderRadius: 3
        }]
      },
      options: {
        ...this.getGlobalDefaults(),
        scales: {
          x: {
            ticks: {
              color: '#64748b',
              font: { family: 'JetBrains Mono', size: mobile ? 8 : 10, weight: '600' },
              maxRotation: 35
            },
            grid: { display: false }
          },
          y: {
            ticks: { color: '#38bdf8', font: { family: 'JetBrains Mono', size: 10, weight: '600' } },
            grid: { color: '#1c222c' }
          }
        }
      }
    });
  }

  // 5. DOMAIN CATEGORY
  renderDomainChart(dataStore) {
    const canvas = document.getElementById('chart-category-domain');
    if (!canvas) return;
    this.destroyChart('catDomain');

    const links = dataStore.getFilteredLinks();
    const domainCounts = {};

    links.forEach(l => {
      const domain = String(l['NEDOMAIN(Corrected)'] || 'IPCEN').trim();
      domainCounts[domain] = (domainCounts[domain] || 0) + 1;
    });

    this.charts['catDomain'] = new Chart(canvas, {
      type: 'pie',
      data: {
        labels: Object.keys(domainCounts),
        datasets: [{
          data: Object.values(domainCounts),
          backgroundColor: ['#e63946', '#f4a261', '#38bdf8', '#2a9d8f', '#a855f7'],
          borderColor: '#12151a',
          borderWidth: 2
        }]
      },
      options: {
        ...this.getGlobalDefaults(),
        plugins: {
          ...this.getGlobalDefaults().plugins,
          legend: {
            position: 'right',
            labels: { color: '#94a3b8', font: { family: 'Space Grotesk', size: 11, weight: '600' }, padding: 8 }
          }
        }
      }
    });
  }

  // 6. NODE DEVICE TYPE
  renderNodeTypeChart(dataStore) {
    const canvas = document.getElementById('chart-category-nodetype');
    if (!canvas) return;
    this.destroyChart('catNodeType');

    const links = dataStore.getFilteredLinks();
    const typeCounts = {};

    links.forEach(l => {
      const type = String(l['Node Type'] || 'Router').trim();
      typeCounts[type] = (typeCounts[type] || 0) + 1;
    });

    this.charts['catNodeType'] = new Chart(canvas, {
      type: 'polarArea',
      data: {
        labels: Object.keys(typeCounts),
        datasets: [{
          data: Object.values(typeCounts),
          backgroundColor: [
            'rgba(230, 57, 70, 0.75)',
            'rgba(244, 162, 97, 0.75)',
            'rgba(42, 157, 143, 0.75)',
            'rgba(56, 189, 248, 0.75)'
          ],
          borderColor: '#12151a',
          borderWidth: 2
        }]
      },
      options: {
        ...this.getGlobalDefaults(),
        scales: {
          r: {
            ticks: { display: false },
            grid: { color: '#1c222c' }
          }
        },
        plugins: {
          ...this.getGlobalDefaults().plugins,
          legend: {
            position: 'right',
            labels: { color: '#94a3b8', font: { family: 'Space Grotesk', size: 11, weight: '600' }, padding: 8 }
          }
        }
      }
    });
  }

  // 7. PHYSICAL INTERFACE TYPE
  renderInterfaceTypeChart(dataStore) {
    const canvas = document.getElementById('chart-category-interface');
    if (!canvas) return;
    this.destroyChart('catInterface');

    const links = dataStore.getFilteredLinks();
    const intfTypes = {
      'HundredGigE (100G/200G)': 0,
      'TenGigE (10G)': 0,
      'GigabitEthernet (1G)': 0,
      'SmartGroup / LAG Trunk': 0,
      'xgei (10G Optical)': 0,
      'Other Protocols': 0
    };

    links.forEach(l => {
      const intf = String(l['A-Interface'] || '').toLowerCase();
      if (intf.includes('hundred') || intf.includes('100ge') || intf.includes('hu')) {
        intfTypes['HundredGigE (100G/200G)'] += 1;
      } else if (intf.includes('tengig') || intf.includes('te')) {
        intfTypes['TenGigE (10G)'] += 1;
      } else if (intf.includes('gigabit') || intf.includes('ge')) {
        intfTypes['GigabitEthernet (1G)'] += 1;
      } else if (intf.includes('smartgroup') || intf.includes('lag') || intf.includes('ae')) {
        intfTypes['SmartGroup / LAG Trunk'] += 1;
      } else if (intf.includes('xgei')) {
        intfTypes['xgei (10G Optical)'] += 1;
      } else {
        intfTypes['Other Protocols'] += 1;
      }
    });

    const labels = Object.keys(intfTypes);
    const counts = Object.values(intfTypes);

    this.charts['catInterface'] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Interface Port Count',
          data: counts,
          backgroundColor: '#a855f7',
          borderRadius: 3
        }]
      },
      options: {
        ...this.getGlobalDefaults(),
        scales: {
          x: {
            ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10, weight: '600' } },
            grid: { display: false }
          },
          y: {
            ticks: { color: '#a855f7', font: { family: 'JetBrains Mono', size: 10, weight: '600' } },
            grid: { color: '#1c222c' }
          }
        }
      }
    });
  }

  // 8. 90%+ THRESHOLD CAPACITY SATURATION RADAR
  render90PercentThresholdChart(dataStore) {
    const canvas = document.getElementById('chart-90pct-threshold');
    if (!canvas) return;
    this.destroyChart('criticalRadar');

    const criticalLinks = dataStore.getCriticalThresholdAlerts().slice(0, 10);
    const labels = criticalLinks.map(l => (l['A-Router'] || '').substring(0, 14));
    const utils = criticalLinks.map(l => l.UtilizationPct);
    const thresholdLine = criticalLinks.map(() => 90);

    this.charts['criticalRadar'] = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Actual Peak Saturation (%)',
            data: utils,
            borderColor: '#e63946',
            backgroundColor: 'rgba(230, 57, 70, 0.15)',
            borderWidth: 2,
            pointBackgroundColor: '#e63946',
            pointRadius: 4,
            fill: true,
            tension: 0.2
          },
          {
            label: '90% Critical Threshold Boundary',
            data: thresholdLine,
            borderColor: '#f4a261',
            borderWidth: 2,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        ...this.getGlobalDefaults(),
        scales: {
          x: {
            ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10, weight: '600' } },
            grid: { display: false }
          },
          y: {
            min: 80,
            max: 100,
            ticks: { color: '#e63946', font: { family: 'JetBrains Mono', size: 10, weight: '600' } },
            grid: { color: '#1c222c' }
          }
        }
      }
    });
  }

  // 9. QOS & ACCEDIAN TELEMETRY 24-HOUR PROFILE
  renderQoSTelemetryChart(dataStore) {
    const canvas = document.getElementById('chart-qos-telemetry');
    if (!canvas) return;
    this.destroyChart('qosTelemetry');

    const hours = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'];
    const utilProfile = [42, 38, 35, 48, 62, 78, 85, 82, 86, 92, 89, 65];
    const latencyProfile = [1.2, 1.1, 1.0, 1.4, 1.8, 2.4, 2.8, 2.7, 3.1, 3.8, 3.2, 2.1];

    this.charts['qosTelemetry'] = new Chart(canvas, {
      type: 'line',
      data: {
        labels: hours,
        datasets: [
          {
            label: 'Network Core Traffic (Tbps)',
            data: utilProfile.map(v => (v * 0.12).toFixed(2)),
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.1)',
            borderWidth: 2,
            yAxisID: 'y',
            fill: true,
            tension: 0.3
          },
          {
            label: 'Accedian Latency SLA (ms)',
            data: latencyProfile,
            borderColor: '#f4a261',
            borderWidth: 2,
            borderDash: [4, 4],
            yAxisID: 'y1',
            pointRadius: 3,
            pointBackgroundColor: '#f4a261',
            tension: 0.3
          }
        ]
      },
      options: {
        ...this.getGlobalDefaults(),
        scales: {
          x: {
            ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { display: false }
          },
          y: {
            position: 'left',
            ticks: { color: '#38bdf8', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { color: '#1c222c' }
          },
          y1: {
            position: 'right',
            ticks: { color: '#f4a261', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { display: false }
          }
        }
      }
    });
  }
}
