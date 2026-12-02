import fs from 'node:fs';

const main = fs.readFileSync('src/main.jsx', 'utf8');
const dock = fs.readFileSync('src/demo-nav.css', 'utf8');
const config = fs.readFileSync('netlify.toml', 'utf8');

const checks = [
  ['Google/Firebase sign-in is not imported', !/firebase\/auth|onAuthStateChanged|signInWithPopup|getIdToken|googleProvider/.test(main)],
  ['No API request helper is called by the demo app', !/apiRequest\s*\(|\bfetch\s*\(/.test(main)],
  ['No live Ads+ endpoint or domain is referenced', !/https?:\/\/(?:api\.adsplusprof\.me|user\.adsplusprof\.me|get\.adsplusprof\.me)/i.test(main)],
  ['Local sample-data account is present', main.includes('DEMO_USER') && main.includes('makeDemoDashboard()')],
  ['Payouts are disabled in sample dashboard', /services:\s*\{\s*payout_enabled:\s*false\s*\}/.test(main)],
  ['Floating mobile dock stylesheet is imported', main.includes("./demo-nav.css")],
  ['Dock styles include animated gradient indicator', dock.includes('.mobile-tabbar-indicator') && dock.includes('linear-gradient')],
  ['Netlify publishes the Vite dist directory', /publish\s*=\s*"dist"/.test(config)]
];

let failed = 0;
for (const [label, pass] of checks) {
  console.log((pass ? 'PASS ' : 'FAIL ') + label);
  if (!pass) failed++;
}
if (failed) process.exit(1);
