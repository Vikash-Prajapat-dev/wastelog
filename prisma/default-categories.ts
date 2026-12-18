// The five categories every installation starts with. Used by first-run setup and the demo seed.

export type CategoryCode = "YELLOW" | "RED" | "WHITE" | "BLUE" | "GENERAL";

export const DEFAULT_CATEGORIES: ReadonlyArray<{
  code: CategoryCode;
  labelEn: string;
  labelHi: string;
  colour: string;
}> = [
  { code: "YELLOW", labelEn: "Yellow", labelHi: "पीला", colour: "#FACC15" },
  { code: "RED", labelEn: "Red", labelHi: "लाल", colour: "#DC2626" },
  { code: "WHITE", labelEn: "White (sharps)", labelHi: "सफ़ेद (नुकीला)", colour: "#F9FAFB" },
  { code: "BLUE", labelEn: "Blue (glass)", labelHi: "नीला (काँच)", colour: "#2563EB" },
  { code: "GENERAL", labelEn: "General solid waste", labelHi: "सामान्य ठोस कचरा", colour: "#6B7280" },
];
