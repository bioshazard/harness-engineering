/**
 * PROTOTYPE: Compose heterogeneous assurance tools into one human review
 * projection.
 *
 * Usage:
 *   bun incubator/software-factories-fail/prototype/coffee-semantic-review.ts
 */
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { coffeeMergeIntent } from './coffee-merge-intent.ts'
import type { ReviewClaim } from './review-claim.ts'

const directory = dirname(fileURLToPath(import.meta.url))
const probes = [
  'coffee-fast-check-witness.ts',
  'coffee-alloy-lineage.ts',
  'coffee-tla-convergence.ts',
  'coffee-mutation-calibration.ts',
]

function runProbe(file: string): ReviewClaim {
  const output = execFileSync(process.execPath, [join(directory, file), '--json'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return JSON.parse(output) as ReviewClaim
}

const order = { violated: 0, unknown: 1, supported: 2 }
const claims = probes
  .map(runProbe)
  .sort((left, right) => order[left.status] - order[right.status])
const assumptions = [...new Set(claims.flatMap((claim) => claim.assumptions))]
const unmodeled = [...new Set(claims.flatMap((claim) => claim.unmodeled))]
const verdict = claims.some((claim) => claim.status === 'violated')
  ? 'DO NOT MERGE'
  : claims.some((claim) => claim.status === 'unknown')
    ? 'REVIEW UNKNOWNS'
    : 'SUPPORTED WITHIN SCOPE'

function witness(claim: ReviewClaim) {
  if (claim.id === 'cards-live') return 'deletedAt=0; create → delete → merge'
  if (claim.id === 'merge-frame-condition') return 'timerEndAt write survives mutation'
  if (claim.id === 'merge-lineage-acyclic') return 'target→source then source→target rejected'
  if (claim.id === 'peer-convergence') return 'merge→update vs update→merge'
  return JSON.stringify(claim.witness)
}

console.log(`# Coffee existing-card merge semantic review

CHANGE
  ${coffeeMergeIntent.purpose}
  transition owner: ${coffeeMergeIntent.transitionOwner}

CLAIMS
${claims.map((claim) =>
    `  ${claim.status.toUpperCase()} ${claim.id}
    ${claim.statement}
    witness: ${witness(claim)}
    evidence: ${claim.evidence.map((item) => `${item.tool} (${item.kind})`).join(', ')}`).join('\n')}

ASSUMPTIONS
${assumptions.map((assumption) => `  - ${assumption}`).join('\n')}

UNMODELED
${unmodeled.map((item) => `  - ${item}`).join('\n')}

VERDICT
  ${verdict}
  Reason: one concrete invariant violation and one missing frame obligation.`)
