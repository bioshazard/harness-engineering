-------------------------- MODULE CoffeeArrivalOrder --------------------------
EXTENDS FiniteSets, Integers, Sequences

Peers == {"a", "b"}
Events == {"merge", "update"}

VARIABLE orders

vars == <<orders>>

SeqSet(seq) == {seq[index] : index \in 1..Len(seq)}

Init ==
  orders = [peer \in Peers |-> <<>>]

Receive(peer, event) ==
  /\ peer \in Peers
  /\ event \in Events \ SeqSet(orders[peer])
  /\ orders' = [orders EXCEPT ![peer] = Append(@, event)]

Next ==
  \E peer \in Peers, event \in Events:
    Receive(peer, event)

Spec ==
  Init /\ [][Next]_vars

TypeInvariant ==
  /\ orders \in [Peers -> Seq(Events)]
  /\ \A peer \in Peers:
    /\ Len(orders[peer]) <= 2
    /\ Cardinality(SeqSet(orders[peer])) = Len(orders[peer])

Complete ==
  \A peer \in Peers: SeqSet(orders[peer]) = Events

NaiveResult(order) ==
  IF order = <<"merge", "update">> THEN "original" ELSE "stale"

CanonicalResult(order) ==
  IF SeqSet(order) = Events THEN NaiveResult(<<"merge", "update">>) ELSE "partial"

NaiveConvergence ==
  ~Complete \/ NaiveResult(orders["a"]) = NaiveResult(orders["b"])

CanonicalConvergence ==
  ~Complete \/ CanonicalResult(orders["a"]) = CanonicalResult(orders["b"])

=============================================================================
