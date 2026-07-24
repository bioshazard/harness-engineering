export type ClaimStatus = 'supported' | 'unknown' | 'violated'

export type ReviewEvidence = {
  kind: 'execution' | 'model' | 'mutation' | 'source'
  tool: string
  summary: string
}

export type ReviewClaim = {
  id: string
  statement: string
  operation: string
  owner: string
  status: ClaimStatus
  witness?: unknown
  evidence: ReviewEvidence[]
  assumptions: string[]
  unmodeled: string[]
}
