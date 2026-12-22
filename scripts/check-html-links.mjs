// Checks that every internal href/src, fragment target and element ID resolves in the repository's HTML.
// Frozen builds are counted but never fail the check: CLAUDE.md "Successor curriculum rule" makes frozen V2,
// clean-sheet, archived and review builds immutable, so their old links are history, not work items.
//   node scripts/check-html-links.mjs            current pages must be clean
//   node scripts/check-html-links.mjs --frozen   also list the frozen builds' unresolved links
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FROZEN = [
  'content/archive/',
  'courses/_archived/',
  'lab/clean-sheet-v1/',
  '_includes/v2-baseline.html',
  'review/',
  'review-course-version-selection/',
  'review-current-before-vnext/',
  'review-vnext-course-set/'
];
const isFrozen = (relative) => FROZEN.some((prefix) => relative.startsWith(prefix));

function htmlFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return ['.git', 'node_modules', '_site'].includes(entry.name) ? [] : htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

export function checkHtmlLinks(root = defaultRoot) {
  const report = { current: [], frozen: [], currentFiles: 0, frozenFiles: 0, currentLinks: 0 };
  const idCache = new Map();
  const idList = (file) => {
    if (!idCache.has(file)) {
      const markup = fs.readFileSync(file, 'utf8').replace(/<script\b[\s\S]*?<\/script>/gi, '');
      idCache.set(file, [...markup.matchAll(/\s(?:id|name)=["']([^"']+)["']/g)].map((match) => ({ id: match[1], isId: /^\s*id/.test(match[0]) })));
    }
    return idCache.get(file);
  };

  for (const file of htmlFiles(root)) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const frozen = isFrozen(relative);
    const problems = frozen ? report.frozen : report.current;
    report[frozen ? 'frozenFiles' : 'currentFiles'] += 1;
    // Drop inline script bodies: template literals such as href="${url}" are not links until they run.
    const html = fs.readFileSync(file, 'utf8').replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1');

    const seen = new Set();
    for (const { id, isId } of idList(file)) {
      if (isId && seen.has(id)) problems.push(`${relative}: duplicate id "${id}"`);
      if (isId) seen.add(id);
    }

    for (const match of html.matchAll(/\s(?:href|src)=["']([^"']*)["']/g)) {
      const raw = match[1].replaceAll('&amp;', '&');
      if (!raw || raw === '#' || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) continue;
      if (!frozen) report.currentLinks += 1;
      const [target, fragment] = raw.split('#');
      let relativeTarget = target.split('?')[0];
      try { relativeTarget = decodeURIComponent(relativeTarget); } catch { /* keep the raw value; it will not resolve */ }
      let resolved = file;
      if (relativeTarget) resolved = relativeTarget.startsWith('/') ? path.join(root, relativeTarget) : path.resolve(path.dirname(file), relativeTarget);
      if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) resolved = path.join(resolved, 'index.html');
      if (!fs.existsSync(resolved)) problems.push(`${relative}: missing local target ${raw}`);
      else if (fragment && resolved.endsWith('.html') && !idList(resolved).some((entry) => entry.id === fragment)) {
        // The course player builds its lesson anchors at run time.
        const playerRoute = fragment.startsWith('lesson-') && fs.readFileSync(resolved, 'utf8').includes('js/tiered-course.js');
        if (!playerRoute) problems.push(`${relative}: ${raw} names an anchor that does not exist`);
      }
    }
  }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = checkHtmlLinks();
  if (report.current.length) {
    console.error(`HTML link check failed with ${report.current.length} problem(s) in current pages:`);
    report.current.forEach((problem) => console.error(`- ${problem}`));
    process.exitCode = 1;
  } else {
    console.log(`HTML link check passed: ${report.currentLinks} internal references in ${report.currentFiles} current pages.`);
  }
  console.log(`Frozen builds (not a failure): ${report.frozen.length} old references in ${report.frozenFiles} files.`);
  if (process.argv.includes('--frozen')) report.frozen.forEach((problem) => console.log(`- ${problem}`));
}
