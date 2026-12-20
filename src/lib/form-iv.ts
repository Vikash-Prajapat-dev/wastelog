// The fields of Form IV (see rule 13), in the order and wording of the Punjab
// Pollution Control Board's copy. English only: it is what the board receives.
import type { CategoryTotals, CategoryCode } from "./totals";
import { formatKg } from "./totals";

export const EQUIPMENT = [
  "Incinerators",
  "Plasma Pyrolysis",
  "Autoclaves",
  "Microwave",
  "Hydroclave",
  "Shredder",
  "Needle tip cutter or destroyer",
  "Sharps encapsulation or concrete pit",
  "Deep burial pits",
  "Chemical disinfection",
  "Any other treatment equipment",
] as const;

/** Sections of the data entry form. `carry` ones are copied from the year before. */
export const INPUT_GROUPS = [
  {
    key: "occupier",
    title: "Occupier and facility",
    carry: true,
    fields: [
      ["authorisedPerson", "Name of the authorised person (occupier or operator of facility)"],
      ["correspondenceAddress", "Address for correspondence (if different)"],
      ["phoneFax", "Tel. No, Fax No"],
      ["email", "E-mail ID"],
      ["website", "URL of website"],
      ["gps", "GPS coordinates"],
      ["ownership", "Ownership (State Government, Private, Semi Govt. or other)"],
      ["consentValidTo", "Consents under Water Act and Air Act valid up to"],
      ["nonBedded", "Non-bedded facility type (clinic, blood bank, laboratory, etc.)"],
      ["licence", "Licence number and its date of expiry"],
    ],
  },
  {
    key: "storage",
    title: "Storage, treatment and disposal",
    carry: true,
    fields: [
      ["storageSize", "On-site storage: size"],
      ["storageCapacity", "On-site storage: capacity"],
      ["storageProvision", "On-site storage: provision (cold storage or other)"],
      ...EQUIPMENT.flatMap((name, index): Array<readonly [string, string]> => [
        [`eq${index}Units`, `${name}: number of units`],
        [`eq${index}Capacity`, `${name}: capacity kg/day`],
        [`eq${index}Quantity`, `${name}: quantity treated or disposed, kg per annum`],
      ]),
      ["vehicles", "Vehicles used for collection (leave empty to count from manifests)"],
    ],
  },
  {
    key: "recyclables",
    title: "Recyclables, ash and sludge",
    carry: false,
    fields: [
      ["recyclablesSold", "Recyclable waste sold to authorised recyclers after treatment, kg per annum"],
      ["ashQuantity", "Incineration ash: quantity generated, kg"],
      ["ashWhere", "Incineration ash: where disposed"],
      ["sludgeQuantity", "ETP sludge: quantity generated, kg"],
      ["sludgeWhere", "ETP sludge: where disposed"],
    ],
  },
  {
    key: "other",
    title: "Committee, training, accidents and standards",
    carry: false,
    fields: [
      ["committee", "BMW management committee? (attach minutes of its meetings)"],
      ["trainedInduction", "Personnel trained at the time of induction"],
      ["untrained", "Personnel not undergone any training so far"],
      ["manual", "Is a standard manual for training available?"],
      ["trainingOther", "Training: any other information"],
      ["personsAffected", "Persons affected by accidents (leave empty to count from the incident log)"],
      ["fatality", "Any fatality occurred, details"],
      ["airStandards", "Meeting incinerator air pollution standards? Times not met last year"],
      ["onlineMonitoring", "Continuous online emission monitoring systems installed"],
      ["liquidWaste", "Liquid waste generated and treatment methods. Times standards not met"],
      ["disinfection", "Disinfection or sterilisation meeting log 4 standards? Times not met"],
      ["otherInformation", "Any other relevant information (air pollution control devices)"],
    ],
  },
] as const satisfies ReadonlyArray<{
  key: string;
  title: string;
  carry: boolean;
  fields: ReadonlyArray<readonly [string, string]>;
}>;

export type InputKey = string;
export const INPUT_KEYS: readonly string[] = INPUT_GROUPS.flatMap((group) =>
  group.fields.map(([key]) => key),
);

export interface FormData4 {
  year: number;
  hospital: {
    name: string;
    address: string;
    beds: number;
    authorisationNo: string | null;
    authValidTo: string | null;
    cbwtfName: string | null;
  };
  totals: CategoryTotals;
  months: number;
  vehicles: number;
  trainings: { count: number; people: number };
  accidents: { count: number; persons: number; actions: string[] };
  entered: Partial<Record<InputKey, string>>;
}

export interface FormRow {
  no: string;
  label: string;
  /** One value, or one per column for the equipment and ash tables. */
  values: string[];
  heading?: boolean;
}

export function formRows(data: FormData4): FormRow[] {
  const { hospital, entered } = data;
  const typed = (key: string) => entered[key] ?? "";
  const rows: FormRow[] = [];
  const head = (no: string, label: string, values: string[] = []) =>
    rows.push({ no, label, values, heading: true });
  const row = (no: string, label: string, ...values: string[]) => rows.push({ no, label, values });
  const na = "Not applicable (for treatment facilities)";

  head("1", "Particulars of the Occupier");
  row("(i)", "Name of the authorised person (occupier or operator of facility)", typed("authorisedPerson"));
  row("(ii)", "Name of HCF or CBMWTF", hospital.name);
  row("(iii)", "Address for correspondence", typed("correspondenceAddress") || hospital.address);
  row("(iv)", "Address of facility", hospital.address);
  row("(v)", "Tel. No, Fax No", typed("phoneFax"));
  row("(vi)", "E-mail ID", typed("email"));
  row("(vii)", "URL of website", typed("website"));
  row("(viii)", "GPS coordinates of HCF or CBMWTF", typed("gps"));
  row("(ix)", "Ownership of HCF or CBMWTF", typed("ownership"));
  row(
    "(x)",
    "Status of authorisation under the Bio-Medical Waste Rules",
    hospital.authorisationNo
      ? `Authorisation No. ${hospital.authorisationNo}${hospital.authValidTo ? `, valid up to ${hospital.authValidTo}` : ""}`
      : "",
  );
  row("(xi)", "Status of consents under Water Act and Air Act: valid up to", typed("consentValidTo"));

  head("2", "Type of Health Care Facility");
  row("(i)", "Bedded hospital: number of beds", hospital.beds > 0 ? String(hospital.beds) : "");
  row("(ii)", "Non-bedded hospital", typed("nonBedded"));
  row("(iii)", "License number and its date of expiry", typed("licence"));

  head("3", "Details of CBMWTF");
  row("(i)-(iv)", "Facilities and beds covered, capacity and quantity treated", na);

  head("4", "Quantity of waste generated or disposed in kg per annum (on monthly average basis)",
    ["kg per annum", `Monthly average (over ${data.months} months)`]);
  const categories: Array<[string, CategoryCode]> = [
    ["Yellow Category", "YELLOW"],
    ["Red Category", "RED"],
    ["White", "WHITE"],
    ["Blue Category", "BLUE"],
    ["General Solid waste", "GENERAL"],
  ];
  for (const [label, code] of categories) {
    const { grams } = data.totals[code];
    row("", label, formatKg(grams), data.months ? formatKg(grams / data.months) : "");
  }

  head("5", "Details of the storage, treatment, transportation, processing and disposal facility");
  row("(i)", "On-site storage facility: size", typed("storageSize"));
  row("", "Capacity", typed("storageCapacity"));
  row("", "Provision of on-site storage (cold storage or other)", typed("storageProvision"));
  head("(ii)", "Type of treatment equipment", ["No. of units", "Capacity kg/day", "Quantity kg per annum"]);
  EQUIPMENT.forEach((name, index) =>
    row("", name, typed(`eq${index}Units`), typed(`eq${index}Capacity`), typed(`eq${index}Quantity`)),
  );
  row("(iii)", "Recyclable waste sold to authorised recyclers after treatment, kg per annum (Red Category)",
    typed("recyclablesSold"));
  row("(iv)", "No. of vehicles used for collection and transportation of bio-medical waste",
    typed("vehicles") || String(data.vehicles));
  head("(v)", "Incineration ash and ETP sludge, kg per annum", ["Quantity generated", "Where disposed"]);
  row("", "Incineration Ash", typed("ashQuantity"), typed("ashWhere"));
  row("", "ETP Sludge", typed("sludgeQuantity"), typed("sludgeWhere"));
  row("(vi)", "Name of the Common Bio-Medical Waste Treatment Facility Operator", hospital.cbwtfName ?? "");
  row("(vii)", "List of member HCF not handed over bio-medical waste", na);

  row("6", "Do you have a bio-medical waste management committee?", typed("committee"));

  head("7", "Details of trainings conducted on BMW");
  row("(i)", "Number of trainings conducted on BMW management", String(data.trainings.count));
  row("(ii)", "Number of personnel trained", String(data.trainings.people));
  row("(iii)", "Number of personnel trained at the time of induction", typed("trainedInduction"));
  row("(iv)", "Number of personnel not undergone any training so far", typed("untrained"));
  row("(v)", "Whether standard manual for training is available?", typed("manual"));
  row("(vi)", "Any other information", typed("trainingOther"));

  head("8", "Details of the accidents occurred during the year");
  row("(i)", "Number of accidents occurred", String(data.accidents.count));
  row("(ii)", "Number of persons affected", typed("personsAffected") || String(data.accidents.persons));
  row("(iii)", "Remedial action taken", data.accidents.actions.map((action) => action.replace(/[.;\s]+$/, "")).join("; "));
  row("(iv)", "Any fatality occurred, details", typed("fatality"));

  row("9", "Meeting the standards of air pollution from the incinerator? Times not met", typed("airStandards"));
  row("", "Details of continuous online emission monitoring systems installed", typed("onlineMonitoring"));
  row("10", "Liquid waste generated and treatment methods. Times standards not met", typed("liquidWaste"));
  row("11", "Disinfection or sterilisation meeting log 4 standards? Times not met", typed("disinfection"));
  row("12", "Any other relevant information", typed("otherInformation"));
  return rows;
}
