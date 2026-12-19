export type AgentsDefaultMode = "auto" | "offline";
export type AgentsDefaultTab = "design" | "styler" | "vastu" | "boq";
export type HomeTheme = "light" | "medium" | "dark";

export interface BrandSettings {
  brandName: string;
  brandAccentText: string;
  brandTagline: string;
  brandColor: string;
  logoDataUrl: string;
  designerName: string;
  designerRole: string;
  firmName: string;
  licenseNumber: string;
  email: string;
  phone: string;
  website: string;
  location: string;
  pageTitle: string;
  footerCreditText: string;
  showViewportWatermark: boolean;
  showBlueprintTitleBlock: boolean;

  // Studio Agents & New Updates preferences
  agentsDefaultMode: AgentsDefaultMode;
  agentsDefaultTab: AgentsDefaultTab;
  agentsDefaultThemeId: string;
  agentsAutoApplyEdits: boolean;
  agentsShowToolbarButton: boolean;
  showHomeUpdatesSection: boolean;
  showWelcomeOnFirstVisit: boolean;
  enableSmoothScroll: boolean;
  homeTheme: HomeTheme;
}

export const DEFAULT_BRAND_SETTINGS: BrandSettings = {
  brandName: "BuildReal",
  brandAccentText: "3D",
  brandTagline: "ArchViz Studio",
  brandColor: "#f59e0b",
  logoDataUrl: "",
  designerName: "Principal Architect",
  designerRole: "Lead Architectural Designer",
  firmName: "BuildReal Architectural Studio",
  licenseNumber: "",
  email: "",
  phone: "",
  website: "",
  location: "",
  pageTitle: "BuildReal 3D — 2D Floor Plan to Realistic 3D House Rendering",
  footerCreditText: "",
  showViewportWatermark: true,
  showBlueprintTitleBlock: true,

  agentsDefaultMode: "auto",
  agentsDefaultTab: "design",
  agentsDefaultThemeId: "warm-modern-indian",
  agentsAutoApplyEdits: false,
  agentsShowToolbarButton: true,
  showHomeUpdatesSection: true,
  showWelcomeOnFirstVisit: true,
  enableSmoothScroll: true,
  homeTheme: "dark",
};
