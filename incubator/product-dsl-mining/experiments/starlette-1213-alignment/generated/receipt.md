# Starlette #1213 Alignment Receipt

## Outcome

- Captured product decisions: 3 (56 plain-language words)
- Human-authored formal artifacts: 0
- Case-specific compiler rules: 0
- New shared compiler: 160 lines
- Case-specific harness: 452 lines
- Actual repository states checked: 5
- Acceptable implementations accepted: 2/2
- Base and semantic mutants rejected: 3/3
- Unsupported claims: 0

## Decision trace

| Human answer | Generated capsule | Claim |
| --- | --- | --- |
| Yes. Startup creates resources for requests and shutdown, so all three must use the same event loop. | `capability-context-loop-affinity` | Startup, requests, and shutdown inside one client context share event-loop identity. |
| Yes. Startup and shutdown must use the same task so one task can enter and exit an application task group. | `leaf-lifespan-task-affinity` | Lifespan startup and shutdown share task identity. |
| A reused client starts a fresh lifespan context. Requests outside a client context must not reuse its closed portal. | `overlay-context-freshness` | Separate client contexts and outside requests do not retain a closed context identity. |

## Repository evidence

| State | Verdict | Commit or patch |
| --- | --- | --- |
| base | invalid | `d222b87cb460` |
| generated-candidate | valid | `candidate.patch` |
| historical-alternative | valid | `7560e6ffac9e` |
| mutant-new-portal-per-request | invalid | `candidate.patch` + `new-portal-per-request.patch` |
| mutant-retain-closed-portal | invalid | `candidate.patch` + `retain-closed-portal.patch` |

## Conclusion

The clamp transferred behaviorally: a generated patch and the historical implementation satisfy the same public contract while the base and two mutants fail. The product-neutral compiler contains no Starlette rules. The strongest reuse claim remains unproven because that shared compiler was extracted during this experiment rather than reused unchanged from React.

## Limits

- The implementation agent reconstructed both questions and plain answers from historical artifacts; no live human elicitation occurred.
- The same agent authored the question options, generated patch, integration adapter, and mutants.
- The historical target diff was already present in the mined corpus and was not blinded.
- The adapter and relevant existing TestClient tests run under asyncio, not Trio; cancellation and the complete Starlette suite remain out of scope.
- A third domain must reuse decision-compiler.ts unchanged before infrastructure amortization is credible.
