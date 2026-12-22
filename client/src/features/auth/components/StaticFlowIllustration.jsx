export function StaticFlowIllustration() {
  return (
    <div className="spatial-fallback" aria-hidden="true">
      <div className="spatial-fallback-grid">
        <div className="spatial-fallback-col">
          <div className="spatial-fallback-head">
            <span className="spatial-dot dot-slate" />
            <span>Backlog</span>
          </div>
          <div className="spatial-fallback-card">
            <span className="spatial-pill pill-emerald" />
            <span className="spatial-line w-80" />
            <span className="spatial-line w-55" />
          </div>
          <div className="spatial-fallback-card">
            <span className="spatial-pill pill-amber" />
            <span className="spatial-line w-70" />
            <span className="spatial-line w-45" />
          </div>
        </div>

        <div className="spatial-fallback-col col-elevated">
          <div className="spatial-fallback-head">
            <span className="spatial-dot dot-emerald" />
            <span>In Progress</span>
          </div>
          <div className="spatial-fallback-card card-highlight">
            <span className="spatial-pill pill-coral" />
            <span className="spatial-line w-85" />
            <span className="spatial-line w-60" />
          </div>
          <div className="spatial-fallback-card">
            <span className="spatial-pill pill-emerald" />
            <span className="spatial-line w-65" />
          </div>
        </div>

        <div className="spatial-fallback-col">
          <div className="spatial-fallback-head">
            <span className="spatial-dot dot-teal" />
            <span>Verified</span>
          </div>
          <div className="spatial-fallback-card">
            <span className="spatial-pill pill-emerald" />
            <span className="spatial-line w-75" />
            <span className="spatial-line w-50" />
          </div>
        </div>
      </div>
    </div>
  );
}
