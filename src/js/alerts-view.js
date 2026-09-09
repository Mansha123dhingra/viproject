export class AlertsView {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
  }

  render(dataStore, onHighlightNode) {
    if (!this.container) return;
    const criticalAlerts = dataStore.getCriticalThresholdAlerts();

    const alertsCardsHtml = criticalAlerts.map(item => {
      const router = item['A-Router'];
      const intf = item['A-Interface'];
      const cap = item['Capacity'];
      const util = item.UtilizationPct;
      const desc = item['A-Description'] || 'Direct Interconnect Link';
      const domain = item['NEDOMAIN(Corrected)'] || 'IPCEN';
      const layer = item['A-Layer'] || item['Layer'] || 'Core';

      return `
        <div class="alert-card-critical">
          <div class="alert-card-top">
            <div style="display: flex; align-items: center; gap: 8px;">
              <div class="alert-pulse-beacon"></div>
              <span class="alert-tag-high-priority">CRITICAL SATURATION</span>
              <span class="badge-layer badge-core">${layer}</span>
            </div>
            <div class="alert-util-badge">
              ${util}% CAP
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 4px;">
            <div class="alert-router-title">${router}</div>
            <div class="alert-intf-sub">${intf} &bull; ${cap} Gbps Trunk &bull; ${domain}</div>
            <div class="alert-desc-box">${desc}</div>
          </div>

          <div class="alert-note-box">
            <div style="font-family: var(--font-mono); font-weight: 700; font-size: 10px; color: var(--brand-red); display: flex; align-items: center; gap: 4px; margin-bottom: 2px;">
              ⚠️ OPERATIONAL TELEMETRY NOTICE:
            </div>
            <div>${item.AlertMessage}</div>
          </div>

          <div class="alert-card-actions">
            <button class="btn btn-secondary btn-sm btn-inspect-alert-node" data-router="${router}">
              📍 Locate Mesh Node
            </button>
            <button class="btn btn-primary btn-sm" onclick="alert('Incident ticket logged in SNOC Dispatcher #VIL-INC-${Math.floor(100000 + Math.random() * 900000)}')">
              ⚡ Dispatch NOC Ticket
            </button>
          </div>
        </div>
      `;
    }).join('');

    this.container.innerHTML = `
      <div class="alerts-workspace">
        <!-- Top Summary Banner -->
        <div class="alerts-hero-banner">
          <div style="display: flex; align-items: center; gap: 16px;">
            <div class="alert-hero-icon">🚨</div>
            <div>
              <h2>
                &gt;90% Capacity Threshold Saturation Desk (${criticalAlerts.length} Active High-Priority Incidents)
              </h2>
              <p>
                Optical and IP circuits operating above 90% utilization threshold require immediate mitigation, route shedding, or trunk provisioning.
              </p>
            </div>
          </div>
          <div>
            <button class="btn btn-primary" id="btn-filter-all-critical">
              Isolate in Explorer Grid
            </button>
          </div>
        </div>

        <!-- Designated High Priority Alerts Grid -->
        <div class="alerts-grid">
          ${alertsCardsHtml || '<div style="color: var(--text-muted); padding: 30px; text-align: center; background: var(--bg-surface); border-radius: var(--radius-sm); border: 1px solid var(--border-subtle); grid-column: 1 / -1;">No critical &gt;90% alerts detected. Network operating within safe thresholds.</div>'}
        </div>
      </div>
    `;

    // Bind Locate in Topology buttons
    this.container.querySelectorAll('.btn-inspect-alert-node').forEach(btn => {
      btn.addEventListener('click', () => {
        const router = btn.getAttribute('data-router');
        const topoTab = document.querySelector('[data-tab=topology]');
        if (topoTab) topoTab.click();
        if (onHighlightNode) {
          onHighlightNode(router);
        }
      });
    });

    const filterAllBtn = this.container.querySelector('#btn-filter-all-critical');
    if (filterAllBtn) {
      filterAllBtn.addEventListener('click', () => {
        dataStore.setFilter('thresholdAlertOnly', true);
        const tableTab = document.querySelector('[data-tab=table]');
        if (tableTab) tableTab.click();
      });
    }
  }
}
