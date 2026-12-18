import { NavigationTarget, router } from '@forge/bridge';
import { useLanguage } from '../language';

/**
 * Tautan key issue Jira. browseUrl selalu berasal dari backend
 * (divalidasi dari self link / siteUrl konteks Forge) — frontend tidak
 * pernah membentuk URL dari issue key. Tanpa browseUrl valid → teks
 * biasa, bukan tautan palsu.
 *
 * Navigasi utama memakai `router.open` Forge (native, tidak terpengaruh
 * pembatasan iframe); anchor href tetap ada sebagai fallback semantik.
 */
export default function IssueLink({
  issueKey,
  browseUrl,
  className,
}: {
  issueKey: string;
  browseUrl?: string;
  className?: string;
}) {
  const { t } = useLanguage();
  if (!browseUrl) {
    return (
      <span
        className={className ? `${className} muted` : 'muted'}
        title={t('Jira link unavailable', 'Tautan Jira tidak tersedia')}
      >
        {issueKey}
      </span>
    );
  }
  return (
    <a
      className={className}
      href={browseUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.preventDefault();
        void router
          .open({ target: NavigationTarget.Issue, issueKey })
          .catch(() => {
            window.open(browseUrl, '_blank', 'noopener,noreferrer');
          });
      }}
    >
      {issueKey}
    </a>
  );
}
