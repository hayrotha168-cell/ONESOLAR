// App version and release notes. To publish a release:
//   1. Raise "version" in package.json (e.g. 1.2.0 → 1.3.0).
//   2. Add an entry at the top of CHANGELOG below.
//   3. npm run deploy — open apps then show "New version available".

export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0';
export const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev';
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME ?? '';
export const COMMIT = process.env.NEXT_PUBLIC_COMMIT ?? '';

export interface Release {
  version: string;
  date: string; // YYYY-MM-DD
  en: string[];
  km: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '1.10.1',
    date: '2026-12-23',
    en: [
      'Wi-Fi QR codes: choose the security type (WPA/WPA2, WPA3 or no password).',
    ],
    km: [
      'កូដ QR សម្រាប់ Wi-Fi៖ ជ្រើសប្រភេទសុវត្ថិភាព (WPA/WPA2, WPA3 ឬគ្មានពាក្យសម្ងាត់)។',
    ],
  },
  {
    version: '1.10.0',
    date: '2026-12-23',
    en: [
      'New QR tab: make a QR code for a link or a Wi-Fi network, add a title, then save or share the image.',
    ],
    km: [
      'ផ្ទាំង QR ថ្មី៖ បង្កើតកូដ QR សម្រាប់តំណ ឬ Wi-Fi បន្ថែមចំណងជើង រួចរក្សាទុក ឬចែករំលែករូបភាព។',
    ],
  },
  {
    version: '1.9.1',
    date: '2026-12-22',
    en: [
      'Team invite links: new members are no longer sent back out after joining, and can leave and come back.',
    ],
    km: [
      'តំណអញ្ជើញចូលក្រុម៖ សមាជិកថ្មីលែងត្រូវបានបញ្ចេញក្រោយពេលចូលរួម ហើយអាចចេញ និងត្រឡប់មកវិញបាន។',
    ],
  },
  {
    version: '1.9.0',
    date: '2026-12-04',
    en: [
      'Scan a screenshot of the EDC app: the usage history fills the 12 months automatically (read on the phone, nothing is uploaded).',
    ],
    km: [
      'ស្កេនរូបថតអេក្រង់កម្មវិធី EDC៖ ប្រវត្តិប្រើប្រាស់បំពេញ 12 ខែដោយស្វ័យប្រវត្តិ (អាននៅលើទូរស័ព្ទ មិនបញ្ជូនទៅណាទេ)។',
    ],
  },
  {
    version: '1.8.0',
    date: '2026-12-04',
    en: [
      'Sun survey is now Solar survey.',
      'Customer electricity use from the bill (kWh or amount, average or month by month): share covered by solar, bill before and after, savings and the panels needed.',
      'Saved with projects and shown in the PDF report.',
    ],
    km: [
      'ការសិក្សាពន្លឺថ្ងៃ ឥឡូវជាការសិក្សាសូឡា។',
      'ការប្រើប្រាស់អគ្គិសនីរបស់អតិថិជនតាមវិក្កយបត្រ (kWh ឬទឹកប្រាក់ មធ្យម ឬម្តងមួយខែ)៖ ភាគដែលសូឡាគ្របដណ្តប់ វិក្កយបត្រមុន និងក្រោយ ការសន្សំ និងចំនួនផ្ទាំងដែលត្រូវការ។',
      'រក្សាទុកជាមួយគម្រោង និងបង្ហាញក្នុងរបាយការណ៍ PDF។',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-12-04',
    en: [
      'Team access in Settings: the owner invites people as Manager or Staff with a one-time link, and can remove them.',
      'Only team members can use the app. Staff cannot change the electricity price.',
    ],
    km: [
      'សិទ្ធិក្រុមក្នុងការកំណត់៖ ម្ចាស់អញ្ជើញមនុស្សជាអ្នកគ្រប់គ្រង ឬបុគ្គលិក ដោយតំណប្រើតែម្តង ហើយអាចដកចេញបាន។',
      'មានតែសមាជិកក្រុមទេដែលអាចប្រើកម្មវិធីបាន។ បុគ្គលិកមិនអាចប្តូរតម្លៃអគ្គិសនីបានទេ។',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-12-04',
    en: [
      'New Air con tab: find the right air conditioner size (BTU and HP) for a room, and its electricity cost per month.',
    ],
    km: [
      'ផ្ទាំងម៉ាស៊ីនត្រជាក់ថ្មី៖ ស្វែងរកទំហំម៉ាស៊ីនត្រជាក់ (BTU និងសេះ) ដែលត្រូវនឹងបន្ទប់ និងថ្លៃអគ្គិសនីក្នុងមួយខែ។',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-11-24',
    en: [
      'Edit saved projects: change the project name, customer, phone, address and notes.',
    ],
    km: [
      'កែសម្រួលគម្រោងដែលបានរក្សាទុក៖ ប្តូរឈ្មោះគម្រោង អតិថិជន ទូរស័ព្ទ អាសយដ្ឋាន និងកំណត់ចំណាំ។',
    ],
  },
  {
    version: '1.4.1',
    date: '2026-11-24',
    en: [
      'Paste a Google Maps link (Share → Copy link) or coordinates into the map search to place the pin.',
      'Open in Google Maps from the map and the Sun survey.',
    ],
    km: [
      'បិទភ្ជាប់តំណ Google Maps (ចែករំលែក → ចម្លងតំណ) ឬកូអរដោនេ ក្នុងប្រអប់ស្វែងរកផែនទី ដើម្បីដាក់ម្ជុល។',
      'បើកក្នុង Google Maps ពីផែនទី និងការសិក្សាព្រះអាទិត្យ។',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-11-24',
    en: [
      'Choose the site on a map: search a place, tap or drag the pin on the roof, satellite view and your current location.',
      'Number boxes can be cleared and retyped (Tilt, Azimuth and all others).',
    ],
    km: [
      'ជ្រើសរើសទីតាំងលើផែនទី៖ ស្វែងរកទីកន្លែង ចុច ឬអូសម្ជុលលើដំបូល ទិដ្ឋភាពផ្កាយរណប និងទីតាំងបច្ចុប្បន្នរបស់អ្នក។',
      'ប្រអប់លេខអាចលុប ហើយវាយបញ្ចូលថ្មីបាន (មុំទេរ ទិស និងប្រអប់ផ្សេងទៀត)។',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-11-23',
    en: [
      'Dark mode: choose Auto, Light or Dark in Settings, or tap ☀️ / 🌙 at the top.',
    ],
    km: [
      'របៀបងងឹត៖ ជ្រើសរើស ស្វ័យប្រវត្តិ ភ្លឺ ឬងងឹត នៅក្នុងការកំណត់ ឬចុច ☀️ / 🌙 នៅខាងលើ។',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-11-23',
    en: [
      'Version manager: see the app version, check for updates and update with one tap.',
      'Settings moved to its own tab in the bottom menu.',
    ],
    km: [
      'កម្មវិធីគ្រប់គ្រងកំណែ៖ មើលកំណែកម្មវិធី ពិនិត្យរកបច្ចុប្បន្នភាព និងធ្វើបច្ចុប្បន្នភាពដោយចុចតែម្តង។',
      'ការកំណត់ត្រូវបានផ្លាស់ទៅផ្ទាំងផ្ទាល់ខ្លួននៅម៉ឺនុយខាងក្រោម។',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-11-23',
    en: [
      'Lowest and highest day, monthly average and savings on your electric bill.',
      'Electricity price in USD or riel.',
      'Panels turn white at night; the sun stays visible below the horizon.',
      'Reset all inputs buttons.',
    ],
    km: [
      'ថ្ងៃទាបបំផុត និងខ្ពស់បំផុត មធ្យមប្រចាំខែ និងការសន្សំលើវិក្កយបត្រអគ្គិសនី។',
      'តម្លៃអគ្គិសនីជាដុល្លារ ឬរៀល។',
      'ផ្ទាំងសូឡាប្រែជាពណ៌សពេលយប់ ហើយព្រះអាទិត្យនៅតែមើលឃើញពេលនៅក្រោមជើងមេឃ។',
      'ប៊ូតុងកំណត់ទិន្នន័យទាំងអស់ឡើងវិញ។',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-11-23',
    en: [
      'Cable size calculator (IEC 60364-5-52, EN 50618, IEC 62548).',
      '3D sun path with compass mode and zoom, phone shade survey.',
      'Project history with 3D pictures and PDF reports.',
      'Telegram sign-in, English and Khmer.',
    ],
    km: [
      'ការគណនាទំហំខ្សែ (IEC 60364-5-52, EN 50618, IEC 62548)។',
      'គន្លងព្រះអាទិត្យ 3D ជាមួយត្រីវិស័យ និងការពង្រីក ការសិក្សាម្លប់ដោយទូរស័ព្ទ។',
      'ប្រវត្តិគម្រោងជាមួយរូបភាព 3D និងរបាយការណ៍ PDF។',
      'ចូលតាម Telegram ភាសាអង់គ្លេស និងខ្មែរ។',
    ],
  },
];
