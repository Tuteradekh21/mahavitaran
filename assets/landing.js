(function () {
  'use strict';

  const els = {
    headerAppName: document.getElementById('header-app-name'),
    heroTitle: document.getElementById('hero-title'),
    appTagline: document.getElementById('app-tagline'),
    footerBrand: document.getElementById('footer-brand'),
    downloadBtn: document.getElementById('download-btn'),
    downloadBtnLabel: document.getElementById('download-btn-label'),
    downloadStatusNote: document.getElementById('download-status-note'),
    specStatus: document.getElementById('spec-status'),
    specVersion: document.getElementById('spec-version'),
    specSize: document.getElementById('spec-size'),
    specUpdated: document.getElementById('spec-updated'),
    specDownloads: document.getElementById('spec-downloads'),
    specFilename: document.getElementById('spec-filename'),
    specSha256: document.getElementById('spec-sha256'),
    releaseChangelog: document.getElementById('release-changelog'),
    copyHashBtn: document.getElementById('copy-hash-btn'),
    copyStatus: document.getElementById('copy-status')
  };

  let currentHash = '';

  function formatBytes(bytes) {
    if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) return '—';
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / Math.pow(1024, i);
    return `${value >= 10 || i === 0 ? value.toFixed(1) : value.toFixed(2)} ${units[i]}`;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  function setStatusPill(element, text, isLive) {
    element.textContent = '';
    const span = document.createElement('span');
    span.className = `status-pill ${isLive ? 'is-live' : 'is-off'}`;
    span.textContent = text;
    element.appendChild(span);
  }

  function renderApp(data) {
    const appName = data.appName || 'Mpariwahan';
    document.title = `${appName} | Download Android APK`;
    els.headerAppName.textContent = appName;
    els.heroTitle.textContent = appName;
    els.appTagline.textContent = data.tagline || '';
    els.footerBrand.textContent = `${appName} Android Distribution`;
    els.specDownloads.textContent = String(
      data.activeRelease ? data.activeRelease.downloads : data.totalDownloads || 0
    );

    const canDownload = Boolean(data.hasApk && data.downloadEnabled && data.activeRelease);

    if (data.hasApk && data.activeRelease) {
      const rel = data.activeRelease;
      els.specVersion.textContent = `v${rel.version}`;
      els.specSize.textContent = formatBytes(rel.sizeBytes);
      els.specUpdated.textContent = formatDate(rel.uploadedAt);
      els.specFilename.textContent = rel.filename;
      els.specSha256.textContent = rel.sha256;
      currentHash = rel.sha256;
      els.copyHashBtn.hidden = false;
      els.releaseChangelog.textContent =
        rel.changelog || 'No release notes provided for this build.';

      if (data.downloadEnabled) {
        setStatusPill(els.specStatus, 'AVAILABLE', true);
        els.downloadBtn.setAttribute('href', '/download');
        els.downloadBtn.setAttribute('download', rel.filename);
        els.downloadBtn.removeAttribute('aria-disabled');
        els.downloadBtnLabel.textContent = `Download APK (v${rel.version})`;
        els.downloadStatusNote.textContent = `Ready: ${rel.filename} (${formatBytes(rel.sizeBytes)})`;
      } else {
        setStatusPill(els.specStatus, 'PAUSED', false);
        els.downloadBtn.removeAttribute('href');
        els.downloadBtn.removeAttribute('download');
        els.downloadBtn.setAttribute('aria-disabled', 'true');
        els.downloadBtnLabel.textContent = 'Downloads Paused';
        els.downloadStatusNote.textContent =
          'Downloads are temporarily paused by the administrator.';
      }
    } else {
      setStatusPill(els.specStatus, 'NOT PUBLISHED', false);
      els.specVersion.textContent = '—';
      els.specSize.textContent = '—';
      els.specUpdated.textContent = '—';
      els.specFilename.textContent = '—';
      els.specSha256.textContent = '—';
      currentHash = '';
      els.copyHashBtn.hidden = true;
      els.releaseChangelog.textContent = 'No APK package has been uploaded yet.';
      els.downloadBtn.removeAttribute('href');
      els.downloadBtn.removeAttribute('download');
      els.downloadBtn.setAttribute('aria-disabled', 'true');
      els.downloadBtnLabel.textContent = 'No APK Available';
      els.downloadStatusNote.textContent =
        'Upload an APK in the Admin Panel to activate this download button.';
    }

    if (!canDownload) {
      els.downloadBtn.dataset.disabled = 'true';
    } else {
      delete els.downloadBtn.dataset.disabled;
    }
  }

  async function loadAppInfo() {
    try {
      const res = await fetch('/api/app', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load release info.');
      const data = await res.json();
      renderApp(data);
    } catch {
      els.downloadStatusNote.textContent =
        'Could not load release info. Refresh the page to retry.';
    }
  }

  els.downloadBtn.addEventListener('click', (event) => {
    if (els.downloadBtn.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      els.downloadStatusNote.textContent =
        'Download is not available yet. Please check back later.';
      return;
    }
    els.downloadStatusNote.textContent = 'Starting APK download…';
    window.setTimeout(loadAppInfo, 1200);
  });

  els.copyHashBtn.addEventListener('click', async () => {
    if (!currentHash) return;
    try {
      await navigator.clipboard.writeText(currentHash);
      els.copyHashBtn.textContent = 'Copied';
      els.copyStatus.textContent = 'SHA-256 checksum copied to clipboard.';
      window.setTimeout(() => {
        els.copyHashBtn.textContent = 'Copy SHA-256';
      }, 2000);
    } catch {
      els.copyStatus.textContent = 'Could not copy automatically. Please select and copy manually.';
    }
  });

  loadAppInfo();
})();
