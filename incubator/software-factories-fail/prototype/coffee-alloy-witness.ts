/**
 * PROTOTYPE: Extract one JavaScript predicate, ask Alloy for a semantic
 * disagreement, then replay the witness through Coffee's real reducer.
 *
 * Usage:
 *   bun incubator/software-factories-fail/prototype/coffee-alloy-witness.ts
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as ts from 'typescript'

import type {
  BoardState,
  DomainEvent,
  Materialize,
  Reducer,
  SignedEvent,
} from './coffee-behavior-model.ts'

const ALLOY_VERSION = '6.2.0'
const ALLOY_SHA256 = '6b8c1cb5bc93bedfc7c61435c4e1ab6e688a242dc702a394628d9a9801edb78d'
const ALLOY_URL = `https://github.com/AlloyTools/org.alloytools.alloy/releases/download/v${ALLOY_VERSION}/org.alloytools.alloy.dist.jar`

const args = process.argv.slice(2)
const repository = resolve(args[0] ?? 'tmp/coffee-instant')
const baseRef = args[1] ?? 'origin/master'
const candidateRef = args[2] ?? 'origin/codex/187-merge-existing-cards'
const workshopRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const alloyJar = join(workshopRoot, 'tmp', 'alloy', `alloy-${ALLOY_VERSION}.jar`)
const intentModel = join(dirname(fileURLToPath(import.meta.url)), 'coffee_merge_intent.als')

const reducerFile = 'src/features/p2p-board/lib/p2pProtocolReducers.ts'
const protocolFile = 'src/features/p2p-board/lib/p2pProtocol.ts'
const candidateFiles = [
  protocolFile,
  reducerFile,
  'src/features/p2p-board/lib/p2pProtocolValidation.ts',
  'src/features/p2p-board/lib/p2pConstants.ts',
]

type GuardEvidence = {
  expression: string
  line: number
  property: string
  receiver: string
  semantics: 'defined-reject' | 'truthy-reject'
}

type ExtractedPredicate = {
  operationAdded: boolean
  fieldLine: number
  fieldType: 'optional-number'
  property: string
  guards: GuardEvidence[]
  abstractValues: ['absent', 'zero', 'nonzero']
  semantics: GuardEvidence['semantics']
}

type AlloyWitness = {
  atom: 'source' | 'target'
  property: string
  value: number
}

type Validator = (event: DomainEvent) => boolean

function gitShow(ref: string, file: string) {
  return execFileSync('git', ['show', `${ref}:${file}`], {
    cwd: repository,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function sourceFile(name: string, source: string) {
  return ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
}

function findFunction(file: ts.SourceFile, name: string) {
  return file.statements.find((statement): statement is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(statement) && statement.name?.text === name)
}

function optionalNumericProperties(file: ts.SourceFile, typeName: string) {
  const result = new Map<string, number>()
  for (const statement of file.statements) {
    if (!ts.isTypeAliasDeclaration(statement) || statement.name.text !== typeName) continue
    if (!ts.isTypeLiteralNode(statement.type)) continue
    for (const member of statement.type.members) {
      if (
        ts.isPropertySignature(member)
        && member.questionToken
        && member.type?.kind === ts.SyntaxKind.NumberKeyword
        && member.name
      ) {
        const name = member.name.getText(file)
        const line = file.getLineAndCharacterOfPosition(member.getStart(file)).line + 1
        result.set(name, line)
      }
    }
  }
  return result
}

function nearestIfCondition(node: ts.Node) {
  let current: ts.Node | undefined = node
  while (current) {
    if (ts.isIfStatement(current)) return current.expression
    current = current.parent
  }
  return undefined
}

function isBareBooleanOperand(node: ts.PropertyAccessExpression) {
  let current: ts.Expression = node
  while (ts.isParenthesizedExpression(current.parent)) current = current.parent
  const parent = current.parent
  return ts.isBinaryExpression(parent)
    && (
      parent.operatorToken.kind === ts.SyntaxKind.BarBarToken
      || parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    )
}

function definedComparison(node: ts.PropertyAccessExpression) {
  const parent = node.parent
  if (
    !ts.isBinaryExpression(parent)
    || parent.left !== node
    || (
      parent.operatorToken.kind !== ts.SyntaxKind.ExclamationEqualsEqualsToken
      && parent.operatorToken.kind !== ts.SyntaxKind.ExclamationEqualsToken
    )
    || !ts.isIdentifier(parent.right)
    || parent.right.text !== 'undefined'
  ) return false
  let current: ts.Expression = parent
  while (ts.isParenthesizedExpression(current.parent)) current = current.parent
  const logicalParent = current.parent
  return ts.isBinaryExpression(logicalParent)
    && (
      logicalParent.operatorToken.kind === ts.SyntaxKind.BarBarToken
      || logicalParent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    )
}

function extractPredicate(baseReducer: string, candidateReducer: string, protocol: string): ExtractedPredicate {
  const base = sourceFile(reducerFile, baseReducer)
  const candidate = sourceFile(reducerFile, candidateReducer)
  const protocolAst = sourceFile(protocolFile, protocol)
  const numericProperties = optionalNumericProperties(protocolAst, 'ProtocolCard')
  const merge = findFunction(candidate, 'mergeCards')
  if (!merge?.body) throw new Error('Candidate does not contain mergeCards')

  const guards: GuardEvidence[] = []
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAccessExpression(node)
      && numericProperties.has(node.name.text)
      && nearestIfCondition(node)
      && (isBareBooleanOperand(node) || definedComparison(node))
    ) {
      const comparison = definedComparison(node)
      guards.push({
        expression: comparison ? node.parent.getText(candidate) : node.getText(candidate),
        line: candidate.getLineAndCharacterOfPosition(node.getStart(candidate)).line + 1,
        property: node.name.text,
        receiver: node.expression.getText(candidate),
        semantics: comparison ? 'defined-reject' : 'truthy-reject',
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(merge.body)

  const properties = new Set(guards.map((guard) => guard.property))
  const semantics = new Set(guards.map((guard) => guard.semantics))
  if (guards.length === 0 || properties.size !== 1 || semantics.size !== 1) {
    throw new Error(`Expected one optional numeric guard shape; found ${[...properties].join(', ') || 'none'}`)
  }
  const property = guards[0].property
  return {
    operationAdded: !findFunction(base, 'mergeCards'),
    fieldLine: numericProperties.get(property)!,
    fieldType: 'optional-number',
    property,
    guards,
    abstractValues: ['absent', 'zero', 'nonzero'],
    semantics: guards[0].semantics,
  }
}

function generatedAlloyModel(extracted: ExtractedPredicate) {
  if (extracted.fieldType !== 'optional-number') throw new Error('Unsupported field type')
  const implementationLive = extracted.semantics === 'truthy-reject'
    ? 'no Before.deletedAt[card] or Before.deletedAt[card] = 0'
    : 'no Before.deletedAt[card]'
  return `module coffee_merge_candidate_probe

open coffee_merge_intent

// Generated from a ${extracted.semantics} guard over \`${extracted.property}?: number\`.
pred implementationTreatsAsLive[card: Card] {
  ${implementationLive}
}

pred semanticDisagreement {
  one Before.deletedAt
  some card: Source + Target |
    implementationTreatsAsLive[card] and not live[card]
}

run semanticDisagreement for exactly 2 Card, 4 Int
`
}

async function ensureAlloy() {
  await mkdir(dirname(alloyJar), { recursive: true })
  let bytes: Uint8Array
  try {
    bytes = await readFile(alloyJar)
  } catch {
    const response = await fetch(ALLOY_URL)
    if (!response.ok) throw new Error(`Cannot download Alloy ${ALLOY_VERSION}: ${response.status}`)
    bytes = new Uint8Array(await response.arrayBuffer())
    await writeFile(alloyJar, bytes)
  }
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest !== ALLOY_SHA256) throw new Error(`Unexpected Alloy digest: ${digest}`)
}

async function solve(model: string): Promise<AlloyWitness | undefined> {
  await ensureAlloy()
  const directory = await mkdtemp(join(tmpdir(), 'coffee-alloy-witness-'))
  const output = join(directory, 'output')
  await mkdir(output)
  try {
    await copyFile(intentModel, join(directory, 'coffee_merge_intent.als'))
    const candidateModel = join(directory, 'coffee_merge_candidate_probe.als')
    await writeFile(candidateModel, model)
    execFileSync('java', [
      '-jar',
      alloyJar,
      'exec',
      '-q',
      '-t',
      'json',
      '-o',
      output,
      candidateModel,
    ], { stdio: ['ignore', 'ignore', 'pipe'] })
    const solutionName = (await readdir(output))
      .find((name) => name.endsWith('-solution-0.json'))
    if (!solutionName) return undefined
    const solution = JSON.parse(await readFile(join(output, solutionName), 'utf8')) as {
      instances: Array<{
        skolems: Record<string, { data: string[][] }>
        values: Record<string, { deletedAt?: string[][] }>
      }>
    }
    const instance = solution.instances[0]
    const cardAtom = Object.values(instance.skolems)
      .flatMap((skolem) => skolem.data)
      .flat()[0]
    const before = Object.entries(instance.values)
      .find(([name]) => name.endsWith('/Before$0'))?.[1]
    const tuple = before?.deletedAt?.find(([card]) => card === cardAtom)
    if (!cardAtom || !tuple) throw new Error('Alloy instance lacks the expected witness')
    return {
      atom: cardAtom.includes('Source') ? 'source' : 'target',
      property: 'deletedAt',
      value: Number(tuple[1]),
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

async function loadCandidate(reducerOverride?: string) {
  const directory = await mkdtemp(join(tmpdir(), 'coffee-alloy-replay-'))
  for (const file of candidateFiles) {
    const source = file === reducerFile && reducerOverride
      ? reducerOverride
      : gitShow(candidateRef, file)
    await writeFile(join(directory, basename(file)), source)
  }
  const nonce = Date.now()
  const protocol = await import(`${pathToFileURL(join(directory, 'p2pProtocol.ts')).href}?probe=${nonce}`)
  const reducers = await import(`${pathToFileURL(join(directory, 'p2pProtocolReducers.ts')).href}?probe=${nonce}`)
  const validation = await import(`${pathToFileURL(join(directory, 'p2pProtocolValidation.ts')).href}?probe=${nonce}`)
  return {
    apply: reducers.applyDomainEvent as Reducer,
    materialize: protocol.materializeProtocolBoard as Materialize,
    validate: validation.isValidDomainEvent as Validator,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  }
}

function signed(event: DomainEvent): SignedEvent {
  return { event, authorKeyId: `${event.authorId}-key`, signature: 'probe' }
}

function event(authorSeq: number, type: string, payload: Record<string, unknown>): DomainEvent {
  return {
    id: `a:${authorSeq}`,
    sessionId: 'room',
    authorId: 'a',
    authorSeq,
    scope: 'room',
    type,
    payload,
  }
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

async function replay(witness: AlloyWitness, reducerOverride?: string) {
  const candidate = await loadCandidate(reducerOverride)
  try {
    const prefix = [
      signed(event(1, 'card.created', { cardId: 'target', content: 'Target', authorName: 'A', createdAt: 0 })),
      signed(event(2, 'card.created', { cardId: 'source', content: 'Source', authorName: 'A', createdAt: 0 })),
      signed(event(3, 'card.deleted', { cardId: witness.atom, deletedAt: witness.value })),
    ]
    const merge = signed(event(4, 'cards.merged', {
      sourceCardIds: ['source'],
      targetCardId: 'target',
      mergedAt: 10,
    }))
    const before = candidate.materialize(prefix)
    const after = candidate.materialize([...prefix, merge])
    return {
      allEventsValid: [...prefix, merge].every(({ event: item }) => candidate.validate(item)),
      before,
      after,
      witnessReached: before.cards[witness.atom]?.deletedAt === witness.value,
      changed: canonical(before) !== canonical(after),
      mergedDeletedSource: after.cards.source?.mergedIntoId === 'target',
      trace: [...prefix, merge].map(({ event: item }) =>
        `${item.type}(${Object.entries(item.payload).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join(', ')})`),
    }
  } finally {
    await candidate.cleanup()
  }
}

function printReport(
  extracted: ExtractedPredicate,
  witness: AlloyWitness,
  replayed: Awaited<ReturnType<typeof replay>>,
  fixed: {
    extracted: ExtractedPredicate
    witness: AlloyWitness | undefined
    replayed: Awaited<ReturnType<typeof replay>>
  },
) {
  const guardLines = extracted.guards
    .map((guard) => `  ${guard.expression} (${reducerFile}:${guard.line})`)
    .join('\n')
  console.log(`# Coffee merge PR semantic witness

REFS
  base:      ${baseRef}
  candidate: ${candidateRef}

OPERATION
  ${extracted.operationAdded ? 'ADDED' : 'PRESENT'} cards.merged → mergeCards
  owner: board.reducer

EXTRACTED PREDICATE
  ${extracted.property}?: number (${protocolFile}:${extracted.fieldLine})
${guardLines}
  guard semantics: ${extracted.semantics}
  JavaScript partition: ${extracted.abstractValues.join(' | ')}

HUMAN INTENT
  A card is live iff it has no deletion timestamp.
  Deleted cards cannot participate in merge.

ALLOY RESULT
  SAT: implementation and intent disagree
  minimal witness: ${witness.atom}.${witness.property} = ${witness.value}

REAL REDUCER REPLAY
  valid protocol events: ${replayed.allEventsValid ? 'yes' : 'no'}
  abstract witness reached: ${replayed.witnessReached ? 'yes' : 'no'}
  invalid merge changed state: ${replayed.changed ? 'yes' : 'no'}
  deleted source merged: ${replayed.mergedDeletedSource ? 'yes' : 'no'}
${replayed.trace.map((step) => `  ${step}`).join('\n')}

VERDICT
  FAIL cards-live: candidate treats deletedAt=0 as live.
  Evidence: TypeScript AST → Alloy counterexample → real reducer replay.`)

  console.log(`

PAIRED CONTROL
  faulty guard: ${extracted.semantics}
    Alloy: SAT disagreement
    real reducer changes invalid state: ${replayed.changed ? 'yes' : 'no'}
  corrected guard: ${fixed.extracted.semantics}
    Alloy: ${fixed.witness ? 'SAT disagreement' : 'UNSAT disagreement'}
    real reducer changes invalid state: ${fixed.replayed.changed ? 'yes' : 'no'}

CONTROL VERDICT
  ${!fixed.witness && !fixed.replayed.changed ? 'PASS' : 'FAIL'} same intent distinguishes faulty and corrected implementations.`)
}

function correctedReducer(source: string) {
  const corrected = source
    .replace('    || target.deletedAt\n', '    || target.deletedAt !== undefined\n')
    .replace('      || source.deletedAt\n', '      || source.deletedAt !== undefined\n')
  if (corrected === source) throw new Error('Could not construct corrected control')
  return corrected
}

const baseReducer = gitShow(baseRef, reducerFile)
const candidateReducer = gitShow(candidateRef, reducerFile)
const protocol = gitShow(candidateRef, protocolFile)
const extracted = extractPredicate(baseReducer, candidateReducer, protocol)
const witness = await solve(generatedAlloyModel(extracted))
if (!witness) throw new Error('Expected the candidate predicate to disagree with intent')
const replayed = await replay(witness)
const fixedReducer = correctedReducer(candidateReducer)
const fixedExtracted = extractPredicate(baseReducer, fixedReducer, protocol)
const fixedWitness = await solve(generatedAlloyModel(fixedExtracted))
const fixedReplayed = await replay(witness, fixedReducer)
printReport(extracted, witness, replayed, {
  extracted: fixedExtracted,
  witness: fixedWitness,
  replayed: fixedReplayed,
})
if (
  !replayed.allEventsValid
  || !replayed.witnessReached
  || !replayed.changed
  || !replayed.mergedDeletedSource
  || fixedWitness
  || fixedReplayed.changed
) {
  process.exitCode = 1
}
