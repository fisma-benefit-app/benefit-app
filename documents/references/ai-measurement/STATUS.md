# Measurement reference handoff

The reference is a source-derived draft awaiting independent expert review.
It supports the step before MCP writes: turning requirements, screenshots, or
observed tasks into a measurement draft with evidence and open questions.

The [MCP guide](../../../mcp/README.md) covers the local demo and the tools for
reading and saving measurements. The original
[fork PR #3](https://github.com/juusokarjanlahti/benefit-app/pull/3) records the
history of the reference. The upstream review targets `chore/mcp-handoff`.

## Recorded validation

- Version 0.1.1 scored 19/19 text interpretation cases and 49/49 decision fields.
  The original 0.1.0 artifacts preserve its 18/19 cases and 48/49 fields.
  See [evaluation results](evaluation-results.md) for what the checks cover.
- The full ISO standard, independent expert review, and unseen-image evaluation
  remain outstanding. See the [open questions](open-questions.md) for specific
  interpretation and implementation gaps.
- The MCP can read multilayer analysis (MLA) trees. Its creation tool currently
  accepts top-level non-MLA components. Keep MLA drafts intact for review.

## Frozen login case

The [Benefit login first pass](case-studies/benefit-login-2026-11-26/README.md)
was frozen before professional review. It proposes eight core login elements
and leaves shared header allocation and several interpretations open. It has
no final function-point total or independent baseline. The trial did not save
a Benefit project.

1. Obtain the scope manager's independent count using the same login states,
   shared header scope, and MLA convention. Record what evidence and AI output
   the reviewer saw.
2. Compare the function inventory, exclusions, reference counts, defaults, and
   layer allocation. Record disagreements and whether they reflect scope,
   interpretation, or an error.
3. Preserve the frozen answer. Record findings separately, version the guide
   where appropriate, and add reviewed regression cases before expanding to
   another unseen case.
