// Shared by the checkout form (client) and the order API (server).

/** Countries we deliver to for now. State is required for US and CA. */
export const COUNTRIES = [
  "FR", "BE", "LU", "CH", "MC", "DE", "AT", "NL", "IT", "ES", "PT", "IE", "DK", "SE", "FI",
  "PL", "CZ", "GR", "GB", "NO", "US", "CA",
] as const;
export const NEEDS_STATE = new Set<string>(["US", "CA"]);
