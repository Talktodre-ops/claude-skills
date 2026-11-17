# Corpus evidence

The skeleton in this skill was measured, not asserted. Thirteen videos with native
captions from one creator, pulled 2026-11-17.

| Metric | Range | Average |
|---|---|---|
| Duration | 60s to 85s | 65s, with 9 of 13 at exactly 60 or 61s |
| Word count | 149 to 244 | 187 |
| Words per minute | 149 to 195 | 174 |
| Views | 54,300 to 1,400,000 | 26x spread |
| Like rate | 15.1% to 19.4% | 17.5% |

The two numbers that justify the skill are the last two. Reach varied 26x while
engagement rate varied by 4.3 points, from a museum visit to a coachbuilt one-off.
Topic decides who sees it. Format decides what they do with it.

Other measured features:

- 13 of 13 openings were a claim about the subject's identity. None introduced the
  creator, the channel, or the episode.
- 12 of 13 contained a "but" turn.
- 8 of 13 asked the viewer a question at some point.
- 13 of 13 ended without a call to action.
- 5 of 13 carried an explicit self-deprecating line.

The full transcript corpus and the device-by-device breakdown were produced in a
working folder outside this repo, since the material is a third party's writing
and does not belong in a published skills repo. Recreate it with:

    yt-dlp --write-subs --sub-langs all --skip-download <video-url>

Then strip the WEBVTT timestamps before counting anything.

Caveat: these are automatic captions. They contain artefacts ("B M W." with stray
spaces, "D I Y." for DIY). Clean them before quoting.
