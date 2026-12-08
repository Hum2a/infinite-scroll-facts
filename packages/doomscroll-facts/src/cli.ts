import { pathToFileURL } from 'node:url';
import { facts } from './client';

export interface CliIo {
  log: (message: string) => void;
  error: (message: string) => void;
}

export interface CliArgs {
  count: number;
  json: boolean;
  language: string;
  help: boolean;
}

export function parseArgs(argv: string[]): CliArgs {
  const parsed: CliArgs = { count: 1, json: false, language: 'en', help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      parsed.help = true;
    } else if (arg === '--json') {
      parsed.json = true;
    } else if (arg === '--count' || arg === '-n') {
      const value = argv[i + 1];
      if (value === undefined) throw new Error('Missing value for --count.');
      parsed.count = Number(value);
      i += 1;
    } else if (arg?.startsWith('--count=')) {
      parsed.count = Number(arg.slice('--count='.length));
    } else if (arg === '--language' || arg === '--lang') {
      const value = argv[i + 1];
      if (!value) throw new Error('Missing value for --language.');
      parsed.language = value;
      i += 1;
    } else if (arg?.startsWith('--language=')) {
      parsed.language = arg.slice('--language='.length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!Number.isInteger(parsed.count) || parsed.count < 1) {
    throw new Error('--count must be a positive integer.');
  }
  return parsed;
}

const HELP = `doomscroll-facts

Print random facts from the Useless Facts API.

Usage
  npx doomscroll-facts
  npx doomscroll-facts --count 3
  npx doomscroll-facts --json --language en

Options
  -n, --count <n>       Number of facts (1-25). Default 1.
  --json                Print a JSON array.
  --language <tag>      API language, usually en or de. Default en.
  -h, --help            Show this help.
`;

export async function runCli(argv: string[], io: CliIo = console): Promise<number> {
  let parsed: CliArgs;
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    io.error(error instanceof Error ? error.message : String(error));
    io.error('Run with --help for usage.');
    return 1;
  }
  if (parsed.help) {
    io.log(HELP.trimEnd());
    return 0;
  }
  try {
    const batch = await facts(parsed.count, { language: parsed.language });
    if (parsed.json) {
      io.log(JSON.stringify(batch, null, 2));
    } else if (batch.length === 1) {
      io.log(batch[0]?.text ?? '');
    } else {
      io.log(batch.map((fact, index) => `${index + 1}. ${fact.text}`).join('\n\n'));
    }
    return 0;
  } catch (error) {
    io.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

function invokedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (invokedDirectly()) {
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}
