---
name: plain-voice
description: How to write documents, plans, client messages, specs and replies so they read like a person wrote them, not a model. Plain words, short sentences, no bold lead-ins, no field names or API terms for non-technical readers, one total instead of internal splits, a TL;DR where people must act. Load before writing or rewriting anything another person will read (a doc, a workflow, a proposal, a client email, a PR description, a status update), and when asked to make text "less AI", "plainer" or "more human". Pairs with dre-house-rules, which bans em dashes and the AI filler words.
---

# Plain voice

Write like a capable person explaining something to a colleague across a table. The reader should never feel the text was generated. They should feel it was written for them, by someone who knows the work.

This skill is the "how". `dre-house-rules` holds the hard bans (no em dashes, the banned filler words). Both apply.

## The test

Read the sentence out loud. If you would not say it that way to the reader's face, rewrite it. If a sentence could sit in any document about any product, it is filler: cut it or make it specific.

## Rules

**Talk about what people see and do, not how it is built.** The reader cares that "we add the paid-partnership tag when we post". They do not care which API field does it. Field names, endpoints, table names and internal labels belong in engineering docs only.

> Before: Partnership label through the API: yes, `is_paid_partnership` at publish.
> After: We add the paid-partnership tag when we post.

**No bold lead-ins.** A numbered step is a sentence that starts with the action. A run of bold labels followed by fragments is the most obvious model tell.

> Before: **Pay up front.** The full amount is held.
> After: Pay up front. We hold the money until the posts are live.

**Short sentences, everyday words.** Prefer "spot" to "place allocation", "goes back" to "is refunded to the originating payment method", "confirmed live" to "verified". Use contractions where speech would ("it's", "don't", "they'll").

**Say it once.** No summary of the section that was just read, no "This means that", no "In short". End when the point is made.

**Show the reader the total, keep the split inside.** Customers see what something costs, with tax on its own line. How the money divides between parties is an internal record, not a line on their screen.

**Lead with what they must do.** Where the reader has to act, open with a TL;DR: what, and by when. Then the short lists.

> Before: Seven decisions keep the build on its dates. The first four are needed by...
> After: TL;DR: four answers by Monday 7 December, three by Friday 11 December.

**Tables only for real comparisons,** and with plain column names ("Ready for the pilot?", "What to know"), never "Capability" or "Native support". If a column only matters to engineers, drop it.

**Name the uncertain thing plainly.** "We need to confirm the tag works on Reels" beats "behaviour on this surface is unverified".

**People, not systems, as the subject.** "The team reviews appeals" rather than "appeals are subject to human review". Active voice by default.

## Patterns to cut on sight

- Bold label, colon, fragment, repeated down a list.
- "Not X, but Y" and "It's not just X, it's Y" constructions.
- Triplets added for rhythm ("fast, simple and reliable") when one word is true.
- Parenthetical asides in every sentence.
- Headings like "What this means for...", "Key takeaways", "Overview".
- Sentences that explain why the document exists.
- Abstract nouns stacked together ("capability enablement", "verification flow orchestration").
- Hedging stacks ("may potentially", "could possibly help to").

## Before you hand it over

1. Read each section aloud. Fix anything you would not say.
2. Strip every field name, code term and internal label the reader would not use themselves.
3. Remove bold except true labels such as a table header or a form field.
4. Check every number, date and name is specific.
5. Where the reader must act, a TL;DR comes first.
