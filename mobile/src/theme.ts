import { Platform } from "react-native";

export const colors = {
  bg: "#f3efe5",
  bgDeep: "#e9e2d3",
  paper: "#fffdf8",
  paperSoft: "#faf7ef",
  ink: "#18251f",
  inkSoft: "#4c5b53",
  inkFaint: "#7b877f",
  forest: "#174d3a",
  forestDeep: "#0d3427",
  forestMid: "#24644d",
  forestSoft: "#e2ece5",
  lime: "#d8f26b",
  limeSoft: "#f1f8cf",
  limeDeep: "#5f7a12",
  clay: "#c76542",
  clayDeep: "#9a4325",
  claySoft: "#f8e5dc",
  danger: "#b23a2c",
  dangerDeep: "#8a2a1f",
  dangerSoft: "#f9e3de",
  info: "#2f3d7a",
  infoSoft: "#e9eef8",
  line: "rgba(24, 60, 45, 0.13)",
  lineStrong: "rgba(24, 60, 45, 0.24)",
  white: "#ffffff",
} as const;

export const fonts = {
  serif:
    Platform.select({ ios: "Georgia", android: "serif", default: "Georgia" }) ??
    "serif",
} as const;

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: "#18251f",
      shadowOpacity: 0.12,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
    },
    android: { elevation: 4 },
    default: {
      shadowColor: "#18251f",
      shadowOpacity: 0.12,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
    },
  }),
  soft: Platform.select({
    ios: {
      shadowColor: "#18251f",
      shadowOpacity: 0.07,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    android: { elevation: 2 },
    default: {
      shadowColor: "#18251f",
      shadowOpacity: 0.07,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
  }),
} as const;

/** Category badge colors mirroring the web app's category pills. */
export const categoryColors: Record<
  string,
  { background: string; text: string }
> = {
  "Ward Activity": { background: "#e2ece5", text: "#174d3a" },
  "Relief Society": { background: "#f8e5dc", text: "#9a4325" },
  "Elders Quorum": { background: "#e6e9f8", text: "#35458f" },
  "Young Women": { background: "#fbe6ef", text: "#9a2c5c" },
  "Young Men": { background: "#e0eef4", text: "#1f5a73" },
  Primary: { background: "#f5ecd2", text: "#7c5c12" },
  "Sunday School": { background: "#e8efe0", text: "#3f6624" },
  "Service Project": { background: "#dff2ea", text: "#15624a" },
  Other: { background: "#ece7e0", text: "#5d554a" },
};

export const statusColors: Record<
  string,
  { background: string; text: string }
> = {
  planned: { background: "#f5ecd2", text: "#7c5c12" },
  approved: { background: colors.forestSoft, text: colors.forest },
  closed: { background: "#ece7e0", text: "#5d554a" },
  submitted: { background: "#fbe5da", text: "#9a4325" },
  verified: { background: colors.forestSoft, text: colors.forest },
  rejected: { background: colors.dangerSoft, text: colors.dangerDeep },
  reimbursed: { background: "#dff0e8", text: "#155943" },
};
