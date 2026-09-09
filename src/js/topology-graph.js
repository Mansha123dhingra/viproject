import { Network } from 'vis-network';

export class TopologyGraph {
  constructor(containerId, inspectorId) {
    this.container = document.getElementById(containerId);
    this.inspector = document.getElementById(inspectorId);
    this.network = null;
    this.nodesData = null;
    this.edgesData = null;
  }

  render(topologyData, onSelectNode) {
    if (!this.container) return;

    const data = {
      nodes: topologyData.nodes,
      edges: topologyData.edges
    };

    const options = {
      nodes: {
        shape: 'dot',
        scaling: { min: 14, max: 32 },
        borderWidth: 2,
        shadow: {
          enabled: true,
          color: 'rgba(0,0,0,0.6)',
          size: 8,
          x: 2,
          y: 2
        }
      },
      edges: {
        smooth: {
          type: 'continuous',
          roundness: 0.15
        },
        shadow: {
          enabled: false
        }
      },
      physics: {
        enabled: true,
        solver: 'forceAtlas2Based',
        forceAtlas2Based: {
          gravitationalConstant: -40,
          centralGravity: 0.008,
          springLength: 90,
          springConstant: 0.06,
          damping: 0.6
        },
        stabilization: {
          enabled: true,
          iterations: 120,
          updateInterval: 25
        }
      },
      interaction: {
        hover: true,
        tooltipDelay: 100,
        zoomView: true,
        dragView: true,
        navigationButtons: false
      }
    };

    if (this.network) {
      this.network.setData(data);
    } else {
      this.network = new Network(this.container, data, options);

      this.network.on('click', (params) => {
        if (params.nodes.length > 0) {
          const nodeId = params.nodes[0];
          const node = topologyData.nodes.find(n => n.id === nodeId);
          if (node) {
            this.showInspector(node);
            if (onSelectNode) onSelectNode(node);
          }
        }
      });
    }
  }

  zoomIn() {
    if (!this.network) return;
    const scale = this.network.getScale();
    this.network.moveTo({ scale: scale * 1.3, animation: true });
  }

  zoomOut() {
    if (!this.network) return;
    const scale = this.network.getScale();
    this.network.moveTo({ scale: scale * 0.7, animation: true });
  }

  fit() {
    if (!this.network) return;
    this.network.fit({ animation: { duration: 600, easingFunction: 'easeInOutQuad' } });
  }

  focusNode(nodeId) {
    if (!this.network) return;
    this.network.selectNodes([nodeId]);
    this.network.focus(nodeId, {
      scale: 1.2,
      animation: { duration: 500, easingFunction: 'easeInOutQuad' }
    });
  }

  showInspector(node) {
    if (!this.inspector) return;

    const totalCap = node.links.reduce((sum, l) => sum + Number(l['Capacity'] || 0), 0);

    let linksHtml = '';
    if (node.links && node.links.length > 0) {
      linksHtml = node.links.slice(0, 15).map(link => {
        const cap = Number(link['Capacity'] || 0);
        const intf = link['A-Interface'] || 'port';
        const layer = link['A-Layer'] || link['Layer'] || 'Access';
        return `
          <div class="node-link-card">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
              <span style="font-family: var(--font-mono); font-weight: 700; color: var(--text-primary); font-size: 11.5px;">${intf}</span>
              <span style="font-family: var(--font-mono); font-weight: 700; color: ${cap >= 100 ? 'var(--brand-red)' : 'var(--brand-amber)'}; font-size: 11px;">${cap}G</span>
            </div>
            <div style="color: var(--text-muted); font-size: 10px; font-family: var(--font-mono);">
              ${layer} &bull; ${link['NEDOMAIN(Corrected)'] || 'IPCEN'}
            </div>
            <div style="color: var(--text-secondary); font-size: 10.5px; margin-top: 4px; word-break: break-all; background: var(--bg-surface); padding: 4px 6px; border-radius: 2px;">
              ${link['A-Description'] || 'Direct Interconnect Link'}
            </div>
          </div>
        `;
      }).join('');
    } else {
      linksHtml = '<div style="color: var(--text-muted); font-size: 11px; padding: 10px;">No direct interfaces listed in filter.</div>';
    }

    this.inspector.innerHTML = `
      <div class="inspector-header">
        <span class="inspector-title">NODE TELEMETRY</span>
        <span class="badge-layer badge-${node.group.toLowerCase()}">${node.group}</span>
      </div>
      <div class="inspector-content">
        <div class="node-meta-card">
          <div class="node-name-large">${node.id}</div>
          <div class="node-sub-meta">Hub: ${node.cityName} (${node.city}) &bull; Domain: ${node.domain}</div>

          <div class="node-stat-grid">
            <div class="node-stat-box">
              <div class="node-stat-label">BANDWIDTH</div>
              <div class="node-stat-val text-amber">${totalCap} Gbps</div>
            </div>
            <div class="node-stat-box">
              <div class="node-stat-label">INTERFACES</div>
              <div class="node-stat-val">${node.links.length} Ports</div>
            </div>
          </div>
        </div>

        <div style="font-family: var(--font-mono); font-size: 10px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">
          Configured Interfaces (${node.links.length})
        </div>

        <div class="node-links-list">
          ${linksHtml}
        </div>
      </div>
    `;
  }
}
