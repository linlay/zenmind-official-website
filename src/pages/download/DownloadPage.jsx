import { languages, plannedPlatforms } from '../../content';
import { recordDownloadEvent, useDownloadTotals } from '../../shared/download-tracking';
import { useDesktopInstallers } from '../../shared/installers';
import { useDetectedDesktopPlatform } from '../../shared/platform';
import { Icon } from '../../shared/components/Icon';
import { PageHeader } from '../../shared/components/PageHeader';

function formatDownloadCount(lang, total) {
  const copy = languages[lang].download;
  const locale = languages[lang].code;
  const value = new Intl.NumberFormat(locale).format(Number(total || 0));
  return `${copy.downloadedCountPrefix}${value}${copy.downloadedCountSuffix}`;
}

function PlatformDownloadCard({ platform, lang, recommended = false, downloadTotal = null, onDownload }) {
  const copy = languages[lang];
  const localized = platform[lang];
  const showDownloadTotal = downloadTotal !== null;
  const status = platform.available ? 'ready' : platform.loading ? 'loading' : platform.maintenance ? 'maintenance' : 'soon';
  const unavailableLabel = platform.loading
    ? copy.download.loadingBadge
    : platform.maintenance
      ? copy.download.maintenanceBadge
      : copy.shared.statusSoon;
  const supportText = platform.loading
    ? copy.download.loadingBody
    : platform.maintenance
      ? copy.download.maintenanceBody
      : localized.support;
  const unavailableClass = platform.loading || platform.maintenance ? 'is-unavailable' : 'is-planned';
  const content = (
    <>
      <div className="platform-card-default">
        <div className="platform-card-download-icon">
          {platform.available ? <Icon type="download" /> : null}
        </div>
        {recommended ? <span className="platform-current-badge">{copy.download.recommendedBadge}</span> : null}
        {!platform.available ? <span className="platform-planned-badge">{unavailableLabel}</span> : null}
        <img
          alt=""
          className={`platform-logo platform-logo-${platform.key}`}
          src={platform.logo}
        />
        <h2>{localized.label}</h2>
        {showDownloadTotal ? (
          <span className="platform-download-total">{formatDownloadCount(lang, downloadTotal)}</span>
        ) : null}
      </div>
      <div className="platform-card-hover" aria-hidden="true">
        <span className="platform-hover-icon">
          {platform.available ? (
            <img
              alt=""
              className="platform-hover-icon-svg"
              src="/download-hover-icon.svg"
            />
          ) : null}
        </span>
        <h2>{localized.label}</h2>
        <p>{supportText}</p>
        {!platform.available ? <strong>{unavailableLabel}</strong> : null}
      </div>
    </>
  );

  return (
    <div className="platform-card-reveal" data-reveal>
      <article
        className={`platform-card ${platform.available ? 'is-available' : unavailableClass} status-${status}${recommended ? ' is-recommended' : ''}`}
      >
        {platform.available ? (
          <a
            className="platform-card-link"
            download
            href={platform.href}
            onClick={() => onDownload(platform.key, platform.version)}
          >
            {content}
          </a>
        ) : content}
      </article>
    </div>
  );
}

export function DownloadPage({ lang }) {
  const copy = languages[lang];
  const downloadCopy = copy.download;
  const detectedPlatform = useDetectedDesktopPlatform();
  const { installers, loading, error: installerError } = useDesktopInstallers();
  const { totals, incrementLocalTotal } = useDownloadTotals();
  const catalogUnavailable = Boolean(installerError);
  const desktopInstallers = installers.map((installer) => ({
    ...installer,
    downloadTotal: totals[installer.key] || 0,
    loading: loading && !installer.available,
    maintenance: !loading && (catalogUnavailable || !installer.available),
  }));
  const recommendedInstaller = desktopInstallers.find(
    (installer) => installer.available && installer.key === detectedPlatform,
  );
  const downloadPlatforms = [...desktopInstallers, ...plannedPlatforms];

  const handleInstallerDownload = (installerKey, version) => {
    incrementLocalTotal(installerKey);
    recordDownloadEvent(installerKey, version);
  };

  return (
    <section className="page-section download-page">
      <PageHeader eyebrow={downloadCopy.eyebrow} title={downloadCopy.title} intro={downloadCopy.intro} />

      <div className="download-stack">
        <section className="download-platforms" data-reveal>
          <div className="platform-download-grid">
            {downloadPlatforms.map((platform) => (
              <PlatformDownloadCard
                key={platform.key}
                lang={lang}
                platform={platform}
                downloadTotal={platform.downloadTotal}
                recommended={platform.key === recommendedInstaller?.key}
                onDownload={handleInstallerDownload}
              />
            ))}
          </div>
          {catalogUnavailable ? <p className="download-maintenance-message">{downloadCopy.maintenanceBody}</p> : null}
        </section>

        <section className="download-product-preview" data-reveal>
          <div className="download-preview-frame" aria-label={downloadCopy.desktop.visualTitle}>
            <div className="download-preview-window">
              <div className="download-preview-sidebar">
                <span />
                <span />
                <span />
              </div>
              <div className="download-preview-main">
                <div className="download-preview-toolbar">
                  <span />
                  <span />
                </div>
                <div className="download-preview-panel">
                  <strong>{downloadCopy.desktop.visualTitle}</strong>
                  <p>{downloadCopy.desktop.intro}</p>
                </div>
                <div className="download-preview-grid">
                  {downloadCopy.desktop.visualRows.map((row) => (
                    <span key={row}>{row}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
