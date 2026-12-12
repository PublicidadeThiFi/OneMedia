import type { LegalSection } from '../../lib/legalTexts';

/** Lista de seções de um texto legal (Termos ou Privacidade), uma por cartão. */
export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="space-y-4 sm:space-y-6">
      {sections.map((s) => (
        <section
          key={s.title}
          className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-md border border-gray-100"
          style={s.highlight ? { borderColor: '#86efac', borderWidth: 2, background: '#f0fdf4' } : undefined}
        >
          <h2 className="text-base sm:text-2xl font-semibold text-gray-900 mb-2 sm:mb-3">{s.title}</h2>
          {(s.paragraphs || []).map((p, i) => (
            <p key={`p${i}`} className="text-sm sm:text-base text-gray-700 leading-relaxed" style={{ marginTop: i ? 10 : 0 }}>
              {p}
            </p>
          ))}
          {s.bullets?.length ? (
            <ul className="text-sm sm:text-base text-gray-700 leading-relaxed" style={{ marginTop: s.paragraphs?.length ? 10 : 0, paddingLeft: 20, listStyle: 'disc' }}>
              {s.bullets.map((b, i) => (
                <li key={`b${i}`} style={{ marginTop: i ? 6 : 0 }}>{b}</li>
              ))}
            </ul>
          ) : null}
          {(s.after || []).map((p, i) => (
            <p key={`a${i}`} className="text-sm sm:text-base text-gray-700 leading-relaxed" style={{ marginTop: 10 }}>
              {p}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
