export const colors = {
  background: "#FFFCF8",
  surface: "#FFFFFF",
  text: "#172B3A",
  supportingText: "#52616B",
  primary: "#F5A300",
  primaryText: "#172B3A",
  secondary: "#087F8C",
  paleAqua: "#E5F7F6",
  palePink: "#FCEAF3",
  border: "#DFE6E9",
  successBg: "#D9F5DC",
  successText: "#245B31",
  warningBg: "#FFEBCB",
  warningText: "#715014",
  errorBg: "#FFF0EC",
  errorText: "#8B2C24",
  neutralBg: "#EDF2F4",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  input: 12,
  card: 20,
  pill: 30,
} as const;

export const CONTROL_TARGET = 44;

export const STANDARD_CATEGORIES = [
  "Sports",
  "Arts",
  "Music",
  "Learning",
  "Outdoors",
  "Indoor play",
  "Creative arts",
  "STEM",
  "Swimming",
  "Nature",
] as const;
