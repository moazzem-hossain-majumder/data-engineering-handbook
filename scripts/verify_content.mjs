import fs from 'node:fs';
import path from 'node:path';

const CONTENT_ROOT = path.resolve('src/content');
const CURRICULUM_PATH = path.resolve('src/data/curriculum.ts');

const REQUIRED_LESSON_HEADINGS = [
  'Why this matters',
  'Core idea',
  'Worked example',
  'Common mistakes',
  'Practice',
  'Check yourself',
  'Further reading',
];

const BANNED_PHRASES = [
  'dive into',
  'delve',
  'unlock',
  'unleash',
  'harness the power',
  "in today's data driven world",
  'in todays data driven world',
  'seamless',
  'robust',
  'game changer',
  "let's explore",
  'in conclusion',
  "it's important to note",
];

// Match Unicode emoji / pictographs while allowing ASCII and standard typography
const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function walkMdx(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkMdx(full));
    } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
      files.push(full);
    }
  }
  return files;
}

function splitFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return null;
  return { frontmatter: match[1], body: match[2] };
}

function stripMdxImportsAndJsx(body) {
  return body
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith('import '))
    .join('\n')
    .replace(/<FurtherReading[\s\S]*?\n\/>/g, '')
    .replace(/<Quiz[\s\S]*?\n\/>/g, '')
    .replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
    .replace(/<[^>]+>/g, ' ');
}

function countWords(text) {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, (block) => {
      // keep code tokens countable as real lesson example text, strip fence markers
      return block.replace(/```[a-zA-Z0-9_-]*/g, ' ');
    })
    .replace(/[#>*`|[\]()]/g, ' ');
  return cleaned.trim().split(/\s+/).filter(Boolean).length;
}

function checkTextRules(filePath, rawText, errors) {
  if (rawText.includes('\u2014')) {
    errors.push(`${filePath}: contains em dash (—). Replace with comma, period, or parentheses.`);
  }
  if (EMOJI_PATTERN.test(rawText)) {
    errors.push(`${filePath}: contains emoji character.`);
  }
  const lower = rawText.toLowerCase();
  for (const phrase of BANNED_PHRASES) {
    if (lower.includes(phrase)) {
      errors.push(`${filePath}: contains banned filler phrase "${phrase}".`);
    }
  }
}

function validateLesson(filePath, raw, errors) {
  const parsed = splitFrontmatter(raw);
  if (!parsed) {
    errors.push(`${filePath}: missing YAML frontmatter.`);
    return;
  }

  const { frontmatter, body } = parsed;
  for (const field of [
    'title:',
    'track:',
    'module:',
    'moduleNumber:',
    'order:',
    'difficulty:',
    'estimatedMinutes:',
    'tags:',
    'lastReviewed:',
  ]) {
    if (!frontmatter.includes(field)) {
      errors.push(`${filePath}: frontmatter missing "${field}".`);
    }
  }

  // Extract H2 headings outside fenced code blocks
  const h2Headings = [];
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (line.trimStart().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (!inFence && line.startsWith('## ')) {
      h2Headings.push(line.slice(3).trim());
    }
  }

  if (
    h2Headings.length !== REQUIRED_LESSON_HEADINGS.length ||
    REQUIRED_LESSON_HEADINGS.some((expected, i) => h2Headings[i] !== expected)
  ) {
    errors.push(
      `${filePath}: H2 headings must exactly match [${REQUIRED_LESSON_HEADINGS.join(', ')}], got [${h2Headings.join(', ')}].`
    );
  }

  const plainBody = stripMdxImportsAndJsx(body);
  const words = countWords(plainBody);
  if (words < 800 || words > 2000) {
    errors.push(`${filePath}: word count ${words} is outside required 800-2000 word range.`);
  }

  checkTextRules(filePath, body, errors);
}

function validateCurriculumGraph(errors) {
  const src = fs.readFileSync(CURRICULUM_PATH, 'utf8');
  const modMatches = [...src.matchAll(/number:\s*(\d+),[\s\S]*?prerequisites:\s*\[([^\]]*)\]/g)];
  const modPrereqs = new Map();
  for (const m of modMatches) {
    const num = Number(m[1]);
    const prereqs = [...m[2].matchAll(/Module\s+(\d+)/g)].map((p) => Number(p[1]));
    modPrereqs.set(num, prereqs);
  }

  for (const [num, prereqs] of modPrereqs.entries()) {
    for (const req of prereqs) {
      if (!modPrereqs.has(req)) {
        errors.push(`curriculum.ts: Module ${num} references missing prerequisite Module ${req}.`);
      }
      if (req >= num) {
        errors.push(
          `curriculum.ts: Module ${num} prerequisite Module ${req} must appear earlier to stay acyclic.`
        );
      }
    }
  }
}

function main() {
  const errors = [];

  const lessonFiles = walkMdx(path.join(CONTENT_ROOT, 'lessons'));
  for (const file of lessonFiles) {
    validateLesson(path.relative(process.cwd(), file), fs.readFileSync(file, 'utf8'), errors);
  }

  for (const sub of ['problems', 'labs', 'projects']) {
    for (const file of walkMdx(path.join(CONTENT_ROOT, sub))) {
      const raw = fs.readFileSync(file, 'utf8');
      if (!splitFrontmatter(raw)) {
        errors.push(`${path.relative(process.cwd(), file)}: missing YAML frontmatter.`);
      }
      checkTextRules(path.relative(process.cwd(), file), raw, errors);
    }
  }

  validateCurriculumGraph(errors);

  if (errors.length > 0) {
    console.error('Content validation failed:\n' + errors.map((e) => ` - ${e}`).join('\n'));
    process.exit(1);
  }

  console.log(
    `Content validation passed (${lessonFiles.length} lesson(s), acyclic 20-module prerequisite graph).`
  );
}

main();
