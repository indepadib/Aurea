(() => {
  const incoming = new URLSearchParams(location.search);
  const source = incoming.get("utm_source");
  if (!["facebook", "instagram", "tiktok", "youtube", "google"].includes(source)) return;

  // Carry only predeclared labels, never raw search parameters or referrers.
  const medium = incoming.get("utm_medium");
  const campaign = incoming.get("utm_campaign");
  const media = ["organic_social", "organic"];
  const campaigns = ["menage_zenata_home", "menage_zenata_hosts", "entretien_zenata_residence"];

  document.querySelectorAll('a[href]').forEach(link => {
    let target;
    try { target = new URL(link.getAttribute("href"), location.href); } catch { return; }
    if (target.origin !== location.origin || !["/devis/", "/menage-airbnb-zenata/"].includes(target.pathname)) return;
    target.searchParams.set("utm_source", source);
    if (media.includes(medium)) target.searchParams.set("utm_medium", medium);
    if (campaigns.includes(campaign)) target.searchParams.set("utm_campaign", campaign);
    link.setAttribute("href", target.pathname + target.search + target.hash);
  });
})();
