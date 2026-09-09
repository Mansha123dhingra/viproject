import { dataStore } from './data-store.js';
import { TopologyGraph } from './topology-graph.js';
import { ChartsManager } from './charts.js';
import { TableView } from './table-view.js';
import { PortalConnector } from './portal-connector.js';
import { AlertsView } from './alerts-view.js';

class App {
  constructor() {
    this.topologyGraph = new TopologyGraph('network-canvas', 'node-inspector');
    this.chartsManager = new ChartsManager();
    this.tableView = new TableView('table-container');
    this.portalConnector = new PortalConnector(dataStore);
    this.alertsView = new AlertsView('alerts-desk-container');
    this.currentTab = 'topology';
  }

  init() {
    this.setupNavigation();
    this.setupFilters();
    this.setupTopologyControls();
    this.setupGlobalDropzone();

    // Subscribe to state updates
    dataStore.subscribe((state) => {
      this.updateHUD(state.metrics);
      this.renderCurrentView();
    });

    // Initial render
    this.updateHUD(dataStore.getMetrics());
    this.renderCurrentView();
    this.portalConnector.render('portal-container');
  }

  setupNavigation() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tabId = btn.getAttribute('data-tab');
        if (!tabId) return;

        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        document.querySelectorAll('.tab-pane').forEach(pane => {
          pane.classList.remove('active');
        });

        const activePane = document.getElementById(`pane-${tabId}`);
        if (activePane) activePane.classList.add('active');

        this.currentTab = tabId;
        this.renderCurrentView();
      });
    });
  }

  setupFilters() {
    const searchInput = document.getElementById('global-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        dataStore.setFilter('search', e.target.value);
      });
    }

    const networkFilter = document.getElementById('filter-network');
    if (networkFilter) {
      networkFilter.addEventListener('change', (e) => {
        dataStore.setFilter('network', e.target.value);
      });
    }

    const layerFilter = document.getElementById('filter-layer');
    if (layerFilter) {
      layerFilter.addEventListener('change', (e) => {
        dataStore.setFilter('layer', e.target.value);
      });
    }

    const domainFilter = document.getElementById('filter-domain');
    if (domainFilter) {
      domainFilter.addEventListener('change', (e) => {
        dataStore.setFilter('domain', e.target.value);
      });
    }

    const cityFilter = document.getElementById('filter-city');
    if (cityFilter) {
      cityFilter.addEventListener('change', (e) => {
        dataStore.setFilter('city', e.target.value);
      });
    }

    const resetBtn = document.getElementById('btn-reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (networkFilter) networkFilter.value = 'ALL';
        if (layerFilter) layerFilter.value = 'ALL';
        if (domainFilter) domainFilter.value = 'ALL';
        if (cityFilter) cityFilter.value = 'ALL';
        dataStore.resetFilters();
      });
    }
  }

  setupTopologyControls() {
    const zoomInBtn = document.getElementById('btn-graph-zoom-in');
    const zoomOutBtn = document.getElementById('btn-graph-zoom-out');
    const fitBtn = document.getElementById('btn-graph-fit');

    if (zoomInBtn) zoomInBtn.addEventListener('click', () => this.topologyGraph.zoomIn());
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => this.topologyGraph.zoomOut());
    if (fitBtn) fitBtn.addEventListener('click', () => this.topologyGraph.fit());
  }

  setupGlobalDropzone() {
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls') || file.name.endsWith('.csv')) {
          await this.portalConnector.handleFile(file);
        }
      }
    });
  }

  updateHUD(metrics) {
    const elTotalLinks = document.getElementById('hud-total-links');
    const elTotalRouters = document.getElementById('hud-total-routers');
    const elTotalCapacity = document.getElementById('hud-total-capacity');
    const elHighTrunks = document.getElementById('hud-high-trunks');
    const elCriticalAlerts = document.getElementById('hud-critical-alerts');
    const elTopAlertText = document.getElementById('top-alert-text');
    const elTabAlertsCount = document.getElementById('tab-alerts-count');

    if (elTotalLinks) elTotalLinks.textContent = metrics.totalLinks.toLocaleString();
    if (elTotalRouters) elTotalRouters.textContent = metrics.totalRouters.toLocaleString();
    if (elTotalCapacity) elTotalCapacity.textContent = `${metrics.totalCapacityTbps} Tbps`;
    if (elHighTrunks) elHighTrunks.textContent = metrics.highCapacityTrunks.toLocaleString();
    if (elCriticalAlerts) elCriticalAlerts.textContent = metrics.criticalAlertsCount.toLocaleString();
    if (elTopAlertText) elTopAlertText.textContent = `${metrics.criticalAlertsCount} High Priority Alerts (>90% Cap)`;
    if (elTabAlertsCount) elTabAlertsCount.textContent = `${metrics.criticalAlertsCount} Alerts`;
  }

  renderCurrentView() {
    if (this.currentTab === 'topology') {
      const topoData = dataStore.getTopologyData();
      this.topologyGraph.render(topoData);
    } else if (this.currentTab === 'alerts') {
      this.chartsManager.render90PercentThresholdChart(dataStore);
      this.alertsView.render(dataStore, (routerName) => {
        this.topologyGraph.focusNode(routerName);
      });
    } else if (this.currentTab === 'categories') {
      this.chartsManager.renderAll(dataStore);
    } else if (this.currentTab === 'qos') {
      this.chartsManager.renderQoSTelemetryChart(dataStore);
    } else if (this.currentTab === 'table') {
      this.tableView.render(dataStore);
    } else if (this.currentTab === 'portal') {
      this.portalConnector.render('portal-container');
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});
