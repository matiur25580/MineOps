const capabilities = [
  ["Site intelligence", "Understand mine-site activity, production context, and operational readiness."],
  ["Equipment reliability", "Track heavy equipment, service windows, and maintenance requirements."],
  ["Worker safety", "Coordinate inspections, hazard reports, and corrective actions."],
  ["Environmental controls", "Centralize compliance evidence and environmental observations."]
];

export default function App() {
  return (
    <main className="shell">
      <nav className="topbar"><a className="brand" href="/">MINEOPS</a><span>INDUSTRIAL OPERATIONS PLATFORM</span></nav>
      <section className="hero">
        <p className="eyebrow">SAFER. SMARTER. MORE RELIABLE.</p>
        <h1>Control the complexity of <em>every shift.</em></h1>
        <p className="intro">A connected operations workspace for mine sites, heavy equipment, workforce coordination, safety inspections, and environmental assurance.</p>
        <div className="status"><i /> Platform foundation initialized <span>·</span> M1</div>
      </section>
      <section className="grid">
        {capabilities.map(([title, description], index) => <article className="tile" key={title}>
          <small>0{index + 1}</small><h2>{title}</h2><p>{description}</p>
        </article>)}
      </section>
      <footer>MineOps · Industrial operations and safety intelligence</footer>
    </main>
  );
}
