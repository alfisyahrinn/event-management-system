// Built-in prize photos in public/prizes. Each has two versions with the same file name:
// lucky-draw = transparent PNG for the dark stage, daftar-hadiah = light card for the prize list page.
export const PRIZE_PHOTOS = [
  ['01-Powerbank-10000-mAh.png', 'Powerbank 10000 mAh'],
  ['02-Handuk-Howel-Co.png', 'Handuk Howel & Co'],
  ['03-Mukena-Miraya.png', 'Mukena Miraya'],
  ['04-Hijab-Buttonscarves.png', 'Hijab Buttonscarves'],
  ['05-TWS-Bluetooth-Baseus.png', 'TWS Bluetooth Baseus'],
  ['06-Air-Fryer.png', 'Air Fryer'],
  ['07-Oven.png', 'Oven'],
  ['08-Fan-Air-Cooler.png', 'Fan Air Cooler'],
  ['09-Garmin-Forerunner-165.png', 'Garmin Forerunner 165'],
  ['10-TV-43-Inch.png', 'TV 43 Inch'],
  ['11-Smartphone.png', 'Smartphone'],
  ['12-iPad-Gen-11.png', 'iPad Gen 11'],
].map(([file, name]) => ({
  name,
  imageUrl: `/images/prizes/lucky-draw/${file}`,
  listImageUrl: `/images/prizes/daftar-hadiah/${file}`,
}));
