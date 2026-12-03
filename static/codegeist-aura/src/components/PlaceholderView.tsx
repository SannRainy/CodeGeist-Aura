/**
 * Placeholder view untuk fitur Stage 6 yang belum diimplementasikan
 * (6b Dashboard, 6c Settings, 6d Team Report). Jelas menandai status —
 * tidak mengklaim fitur sudah tersedia.
 */
export default function PlaceholderView({
  title,
  stage,
}: {
  title: string;
  stage: string;
}) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <div className="state-banner banner-empty">
        <strong>Segera hadir</strong>
        <p>
          Fitur ini direncanakan pada {stage} dan belum diimplementasikan.
          Pilih &quot;Analisis Sprint&quot; untuk melihat data Jira saat ini.
        </p>
      </div>
    </section>
  );
}
