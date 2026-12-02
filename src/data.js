// Project portfolio — content taken from the Ventek company deck (2026).
const P = 'assets/img/projects/';

export const PROJECTS = [
  {
    title: 'Chassis Welding Line',
    client: 'End customer: Mahindra & Mahindra',
    tag: 'Robotic welding line',
    img: P + 'chassis-line.webp',
    desc: 'A complete welding line for vehicle chassis frames, built around a sequence of dedicated welding fixtures and stations.',
    specs: ['Multi-station chassis frame welding', 'Dedicated heavy-duty welding fixtures', 'Designed, built and commissioned by Ventek'],
  },
  {
    title: 'Heavy Axle Welding Line',
    client: 'End customer: Tata',
    tag: 'Robotic welding line',
    img: P + 'axle-line.webp',
    desc: 'A multi-cell welding line for heavy axles, laid out as a continuous flow of enclosed welding cells.',
    specs: ['Series of enclosed welding cells', 'Heavy axle welding fixtures', 'Line layout and integration by Ventek'],
  },
  {
    title: 'Cargo Welding Line',
    client: 'Mahindra',
    tag: 'Welding line',
    img: P + 'cargo-line.webp',
    desc: 'Welding lines for pickup cargo bodies, covering the side panel, front panel and tail gate, engineered from layout to commissioning.',
    specs: ['Side panel line', 'Front panel line', 'Tail gate line'],
  },
  {
    title: 'Door Sash Robotic TIG Welding',
    client: 'End customer: Toyota',
    tag: 'Robotic TIG welding',
    img: P + 'door-sash-tig.webp',
    desc: 'A twin-robot TIG welding cell for automotive door sashes, welding thin-gauge sheet.',
    specs: ['Panasonic TIG welding robots: 2 sets', 'Sheet thickness: 0.6 mm', 'Part: door sash'],
  },
  {
    title: 'Aluminium Panel Welding Line',
    client: 'Robotic line · 12 welding robots',
    tag: 'Robotic welding line',
    img: P + 'aluminium-panel-line.webp',
    gallery: [P + 'aluminium-panel-line.webp', P + 'aluminium-panel-render.webp'],
    desc: 'A large-format aluminium panel welding line combining a fleet of welding robots, a long-travel servo shuttle and robotic handling.',
    specs: ['12 welding robots: Yaskawa + Fronius', 'Servo shuttle: 22 metre', '1 handling robot with vacuum gripper (ABB)', 'Turn tables: 3 T capacity × 3', 'Welding fixtures × 6'],
  },
  {
    title: 'Solar Park Mounting Bracket Welding Line',
    client: 'Solar & renewables',
    tag: 'Robotic welding line',
    img: P + 'solar-bracket-line.webp',
    desc: 'A line of robotic welding cells producing mounting brackets for solar parks, laid out as a series of enclosed cells.',
    specs: ['Series of enclosed robotic welding cells', 'Robotic welding of mounting brackets', 'Line layout and integration by Ventek'],
  },
  {
    title: 'Robotic Welding Cell for Seat Structures',
    client: 'DSC, Chakan',
    tag: 'Robotic welding cell',
    img: P + 'seat-cell-photo.webp',
    gallery: [P + 'seat-cell-photo.webp', P + 'seat-cell-render.webp'],
    desc: 'A robotic welding cell for automotive seat structures, taken from 3D design to a built, production-ready cell.',
    specs: ['Automotive seat structure welding', 'Multi-fixture robotic cell', 'Designed and built by Ventek'],
  },
  {
    title: 'Aluminium Welding Robotic Cell',
    client: 'Chasys Automotive',
    tag: 'Robotic welding cell',
    img: P + 'aluminium-cell.webp',
    desc: 'Robotic welding cells for aluminium automotive components, with enclosed and safeguarded cell designs.',
    specs: ['Aluminium welding', 'Enclosed robotic cells with operator stations', 'Multiple cell configurations'],
  },
  {
    title: 'Spot Welding Robotic Cell',
    client: 'Autogen, India',
    tag: 'Robotic spot welding',
    img: P + 'spot-welding-cell.webp',
    desc: 'Robotic spot welding cells for sheet-metal automotive parts, laid out with safeguarded loading zones and fixtures.',
    specs: ['Robotic spot welding', 'Safety-fenced cell layout', 'Dedicated spot welding fixtures'],
  },
  {
    title: '3W Cabin Assembly',
    client: 'Greaves',
    tag: 'Assembly & welding fixtures',
    img: P + 'cabin-assembly.webp',
    desc: 'Assembly and welding fixtures for a three-wheeler cabin, engineered around the full cabin geometry and shop-floor layout.',
    specs: ['Three-wheeler cabin assembly', 'Mobile welding fixtures', 'Complete station layout'],
  },
  {
    title: '2W Frame Assembly',
    client: 'Kinetic Green',
    tag: 'Electric mobility',
    img: P + 'two-wheeler-assembly.webp',
    desc: 'A set of welding and assembly fixtures for an electric two-wheeler frame.',
    specs: ['Electric two-wheeler frame', 'Welding & assembly fixtures', 'Multiple sub-assembly stations'],
  },
  {
    title: 'Exhaust System Welding Lines',
    client: 'Katcon · Dinex, India',
    tag: 'Welding fixtures & SPMs',
    img: P + 'exhaust-line.webp',
    desc: 'Welding fixtures and special purpose machines for automotive exhaust systems, delivered for two leading exhaust manufacturers.',
    specs: ['Exhaust system welding line: Katcon', 'Exhaust system welding line: Dinex, India', 'Welding fixtures and SPMs'],
  },
  {
    title: 'Aluminium Bicycle Frame Welding Line',
    client: 'Bicycle manufacturing',
    tag: 'Welding line',
    img: P + 'bicycle-frame-line.webp',
    desc: 'A welding line for aluminium bicycle frames, combining enclosed welding stations, sub-assembly fixtures and racks.',
    specs: ['Aluminium frame welding', 'Enclosed welding stations', 'Sub-assembly fixtures and storage racks'],
  },
  {
    title: 'Laser Cutting Fixtures for Hot-Stamped BIW Parts',
    client: 'Customer: Autogen, India',
    tag: 'Fixtures',
    img: P + 'laser-fixtures.webp',
    desc: 'A family of precision fixtures for laser cutting hot-stamped body-in-white parts.',
    specs: ['Hot-stamped BIW parts', 'Laser cutting fixtures', 'Family of part-specific fixtures'],
  },
  {
    title: 'Clinching Presses',
    client: 'Chasys Automotive',
    tag: 'Presses & SPMs',
    img: P + 'clinching-presses.webp',
    desc: 'A series of clinching presses with operator HMIs, built for Chasys Automotive.',
    specs: ['Clinching presses', 'PLC system with HMI', 'Safety light curtains', 'Data traceability'],
  },
  {
    title: 'Seat Welding Fixtures & SPMs',
    client: 'DSC · W610 programme',
    tag: 'Fixtures, SPMs & traceability',
    img: P + 'seat-spm.webp',
    desc: 'Manual welding fixtures and special purpose machines for an automotive seat programme, with data traceability built in.',
    specs: ['Auto inspection gauge with barcode printer, PLC and display', 'Recliner angle checking SPM for 4-way driver seat', 'Torqueing station with data traceability', 'Manual seat welding fixtures'],
  },
];

// Customer logos (extracted from the deck). Unlabelled marks use a generic alt.
const C = 'assets/img/clients/logo-';
const names = {
  1: 'autoGen', 2: 'Chasys', 3: 'DSC (Daechang Seat Co.)', 4: 'Knest Aluform', 5: 'Mungi Engineers', 7: 'Toyota Boshoku',
  8: 'OM Technokrats', 9: 'AHCPL Cold Form', 11: 'Piaggio', 12: 'BSTO Automotive Parts', 13: 'Onkar Group', 15: 'Aisin',
  16: 'SKH-M', 17: 'Ampere', 18: 'Bill Industries', 19: 'Nahars Engineering India', 20: 'Trinity Cycles', 21: 'KLT',
  22: 'ASAL (A Tata Enterprise)', 23: 'Tata AutoComp Katcon', 24: 'Hirotec Mark Exhaust Systems', 25: 'MSKH Seating Systems',
  26: 'ALF', 27: 'Talbros', 28: 'Marelli', 30: 'Autoline Autotech Corporation', 31: 'Reliable', 32: 'Hindalco (Aditya Birla)',
  33: 'Dinex', 34: 'Omea Solar Tech Solutions', 36: 'i-form', 37: 'TM Automotive Seating Systems', 38: 'Belrise Industries',
  39: 'JBM Group', 40: 'Lumax', 42: 'Swadesh Udyog', 43: 'MLR Motors', 44: 'Autopassion', 45: 'Jupiter Electric Mobility',
  46: 'Trend Technologies', 47: 'MFS Aluminium Formwork', 48: 'Lectrix', 49: 'Avion', 50: 'EATA',
};
// Order: well-known marks first, spread across rows
const order = [7, 15, 11, 23, 32, 28, 39, 40, 38, 33, 1, 3, 2, 27, 17, 24, 22, 21, 37, 25, 12, 13, 34, 45, 48, 18, 19, 30, 46, 43, 9, 8, 16, 26, 44, 47, 36, 42, 20, 31, 49, 4, 5, 6, 10, 14, 29, 35, 41, 50, 51, 52];
export const CLIENTS = order.map((n) => ({
  src: C + String(n).padStart(2, '0') + '.webp',
  alt: names[n] || 'Ventek customer',
}));
