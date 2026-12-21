export interface BrandConfig {
  name: string;
  fullName: string;
  tagline: string;
  shortDescription: string;
  coreConcept: string;
  supportEmail: string;
  stateFocus: string;
  country: string;
  networkTitle: string;
}

export const BRAND_CONFIG: BrandConfig = {
  name: 'COATC',
  fullName: "Connecting Odisha's Artists, Teams & Community",
  tagline: 'Discover talent. Connect communities. Celebrate Odisha.',
  shortDescription: "Connecting Odisha's artists, teams and community.",
  coreConcept: 'Artist + Team + Creator + Fan + Event Organizer + Community',
  networkTitle: 'One Digital Odisha Network',
  supportEmail: 'contact@coatc.org',
  stateFocus: 'Odisha',
  country: 'India',
};

export default BRAND_CONFIG;
