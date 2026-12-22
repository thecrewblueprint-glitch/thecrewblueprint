import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { checkHtmlLinks } from './check-html-links.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const coursesDir = path.join(rootDir, 'courses');
const errors = [];

// The site-wide lock is SUPERSEDED. The owner replaced it on 2026-08-30 with public owner-audit review
// (CHANGELOG.md, "Public Owner-Audit Review"; PR #11, commit 167ba1f). README.md keeps it as a rollback, so the
// full check still runs on request, after scripts/apply-publication-locks.mjs:
//   node scripts/validate-publication-locks.mjs --rollback
// On 2026-09-06 ten courses were withheld again as lock pages (commit 14db468: seven Lead, two Supervisor and the
// Electrics design course). Those ten locks are still in force, and the default run checks them.
const rollback = process.argv.includes('--rollback');
const WITHHELD = [
  'lead-audio.html', 'lead-crew-chief-foundations.html', 'lead-electrics.html', 'lead-lighting.html',
  'lead-rigging.html', 'lead-staging-carpentry.html', 'lead-video.html',
  'pathway-electrics-03-system-load-planning.html',
  'supervisor-event-operations.html', 'supervisor-predictive-hazard-recognition.html'
];

function check(condition, message) {
  if (!condition) errors.push(message);
}

const topLevelCourseFiles = (await readdir(coursesDir))
  .filter((name) => name.endsWith('.html'))
  .sort();
const openCourseFiles = topLevelCourseFiles
  .filter((name) => name === 'stagehand-fundamentals.html' || name.startsWith('module-'));
const postFundamentals = topLevelCourseFiles.filter((name) => !openCourseFiles.includes(name));
const lockedCourseFiles = rollback ? postFundamentals : WITHHELD;

check(openCourseFiles.length === 11, `expected Stagehand Fundamentals plus 10 open modules, found ${openCourseFiles.length}`);
for (const filename of WITHHELD) check(postFundamentals.includes(filename), `${filename}: withheld course has no lock page`);
if (!rollback) {
  // A learner should see that a course is closed before opening it.
  for (const page of ['courses.html', 'experienced.html']) {
    const html = await readFile(path.join(rootDir, page), 'utf8');
    for (const [, filename, label] of html.matchAll(/<a [^>]*href="courses\/([^"#?]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      check(WITHHELD.includes(filename) === /not open yet/i.test(label), `${page}: ${filename} is ${WITHHELD.includes(filename) ? 'withheld but not labelled "Not open yet"' : 'open but labelled "Not open yet"'}`);
    }
  }
  const curriculumMap = await readFile(path.join(rootDir, 'curriculum-map.html'), 'utf8');
  const labelled = [...(curriculumMap.match(/const NOT_OPEN=\[([^\]]*)\]/)?.[1] || '').matchAll(/'([^']+)'/g)].map((match) => `${match[1]}.html`);
  check(labelled.sort().join() === [...WITHHELD].sort().join(), 'curriculum-map.html: NOT_OPEN does not match the withheld courses');
  for (const filename of postFundamentals) {
    const html = await readFile(path.join(coursesDir, filename), 'utf8');
    check(WITHHELD.includes(filename) || !html.includes('data-course-lock="owner-audit"'), `${filename}: locked, but no recorded decision withholds it`);
  }
}

for (const filename of openCourseFiles) {
  const html = await readFile(path.join(coursesDir, filename), 'utf8');
  check(!html.includes('data-course-lock="owner-audit"'), `${filename}: Stagehand Fundamentals content is incorrectly locked`);
}

for (const filename of lockedCourseFiles.filter((name) => postFundamentals.includes(name))) {
  const html = await readFile(path.join(coursesDir, filename), 'utf8');
  check(html.includes('data-course-lock="owner-audit"'), `${filename}: missing owner-audit lock marker`);
  check(html.includes('<meta name="robots" content="noindex,nofollow,noarchive" />'), `${filename}: missing noindex/noarchive directive`);
  check(html.includes('This course is not open yet.'), `${filename}: missing learner-facing lock message`);
  check(html.includes('stagehand-fundamentals.html'), `${filename}: missing Stagehand Fundamentals route`);
  check(!html.includes('id="courseData"'), `${filename}: curriculum JSON remains in the public lock page`);
  check(!html.includes('../js/tiered-course.js'), `${filename}: course runtime remains in the public lock page`);
}

const catalog = await readFile(path.join(rootDir, 'courses.html'), 'utf8');
if (rollback) check(catalog.includes('data-publication-policy="fundamentals-only"'), 'courses.html: missing Fundamentals-only publication notice');
check(!/\b(?:10 Courses Live|10 Live)\b/.test(catalog), 'courses.html: stale post-Fundamentals live-course claim');

const sitemap = await readFile(path.join(rootDir, 'sitemap.xml'), 'utf8');
for (const filename of lockedCourseFiles) {
  const route = filename.replace(/\.html$/, '/');
  check(!sitemap.includes(`/courses/${route}`), `sitemap.xml: locked route remains indexed (${route})`);
}
check(sitemap.includes('/courses/stagehand-fundamentals/'), 'sitemap.xml: Stagehand Fundamentals route is missing');

const pagesConfig = await readFile(path.join(rootDir, '_config.yml'), 'utf8');
const boundary = ['courses/_archived', 'research', 'scripts'];
if (rollback) boundary.push('css/tiered-course.css', 'js/tiered-course.js');
for (const excludedPath of boundary) {
  check(
    pagesConfig.includes(`  - ${excludedPath}`),
    `_config.yml: ${excludedPath} could publish outside the learner boundary`,
  );
}

const links = checkHtmlLinks(rootDir);
errors.push(...links.current);

if (!rollback) {
  console.log('SUPERSEDED: the site-wide post-Fundamentals lock was replaced by public owner-audit review on 2026-08-30 (CHANGELOG.md; PR #11).');
  console.log('Checking the locks still in force: ten courses withheld 2026-09-06 (commit 14db468). Use --rollback for the retired site-wide rule.');
}
if (errors.length) {
  console.error(`Publication-lock validation failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log('Publication-lock validation passed.');
  console.log(`- ${openCourseFiles.length} Stagehand Fundamentals routes open`);
  console.log(`- ${lockedCourseFiles.length} routes locked`);
  console.log(`- ${links.currentFiles} current HTML files and ${links.currentLinks} local references checked`);
}
