# Browser Lean for Bagrut proofs

**Check** verifies a supported goal on the student's device from the selected part's givens and the student's cited rows. A kernel certificate for the published goal earns the green completion mark. Reversed equalities and reordered citations are supported. Rounded answers and rules outside the current coverage continue through the established exam checker. Viewing the worked solution in the exam page does not earn credit.

* [Geometry.lean](Geometry.lean) defines points in the real plane and proves properties of lengths, perpendicular lines, areas, cosines, angles and congruence. The selected part supplies its positional and circle hypotheses. Drawing coordinates cannot supply a measured length.
* [Incidence.lean](Incidence.lean) checks proofs using radii, side equalities, SSS and kites with about 50 MB of initial files. The proof is valid for any symmetric assignment of lengths, including Euclidean distance. Exact real arithmetic loads about 249 MB of additional Mathlib files when needed.
* Each row has its own theorem with only the cited evidence. A final theorem composes the proofs and establishes the published goal. Its axiom report is checked. An error, a missing declaration or a dependency on `sorryAx` prevents verification.
* A Web Worker runs the compiler in an isolated document. Browsers requiring top-level isolation offer a separate checking tab. Only static files travel over the network.

The engine and core files are pinned to `a8aed095534e67061e2626b94e8e69193099091d`. [mathlib-integrity.js](mathlib-integrity.js) holds the SHA-256 digest of every Mathlib pack and its inventory. The worker verifies each download and caches it when storage allows. [Upstream runtime and library files](https://github.com/live-codes/browser-lean/tree/a8aed095534e67061e2626b94e8e69193099091d)

From the Bagrut repository run `node tests/browser-lean.mjs` for translation and citation controls and `node tests/exam-proof.mjs` for the exam corpus. Serve the parent of the sibling `bagrut/` and `website/` directories on localhost to use the actual player.

To rebuild the Mathlib layer, run the following Lean command after the imports in Geometry.lean. Save its output and pass the upstream Mathlib directory and output file to `tools/pack-geometry-library.py`. The site serves the imported modules and caches their packs for later checks.

```lean
run_cmd do
  let all := (← Lean.getEnv).header.moduleNames
  Lean.logInfo ("CERTDEPS " ++ String.intercalate "," (all.toList.map toString))
```
