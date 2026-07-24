module coffee_merge_intent

abstract sig Card {}
one sig Source, Target extends Card {}

one sig Before {
  deletedAt: Card -> lone Int
}

pred live[card: Card] {
  no Before.deletedAt[card]
}

pred intendedMergeAllowed {
  all card: Source + Target | live[card]
}
