# Signal Logic Map

## Layer 1 — Context Signal
អានពី:
- price vs daily open
- price vs EQ
- premium / discount
- structural bias
- session posture
- macro/news tone
- contradiction state

Output:
- LONG CONTEXT
- SHORT CONTEXT
- RANGE CONTEXT
- NEUTRAL CONTEXT

## Layer 2 — Setup Signal
អានពី:
- prior-day sweep confirmed?
- reclaim / reject present?
- displacement strong enough?
- contradiction acceptable?
- session/news still usable?

Output:
- SETUP BUILDING
- WAIT FOR SWEEP
- WAIT FOR RECLAIM
- WAIT FOR REJECTION
- SETUP READY
- NO CLEAN SETUP

## Layer 3 — Execute Signal
អានពី:
- session active?
- news block?
- trigger present?
- setup gate pass?
- contradiction resolved enough?

Output:
- NO EXECUTE
- CONDITIONAL EXECUTE
- VALID EXECUTE
- BLOCKED

## Trader Instruction Mapping
- LONG / SHORT CONTEXT -> Watch context
- SETUP BUILDING -> Prepare only
- WAIT FOR SWEEP / RECLAIM / REJECTION -> Wait for trigger
- CONDITIONAL EXECUTE -> Prepare / monitor
- VALID EXECUTE -> Eligible now
- BLOCKED -> Stand down
