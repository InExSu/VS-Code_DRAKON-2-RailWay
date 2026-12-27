# DRAKON Railway

> [!IMPORTANT]
> **This project is archived.** The standalone DRAKON Railway extension is no longer developed. Railway view is now part of [VSCode-DRAKON](https://github.com/InExSu/VSCode-DRAKON) ([install from VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=InExSu.vscode-drakon)). Railway history and releases remain available for compatibility.

![Version](https://img.shields.io/badge/version-0.1.3-blue)

[Русский](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/blob/main/README.md) · **English**

**[Download DRAKON Railway 0.1.3 (.vsix)](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/releases/download/v0.1.3/drakon-2-railway-0.1.3.vsix)** · [All releases](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/releases)

<img src="https://raw.githubusercontent.com/InExSu/VS-Code_DRAKON-2-RailWay/main/assets/red-dragon-railway-buran-right.png" alt="Red dragon with a game controller and Buran above a railway" width="650">

Illustration generated at the project owner’s request.

Local railway visualization of DRAKON: control modes and silhouette branches are stations, actual connections are tracks, decisions are switches. No document is sent to a server; no source code or DSL expressions are executed.

## Try it

1. Download the verified VSIX from a successful [CI run](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/actions/workflows/ci.yml) artifact (extract ZIP), or [download the published 0.1.3 VSIX](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/releases/download/v0.1.3/drakon-2-railway-0.1.3.vsix).
2. In VS Code open Extensions → … → Install from VSIX. Ordinary maps work on Windows/Linux/macOS in principle.
3. Open a `.dsl`, `.drakon` or `.drakon.json` file, right-click its tab → Reopen Editor With… → DRAKON Railway. It does not replace the text editor or DRAKON Preview by default.
4. Download the [complete DrakonHub hierarchy example](https://github.com/InExSu/claude-skills/tree/61e56b0f55f7ceaef191e9541b92fab30a09551d/drakonhub/examples/hierarchy) with adjacent DSL/native/model files. Open `order.dsl`: NEW → CHECKING → SHIP/REJECT. Select CHECKING, open fulfillment, then stock or payment. The parent button returns to the previous map.
5. Wheel/± zoom; drag background to pan; fit restores the whole map. Select a station or track (mouse or keyboard) to inspect its original labels, guards and ordered actions.

## Snake / Straighten (0.1.1)

**Змейка** (Snake) wraps a long track into rows based on the actual editor width: first row left to right, next right to left. Short vertical rails join row ends only where a real source transition exists. Graphical arrowheads are omitted in both modes; directions remain in transition details. Resizing recomputes the columns. **Выпрямить** (Straighten) restores the original straight layout. Use ±/wheel zoom and background drag to move downward; Fit shows the entire graph. Conditions, transition directions (in details), child navigation and selected station/track remain available. Branching and cyclic graphs use extra routed tracks around rows; complex routes may cross, not implying additional connections. Select a track for its exact guard/direction. Very narrow editors use one column. No source writes.

<img src="https://raw.githubusercontent.com/InExSu/VS-Code_DRAKON-2-RailWay/main/assets/railway-single-0.1.2.png" alt="DRAKON Railway snake layout using single track lines" width="900">

## Single track lines (0.1.2)

Each transition uses a single visible line in both layouts instead of decorative double rails. The wide transparent hit area and selection highlight are retained. Distinct transitions sharing endpoints are not merged: guards, direction, details and keyboard selection remain independent. No arrowheads.

When notified of an external edit to a local UTF-8 file, the viewer reads the current bytes of the already-open clean source where the OS supports no-follow reads. An unsaved text buffer always takes precedence; on other platforms updates follow VS Code document events. Read, encoding and size errors are displayed without modifying the source.

## Optimize / Original view (0.1.3)

**Оптимизировать** (Optimize) searches for a layout with fewer visible track crossings in both straight and Snake modes. The dispatch panel shows the before/after crossing count. Ranks and Snake bands are preserved; only station order within each column is varied. All source transitions, guards, actions and directions remain unchanged. Scoring uses rendered SVG segments (curves approximated within 0.25 canvas units), track overlap, station intrusions and estimated label bounds. A candidate must strictly lower crossings without increasing overlap or obstructions; bends and length break ties. If there are no crossings or no better candidate is found, the map stays unchanged. Bounded search (up to 100 nodes, 120 edges and 24 candidates), not proof of a global optimum. **Исходный вид** (Original view) restores the exact baseline layout for the current mode. Resizing Snake reruns the search. Distinct edges are never removed or merged; crossings are not connections.

Actual DrakonHub fixture `fulfillment.dsl`: 2 crossings → 0.

<img src="https://raw.githubusercontent.com/InExSu/VS-Code_DRAKON-2-RailWay/main/assets/railway-optimize-before.png" alt="Original view with two crossings" width="900">
<img src="https://raw.githubusercontent.com/InExSu/VS-Code_DRAKON-2-RailWay/main/assets/railway-optimize-after.png" alt="Optimized view with zero crossings" width="900">

## Semantics and limits

The exact `$ Управляющее состояние` dispatcher uses `= MODE` as stations; tracks derive from actual routes to `Переход: MODE`, and `Итог:` denotes a terminal. An initial mode is not guessed without a model contract. Ordinary algorithms display structural flow: branches, action stops, decision switches, explicit returns and parallel tracks. Loop brackets and joins do not establish execution counts or scheduling.

Native format: DrakonHub JSON with `type: drakon` and `items`. DSL supports canonical indentation and markers `# @ ? да: нет: $ = ~ ^ + & << >> > % !par !pause !timer !ctrl !endctrl`. Unsupported callouts, escaped text and unknown structures require native input. This is a structural viewer, not a general DSL compiler or complete DrakonHub validator.

Hierarchy v1 uses local sibling `hierarchy.json`, `<machine>.dsl/.drakon` and `<machine>.model.json` files. Child navigation resolves actual insertion labels through `calls`, and the entry mode through `initialMode`. No arbitrary paths/symlinks; limit 64 machines, 4 MB and depth 16. If O_NOFOLLOW is unavailable (Windows), hierarchy disclosure is disabled; ordinary single maps still work. Concurrent groups and compositions are not expanded.

No implied moving trains, real time, resources, scheduling or proof of correctness. Use [drakonhub](https://github.com/InExSu/claude-skills/tree/master/drakonhub) and [drakon-4-code](https://github.com/InExSu/claude-skills/tree/master/drakon-4-code) for independent verification. See [DRAKON](https://drakon.su/) and [DrakonHub](https://drakonhub.com/).

## Build and verify

Node 24: `npm ci --ignore-scripts --no-audit --no-fund`, `npm test`, `npx --no-install playwright install chromium`, `npm run test:browser`, `npm run package`. Packaging checks an exact file allowlist and source bytes, emits SHA256; use `npm run verify:vsix` to recheck. Actual desktop VS Code: `npm run test:desktop` (headless Linux: `xvfb-run -a npm run test:desktop`). CI tests stable and 1.85.0 using a disposable profile. Runtime has no npm dependencies; dev dependency/browser installation needs network.
Native and DSL fixtures pinned to claude-skills 61e56b0f55f7ceaef191e9541b92fab30a09551d. Desktop Windows/macOS have not been independently tested.

## Release

Bump package.json/package-lock.json versions, update docs, and merge a verified ordinary PR. A separate main commit adding **only** `.github/release-requests/vX.Y.Z.json` containing `{"version":"X.Y.Z"}` requests GitHub Release of the checked VSIX. Owner InExSu only; no existing tag/release overwrite. Ordinary PRs never publish releases; Marketplace publishing is requested separately.


### Publish an existing released VSIX to Visual Studio Marketplace

Create a Trusted Publishing policy in publisher **InExSu** following the [official VS Code instructions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#publish-with-github-actions-and-trusted-publishing): Repository owner — `InExSu`, Repository — `VS-Code_DRAKON-2-RailWay`, Workflow — `marketplace.yml`, Environment — empty.

Only after a successful GitHub Release and explicit owner approval, create a separate main commit adding **only** `.github/marketplace-requests/vX.Y.Z.json` with `version`, `tagSha` (40 hex), `digest` (SHA-256 without prefix), and `size` (number of bytes of the original GitHub Release VSIX). All four fields are required and the version must match package.json. The workflow verifies owner, exact tag, published non-draft release, asset names/sizes/digests/checksum, downloads that exact VSIX, and verifies contents against tagged source. A separate OIDC job publishes **those same bytes** using pinned vsce 4.1.1; no rebuild or PAT. Ordinary PRs, updates and GitHub Releases never invoke Marketplace publishing.

For a failed Marketplace job, correct the cause and use Re-run failed jobs on the same run as the owner. If the version already exists, verify the published listing; do not overwrite the tag or GitHub Release. The [Marketplace listing](https://marketplace.visualstudio.com/items?itemName=InExSu.drakon-2-railway) is available after publication.
