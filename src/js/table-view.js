export class TableView {
  constructor(tableContainerId) {
    this.container = document.getElementById(tableContainerId);
    this.currentPage = 1;
    this.pageSize = 25;
    this.sortColumn = 'Capacity';
    this.sortAsc = false;
  }

  render(dataStore) {
    if (!this.container) return;
    const links = dataStore.getFilteredLinks();

    // Sorting
    const sorted = [...links].sort((a, b) => {
      let valA = a[this.sortColumn];
      let valB = b[this.sortColumn];
      if (this.sortColumn === 'Capacity') {
        valA = Number(valA || 0);
        valB = Number(valB || 0);
      } else {
        valA = String(valA || '').toLowerCase();
        valB = String(valB || '').toLowerCase();
      }

      if (valA < valB) return this.sortAsc ? -1 : 1;
      if (valA > valB) return this.sortAsc ? 1 : -1;
      return 0;
    });

    // Pagination
    const totalPages = Math.ceil(sorted.length / this.pageSize) || 1;
    if (this.currentPage > totalPages) this.currentPage = totalPages;
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const pageItems = sorted.slice(startIndex, startIndex + this.pageSize);

    const rowsHtml = pageItems.map(row => {
      const cap = Number(row['Capacity'] || 0);
      const layer = (row['A-Layer'] || row['Layer'] || 'Access');
      let badgeClass = 'badge-access';
      if (layer.toUpperCase().includes('CORE')) badgeClass = 'badge-core';
      else if (layer.toUpperCase().includes('AGG') && !layer.toUpperCase().includes('PRE')) badgeClass = 'badge-agg';
      else if (layer.toUpperCase().includes('PRE')) badgeClass = 'badge-preagg';

      const isCritical = row.IsCriticalThreshold;

      return `
        <tr style="${isCritical ? 'background: rgba(230, 57, 70, 0.05);' : ''}">
          <td><span class="badge-layer ${badgeClass}">${layer}</span></td>
          <td style="font-weight: 700; color: ${isCritical ? 'var(--brand-red)' : 'var(--brand-amber)'}; font-family: var(--font-mono);">
            ${row['A-Router']}
            ${isCritical ? '<span style="color: var(--brand-red); font-size: 10px; margin-left: 4px;">🚨 &gt;90%</span>' : ''}
          </td>
          <td style="font-family: var(--font-mono); color: var(--text-primary);">${row['A-Interface']}</td>
          <td>
            <span style="font-family: var(--font-mono); font-weight: 700; color: ${cap >= 100 ? 'var(--brand-red)' : cap >= 10 ? 'var(--brand-amber)' : 'var(--signal-green)'};">
              ${cap} Gbps
            </span>
          </td>
          <td><span style="color: var(--text-muted); font-size: 11px; font-family: var(--font-mono);">${row['NEDOMAIN(Corrected)'] || 'IPCEN'}</span></td>
          <td><span style="color: var(--text-secondary); font-size: 11px;">${row['Node Type'] || 'Router'}</span></td>
          <td style="max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--text-muted);" title="${row['A-Description'] || ''}">
            ${row['A-Description'] || '-'}
          </td>
        </tr>
      `;
    }).join('');

    this.container.innerHTML = `
      <div class="table-card">
        <div class="table-header-bar">
          <div style="display: flex; align-items: center; gap: 12px;">
            <span style="font-family: var(--font-display); font-size: 14px; font-weight: 700; color: var(--text-primary);">Network Circuit &amp; Trunk Inventory</span>
            <span class="panel-tag">${sorted.length} Circuits Filtered</span>
          </div>
          <div style="display: flex; align-items: center; gap: 10px;">
            <button id="btn-export-csv" class="btn btn-secondary btn-sm">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              Export CSV
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="noc-table">
            <thead>
              <tr>
                <th style="cursor: pointer;" data-col="A-Layer">Layer ⬍</th>
                <th style="cursor: pointer;" data-col="A-Router">Node / Router ⬍</th>
                <th style="cursor: pointer;" data-col="A-Interface">Interface ⬍</th>
                <th style="cursor: pointer;" data-col="Capacity">Capacity ⬍</th>
                <th style="cursor: pointer;" data-col="NEDOMAIN(Corrected)">Domain ⬍</th>
                <th style="cursor: pointer;" data-col="Node Type">Device Type ⬍</th>
                <th>Link Interconnect Description</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="7" style="text-align: center; padding: 24px; color: var(--text-muted);">No records found matching current filters.</td></tr>'}
            </tbody>
          </table>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 18px; background: var(--bg-surface); border-top: 1px solid var(--border-subtle); font-size: 11.5px; font-family: var(--font-mono);">
          <div style="color: var(--text-secondary);">
            Showing <strong style="color: var(--text-primary);">${sorted.length > 0 ? startIndex + 1 : 0}</strong> - <strong style="color: var(--text-primary);">${Math.min(startIndex + this.pageSize, sorted.length)}</strong> of <strong style="color: var(--text-primary);">${sorted.length}</strong>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-secondary btn-sm" id="btn-page-prev" ${this.currentPage <= 1 ? 'disabled style="opacity: 0.4; cursor: not-allowed;"' : ''}>
              &larr; Prev
            </button>
            <span style="display: flex; align-items: center; padding: 0 8px; color: var(--text-muted);">
              Page ${this.currentPage} / ${totalPages}
            </span>
            <button class="btn btn-secondary btn-sm" id="btn-page-next" ${this.currentPage >= totalPages ? 'disabled style="opacity: 0.4; cursor: not-allowed;"' : ''}>
              Next &rarr;
            </button>
          </div>
        </div>
      </div>
    `;

    // Bind Sorting
    this.container.querySelectorAll('th[data-col]').forEach(th => {
      th.addEventListener('click', () => {
        const col = th.getAttribute('data-col');
        if (this.sortColumn === col) {
          this.sortAsc = !this.sortAsc;
        } else {
          this.sortColumn = col;
          this.sortAsc = true;
        }
        this.render(dataStore);
      });
    });

    // Bind Pagination
    const prevBtn = this.container.querySelector('#btn-page-prev');
    if (prevBtn && this.currentPage > 1) {
      prevBtn.addEventListener('click', () => {
        this.currentPage--;
        this.render(dataStore);
      });
    }

    const nextBtn = this.container.querySelector('#btn-page-next');
    if (nextBtn && this.currentPage < totalPages) {
      nextBtn.addEventListener('click', () => {
        this.currentPage++;
        this.render(dataStore);
      });
    }

    // Bind CSV Export
    const exportBtn = this.container.querySelector('#btn-export-csv');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        this.exportCSV(sorted);
      });
    }
  }

  exportCSV(rows) {
    if (!rows || !rows.length) return;
    const keys = ['A-Layer', 'A-Router', 'A-Interface', 'Capacity', 'NEDOMAIN(Corrected)', 'Node Type', 'A-Description', 'UtilizationPct'];
    const csvContent = [
      keys.join(','),
      ...rows.map(r => keys.map(k => `"${String(r[k] || '').replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Vi_SNOC_Rajasthan_Network_Data_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
