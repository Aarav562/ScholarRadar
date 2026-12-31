/** Country groups that scholarship rules refer to, as ISO 3166-1 alpha-3 codes. */
const EU =
  'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE'.split(' ');

export const GROUPS: Record<string, readonly string[]> = {
  EU,
  EEA: [...EU, 'ISL', 'LIE', 'NOR'],
  EFTA: ['ISL', 'LIE', 'NOR', 'CHE'],
  ASEAN: 'BRN KHM IDN LAO MYS MMR PHL SGP THA VNM TLS'.split(' '),
  Commonwealth: (
    'ATG AUS BHS BGD BRB BLZ BWA BRN CMR CAN CYP DMA SWZ FJI GAB GMB GHA GRD GUY IND JAM KEN KIR LSO MWI MYS MDV MLT ' +
    'MUS MOZ NAM NRU NZL NGA PAK PNG RWA KNA LCA VCT WSM SYC SLE SGP SLB ZAF LKA TZA TGO TON TTO TUV UGA GBR VUT ZMB'
  ).split(' '),
};
