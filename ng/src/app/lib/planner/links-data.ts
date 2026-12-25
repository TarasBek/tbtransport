/* 🛒 Official vignette and toll payment sites, by group (titles: pl.vl.<g>; notes: translation keys). */
/** [country, [[text, url]…], note key or ''] */
export type LinkRow = [string, [string, string][], string];
export const VLINKS: LinkRow[][] = [
  [
    ['AT', [['shop.asfinag.at', 'https://shop.asfinag.at']], 'pl.vl.0.0'],
    ['CH', [['e-vignette.ch', 'https://www.e-vignette.ch']], 'pl.vl.0.1'],
    ['CZ', [['edalnice.cz', 'https://edalnice.cz']], ''],
    ['SK', [['eznamka.sk', 'https://eznamka.sk']], ''],
    ['HU', [['ematrica.nemzetiutdij.hu', 'https://ematrica.nemzetiutdij.hu']], 'pl.vl.0.4'],
    ['SI', [['evinjeta.dars.si', 'https://evinjeta.dars.si']], ''],
    ['RO', [['erovinieta.ro', 'https://www.erovinieta.ro']], ''],
    ['BG', [['web.bgtoll.bg', 'https://web.bgtoll.bg']], ''],
    ['MD', [['evinieta.gov.md', 'https://evinieta.gov.md']], ''],
    ['LT', [['vialietuva.lt', 'https://vialietuva.lt/en/via-toll-en']], 'pl.vl.0.9'],
  ],
  [
    [
      'PT',
      [
        ['portugaltolls.com', 'https://www.portugaltolls.com'],
        ['viaverde.pt', 'https://www.viaverde.pt'],
      ],
      'pl.vl.1.0',
    ],
    ['PL', [['etoll.gov.pl', 'https://etoll.gov.pl']], 'pl.vl.1.1'],
    [
      'FR',
      [
        ['sanef.com', 'https://www.sanef.com'],
        ['aliae.com', 'https://www.aliae.com'],
      ],
      'pl.vl.1.2',
    ],
    ['IE', [['eflow.ie', 'https://www.eflow.ie']], 'pl.vl.1.3'],
    ['GB', [['Dartford Crossing', 'https://www.gov.uk/pay-dartford-crossing-charge']], 'pl.vl.1.4'],
    ['NO', [['autopass.no', 'https://www.autopass.no']], 'pl.vl.1.5'],
  ],
  [
    ['FR', [['autoroutes.fr', 'https://www.autoroutes.fr']], 'pl.vl.2.0'],
    ['ES', [], 'pl.vl.2.1'],
    ['IT', [['autostrade.it', 'https://www.autostrade.it']], ''],
    ['HR', [['hac.hr', 'https://www.hac.hr']], ''],
    ['RS', [['putevi-srbije.rs', 'https://www.putevi-srbije.rs']], ''],
    ['GR', [], ''],
    ['MK', [], ''],
    [
      'DK',
      [
        ['storebaelt.dk', 'https://www.storebaelt.dk'],
        ['oresundsbron.com', 'https://www.oresundsbron.com'],
      ],
      'pl.vl.2.7',
    ],
  ],
  [
    ['DE', [], ''],
    ['BE', [], 'pl.vl.3.1'],
    ['NL', [], ''],
    ['LU', [], ''],
    ['LV', [], 'pl.vl.3.4'],
    ['EE', [], ''],
    ['SE', [], 'pl.vl.3.6'],
  ],
];
