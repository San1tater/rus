/* 平面功能圖標：以 24×24 的粗輪廓設計，輸出 256px PNG；不使用紋理或文字。 */
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '../../_wt_eval/viewer/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..');
const INK = '#d8c7a5', ACCENT = '#e8a33d', DARK = '#332e25';
function svg(body, background) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24">${background ? `<rect width="24" height="24" fill="${background}"/>` : ''}<g fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
}
const icons = {
  'nav-explore': '<path d="M3 5.5 8.5 3l7 3 5.5-2.5v15L15.5 21l-7-3L3 20.5z"/><path d="M8.5 3v15M15.5 6v15"/><path d="m6 14 3-3 3 2 4-4" stroke="#e8a33d"/>',
  'nav-combat': '<path d="m4 3 6 6-2 2-5-7zM20 3l-6 6 2 2 5-7z"/><path d="m8 12 8 8M16 12l-8 8M5 17l2 2M19 17l-2 2"/>',
  'nav-garden': '<path d="M12 21v-9"/><path d="M12 13C6 13 4 9 4 5c5 0 8 2 8 8z" fill="#8fa66b"/><path d="M12 15c0-6 3-9 8-9 0 5-2 9-8 9z" fill="#a9bd7c"/><path d="M7 21h10"/>',
  'nav-base': '<path d="M4 21V8l8-5 8 5v13z"/><path d="M9 21v-7h6v7M8 9h2M14 9h2"/>',
  'hp': '<path d="M12 21S3 16 3 9.5C3 4 9 2.5 12 7c3-4.5 9-3 9 2.5C21 16 12 21 12 21z" fill="#c9655a" stroke="#e8b5a8"/>',
  'armor-stat': '<path d="M12 3 20 6v6c0 5-4 8-8 10-4-2-8-5-8-10V6z" fill="#7d8c85"/><path d="m8 12 3 3 5-6" stroke="#f0e5cb"/>',
  'weight': '<path d="M8 8a4 4 0 1 1 8 0M5 21h14l-2-13H7z" fill="#8f806c"/><path d="M9 13h6"/>',
  'radio': '<path d="m7 5 9-3M4 7h16v13H4z"/><path d="M8 11h8M8 15h5"/><circle cx="17" cy="16" r="2" fill="#e8a33d"/>',
  'stats': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke-width="2.8"/>',
  'room': '<path d="M4 21V3h13v18M4 21h17"/><circle cx="13" cy="13" r="1" fill="#e8a33d"/><path d="M17 3v18"/>',
  'servant': '<circle cx="12" cy="7" r="4" fill="#b8a88e"/><path d="M4 21v-3c0-5 3-7 8-7s8 2 8 7v3z" fill="#b8a88e"/>',
  'log': '<path d="M6 3h12v18H6c-3 0-3-4 0-4h12"/><path d="M6 17V3M9 7h6M9 11h6"/>',
  'category-misc': '<path d="m3 7 9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  'category-weapon': '<path d="m3 15 10-8 6 1-2 4-5 1-2 5H7l1-4-5 3z" fill="#b8a88e"/><path d="m12 13 3 6M16 9l3-2"/>',
  'category-armor': '<path d="M12 3 20 6v6c0 5-4 8-8 10-4-2-8-5-8-10V6z" fill="#7d8c85"/>',
  'category-ammo': '<path d="M6 4c-3 3-3 5-3 7v9h4v-9c0-2 0-4-1-7zM12 2c-3 3-3 5-3 7v11h4V9c0-2 0-4-1-7zM18 5c-3 3-3 5-3 7v8h4v-8c0-2 0-4-1-7z" fill="#d8b36a"/>',
  'category-consume': '<path d="M8 4h8v4h4v12H4V8h4z" fill="#c8b89a"/><path d="M12 10v6M9 13h6" stroke="#7f3f38" stroke-width="2.6"/>',
  'category-crop': '<path d="M12 22V8"/><path d="M12 9C7 9 5 6 5 3c4 0 7 2 7 6zM12 14c5 0 7-3 7-6-4 0-7 2-7 6zM12 18c-5 0-7-3-7-6 4 0 7 2 7 6z" fill="#a9bd7c"/>',
  'category-material': '<path d="m3 8 7-3 7 3-7 3z" fill="#b8a88e"/><path d="m3 12 7 3 7-3M3 16l7 3 7-3"/><path d="M18 5h3v13h-3"/>',
  'gamepad': '<path d="M7 6h10c3 0 5 9 3 12-1 2-3 1-5-2H9c-2 3-4 4-5 2C2 15 4 6 7 6z"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="16" cy="11" r="1" fill="#e8a33d"/><circle cx="18" cy="14" r="1" fill="#e8a33d"/>',
  'global-exp': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
  'research': '<path d="M9 3h6M10 3v6l-6 9c-1 2 0 3 2 3h12c2 0 3-1 2-3l-6-9V3"/><path d="M7 15h10" stroke="#e8a33d"/><path d="m9 11 6 0"/>',
  'lock': '<rect x="4" y="10" width="16" height="11" rx="2" fill="#b8a88e"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.5" fill="#332e25"/>',
  'workbench': '<path d="M3 9h18v4H3zM5 13v8M19 13v8M7 17h10"/><path d="m8 6 3-3 5 5-3 2z" fill="#b8a88e"/>',
  'skull': '<path d="M5 11a7 7 0 0 1 14 0c0 3-2 4-2 6v3H7v-3c0-2-2-3-2-6z" fill="#c8b89a"/><circle cx="9" cy="11" r="2" fill="#332e25"/><circle cx="15" cy="11" r="2" fill="#332e25"/><path d="M10 17v3M14 17v3" stroke="#332e25"/>',
  'trophy': '<path d="M7 3h10v5c0 5-3 7-5 7s-5-2-5-7z" fill="#d8b36a"/><path d="M7 5H3v3c0 3 3 4 5 4M17 5h4v3c0 3-3 4-5 4M12 15v4M8 21h8"/>',
  'trash': '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
  'merge': '<path d="M4 5h5c4 0 3 5 6 5h5M20 10l-3-3M20 10l-3 3M4 19h5c4 0 3-5 6-5h5"/>',
  'talent-gunner-mastery': '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2" fill="#e8a33d"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  'talent-commander-sense': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="4" fill="#e8a33d"/>',
  'talent-driver-instinct': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M3 10h6M15 10h6M12 15v6"/>',
  'talent-strongman': '<path d="M7 5h4v7l4-2 4 3-4 7H8L3 12l3-2z" fill="#b8a88e"/><path d="M11 12V6M7 12v5"/>',
  'talent-ammo-handler': '<path d="M5 8h14v13H5z" fill="#b8a88e"/><path d="M8 8V4h8v4M9 12v6M12 12v6M15 12v6" stroke="#332e25"/>',
  'fertilized': '<path d="M3 20h18M5 20c0-4 3-6 7-6s7 2 7 6" fill="#8f806c"/><path d="M12 14V8"/><path d="M12 10C8 10 7 7 7 5c4 0 5 2 5 5zM12 11c0-4 2-6 5-6 0 3-1 6-5 6z" fill="#a9bd7c"/>',
  'cleaning': '<path d="m5 3 11 10M4 4l3-2 4 4-2 2z" fill="#b8a88e"/><path d="m16 12 4 8M12 20h9M15 15l5-2"/>',
  'working': '<path d="m4 4 10 10M3 3l4-1 3 4-3 3z" fill="#b8a88e"/><path d="m12 12 8 8M14 18l4 4"/>',
  'resting': '<path d="M20 15c-8 5-17-2-13-10 1-2 3-3 5-3-3 9 4 15 11 11z" fill="#d8c7a5"/>',
  'surrender': '<path d="M5 22V3M5 4h13l-3 5 3 5H5" fill="#c8b89a"/>',
  'station-assigned': '<path d="M5 3h14v13H5zM8 21l2-5M16 21l-2-5M5 16h14" fill="#b8a88e"/><path d="M8 6h8v5H8z" fill="#332e25"/><circle cx="8" cy="15" r="1" fill="#e8a33d"/><circle cx="16" cy="15" r="1" fill="#e8a33d"/>'
};
function production(output) {
  return `<rect width="24" height="24" fill="#252a22"/><path d="M3 3h9l-1 5H4z" fill="#8f806c"/><path d="M4 8h9v8H4z" fill="#b8a88e"/><path d="M7 8v7M10 9v4" stroke="#332e25" stroke-width="1.6"/><path d="M3 16h18v4H3z" fill="#8f806c"/><circle cx="6" cy="18" r="1" fill="#252a22"/><circle cx="17" cy="18" r="1" fill="#252a22"/><path d="M12 11h8v5" stroke="#e8a33d" stroke-width="1.6"/>${output}`;
}
const lineOutputs = {
  food: '<path d="M16 10h4v6h-4z" fill="#d8c7a5"/><path d="M16 10h4" stroke="#e8a33d"/>',
  seed: '<path d="M16 10h4l1 6h-6z" fill="#d8c7a5"/><path d="M18 15v-3M18 13l-1-1M18 13l1-1" stroke="#7f965d" stroke-width="1.2"/>',
  throw: '<path d="M17 12h3v4h-3z" fill="#d8c7a5"/><circle cx="18.5" cy="11" r="1.4" stroke="#e8a33d" stroke-width="1.2"/>',
  ammo: '<path d="M16 11h2v5h-2zM19 11h2v5h-2z" fill="#e8b86a"/>'
};
for (const key of Object.keys(lineOutputs)) icons['../merchant/lines/' + key] = production(lineOutputs[key]);

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
  const written = [];
  try {
    for (const [key, body] of Object.entries(icons)) {
      const rel = key.startsWith('../') ? 'icons/' + key.slice(3) + '.png' : (key === 'fertilized' || key === 'cleaning' || key === 'working' || key === 'resting' || key === 'surrender' || key === 'station-assigned' ? 'icons/garden/ui/' + key + '.png' : 'icons/ui/' + key + '.png');
      const output = ROOT + '/' + rel;
      fs.mkdirSync(path.dirname(output), { recursive: true });
      const backup = ROOT + '/../_tools/textured_icon_backup_94c8/' + rel;
      if (fs.existsSync(output) && !fs.existsSync(backup)) { fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.copyFileSync(output, backup); }
      const content = svg(body);
      await page.setContent(`<body style="margin:0;background:transparent">${content}</body>`, { waitUntil: 'load' });
      await page.locator('svg').screenshot({ path: output, omitBackground: true });
      written.push(rel);
    }
    await page.setContent(`<body style="margin:0;background:#151210;display:grid;grid-template-columns:repeat(8,64px);gap:4px">${written.map(rel => `<div style="display:flex;align-items:center;justify-content:center;width:64px;height:64px;background:${rel.includes('merchant/lines') ? '#252a22' : '#1a1510'}"><img src="${'data:image/png;base64,' + fs.readFileSync(ROOT + '/' + rel).toString('base64')}" style="width:48px;height:48px;object-fit:contain"></div>`).join('')}</body>`, { waitUntil: 'load' });
    await page.screenshot({ path: ROOT + '/../_tools/flat-ui-contact-sheet.png', fullPage: true });
  } finally { await browser.close(); }
  console.log(JSON.stringify({ status: 'PASS', count: written.length, files: written }));
})().catch(e => { console.error(e.stack || e); process.exitCode = 1; });
