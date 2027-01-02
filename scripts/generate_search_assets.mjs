import fs from 'node:fs';
// Daily publishing checkpoint: regenerate permanent pages only after the physical-product gate can be satisfied.
import { createHash } from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://blappos.com';
// Keep generated story pages synchronized after Printify adds purchase URLs.
// Dated editions are discovered from the repository, so new days require no manual list edits.

function loadStories(file, variable) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: file });
  return context.window[variable] || [];
}

function loadStoryFiles(files, variable) {
  const context = { window: {} };
  vm.createContext(context);
  for (const file of files) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    vm.runInContext(source, context, { filename: file });
  }
  return context.window[variable] || [];
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeXml(value = '') {
  return escapeHtml(value);
}

function absoluteImage(story) {
  const aliases = {
    'jan-caracas': 'caracas',
    'jan-minnesota': 'minneapolis',
    'feb-shutdown': 'washington',
    'may-longview': 'longview',
    'sep-typhoon': 'coastal-china',
    'sep-nepal': 'nepal'
  };
  return `${origin}/${story.image || `assets/cards/${aliases[story.id] || story.id}.webp`}`;
}

function isoDate(story) {
  if (story.isoDate) return story.isoDate;
  const parsed = new Date(`${story.date}, 2026 12:00:00 UTC`);
  return Number.isNaN(parsed.valueOf()) ? '2026-01-01' : parsed.toISOString().slice(0, 10);
}

function verificationLink(story) {
  const anchors = {
    'dec15-new-shrew': 'dec15-new-shrew',
    'dec15-pushup-98': 'dec15-pushup-98',
    'dec15-reindeer-guinness': 'dec15-reindeer-guinness',
    'dec14-mealworm-eskin': 'dec14-mealworm-eskin',
    'dec14-bat-rave': 'dec14-bat-rave',
    'dec14-car-touch': 'dec14-car-touch',
    'dec13-hot-lips': 'dec13-hot-lips',
    'dec13-tiger': 'dec13-tiger',
    'dec13-ai-dating': 'dec13-ai-dating',
    'dec12-pudding': 'dec12-pudding',
    'dec12-christmas-weed': 'dec12-christmas-weed',
    'dec12-balloon-house': 'dec12-balloon-house',
    'nov28-indoor-species': 'nov28-indoor-species',
    'nov28-parade-do-over': 'nov28-parade-do-over',
    'nov28-cash-pinata': 'nov28-cash-pinata',
    'nov27-narwhal-tusk': 'nov27-narwhal-tusk',
    'nov27-pvc-oil': 'nov27-pvc-oil',
    'nov27-wooden-dj': 'nov27-wooden-dj',
    'nov26-artifact-dumpster': 'nov26-artifact-dumpster',
    'nov26-westlothiana-xray': 'nov26-westlothiana-xray',
    'nov26-giant-steers': 'nov26-giant-steers',
    'nov25-mario-cib': 'nov25-mario-cib',
    'nov25-donkey-tail': 'nov25-donkey-tail',
    'nov25-positron-tenant': 'nov25-positron-tenant',
    'nov24-drone-shampoo': 'nov24-drone-shampoo',
    'nov24-gravity-message': 'nov24-gravity-message',
    'nov24-purple-highway': 'nov24-purple-highway',
    'nov23-quincy-drive-thru': 'nov23-quincy-drive-thru',
    'nov23-virus-shell-game': 'nov23-virus-shell-game',
    'nov23-challenger-deep': 'nov23-challenger-deep',
    'nov22-bigfoot-files': 'nov22-bigfoot-files',
    'nov22-jonathan-genome': 'nov22-jonathan-genome',
    'nov22-cabin-cat': 'nov22-cabin-cat',
    'nov21-westminster-sarcophagus': 'nov21-westminster-sarcophagus',
    'nov21-quantum-clock': 'nov21-quantum-clock',
    'nov21-sea-lion-patio': 'nov21-sea-lion-patio',
    'nov20-fire-zipline': 'nov20-fire-zipline',
    'nov20-moon-bricks': 'nov20-moon-bricks',
    'nov20-bacon-intruder': 'nov20-bacon-intruder',
    'nov19-liberty-43-seconds': 'nov19-liberty-43-seconds',
    'nov19-sea-pig-symbiont': 'nov19-sea-pig-symbiont',
    'nov19-manhole-dog': 'nov19-manhole-dog',
    'nov18-voyager-light-day': 'nov18-voyager-light-day',
    'nov18-peanut-baggage': 'nov18-peanut-baggage',
    'nov18-dog-coyote-pack': 'nov18-dog-coyote-pack',
    'nov17-owl-frog-bones': 'nov17-owl-frog-bones',
    'nov17-ai-python-search': 'nov17-ai-python-search',
    'nov17-counter-chickens': 'nov17-counter-chickens',
    'nov16-red-crab-commute': 'nov16-red-crab-commute',
    'nov16-falmouth-safe-heat': 'nov16-falmouth-safe-heat',
    'nov16-stiff-socks': 'nov16-stiff-socks',
    'nov15-mcnugget-monkey': 'nov15-mcnugget-monkey',
    'nov15-mylar-moon': 'nov15-mylar-moon',
    'nov15-metal-potatoes': 'nov15-metal-potatoes',
    'nov14-aquidneck-iguanas': 'nov14-aquidneck-iguanas',
    'nov14-dark-magic-mushroom': 'nov14-dark-magic-mushroom',
    'nov14-ed138': 'nov14-ed138',
    'nov13-inflated-alligator': 'nov13-inflated-alligator',
    'nov13-abydos-retainers': 'nov13-abydos-retainers',
    'nov13-sheep-roper': 'nov13-sheep-roper',
    'nov9-giant-ficrons': 'nov9-giant-ficrons',
    'nov9-cat-face-filter': 'nov9-cat-face-filter',
    'nov9-move-the-bean': 'nov9-move-the-bean',
    'nov6-swift-farewell': 'nov6-swift-farewell',
    'nov6-blueberry-larva': 'nov6-blueberry-larva',
    'nov6-oxoboranes': 'nov6-oxoboranes',
    'nov5-pineapple-labor': 'nov5-pineapple-labor',
    'nov5-two-tool-beak': 'nov5-two-tool-beak',
    'nov5-tomb-drug-test': 'nov5-tomb-drug-test',
    'oct27-knuckle-handstand': 'oct27-knuckle-handstand',
    'oct27-spider-sleep': 'oct27-spider-sleep',
    'oct27-earwax-barrier': 'oct27-earwax-barrier',
    'oct26-evidence-detour': 'oct26-evidence-detour',
    'oct26-prosthetic-sense': 'oct26-prosthetic-sense',
    'oct26-water-motorcycle': 'oct26-water-motorcycle',
    'oct25-duck-ballot': 'oct25-duck-ballot',
    'oct25-tiny-people-mushroom': 'oct25-tiny-people-mushroom',
    'oct25-madrid-sheep-detour': 'oct25-madrid-sheep-detour',
    'oct24-las-vegas-no-tip': 'oct24-las-vegas-no-tip',
    'oct24-rolling-snakes': 'oct24-rolling-snakes',
    'oct24-ai-breakfast-soda': 'oct24-ai-breakfast-soda',
    'oct23-miami-piano': 'oct23-miami-piano',
    'oct23-lionfish-tasting': 'oct23-lionfish-tasting',
    'oct23-kangaroo-rumors': 'oct23-kangaroo-rumors',
    'oct22-earhart-driftwood': 'oct22-earhart-driftwood',
    'oct22-busan-shark-return': 'oct22-busan-shark-return',
    'oct22-chameleon-tree-rescue': 'oct22-chameleon-tree-rescue',
    'oct21-space-object': 'oct21-space-object',
    'oct21-696-car-train': 'oct21-696-car-train',
    'oct21-crocs-warm-climates': 'oct21-crocs-warm-climates',
    'oct20-plant-help-desk': 'oct20-plant-help-desk',
    'oct20-cowboy-hat-bar': 'oct20-cowboy-hat-bar',
    'oct20-ohare-green-bird': 'oct20-ohare-green-bird',
    'oct19-yak-x': 'oct19-yak-x',
    'oct19-cube-robot': 'oct19-cube-robot',
    'oct19-unqualified-candidate': 'oct19-unqualified-candidate',
    'oct18-kikai-regional-settings': 'oct18-kikai-regional-settings',
    'oct18-sea-vomit-inspector': 'oct18-sea-vomit-inspector',
    'oct18-shock-absorber-kitten': 'oct18-shock-absorber-kitten',
    'oct17-tropical-guest-list': 'oct17-tropical-guest-list',
    'oct17-witch-hats-wharf': 'oct17-witch-hats-wharf',
    'oct17-nightjar-mileage': 'oct17-nightjar-mileage',
    'oct16-green-white-dwarf': 'oct16-green-white-dwarf',
    'oct16-roadster-kickflip': 'oct16-roadster-kickflip',
    'oct16-scrapple-sculpture': 'oct16-scrapple-sculpture',
    'oct15-shanidar-care-and-spear': 'oct15-shanidar-care-and-spear',
    'oct15-99-year-old-wing-walker': 'oct15-99-year-old-wing-walker',
    'oct15-library-bear-honey': 'oct15-library-bear-honey',
    'oct14-estate-sale-grenades': 'oct14-estate-sale-grenades',
    'oct14-jurassic-flightless-bird': 'oct14-jurassic-flightless-bird',
    'oct14-roadside-animal-carpool': 'oct14-roadside-animal-carpool',
    'oct13-cat-burglar-dog-bowl': 'oct13-cat-burglar-dog-bowl',
    'oct13-000-4917-winners': 'oct13-000-4917-winners',
    'oct13-perseverance-distance-record': 'oct13-perseverance-distance-record',
    'oct12-zeekr-25cm-drift': 'oct12-zeekr-25cm-drift',
    'oct12-1474-pound-fries': 'oct12-1474-pound-fries',
    'oct12-michigan-7505-km2-flash': 'oct12-michigan-7505-km2-flash',
    'oct11-double-blow-sky-show': 'oct11-double-blow-sky-show',
    'oct11-wetland-tooth': 'oct11-wetland-tooth',
    'oct11-stroller-velocity': 'oct11-stroller-velocity',
    'oct10-not-plague': 'oct10-not-plague',
    'oct10-royal-support-staff': 'oct10-royal-support-staff',
    'oct10-forty-layers': 'oct10-forty-layers',
    'oct9-renoir-recovery': 'oct9-renoir-recovery',
    'oct9-opossum-hook': 'oct9-opossum-hook',
    'oct9-paw-and-order': 'oct9-paw-and-order',
    'oct9-bike-target': 'oct9-bike-target',
    'oct2-beast-mode': 'beast-mode',
    'oct2-grok-finds-jesus': 'grok-finds-jesus',
    'oct2-ark-deja-vu': 'ark-deja-vu',
    'oct2-die-another-day': 'die-another-day',
    'oct1-swiss-glaciers': 'swiss-glaciers',
    'oct1-guinea-pig': 'guinea-pig',
    'oct1-two-headed-turtle': 'two-headed-turtle',
    'oct1-ambulance-photo': 'ambulance-photo',
    'sep30-iraq-withdrawal': 'iraq-withdrawal',
    'sep30-street-shark': 'street-shark',
    'sep30-bat-origins': 'bat-origins',
    'sep30-fire-handstand': 'fire-handstand',
    'sep29-spr-loan': 'spr-loan',
    'sep29-dog-pool': 'dog-pool',
    'sep29-skydiver-rescue': 'skydiver-rescue',
    'sep29-jet-ski-stunt': 'jet-ski-stunt',
    'sep28-starship-orbit': 'starship-orbit',
    'sep28-tortoise-escape': 'tortoise-escape',
    'sep28-hula-team': 'hula-team',
    'sep27-strait-talk': 'strait-talk',
    'sep27-snake-golf': 'snake-golf',
    'sep27-rainy-repair': 'rainy-repair',
    'sep26-clean-air': 'clean-air',
    'sep26-lagos-cinema': 'lagos-cinema',
    'sep26-scroll-xray': 'scroll-xray',
    'sep26-road-bin': 'road-bin',
    'sep25-hurricane-polo': 'hurricane-polo',
    'sep25-lottery-repeat': 'lottery-repeat',
    'sep25-firefighter-record': 'firefighter-record',
    'sep24-us-china-summit': 'us-china-summit',
    'sep24-fat-bear-week': 'fat-bear-week',
    'sep24-gamer-grandma': 'gamer-grandma',
    'sep22-fire-amoeba': 'fire-amoeba',
    'sep22-giant-baked-beans': 'giant-baked-beans',
    'sep22-storm-drain-dogs': 'storm-drain-dogs',
    'sep22-inconvenience-store': 'inconvenience-store',
    'sep21-ai-language-data': 'ai-language-data',
    'sep21-cow-airlift': 'cow-airlift',
    'sep21-singing-lemurs': 'singing-lemurs',
    'sep21-tide-photo': 'tide-photo',
    'sep20-turf-heat': 'turf-heat',
    'sep20-koala-bedroom': 'koala-bedroom',
    'sep20-time-trial-record': 'time-trial-record',
    'sep19-white-house-press': 'white-house-press',
    'sep19-ai-actress-glitch': 'ai-actress-glitch',
    'sep19-whitsundays-rescue': 'whitsundays-rescue',
    'sep18-estate-painting': 'estate-painting',
    'sep18-air-traffic-glitch': 'nats-glitch',
    'sep18-river-whale': 'river-whale'
  };
  return anchors[story.id]
    ? `<a href="../../verification/#${anchors[story.id]}">Check this story’s source ledger</a>`
    : '<a href="../../verification/">Check the latest source ledger</a>';
}

function shareMarkup(story, canonical) {
  const title = `${story.title} — Blappos`;
  const encodedUrl = encodeURIComponent(canonical);
  const encodedTitle = encodeURIComponent(title);
  const message = encodeURIComponent(`${title}\n${canonical}`);
  return `<section class="story-share" aria-label="Share this story">
          <span>SPREAD THE BAD NEWS</span><h2>Share this disaster</h2>
          <p>Send the permanent story link—with this story’s illustration—to somebody who needs to see it.</p>
          <div class="story-share-links">
            <button class="share-primary" type="button" data-share-native>SHARE ↗</button>
            <a href="sms:?&body=${message}">TEXT</a>
            <a href="https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}" target="_blank" rel="noopener">FACEBOOK</a>
            <a href="https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}" target="_blank" rel="noopener">X</a>
            <a href="https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}" target="_blank" rel="noopener">REDDIT</a>
            <a href="mailto:?subject=${encodedTitle}&body=${message}">EMAIL</a>
            <button type="button" data-copy-link>COPY LINK</button>
          </div><span class="share-status" aria-live="polite"></span>
        </section>`;
}

function magnetMarkup(story) {
  if (!story.magnetUrl) return '';
  return `<section class="story-magnet" aria-label="Buy this Blappos magnet">
          <span>NOW A PHYSICAL OBJECT</span><h2>Put this disaster on your refrigerator.</h2>
          <p>A 3-inch square Blappos magnet, printed to order and shipped by Printify.</p>
          <a href="${escapeHtml(story.magnetUrl)}" target="_blank" rel="noopener">BUY THIS MAGNET — ${escapeHtml(story.magnetPrice || '$9.99')} ↗</a>
          <small>Shipping calculated by Printify.</small>
        </section>`;
}

function verifiedAmazonImage(rawUrl) {
  const replacements = {
    'https://m.media-amazon.com/images/P/B00O0UIPTY.01.LZZZZZZZ.jpg': 'https://m.media-amazon.com/images/I/61VTzalMPwL._AC_SL1500_.jpg'
  };
  return replacements[rawUrl] || rawUrl;
}

function amazonMarkup(story) {
  const links = (story.amazonLinks || []).filter(item => item.title && item.image && item.url).slice(0, 3);
  if (!links.length) return '';
  return `<section class="story-amazon" aria-label="Relevant Amazon finds">
          <h2>${links.length === 3 ? 'Three ridiculously relevant Amazon finds' : 'Ridiculously relevant Amazon finds'}</h2>
          <div class="story-amazon-links">${links.map((item, index) => `<a class="story-amazon-link" href="${escapeHtml(item.url)}" target="_blank" rel="sponsored nofollow noopener"><span class="story-amazon-image"><img src="${escapeHtml(verifiedAmazonImage(item.image))}" alt="${escapeHtml(item.alt || item.title)}" width="320" height="320" loading="lazy" referrerpolicy="no-referrer"></span><span class="story-amazon-copy"><small>AMAZON FIND 0${index + 1}</small><strong>${escapeHtml(item.title)}</strong><em>${escapeHtml(item.quip)}</em><b>SEE THE EXACT ITEM →</b></span></a>`).join('')}</div>
          <p class="story-amazon-disclosure">As an Amazon Associate, Blappos may earn from qualifying purchases. Product availability and pricing can change.</p>
        </section>`;
}

// Keep permanent pages on the same hard purchase gate as the homepage: an
// ungated staging object must never become an indexable story URL.
const dailyStoryFiles = fs.readdirSync(root)
  .filter(file => /^daily-data(?:-(?:dec\d{1,2}|\d{4}-\d{2}-\d{2}))?\.js$/.test(file))
  .sort((a, b) => {
    if (a === 'daily-data.js') return -1;
    if (b === 'daily-data.js') return 1;
    const dateKey = file => file.replace(/^daily-data-/, '').replace(/\.js$/, '').replace(/^dec(\d+)$/, (_, day) => '2026-12-' + day.padStart(2, '0'));
    return dateKey(a).localeCompare(dateKey(b));
  });

const stories = [...loadStories('archive-data.js', 'archiveStories'), ...loadStoryFiles(dailyStoryFiles, 'dailyStories')]
  .filter((story, index, list) => story.id && story.magnetUrl && story.magnetPrice && list.findIndex(item => item.id === story.id) === index);
const chronological = [...stories].sort((a, b) => isoDate(b).localeCompare(isoDate(a)));
const byMonth = story => isoDate(story).slice(0, 7);
const topicLinks = {
  'dec15-new-shrew': ['dec11-snake-jar', 'dec11-arm-hair', 'dec14-bat-rave'],
  'dec15-pushup-98': ['dec11-arm-hair', 'dec14-car-touch', 'dec12-balloon-house'],
  'dec15-reindeer-guinness': ['dec14-bat-rave', 'dec13-tiger', 'dec12-christmas-weed'],
  'dec14-mealworm-eskin': ['nov30-living-neurons', 'oct28-robot-dog-walkers', 'oct20-plant-help-desk'],
  'dec14-bat-rave': ['dec15-new-shrew', 'dec15-reindeer-guinness', 'sep30-bat-origins', 'sep14-bat-train', 'oct27-spider-sleep'],
  'dec14-car-touch': ['dec15-pushup-98', 'sep10-narrowest-car', 'oct21-696-car-train', 'sep10-bagel-driver'],
  'nov30-living-neurons': ['dec14-mealworm-eskin'],
  'sep30-bat-origins': ['dec14-bat-rave'],
  'sep10-narrowest-car': ['dec14-car-touch'],
  'dec13-hot-lips': ['nov14-dark-magic-mushroom', 'nov12-mushroom-boat', 'oct25-tiny-people-mushroom'],
  'dec13-tiger': ['dec15-reindeer-guinness', 'sep16-tiger-hoax', 'sep24-fat-bear-week', 'nov13-inflated-alligator'],
  'dec13-ai-dating': ['nov17-ai-python-search', 'nov10-ai-lion-escape', 'oct24-ai-breakfast-soda'],
  'sep16-tiger-hoax': ['dec13-tiger', 'sep24-fat-bear-week', 'nov13-inflated-alligator'],
  'nov28-indoor-species': ['oct27-spider-sleep', 'nov19-sea-pig-symbiont', 'nov13-inflated-alligator'],
  'nov28-parade-do-over': ['nov19-liberty-43-seconds', 'sep28-hula-team', 'oct16-scrapple-sculpture'],
  'nov28-cash-pinata': ['oct26-evidence-detour', 'nov24-drone-shampoo', 'nov10-ai-lion-escape'],
  'nov27-narwhal-tusk': ['nov26-westlothiana-xray', 'oct27-earwax-barrier', 'nov19-sea-pig-symbiont'],
  'nov27-pvc-oil': ['nov15-mylar-moon', 'nov24-purple-highway', 'sep20-turf-heat'],
  'nov27-wooden-dj': ['oct19-cube-robot', 'nov5-two-tool-beak', 'oct26-prosthetic-sense'],
  'nov26-artifact-dumpster': ['nov11-sixpence', 'nov21-westminster-sarcophagus', 'oct8-sewer-ring'],
  'nov26-westlothiana-xray': ['nov27-narwhal-tusk', 'sep30-bat-origins', 'nov17-owl-frog-bones'],
  'nov26-giant-steers': ['sep21-cow-airlift', 'sep11-tallest-horse', 'nov25-donkey-tail'],
  'nov25-mario-cib': ['nov11-sixpence', 'oct8-sewer-ring', 'nov1-monster-placement'],
  'nov25-donkey-tail': ['nov13-sheep-roper', 'nov11-horses-bus', 'oct25-madrid-sheep-detour'],
  'nov25-positron-tenant': ['nov21-quantum-clock', 'nov24-gravity-message', 'nov18-voyager-light-day'],
  'nov11-sixpence': ['nov26-artifact-dumpster', 'nov25-mario-cib', 'nov21-westminster-sarcophagus'],
  'nov24-drone-shampoo': ['nov28-cash-pinata', 'nov4-flight-path', 'sep18-air-traffic-glitch'],
  'nov24-gravity-message': ['nov18-voyager-light-day', 'nov21-quantum-clock', 'nov14-ed138'],
  'nov24-purple-highway': ['nov27-pvc-oil', 'sep20-turf-heat', 'sep26-clean-air'],
  'nov4-flight-path': ['nov24-drone-shampoo', 'nov18-peanut-baggage', 'sep18-air-traffic-glitch'],
  'sep20-turf-heat': ['nov24-purple-highway', 'sep26-clean-air', 'oct4-sewer-gold'],
  'nov23-quincy-drive-thru': ['nov5-tomb-drug-test', 'oct20-plant-help-desk', 'oct1-ambulance-photo'],
  'nov23-virus-shell-game': ['nov19-sea-pig-symbiont', 'nov22-jonathan-genome', 'jun-bacteria'],
  'nov23-challenger-deep': ['nov15-metal-potatoes', 'oct23-lionfish-tasting', 'oct8-water-mammal'],
  'nov22-bigfoot-files': ['nov17-ai-python-search', 'nov10-ai-lion-escape', 'oct26-evidence-detour'],
  'nov22-jonathan-genome': ['nov19-sea-pig-symbiont', 'nov15-metal-potatoes', 'oct27-earwax-barrier'],
  'nov22-cabin-cat': ['nov4-flight-path', 'sep18-air-traffic-glitch', 'nov18-peanut-baggage'],
  'nov21-westminster-sarcophagus': ['nov26-artifact-dumpster', 'nov11-sixpence', 'nov17-owl-frog-bones'],
  'nov21-quantum-clock': ['nov25-positron-tenant', 'nov18-voyager-light-day', 'nov14-ed138'],
  'nov21-sea-lion-patio': ['oct23-lionfish-tasting', 'nov16-red-crab-commute', 'oct8-water-mammal'],
  'nov19-liberty-43-seconds': ['nov28-parade-do-over', 'sep30-fire-handstand', 'sep28-hula-team'],
  'nov19-sea-pig-symbiont': ['nov28-indoor-species', 'nov23-virus-shell-game', 'nov22-jonathan-genome'],
  'nov19-manhole-dog': ['sep22-storm-drain-dogs', 'nov13-sheep-roper', 'nov15-mcnugget-monkey'],
  'sep30-fire-handstand': ['nov19-liberty-43-seconds', 'sep28-hula-team', 'oct27-knuckle-handstand'],
  'sep22-storm-drain-dogs': ['nov19-manhole-dog', 'nov13-sheep-roper', 'sep9-recliner-dog'],
  'nov18-voyager-light-day': ['nov24-gravity-message', 'nov21-quantum-clock', 'nov15-mylar-moon'],
  'nov18-peanut-baggage': ['nov22-cabin-cat', 'nov4-flight-path', 'sep18-air-traffic-glitch'],
  'nov18-dog-coyote-pack': ['oct13-cat-burglar-dog-bowl', 'nov5-two-tool-beak', 'nov16-red-crab-commute'],
  'nov17-owl-frog-bones': ['nov26-westlothiana-xray', 'nov21-westminster-sarcophagus', 'nov13-abydos-retainers'],
  'nov17-ai-python-search': ['nov22-bigfoot-files', 'nov10-ai-lion-escape', 'oct24-ai-breakfast-soda'],
  'nov17-counter-chickens': ['oct13-cat-burglar-dog-bowl', 'nov11-horses-bus', 'oct25-madrid-sheep-detour'],
  'nov10-ai-lion-escape': ['dec13-ai-dating', 'nov17-ai-python-search', 'oct24-ai-breakfast-soda'],
  'nov16-red-crab-commute': ['nov21-sea-lion-patio', 'oct23-lionfish-tasting', 'nov15-metal-potatoes'],
  'nov16-falmouth-safe-heat': ['nov11-sixpence', 'oct8-sewer-ring', 'nov1-monster-placement'],
  'nov16-stiff-socks': ['oct27-knuckle-handstand', 'oct11-stroller-velocity', 'nov15-mylar-moon'],
  'nov15-mcnugget-monkey': ['oct22-chameleon-tree-rescue', 'oct20-ohare-green-bird', 'nov13-sheep-roper'],
  'nov15-mylar-moon': ['nov18-voyager-light-day', 'oct21-space-object', 'nov14-ed138'],
  'nov15-metal-potatoes': ['nov23-challenger-deep', 'nov19-sea-pig-symbiont', 'nov17-owl-frog-bones'],
  'nov14-aquidneck-iguanas': ['nov13-inflated-alligator', 'oct22-chameleon-tree-rescue'],
  'nov14-dark-magic-mushroom': ['dec13-hot-lips', 'nov12-mushroom-boat', 'nov5-tomb-drug-test'],
  'nov14-ed138': ['oct21-space-object', 'nov6-swift-farewell'],
  'nov13-inflated-alligator': ['oct21-crocs-warm-climates', 'oct8-water-mammal'],
  'nov13-abydos-retainers': ['nov17-owl-frog-bones', 'nov5-tomb-drug-test', 'nov3-bronze-age-urolith'],
  'nov13-sheep-roper': ['nov25-donkey-tail', 'nov26-giant-steers', 'sep21-cow-airlift'],
  'nov6-swift-farewell': ['oct13-perseverance-distance-record', 'sep28-starship-orbit', 'nov3-betelgeuse-plus-one'],
  'nov6-blueberry-larva': ['nov1-knee-oil-beetle', 'oct27-earwax-barrier', 'sep20-turf-heat'],
  'nov6-oxoboranes': ['oct7-mirror-molecules', 'nov4-roman-glass', 'oct27-earwax-barrier'],
  'nov5-pineapple-labor': ['sep16-pickle-patty', 'oct29-fiambre-record', 'oct16-scrapple-sculpture'],
  'nov5-two-tool-beak': ['nov27-wooden-dj', 'oct17-nightjar-mileage', 'oct31-drongo-deception'],
  'nov5-tomb-drug-test': ['nov23-quincy-drive-thru', 'nov3-bronze-age-urolith', 'oct15-shanidar-care-and-spear'],
  'oct27-knuckle-handstand': ['nov16-stiff-socks', 'oct8-five-hour-plank', 'oct11-stroller-velocity'],
  'oct8-five-hour-plank': ['oct27-knuckle-handstand'],
  'oct11-stroller-velocity': ['oct27-knuckle-handstand'],
  'oct27-spider-sleep': ['oct24-rolling-snakes', 'sep21-singing-lemurs'],
  'sep21-singing-lemurs': ['oct27-spider-sleep'],
  'oct27-earwax-barrier': ['oct26-prosthetic-sense', 'jun-bacteria', 'oct7-mirror-molecules'],
  'oct26-evidence-detour': ['oct8-sewer-ring', 'sep22-inconvenience-store'],
  'oct8-sewer-ring': ['nov16-falmouth-safe-heat', 'oct26-evidence-detour', 'oct21-space-object'],
  'sep22-inconvenience-store': ['oct26-evidence-detour'],
  'oct26-prosthetic-sense': ['oct27-earwax-barrier', 'oct24-rolling-snakes', 'oct20-plant-help-desk'],
  'oct24-rolling-snakes': ['oct27-spider-sleep', 'oct26-prosthetic-sense'],
  'oct20-plant-help-desk': ['oct26-prosthetic-sense', 'jun-bacteria', 'oct7-mirror-molecules'],
  'oct26-water-motorcycle': ['oct16-roadster-kickflip', 'oct7-ride-dive'],
  'oct16-roadster-kickflip': ['oct26-water-motorcycle'],
  'oct7-ride-dive': ['oct26-water-motorcycle'],
  'oct21-space-object': ['sep28-starship-orbit', 'oct13-perseverance-distance-record', 'oct8-sewer-ring'],
  'sep28-starship-orbit': ['oct21-space-object'],
  'oct13-perseverance-distance-record': ['oct21-space-object'],
  'oct21-696-car-train': ['dec14-car-touch', 'oct19-cube-robot', 'sep18-air-traffic-glitch'],
  'sep18-air-traffic-glitch': ['oct21-696-car-train'],
  'oct21-crocs-warm-climates': ['sep11-prince-william-croc', 'oct8-water-mammal'],
  'sep11-prince-william-croc': ['oct21-crocs-warm-climates'],
  'oct8-water-mammal': ['oct21-crocs-warm-climates'],
  'jun-bacteria': ['oct27-earwax-barrier', 'oct20-plant-help-desk'],
  'oct7-mirror-molecules': ['oct27-earwax-barrier', 'oct20-plant-help-desk'],
  'oct20-cowboy-hat-bar': ['oct12-zeekr-25cm-drift', 'oct19-cube-robot'],
  'oct12-zeekr-25cm-drift': ['oct20-cowboy-hat-bar'],
  'oct19-cube-robot': ['oct21-696-car-train', 'oct20-cowboy-hat-bar'],
  'oct20-ohare-green-bird': ['oct13-cat-burglar-dog-bowl', 'oct17-nightjar-mileage'],
  'oct13-cat-burglar-dog-bowl': ['nov18-dog-coyote-pack', 'nov17-counter-chickens', 'oct20-ohare-green-bird'],
  'oct17-nightjar-mileage': ['oct20-ohare-green-bird']
};
function relatedMarkup(story) {
  const selected = (topicLinks[story.id] || []).map(id => chronological.find(item => item.id === id)).filter(Boolean);
  const fallback = chronological.filter(item => item.id !== story.id && byMonth(item) === byMonth(story) && !selected.some(linked => linked.id === item.id));
  const related = [...selected, ...fallback].slice(0, 3);
  return `<nav class="related-stories" aria-label="More Blappos stories"><h2>More stories from ${escapeHtml(new Date(`${isoDate(story)}T12:00:00Z`).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }))}</h2><ul>${related.map(item => `<li><a href="../${encodeURIComponent(item.id)}/">${escapeHtml(item.title)}</a></li>`).join('')}</ul><a href="../../#archive">Browse the full archive →</a></nav>`;
}

const storiesDir = path.join(root, 'stories');
fs.rmSync(storiesDir, { recursive: true, force: true });
fs.mkdirSync(storiesDir, { recursive: true });

for (const story of stories) {
  const pageDir = path.join(storiesDir, story.id);
  fs.mkdirSync(pageDir, { recursive: true });
  const canonical = `${origin}/stories/${story.id}/`;
  const description = story.facts || story.dek || story.angle || story.title;
  const image = absoluteImage(story);
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Article',
    headline: story.title, description, image: [image],
    datePublished: isoDate(story), dateModified: isoDate(story),
    mainEntityOfPage: canonical,
    author: { '@type': 'Organization', name: 'Blappos', url: origin },
    publisher: { '@type': 'Organization', name: 'Blappos', url: origin, logo: { '@type': 'ImageObject', url: `${origin}/assets/blappos-logo.png` } }
  }).replaceAll('<', '\\u003c');
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(story.title)} — Blappos</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escapeHtml(story.title)} — Blappos">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(story.title)} — Blappos">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${image}">
  <meta property="article:published_time" content="${isoDate(story)}">
  <meta name="theme-color" content="#d94a2b">
  <link rel="icon" type="image/png" href="../../assets/blappos-logo.png">
  <link rel="apple-touch-icon" href="../../assets/blappos-logo.png">
  <link rel="stylesheet" href="../../styles.css">
  <script type="application/ld+json">${schema}</script>
</head>
<body class="story-page">
  <header class="masthead"><a class="logo" href="../../" aria-label="Blappos home"><img src="../../assets/blappos-logo.png" alt="Blappos — Bad news. Great magnet." width="900" height="600"></a></header>
  <main>
    <article class="story standalone-story">
      ${story.magnetUrl ? `<a class="story-magnet-image" href="${escapeHtml(story.magnetUrl)}" target="_blank" rel="noopener" aria-label="Buy this Blappos magnet"><img src="${image}" alt="Satirical Blappos illustration: ${escapeHtml(story.title)}" width="1000" height="1000"><span>BUY THIS MAGNET · ${escapeHtml(story.magnetPrice || '$9.99')}</span></a>` : `<img src="${image}" alt="Satirical Blappos illustration: ${escapeHtml(story.title)}" width="1000" height="1000">`}
      <div class="story-copy">
        <span class="label">THE STORY BEHIND THE SATIRE · ${escapeHtml(story.place)} · ${escapeHtml(story.date)}</span>
        <h1>${escapeHtml(story.title)}</h1>
        <h2>What happened</h2><p>${escapeHtml(description)}</p>
        <h2>Why it matters</h2><p>${escapeHtml(story.why || 'The event became part of a larger argument about public responsibility, power and the cost carried by ordinary people.')}</p>
        <h2>The Blappos angle</h2><p>${escapeHtml(story.angle || story.title)}</p>
        <a class="source" href="${escapeHtml(story.source)}" target="_blank" rel="noopener">${escapeHtml(story.sourceName || 'Read the reporting')} ↗</a>
        <p class="disclosure">Blappos is commentary. Artwork is illustration—not documentary photography—and the joke is not a substitute for the linked reporting. ${verificationLink(story)} or <a href="../../standards/">read our sourcing, satire and corrections standard.</a></p>
        ${shareMarkup(story, canonical)}
        ${magnetMarkup(story)}
        ${amazonMarkup(story)}
        ${relatedMarkup(story)}
        <p><a class="button" href="../../#${escapeHtml(story.id)}">View this story on Blappos</a></p>
      </div>
    </article>
  </main>
  <script>
    const shareUrl = document.querySelector('link[rel="canonical"]').href;
    async function copyLink(button) {
      try { await navigator.clipboard.writeText(shareUrl); }
      catch { const field=document.createElement('textarea');field.value=shareUrl;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();document.execCommand('copy');field.remove(); }
      button.closest('.story-share').querySelector('.share-status').textContent='LINK COPIED';
    }
    document.querySelector('[data-share-native]').addEventListener('click', async event => {
      if (navigator.share) { try { await navigator.share({title:document.title,text:'The story behind this Blappos disaster.',url:shareUrl});return; } catch (error) { if (error.name==='AbortError') return; } }
      await copyLink(event.currentTarget);
    });
    document.querySelector('[data-copy-link]').addEventListener('click', event => copyLink(event.currentTarget));
  </script>
</body>
</html>
`;
  fs.writeFileSync(path.join(pageDir, 'index.html'), html.replace(/[ \t]+$/gm, ''));
}

// Keep real story links in the initial HTML. The existing interactive grids replace
// this markup when JavaScript runs, while crawlers and readers without JS retain it.
const indexPath = path.join(root, 'index.html');
let homepage = fs.readFileSync(indexPath, 'utf8');
const latestIso = isoDate(chronological[0]);
const weekStart = new Date(`${latestIso}T12:00:00Z`);
weekStart.setUTCDate(weekStart.getUTCDate() - 6);
const latest = chronological.filter(story => isoDate(story) >= weekStart.toISOString().slice(0, 10));
const link = story => `<a href="stories/${encodeURIComponent(story.id)}/">${escapeHtml(story.title)}</a>`;
const latestMarkup = `<div id="card-grid" class="card-grid" aria-live="polite">${latest.map(story => `<article class="crawl-story"><small>${escapeHtml(story.date)}</small><h3>${link(story)}</h3></article>`).join('')}</div>`;
const archiveMarkup = `<div id="archive-grid" class="archive-grid" aria-live="polite">${chronological.map(story => `<article class="crawl-story"><small>${escapeHtml(story.date)}</small><h3>${link(story)}</h3></article>`).join('')}</div>`;
homepage = homepage.replace(/<div id="card-grid" class="card-grid" aria-live="polite">[\s\S]*?<\/div>/, latestMarkup)
  .replace(/<div id="archive-grid" class="archive-grid" aria-live="polite">[\s\S]*?<\/div>/, archiveMarkup);
const featured = chronological[0];
homepage = homepage.replace(/(<a class="hero-card" href=")[^"]*(" data-story=")[^"]*/, `$1stories/${featured.id}/$2${featured.id}`)
  .replace(/(<img src="assets\/cards\/)[^"]*(" alt="Featured Blappos illustration of )[^"]*/, `$1${absoluteImage(featured).split('/').at(-1)}$2${escapeHtml(featured.title)}`);
// Version each data script by its content so returning readers see new editions.
for (const asset of [...dailyStoryFiles, 'archive-data.js', 'script.js']) {
  const revision = createHash('sha256').update(fs.readFileSync(path.join(root, asset))).digest('hex').slice(0, 12);
  homepage = homepage.replace(new RegExp(`src="${asset.replaceAll('.', '\\.')}(?:\\?[^"]*)?"`, 'g'), `src="${asset}?v=${revision}"`);
}
fs.writeFileSync(indexPath, homepage);

const urls = [
  { loc: `${origin}/`, lastmod: stories.map(isoDate).sort().at(-1) || '2026-01-01' },
  { loc: `${origin}/standards/`, lastmod: '2026-09-17' },
  { loc: `${origin}/verification/`, lastmod: '2026-12-16' },
  { loc: `${origin}/merch/`, lastmod: '2026-09-24' },
  ...stories.map(story => ({ loc: `${origin}/stories/${story.id}/`, lastmod: isoDate(story) }))
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({ loc, lastmod }) => `  <url><loc>${escapeXml(loc)}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);

console.log(`Generated ${stories.length} story pages and ${urls.length} sitemap URLs.`);

// 2026-11-01: regenerate permanent pages after the October 31 Printify purchase gate passed.

// December 15, 2026: release the verified December 14 edition after all three physical-product gates completed.

// December 15 purchase gate released after exact Printify URLs and prices were verified.
