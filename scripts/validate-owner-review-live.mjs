import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const coursesDir = path.join(rootDir, 'courses');
const errors = [];

function check(condition, message) {
  if (!condition) errors.push(message);
}

const topLevelCourseFiles = (await readdir(coursesDir))
  .filter((name) => name.endsWith('.html'))
  .sort();
const foundationFiles = topLevelCourseFiles
  .filter((name) => name === 'stagehand-fundamentals.html' || name.startsWith('module-'));
const reviewFiles = topLevelCourseFiles.filter((name) => !foundationFiles.includes(name));

check(foundationFiles.length === 11, `expected 11 Fundamentals routes, found ${foundationFiles.length}`);

// Rule in force: every post-Fundamentals page is either a marked, badged, noindex owner-review copy
// (CHANGELOG.md, 2026-08-30 "Public Owner-Audit Review"; restated in CLAUDE.md) or one of the lock pages that
// scripts/validate-publication-locks.mjs owns (withheld 2026-09-06, commit 14db468).
// Retired: the original run also required 59 long pages and 36 structured players with nothing locked. That
// described the 2026-08-30 restore; later recorded work withheld ten courses and replaced or added shorter ones.
const fieldExpansion = await readFile(path.join(rootDir, 'js', 'field-expansion-courses.js'), 'utf8');
const locked = [];
const reviewed = [];
let structuredCourses = 0;
for (const filename of reviewFiles) {
  const html = await readFile(path.join(coursesDir, filename), 'utf8');
  if (html.includes('data-course-lock="owner-audit"')) { locked.push(filename); continue; }
  // The expansion-course template is not one of the restored routes: it draws 98 catalog courses and shows each one's own maturity label.
  if (filename === 'ecosystem-course.html') continue;
  reviewed.push(filename);
  check(html.includes('data-publication-state="owner-review-live"'), `${filename}: missing owner-review state marker`);
  check(/>\s*Owner Review\s*(?:·|&middot;)/.test(html), `${filename}: no visible owner-review label`);
  check(/<meta name="robots" content="noindex,\s*follow"\s*\/?>/.test(html), `${filename}: owner-review page must remain noindex`);
  check(!html.includes('This course is not open yet.'), `${filename}: lock message remains in place`);
  if (html.includes('id="courseData"')) {
    structuredCourses += 1;
    check(html.includes('../css/tiered-course.css'), `${filename}: missing shared course-player CSS`);
    check(html.includes('../js/tiered-course.js'), `${filename}: missing shared course-player runtime`);
    if (/id="courseData">\s*<\/script>/.test(html)) {
      // These pages carry no inline lessons; the loader fills them from the shared Field Skills data.
      check(html.includes('../js/field-expansion-loader.js') && fieldExpansion.includes(filename.replace('.html', '')), `${filename}: no inline lessons and no Field Skills record`);
    }
  }
}

const catalog = await readFile(path.join(rootDir, 'courses.html'), 'utf8');
check(catalog.includes('data-publication-policy="owner-review-live"'), 'courses.html: missing public owner-review notice');
check(!catalog.includes('Owner Audit Locked'), 'courses.html: stale locked status');
check(!catalog.includes('open a lock notice'), 'courses.html: stale lock explanation');

const pagesConfig = await readFile(path.join(rootDir, '_config.yml'), 'utf8');
check(!pagesConfig.includes('  - css/tiered-course.css'), '_config.yml: shared course-player CSS is excluded');
check(!pagesConfig.includes('  - js/tiered-course.js'), '_config.yml: shared course-player runtime is excluded');

const sitemap = await readFile(path.join(rootDir, 'sitemap.xml'), 'utf8');
for (const filename of reviewFiles) {
  const route = filename.replace(/\.html$/, '/');
  check(!sitemap.includes(`/courses/${route}`), `sitemap.xml: noindex review route is listed (${route})`);
}

if (errors.length) {
  console.error(`Owner-review validation failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log('Owner-review live validation passed.');
  console.log(`- ${foundationFiles.length} Fundamentals routes live`);
  console.log(`- ${reviewed.length} post-Fundamentals routes live for owner audit, ${locked.length} withheld behind lock pages`);
  console.log(`- ${structuredCourses} structured course-player pages present`);
}
