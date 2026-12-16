/**
 * Brand & Visual Theme Configuration
 * Milestone 2 Ready: Swap logo text/image, sponsor boards, palette, and
 * post-game brand CTA link in one place with zero gameplay code changes.
 */
window.PADEL_BRAND_CONFIG = {
  brandName: "PADEL COURT",
  brandTagline: "INSTANT-PLAY HTML5 PADEL",
  // Optional: set to a relative image path (e.g. "./assets/logo.svg") on Milestone 2
  logoUrl: "",
  // Environmental court-side sponsor boards (like televised Premier Padel barriers)
  sponsorBoards: ["PADEL COURT", "BRAND PARTNER"],
  // Post-game website conversion CTA (configure url on Milestone 2)
  cta: {
    enabled: true,
    prompt: "Milestone 2 Ready: Branded for your website",
    label: "Your Brand CTA Link →",
    url: "",
  },
  court: {
    turfPrimary: "#1d63b8",
    turfSecondary: "#17529b",
    outerSurface: "#0f2947",
    lineColor: "rgba(255, 255, 255, 0.92)",
    glassTint: "rgba(170, 224, 255, 0.16)",
    glassBorder: "rgba(215, 242, 255, 0.65)",
    meshColor: "rgba(182, 204, 224, 0.42)",
    postColor: "#213247",
    netColor: "rgba(235, 244, 255, 0.72)",
    netTapeColor: "#ffffff",
    sponsorBg: "#1d4ed8",
    sponsorText: "#ffffff",
  },
  entities: {
    playerPrimary: "#22d3ee",
    playerAccent: "#083344",
    aiPrimary: "#fb7185",
    aiAccent: "#4c0519",
    ballColor: "#d9f93d",
    ballRim: "#a3c918",
  },
  ui: {
    accent: "#38bdf8",
    accentStrong: "#0ea5e9",
    gold: "#fbbf24",
  },
};
