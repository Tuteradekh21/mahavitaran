(function () {
  'use strict';

  const els = {
    globalStatus: document.getElementById('global-status'),
    liveBadge: document.getElementById('live-badge'),
    liveFilename: document.getElementById('live-filename'),
    liveVersion: document.getElementById('live-version'),
    liveSize: document.getElementById('live-size'),
    liveDownloads: document.getElementById('live-downloads'),
    uploadForm: document.getElementById('upload-form'),
    apkFile: document.getElementById('apk-file'),
    apkVersion: document.getElementById('apk-version'),
    uploadProgressWrap: document.getElementById('upload-progress-wrap'),
    uploadProgressLabel: document.getElementById('upload-progress-label'),
    uploadProgress: document.getElementById('upload-progress'),
    uploadSubmitBtn: document.getElementById('upload-submit-btn'),
    releasesTbody: document.getElementById('releases-tbody'),
    confirmDialog: document.getElementById('confirm-dialog'),
    confirmMessage: document.getElementById('confirm-message')
  };

  function formatBytes(bytes) {
    if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) return '—';
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / Math.pow(1024, i);
    return `${value >= 10 || i === 0 ? value.toFixed(1) : value.toFixed(2)} ${units[i]}`;
  }

  function showGlobalStatus(message, isError) {
    els.globalStatus.textContent = message;
    els.globalStatus.className = `status-banner ${isError ? 'is-err' : 'is-ok'}`;
    els.globalStatus.hidden = false;
  }

  async function apiJson(url, options) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function renderState(state) {
    const active = state.releases.find((r) => r.id === state.activeReleaseId && r.fileExists) || null;

    if (active) {
      els.liveBadge.textContent = 'LIVE';
      els.liveBadge.className = 'badge is-live';
    } else {
      els.liveBadge.textContent = 'NO APK';
      els.liveBadge.className = 'badge is-off';
    }

    els.liveFilename.textContent = active ? active.originalFilename : '—';
    els.liveVersion.textContent = active ? `v${active.version}` : '—';
    els.liveSize.textContent = active ? formatBytes(active.sizeBytes) : '—';
    els.liveDownloads.textContent = active ? String(active.downloads || 0) : '0';

    renderReleasesTable(state.releases);
  }

  function renderReleasesTable(releases) {
    els.releasesTbody.textContent = '';
    if (!releases.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.className = 'muted-text';
      td.textContent = 'No APK uploaded yet.';
      tr.appendChild(td);
      els.releasesTbody.appendChild(tr);
      return;
    }

    for (const rel of releases) {
      const tr = document.createElement('tr');

      const tdVer = document.createElement('td');
      tdVer.className = 'mono';
      tdVer.textContent = `v${rel.version}`;

      const tdFile = document.createElement('td');
      tdFile.className = 'mono';
      tdFile.textContent = rel.originalFilename;

      const tdSize = document.createElement('td');
      tdSize.className = 'mono';
      tdSize.textContent = formatBytes(rel.sizeBytes);

      const tdDl = document.createElement('td');
      tdDl.className = 'mono';
      tdDl.textContent = String(rel.downloads || 0);

      const tdStatus = document.createElement('td');
      const badge = document.createElement('span');
      if (!rel.fileExists) {
        badge.className = 'badge is-off';
        badge.textContent = 'MISSING';
      } else if (rel.isActive) {
        badge.className = 'badge is-live';
        badge.textContent = 'LIVE';
      } else {
        badge.className = 'badge';
        badge.textContent = 'ARCHIVED';
      }
      tdStatus.appendChild(badge);

      const tdActions = document.createElement('td');
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'row-actions';

      if (!rel.isActive && rel.fileExists) {
        const activateBtn = document.createElement('button');
        activateBtn.type = 'button';
        activateBtn.className = 'btn btn-secondary btn-sm';
        activateBtn.textContent = 'Set Live';
        activateBtn.dataset.action = 'activate';
        activateBtn.dataset.id = rel.id;
        actionsWrap.appendChild(activateBtn);
      }

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger btn-sm';
      deleteBtn.textContent = 'Delete';
      deleteBtn.dataset.action = 'delete';
      deleteBtn.dataset.id = rel.id;
      deleteBtn.dataset.label = `${rel.originalFilename} (v${rel.version})`;
      actionsWrap.appendChild(deleteBtn);

      tdActions.appendChild(actionsWrap);
      tr.append(tdVer, tdFile, tdSize, tdDl, tdStatus, tdActions);
      els.releasesTbody.appendChild(tr);
    }
  }

  async function refreshState() {
    const state = await apiJson('/api/admin/state', { method: 'GET' });
    renderState(state);
  }

  els.uploadForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const file = els.apkFile.files && els.apkFile.files[0];
    const version = els.apkVersion.value.trim();

    if (!file) {
      showGlobalStatus('Please choose an .apk file to upload.', true);
      els.apkFile.focus();
      return;
    }
    if (!file.name.toLowerCase().endsWith('.apk')) {
      showGlobalStatus('Only .apk files are supported.', true);
      els.apkFile.focus();
      return;
    }
    if (!version) {
      showGlobalStatus('Please enter a version number (for example, 1.0.0).', true);
      els.apkVersion.focus();
      return;
    }

    const formData = new FormData();
    formData.append('apk', file);
    formData.append('version', version);

    els.uploadSubmitBtn.disabled = true;
    els.uploadProgressWrap.hidden = false;
    els.uploadProgress.value = 0;
    els.uploadProgressLabel.textContent = 'Uploading: 0%';

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/upload');

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        els.uploadProgress.value = pct;
        els.uploadProgressLabel.textContent = `Uploading: ${pct}%`;
      } else {
        els.uploadProgress.removeAttribute('value');
        els.uploadProgressLabel.textContent = 'Uploading…';
      }
    });

    xhr.addEventListener('load', async () => {
      els.uploadSubmitBtn.disabled = false;
      els.uploadProgressWrap.hidden = true;
      els.uploadProgress.value = 0;

      let resp = {};
      try {
        resp = JSON.parse(xhr.responseText || '{}');
      } catch {
        resp = {};
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        els.uploadForm.reset();
        await refreshState();
        showGlobalStatus(
          `Uploaded ${resp.release.originalFilename} (v${resp.release.version}). Download button is updated.`,
          false
        );
      } else {
        showGlobalStatus(resp.error || 'Upload failed.', true);
      }
    });

    xhr.addEventListener('error', () => {
      els.uploadSubmitBtn.disabled = false;
      els.uploadProgressWrap.hidden = true;
      showGlobalStatus('Network error while uploading APK.', true);
    });

    xhr.send(formData);
  });

  function confirmDeleteDialog(label) {
    return new Promise((resolve) => {
      els.confirmMessage.textContent = `This will permanently delete ${label} from the server.`;
      const onClose = () => {
        els.confirmDialog.removeEventListener('close', onClose);
        resolve(els.confirmDialog.returnValue === 'confirm');
      };
      els.confirmDialog.addEventListener('close', onClose);
      els.confirmDialog.showModal();
    });
  }

  els.releasesTbody.addEventListener('click', async (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;

    if (action === 'activate') {
      btn.disabled = true;
      try {
        await apiJson(`/api/admin/activate/${encodeURIComponent(id)}`, {
          method: 'POST',
          body: '{}'
        });
        await refreshState();
        showGlobalStatus('Active APK switched on the download button.', false);
      } catch (err) {
        showGlobalStatus(err.message, true);
      } finally {
        btn.disabled = false;
      }
      return;
    }

    if (action === 'delete') {
      const confirmed = await confirmDeleteDialog(btn.dataset.label || 'this APK');
      if (!confirmed) return;
      btn.disabled = true;
      try {
        await apiJson(`/api/admin/release/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          body: '{}'
        });
        await refreshState();
        showGlobalStatus('APK deleted.', false);
      } catch (err) {
        showGlobalStatus(err.message, true);
      } finally {
        btn.disabled = false;
      }
    }
  });

  refreshState().catch(() => {
    showGlobalStatus('Failed to load APK state.', true);
  });
})();
