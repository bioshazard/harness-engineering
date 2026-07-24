module coffee_merge_lineage

sig Card {}

sig Board {
  mergedInto: Card -> lone Card
}

pred acyclic[board: Board] {
  no iden & ^(board.mergedInto)
}

pred weakMerge[
  pre: Board,
  post: Board,
  source: Card,
  target: Card
] {
  source != target
  no source.(pre.mergedInto)
  post.mergedInto = pre.mergedInto + source -> target
}

pred strictMerge[
  pre: Board,
  post: Board,
  source: Card,
  target: Card
] {
  weakMerge[pre, post, source, target]
  no target.(pre.mergedInto)
}

pred weakMergeCreatesCycle {
  some disj pre, post: Board |
    some disj source, target: Card {
      acyclic[pre]
      weakMerge[pre, post, source, target]
      not acyclic[post]
    }
}

assert StrictMergePreservesAcyclic {
  all disj pre, post: Board |
    all disj source, target: Card |
      acyclic[pre] and strictMerge[pre, post, source, target]
        implies acyclic[post]
}

run weakMergeCreatesCycle for exactly 2 Card, exactly 2 Board
check StrictMergePreservesAcyclic for exactly 4 Card, exactly 2 Board
