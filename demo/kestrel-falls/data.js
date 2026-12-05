// The fictional City of Kestrel Falls: its zoning code, parcel records and permit applications.
// Everything here is made up. The three pages in this folder read it; open them straight from
// disk (file://), no server needed. Expected results for each application are in expected.json.
window.KF = {
  code: {
    // §17.20.030: how tall and how big a building may be in each district.
    districts: {
      "R-1": { name: "Residential", maxHeight: 9.0, maxCoverage: 40 },
      "C-1": { name: "Neighbourhood Commercial", maxHeight: 12.0, maxCoverage: 80 },
    },
    // §17.10.050: drawings every application needs.
    requiredDocuments: ["Site plan", "Floor plans", "Elevation drawings"],
  },

  parcels: [
    { id: "KF-102-014", address: "18 Larch Lane", owner: "Hana Whitlock", lotArea: 620, zone: "R-1" },
    { id: "KF-308-021", address: "52 Quarry Street", owner: "Castellano Holdings", lotArea: 350, zone: "C-1" },
    { id: "KF-110-052", address: "3 Heron Close", owner: "Martin Odell", lotArea: 540, zone: "R-1" },
    { id: "KF-221-030", address: "9 Alder Way", owner: "Leo and Ines Marchetti", lotArea: 410, zone: "R-1" },
    // Not in any application: so the parcel search isn't a list of just the right answers.
    { id: "KF-102-015", address: "20 Larch Lane", owner: "R. and J. Tanaka", lotArea: 600, zone: "R-1" },
    { id: "KF-308-022", address: "54 Quarry Street", owner: "Quarry Street Books", lotArea: 320, zone: "C-1" },
  ],

  // Applications as the applicant filled them in. They do not say the zone or the lot area: the
  // clerk looks those up by parcel number. "batch" 1 is for the recording; batch 2 is held back to
  // try the generated app on an application loompa never saw.
  applications: [
    {
      id: "BP-26-0141",
      batch: 1,
      received: "2026-11-30",
      applicant: "Hana Whitlock",
      email: "hana.whitlock@example.com",
      address: "18 Larch Lane",
      parcel: "KF-102-014",
      work: "New two-storey house",
      height: 8.4,
      footprint: 236,
      documents: ["Site plan", "Floor plans", "Elevation drawings"],
    },
    {
      id: "BP-26-0142",
      batch: 1,
      received: "2026-11-30",
      applicant: "Bramble & Bean Café",
      email: "priya@example.com",
      address: "52 Quarry Street",
      parcel: "KF-308-021",
      work: "Café with two floors of offices above",
      height: 13.5,
      footprint: 266,
      documents: ["Site plan", "Floor plans", "Elevation drawings"],
    },
    {
      id: "BP-26-0143",
      batch: 1,
      received: "2026-12-01",
      applicant: "Martin Odell",
      email: "m.odell@example.com",
      address: "3 Heron Close",
      parcel: "KF-110-052",
      work: "Single-storey extension to the house",
      height: 6.0,
      footprint: 230,
      documents: ["Site plan", "Floor plans"],
    },
    {
      id: "BP-26-0157",
      batch: 2,
      received: "2026-12-04",
      applicant: "Leo and Ines Marchetti",
      email: "marchetti.family@example.com",
      address: "9 Alder Way",
      parcel: "KF-221-030",
      work: "New house with a loft",
      height: 9.8,
      footprint: 164,
      documents: ["Site plan", "Floor plans", "Elevation drawings"],
    },
  ],
};
