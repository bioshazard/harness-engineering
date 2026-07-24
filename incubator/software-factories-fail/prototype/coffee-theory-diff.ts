/**
 * PROTOTYPE: Test whether a small theory diff can be extracted without an LLM.
 *
 * Usage:
 *   bun incubator/software-factories-fail/prototype/coffee-theory-diff.ts \
 *     tmp/coffee-instant master origin/codex/187-merge-existing-cards
 */
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import * as ts from 'typescript'

import { coffeeMergeIntent } from './coffee-merge-intent.ts'

type ModuleId =
  | 'board.interaction'
  | 'board.presentation'
  | 'board.session'
  | 'board.protocol'
  | 'board.reducer'
  | 'board.projection'
  | 'board.replica'
  | 'board.transport'

type NodeKind = 'module' | 'interface' | 'command' | 'event' | 'state-field' | 'transition'
type EdgeKind = 'owns' | 'exposes' | 'emits' | 'handles' | 'implemented-by'

type TheoryNode = {
  id: string
  kind: NodeKind
  label: string
  detail?: string
  module?: ModuleId
}

type TheoryEdge = {
  id: string
  kind: EdgeKind
  source: string
  target: string
}

type Theory = {
  ref: string
  nodes: Map<string, TheoryNode>
  edges: Map<string, TheoryEdge>
}

const filesByModule: Record<ModuleId, string[]> = {
  'board.interaction': [
    'src/features/p2p-board/P2PBoardPage.tsx',
    'src/features/p2p-board/components/BoardAgendaCardView.tsx',
    'src/features/p2p-board/components/BoardCard.tsx',
    'src/features/p2p-board/components/ExistingCardMergePanel.tsx',
  ],
  'board.presentation': [
    'src/features/p2p-board/lib/boardPresentation.ts',
  ],
  'board.session': [
    'src/features/p2p-board/lib/useP2PBoard.ts',
  ],
  'board.protocol': [
    'src/features/p2p-board/lib/p2pProtocol.ts',
    'src/features/p2p-board/lib/p2pProtocolValidation.ts',
  ],
  'board.reducer': [
    'src/features/p2p-board/lib/p2pProtocolReducers.ts',
  ],
  'board.projection': [
    'src/features/p2p-board/lib/p2pBoardProjection.ts',
  ],
  'board.replica': [
    'src/features/p2p-board/lib/p2pYjsReplica.ts',
  ],
  'board.transport': [
    'src/features/p2p-board/lib/useP2PTransport.ts',
    'src/features/p2p-board/lib/p2pFullMeshTransport.ts',
  ],
}

const evidenceFileOwners: Record<string, ModuleId> = {
  'src/features/p2p-board/components/BoardCard.test.tsx': 'board.interaction',
  'src/features/p2p-board/lib/boardPresentation.test.ts': 'board.presentation',
  'src/features/p2p-board/lib/p2pProtocol.test.ts': 'board.reducer',
  'src/features/p2p-board/lib/useP2PBoard.test.tsx': 'board.session',
  'src/shared/styles/index.css': 'board.interaction',
}

const repository = resolve(process.argv[2] ?? 'tmp/coffee-instant')
const baseRef = process.argv[3] ?? 'master'
const candidateRef = process.argv[4] ?? 'origin/codex/187-merge-existing-cards'

function git(args: string[]) {
  return execFileSync('git', args, {
    cwd: repository,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function sourceAt(ref: string, file: string) {
  try {
    return git(['show', `${ref}:${file}`])
  } catch {
    return undefined
  }
}

function addNode(theory: Theory, node: TheoryNode) {
  theory.nodes.set(node.id, node)
}

function addEdge(theory: Theory, kind: EdgeKind, source: string, target: string) {
  const id = `${kind}:${source}->${target}`
  theory.edges.set(id, { id, kind, source, target })
}

function propertyName(node: ts.PropertyName | undefined) {
  if (!node) return undefined
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNumericLiteral(node)) return node.text
  return undefined
}

function literalDiscriminant(node: ts.TypeNode, name: string): string | undefined {
  if (!ts.isIntersectionTypeNode(node)) return undefined
  for (const part of node.types) {
    if (!ts.isTypeLiteralNode(part)) continue
    for (const member of part.members) {
      if (!ts.isPropertySignature(member) || propertyName(member.name) !== name || !member.type) continue
      if (ts.isLiteralTypeNode(member.type) && ts.isStringLiteral(member.type.literal)) return member.type.literal.text
    }
  }
  return undefined
}

function nearestCommand(node: ts.Node): string | undefined {
  let current: ts.Node | undefined = node
  while (current) {
    if (ts.isPropertyAssignment(current)) return propertyName(current.name)
    current = current.parent
  }
  return undefined
}

function unwrapObjectLiteral(expression: ts.Expression): ts.ObjectLiteralExpression | undefined {
  if (ts.isObjectLiteralExpression(expression)) return expression
  if (
    ts.isSatisfiesExpression(expression)
    || ts.isAsExpression(expression)
    || ts.isParenthesizedExpression(expression)
  ) return unwrapObjectLiteral(expression.expression)
  return undefined
}

function extractFile(theory: Theory, module: ModuleId, file: string, text: string) {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const moduleNode = `module:${module}`
  const fileNode = `symbol:file:${file}`
  addNode(theory, { id: fileNode, kind: 'module', label: file, module })
  addEdge(theory, 'implemented-by', moduleNode, fileNode)

  const visit = (node: ts.Node) => {
    if (ts.isTypeAliasDeclaration(node) && node.name.text === 'BoardCommands' && ts.isTypeLiteralNode(node.type)) {
      const interfaceId = 'interface:board-session.commands'
      addNode(theory, { id: interfaceId, kind: 'interface', label: 'BoardSession.commands', module })
      addEdge(theory, 'exposes', moduleNode, interfaceId)
      for (const member of node.type.members) {
        if (!ts.isPropertySignature(member)) continue
        const name = propertyName(member.name)
        if (!name) continue
        const id = `command:${name}`
        addNode(theory, {
          id,
          kind: 'command',
          label: name,
          detail: member.type?.getText(source).replace(/\s+/g, ' '),
          module,
        })
        addEdge(theory, 'exposes', interfaceId, id)
      }
    }

    if (ts.isTypeAliasDeclaration(node) && node.name.text === 'P2PDomainEvent') {
      const variants = ts.isUnionTypeNode(node.type) ? node.type.types : [node.type]
      for (const variant of variants) {
        const event = literalDiscriminant(variant, 'type')
        if (!event) continue
        const id = `event:${event}`
        addNode(theory, { id, kind: 'event', label: event, module })
        addEdge(theory, 'owns', moduleNode, id)
      }
    }

    if (ts.isTypeAliasDeclaration(node) && node.name.text === 'ProtocolCard' && ts.isTypeLiteralNode(node.type)) {
      for (const member of node.type.members) {
        if (!ts.isPropertySignature(member)) continue
        const name = propertyName(member.name)
        if (!name) continue
        const id = `state-field:ProtocolCard.${name}`
        addNode(theory, {
          id,
          kind: 'state-field',
          label: `ProtocolCard.${name}`,
          detail: member.type?.getText(source).replace(/\s+/g, ' '),
          module,
        })
        addEdge(theory, 'owns', moduleNode, id)
      }
    }

    if (
      ts.isVariableDeclaration(node)
      && ts.isIdentifier(node.name)
      && node.name.text === 'domainReducers'
      && node.initializer
    ) {
      const reducers = unwrapObjectLiteral(node.initializer)
      for (const member of reducers?.properties ?? []) {
        if (!ts.isPropertyAssignment(member)) continue
        const event = propertyName(member.name)
        if (!event) continue
        const transitionId = `transition:${event}`
        addNode(theory, { id: transitionId, kind: 'transition', label: event, module })
        addEdge(theory, 'owns', moduleNode, transitionId)
        addEdge(theory, 'handles', transitionId, `event:${event}`)
      }
    }

    if (
      ts.isCallExpression(node)
      && ts.isIdentifier(node.expression)
      && node.expression.text === 'publish'
      && node.arguments[0]
      && ts.isStringLiteral(node.arguments[0])
    ) {
      const command = nearestCommand(node)
      if (command) addEdge(theory, 'emits', `command:${command}`, `event:${node.arguments[0].text}`)
    }

    ts.forEachChild(node, visit)
  }

  visit(source)
}

function extractTheory(ref: string): Theory {
  const theory: Theory = { ref, nodes: new Map(), edges: new Map() }
  for (const module of Object.keys(filesByModule) as ModuleId[]) {
    addNode(theory, { id: `module:${module}`, kind: 'module', label: module, module })
    for (const file of filesByModule[module]) {
      const text = sourceAt(ref, file)
      if (text !== undefined) extractFile(theory, module, file, text)
    }
  }
  return theory
}

function changedFiles() {
  return git(['diff', '--name-only', `${baseRef}...${candidateRef}`])
    .trim()
    .split('\n')
    .filter(Boolean)
}

function modulesForFiles(files: string[]) {
  const modules = new Set<ModuleId>()
  for (const [module, ownedFiles] of Object.entries(filesByModule) as [ModuleId, string[]][]) {
    if (ownedFiles.some((file) => files.includes(file))) modules.add(module)
  }
  for (const file of files) {
    const owner = evidenceFileOwners[file]
    if (owner) modules.add(owner)
  }
  return [...modules].sort()
}

function compareNodes(base: Theory, candidate: Theory) {
  const added = [...candidate.nodes.values()].filter((node) => !base.nodes.has(node.id))
  const removed = [...base.nodes.values()].filter((node) => !candidate.nodes.has(node.id))
  const changed = [...candidate.nodes.values()].filter((node) => {
    const previous = base.nodes.get(node.id)
    return previous && JSON.stringify(previous) !== JSON.stringify(node)
  })
  return { added, removed, changed }
}

function compareEdges(base: Theory, candidate: Theory) {
  return {
    added: [...candidate.edges.values()].filter((edge) => !base.edges.has(edge.id)),
    removed: [...base.edges.values()].filter((edge) => !candidate.edges.has(edge.id)),
  }
}

function printNodes(prefix: string, nodes: TheoryNode[]) {
  for (const node of nodes.sort((left, right) => left.id.localeCompare(right.id))) {
    const detail = node.detail ? `: ${node.detail}` : ''
    console.log(`${prefix} ${node.kind} ${node.label}${detail}`)
  }
}

function printEdges(prefix: string, edges: TheoryEdge[]) {
  for (const edge of edges.sort((left, right) => left.id.localeCompare(right.id))) {
    console.log(`${prefix} ${edge.source} --${edge.kind}--> ${edge.target}`)
  }
}

const base = extractTheory(baseRef)
const candidate = extractTheory(candidateRef)
const nodeDiff = compareNodes(base, candidate)
const edgeDiff = compareEdges(base, candidate)
const files = changedFiles()
const actualChangedModules = modulesForFiles(files)

console.log('# Coffee theory diff')
console.log()
console.log(`Base: ${baseRef}`)
console.log(`Candidate: ${candidateRef}`)
console.log()
console.log('## Declared change intent')
console.log()
console.log(coffeeMergeIntent.purpose)
console.log()
console.log(`Transition owner: ${coffeeMergeIntent.transitionOwner}`)
console.log()
console.log('Preconditions:')
for (const item of coffeeMergeIntent.preconditions) console.log(`- ${item.id}: ${item.statement}`)
console.log()
console.log('Postconditions:')
for (const item of coffeeMergeIntent.postconditions) console.log(`- ${item.id}: ${item.statement}`)
console.log()
console.log('## Extracted theory diff')
console.log()
printNodes('+', nodeDiff.added)
printNodes('-', nodeDiff.removed)
printNodes('~', nodeDiff.changed)
printEdges('+', edgeDiff.added)
printEdges('-', edgeDiff.removed)
console.log()
console.log('## Module propagation')
console.log()
for (const module of coffeeMergeIntent.expectedChangedModules) {
  console.log(`${actualChangedModules.includes(module as ModuleId) ? 'PASS' : 'MISS'} changed ${module}`)
}
for (const module of coffeeMergeIntent.expectedUnchangedModules) {
  console.log(`${actualChangedModules.includes(module as ModuleId) ? 'FAIL' : 'PASS'} unchanged ${module}`)
}
console.log()
console.log('Changed files outside the declared module map:')
const knownFiles = new Set(Object.values(filesByModule).flat())
for (const file of Object.keys(evidenceFileOwners)) knownFiles.add(file)
const unknownFiles = files.filter((file: string) => !knownFiles.has(file))
if (unknownFiles.length === 0) console.log('- none')
else for (const file of unknownFiles) console.log(`- ${file}`)
