/* Waypoint Databook — static demo data.
   Alturia Airways is a fictional company; every document below is invented.
   This file replaces the live database the original component read from.

   Shapes match what the component expects:
   - documents: the `documentos` rows
   - vocabulary: the `vocabulario` rows ({ faceta, valor, ordem })          */

window.DATABOOK_DATA = (function () {
  // Facet vocabulary — drives the filter rail, in display order.
  const vocabulary = [];
  const facet = (faceta, valores) =>
    valores.forEach((valor, i) => vocabulary.push({ faceta, valor, ordem: i }));

  facet("categoria", [
    "Project Documents", "Route Studies", "Regulatory Filings",
    "Contracts", "Operations", "Closeout",
  ]);
  facet("area", [
    "Requesting Unit", "Route Committee", "Executive Board", "PMO",
    "Regulatory Affairs", "Permits & Slots", "Procurement",
    "Route Delivery", "Flight Operations", "Ground & Stations", "Finance",
  ]);
  facet("estagio", ["Stage 0", "Stage 1", "Stage 2"]);
  facet("procedencia", ["Consultancy", "Alturia Airways", "Regulator", "Contractor"]);
  facet("tipo", [
    "Charter", "Plan", "Study", "Report", "Contract",
    "Checklist", "Standard", "Template", "Register",
  ]);
  facet("situacao", ["Current", "Superseded", "Draft"]);

  // Documents. Every one is a "file" pointing at the single bundled placeholder
  // PDF (test-version.pdf), so Open / Download / Preview / Print all work
  // against a real file — no backend, no per-document storage. The value of the
  // demo is the browse / filter / search / detail experience over a rich
  // catalogue; the attached file is the same "TEST VERSION" placeholder for all.
  const PLACEHOLDER = "test-version.pdf";
  const PLACEHOLDER_SIZE = 750;
  let n = 0;
  const doc = (d) => ({
    id: "wp-" + (++n).toString().padStart(3, "0"),
    origem: "arquivo",
    caminho: PLACEHOLDER,
    nome_arquivo: PLACEHOLDER,
    tamanho_bytes: PLACEHOLDER_SIZE,
    situacao: "Current",
    area: [],
    etiquetas: [],
    criado_em: d.data_documento || "2026-01-01",
    ...d,
  });

  const documents = [
    doc({
      titulo: "Route Portfolio Charter", codigo: "WP-charter_V2", revisao: "V2",
      data_documento: "2026-02-18", categoria: "Project Documents",
      area: ["PMO"], estagio: "Stage 0", procedencia: "Consultancy",
      tipo: "Charter", etiquetas: ["governance", "scope"],
      observacoes: "Scope, objectives and gate model for the route-launch portfolio.",
    }),
    doc({
      titulo: "Stage-Gate Model — Decision Gates", codigo: "WP-gatemodel_V1", revisao: "V1",
      data_documento: "2026-02-25", categoria: "Project Documents",
      area: ["PMO", "Executive Board"], estagio: "Stage 0", procedencia: "Consultancy",
      tipo: "Standard", etiquetas: ["gates", "governance"],
      observacoes: "The five main gates and the secondary gates, with decision-makers and milestones.",
    }),
    doc({
      titulo: "Preliminary Route Study — Northern Corridor", codigo: "WP-prelim-north_V1", revisao: "V1",
      data_documento: "2026-03-10", categoria: "Route Studies",
      area: ["Requesting Unit"], estagio: "Stage 0", procedencia: "Alturia Airways",
      tipo: "Study", etiquetas: ["demand", "opportunity"],
      observacoes: "First assessment of demand, target market and network fit for the northern corridor.",
    }),
    doc({
      titulo: "Route Committee Minutes — Q1", codigo: "WP-committee-q1_V1", revisao: "V1",
      data_documento: "2026-03-22", categoria: "Project Documents",
      area: ["Route Committee"], estagio: "Stage 0", procedencia: "Alturia Airways",
      tipo: "Report", etiquetas: ["decision"],
      observacoes: "Deliberation and decision record for the Q1 opportunity slate.",
    }),
    doc({
      titulo: "Demand Model — Assumptions & Scenarios", codigo: "WP-demand_V3", revisao: "V3",
      data_documento: "2026-03-28", categoria: "Route Studies",
      area: ["Requesting Unit", "Finance"], estagio: "Stage 0", procedencia: "Consultancy",
      tipo: "Study", etiquetas: ["demand", "economics"],
      observacoes: "Traffic and revenue assumptions with sensitivity scenarios.",
      situacao: "Superseded",
    }),
    doc({
      titulo: "Slot Coordination Request", codigo: "WP-slots_V2", revisao: "V2",
      data_documento: "2026-04-14", categoria: "Regulatory Filings",
      area: ["Permits & Slots"], estagio: "Stage 1", procedencia: "Regulator",
      tipo: "Plan", etiquetas: ["slots", "airport"],
      observacoes: "Slot request and coordination status for the launch airports.",
    }),
    doc({
      titulo: "Route Authority Filing", codigo: "WP-authority_V1", revisao: "V1",
      data_documento: "2026-04-16", categoria: "Regulatory Filings",
      area: ["Regulatory Affairs"], estagio: "Stage 1", procedencia: "Regulator",
      tipo: "Plan", etiquetas: ["regulatory", "bilateral"],
      observacoes: "Route authority and bilateral clearances filing package.",
    }),
    doc({
      titulo: "Environmental Clearance — Station Works", codigo: "WP-envclear_V1", revisao: "V1",
      data_documento: "2026-04-20", categoria: "Regulatory Filings",
      area: ["Ground & Stations"], estagio: "Stage 1", procedencia: "Regulator",
      tipo: "Report", etiquetas: ["environment", "station"],
      observacoes: "Environmental clearance received for the station fit-out works.",
    }),
    doc({
      titulo: "Ground Handling Tender Package", codigo: "WP-tender-gh_V2", revisao: "V2",
      data_documento: "2026-04-30", categoria: "Contracts",
      area: ["Procurement"], estagio: "Stage 1", procedencia: "Alturia Airways",
      tipo: "Template", etiquetas: ["tender", "ground-handling"],
      observacoes: "Scope, criteria and timeline for the ground-services competitive tender.",
    }),
    doc({
      titulo: "Ground Handling Contract — Awarded", codigo: "WP-contract-gh_V1", revisao: "V1",
      data_documento: "2026-05-12", categoria: "Contracts",
      area: ["Procurement", "Route Delivery"], estagio: "Stage 1", procedencia: "Contractor",
      tipo: "Contract", etiquetas: ["contract", "ground-handling"],
      observacoes: "Executed ground-handling contract at the launch destination.",
    }),
    doc({
      titulo: "Launch Authorization Package", codigo: "WP-launchpkg_V1", revisao: "V1",
      data_documento: "2026-05-20", categoria: "Project Documents",
      area: ["Route Delivery", "Executive Board"], estagio: "Stage 1", procedencia: "Alturia Airways",
      tipo: "Report", etiquetas: ["authorization", "gate"],
      observacoes: "Consolidated pre-launch package submitted for Gate 4 authorization.",
    }),
    doc({
      titulo: "Critical-Items Sourcing Plan", codigo: "WP-sourcing_V2", revisao: "V2",
      data_documento: "2026-05-04", categoria: "Contracts",
      area: ["Procurement"], estagio: "Stage 1", procedencia: "Alturia Airways",
      tipo: "Plan", etiquetas: ["procurement", "long-lead"],
      observacoes: "Long-lead items and sourcing timeline for the launch.",
    }),
    doc({
      titulo: "Operational Readiness Checklist", codigo: "WP-checklist-ops_V4", revisao: "V4",
      data_documento: "2026-06-10", categoria: "Operations",
      area: ["Flight Operations"], estagio: "Stage 2", procedencia: "Alturia Airways",
      tipo: "Checklist", etiquetas: ["readiness", "operations"],
      observacoes: "Crew, ground handling, station and systems readiness sign-off.",
    }),
    doc({
      titulo: "Station Fit-out Standard", codigo: "WP-station-std_V1", revisao: "V1",
      data_documento: "2026-06-02", categoria: "Operations",
      area: ["Ground & Stations", "Route Delivery"], estagio: "Stage 2", procedencia: "Consultancy",
      tipo: "Standard", etiquetas: ["station", "fit-out"],
      observacoes: "Signage, counters and support-space standard for new stations.",
    }),
    doc({
      titulo: "Proving Flight Plan", codigo: "WP-proving_V1", revisao: "V1",
      data_documento: "2026-06-18", categoria: "Operations",
      area: ["Flight Operations"], estagio: "Stage 2", procedencia: "Alturia Airways",
      tipo: "Plan", etiquetas: ["proving", "commissioning"],
      observacoes: "End-to-end proving flights before the route opens to passengers.",
    }),
    doc({
      titulo: "Acceptance Checklist", codigo: "WP-checklist-acc_V2", revisao: "V2",
      data_documento: "2026-06-24", categoria: "Operations",
      area: ["Flight Operations"], estagio: "Stage 2", procedencia: "Alturia Airways",
      tipo: "Checklist", etiquetas: ["acceptance"],
      observacoes: "Collegiate acceptance sign-off confirming entry-into-service conditions.",
    }),
    doc({
      titulo: "Release Note — Route Handover", codigo: "WP-release_V1", revisao: "V1",
      data_documento: "2026-07-08", categoria: "Closeout",
      area: ["Flight Operations", "Finance"], estagio: "Stage 2", procedencia: "Alturia Airways",
      tipo: "Report", etiquetas: ["release", "handover"],
      observacoes: "Consolidated closeout stating the route is ready for the standing network.",
    }),
    doc({
      titulo: "Lessons Learned Register", codigo: "WP-lessons_V1", revisao: "V1",
      data_documento: "2026-07-15", categoria: "Closeout",
      area: ["PMO"], estagio: "Stage 2", procedencia: "Alturia Airways",
      tipo: "Register", etiquetas: ["lessons", "closeout"],
      observacoes: "What worked and what to change for the next route launch.",
    }),
    doc({
      titulo: "Asset Transfer Standard", codigo: "WP-assettransfer_V1", revisao: "V1",
      data_documento: "2026-07-20", categoria: "Closeout",
      area: ["Finance"], estagio: "Stage 2", procedencia: "Consultancy",
      tipo: "Standard", etiquetas: ["finance", "assets"],
      observacoes: "Moving the route from launch project into operational assets on the books.",
    }),
    doc({
      titulo: "Route Launch Playbook", codigo: "WP-playbook_V1", revisao: "V1",
      data_documento: "2026-07-22", categoria: "Project Documents",
      area: ["PMO", "Route Delivery"], estagio: "Stage 2", procedencia: "Consultancy",
      tipo: "Template", etiquetas: ["playbook", "reusable"],
      observacoes: "Reusable end-to-end guide distilled from the first route launch.",
    }),
  ];

  return { documents, vocabulary };
})();
