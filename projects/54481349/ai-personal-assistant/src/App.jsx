import { useState } from "react";

export default function App() {
  const [page, setPage] = useState("home");
  const tabs = ["home", "search", "profile"];
  return (
    <div style={{ fontFamily: "system-ui", maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "#0f172a", color: "#e2e8f0" }}>
      <header style={{ padding: "1rem", borderBottom: "1px solid #1e293b" }}>
        <h1 style={{ fontSize: "1.25rem" }}>ai-personal-assistant</h1>
      </header>
      <main style={{ flex: 1, padding: "1rem" }}>
        <p>Current: {page}</p>
      </main>
      <nav style={{ display: "flex", borderTop: "1px solid #1e293b" }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setPage(t)} style={{ flex: 1, padding: "0.75rem", background: page === t ? "#1e293b" : "transparent", color: "#e2e8f0", border: "none", cursor: "pointer", textTransform: "capitalize" }}>{t}</button>
        ))}
      </nav>
    </div>
  );
}
