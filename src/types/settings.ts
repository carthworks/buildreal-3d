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
};
