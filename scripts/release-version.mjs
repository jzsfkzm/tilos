import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import semanticRelease from 'semantic-release';

// Ask the same release configuration that will publish after deployment. A dry run
// calculates the next version without creating a tag, release, or commit.
const result = await semanticRelease({ dryRun: true });
let version;
if (result) {
  version = `v${result.nextRelease.version}`;
} else {
  try {
    version = execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    throw new Error('No release or existing version tag was found');
  }
}
if (!process.env.GITHUB_OUTPUT) throw new Error('GITHUB_OUTPUT is required');
appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
console.log(`Building version ${version}`);
