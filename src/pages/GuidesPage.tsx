import { GUIDES } from '../data/guides'

export function GuidesPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Knowledge base</p>
          <h2>Staff quick-guides</h2>
        </div>
        <p className="muted">Plain-language steps for the calls that hit the desk every day.</p>
      </div>
      <section className="grid-2">
        {GUIDES.map((guide) => (
          <article key={guide.id} className="card guide stack">
            <p className="eyebrow">
              {guide.audience} · {guide.minutes} min
            </p>
            <h3>{guide.title}</h3>
            <p>{guide.summary}</p>
            <ol>
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div>
              <strong>Help desk tips</strong>
              <ul>
                {guide.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>
    </>
  )
}
