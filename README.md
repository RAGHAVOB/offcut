<p align="center"><img src="mark.svg" width="68" alt="" /></p>
<h1 align="center">Offcut Relay</h1>
<p align="center"><b>One job. Many scraps.</b></p>
<p align="center">A school needs 24 exhibition signs. The largest available offcut fits nine.<br>Four workshop agents compare what they can cut, pool the pieces and find a backup if a sheet disappears.</p>

<p align="center">
  <a href="https://offcut-relay-ten.vercel.app/"><b>Open the cutting studio</b></a> ·
  <a href="https://offcut-relay-ten.vercel.app/peer.html"><b>Try the peer console</b></a> ·
  <a href="https://offcut-relay-ten.vercel.app/agent-manifest.json">Inspect the manifest</a> ·
  <a href="#run-locally">Run locally</a>
</p>
<p align="center">
  <img alt="Browser runtime" src="https://img.shields.io/badge/runtime-browser-ccfb68?style=flat-square&labelColor=23272a">
  <img alt="No key needed for planning" src="https://img.shields.io/badge/planner-no_key_required-a69aff?style=flat-square&labelColor=23272a">
  <img alt="Scale SVG and JSON" src="https://img.shields.io/badge/export-SVG_%2B_JSON-7cd7df?style=flat-square&labelColor=23272a">
  <a href="LICENSE"><img alt="Apache 2.0" src="https://img.shields.io/badge/license-Apache_2.0-ffac72?style=flat-square&labelColor=23272a"></a>
</p>

![The studio shows a stack of three plywood layouts, with 9, 8 and 7 signs assigned to different workshops](studio.jpg)

## Try to break the plan

Open the [studio](https://offcut-relay-ten.vercel.app/) on a phone or laptop. The example runs immediately. No sign-up, model key or setup is required.

1. **Inspect S03.** Choose **2D**. Five rotated signs and two horizontal signs fit on the same offcut. Switch off rotation and run the agents to see the constraint change the result. Undo that edit.
2. **Switch off Form Studio.** Nine signs lose their allocated sheet. Bench Five takes over. All 24 still fit, though the new plan uses more plywood.
3. **Switch off Oak & Pin as well.** Only 16 pieces fit. The studio reports the missing eight. Undo the last change and open **Agent log** to inspect other possible outages.
4. **Export the plan.** Open the ZIP for a scale SVG per selected sheet and a JSON report with every rectangle's origin and dimensions.
5. **Use real measurements.** Choose **Add sheet**, tick **Exclude all sample stock**, then add your own offcuts. Save inventory before closing the tab. You can import that file in another session.

| Sample scenario | Placed | Pickups | Utilization |
| --- | ---: | ---: | ---: |
| All workshops available | 24 / 24 | 3 | 85.6% |
| Form Studio unavailable | 24 / 24 | 3 | 75.6% |
| Form Studio and Oak & Pin unavailable | 16 / 24 | 2 | 70.8% |

The four workshops are fictional examples. Each listing represents one pickup. The app plans cuts without reserving stock or driving equipment.

## Why a network?

A school, exhibition team or makerspace can know what it needs without knowing what every local shop has left. One shop might never bid on a 24-piece job if it can only supply seven. Here, a partial offer is useful. The coordinator sees how it complements the others, and a separate website can request a calculation through the public bridge.

The demonstration has two layers. **Local workers** bid for individual sheets and the solver allocates the job without a model. **The published agent network** lets a visitor's chosen model inspect results, consult an analyst and adjust a local quantity. Both paths use the same geometry.

| Component | Responsibility | Source |
| --- | --- | --- |
| Workshop bidder | Tests layouts using a single sheet and the request | [Worker](bid-worker.js) |
| Coordinator | Selects offers and computes shortfalls | [Solver](solver.js) |
| Analyst | Compares objectives and models individual outages | [Agent network](offcut.network.json) |
| Studio | Shows the stacked and flat views, edits and undo | [Interface](studio.js) · [Geometry](scene.js) |
| Action bridge | Exposes two public reads and keeps the write local | [Bridge](bridge/bridge-actions.js) |
| Peer client | Discovers a site, checks its catalog and requests a quote | [Client](peer.js) |
| Exporter | Packages SVG layouts and JSON in a ZIP in memory | [ZIP writer](zip.js) |

## Connect another website

Use the [peer console](https://offcut-relay-ten.vercel.app/peer.html) to request a public plan. Its default target is the same site. Enter another trusted installation's HTTPS origin to try a cross-origin request. The console asks before contacting it.

![Peer console showing two public reads and a 24-piece plan](peer.jpg)

The reusable [quote helper](peer.js) uses the reference action bridge. Copy the module and the adjacent [runtime](runtime/) directory into a client website. After a visitor approves the target origin and dimensions, call it from a browser module.

```js
import { quote } from './peer.js'

const { tools, report } = await quote('https://offcut-relay-ten.vercel.app', {
  width: 180,
  height: 90,
  quantity: 24
})
console.table(report.leastArea.allocations)
console.table(report.outages)
```

The helper fetches the [manifest](agent-manifest.json) without credentials, checks the declared network and bridge, opens a message channel, reads the catalog and requests a comparison. The bridge exposes public example stock only. Local inventory and the quantity update tool stay outside that interface.

For optional chat, choose **Ask agents → Model settings**. Use a supported router, model and your own key. Your provider receives your questions and any requested job data, and its charges may apply. Try “Which workshop can we lose and still finish?” or “Change the batch to 32 and compare the alternatives.” Use **Undo** to reverse a quantity edit.

## How the numbers work

All lengths are integer millimetres. The starter job uses 180 × 90 mm rectangles, a 3 mm gap and a 5 mm margin on each edge of 6 mm plywood. A bidder tries horizontal and vertical strips, varying the split between regular and rotated rows. Each offer includes feasible coordinates.

A bounded dynamic program keeps the best set of sheets at each achievable part count. It maximizes completed pieces first. For ties it minimizes selected sheet area or pickup count, using the other measure as a secondary criterion. The allocation is optimal for the bids supplied. The strip search can miss more complex two-dimensional packings.

For the opening plan, 24 × 180 × 90 = **388,800 mm²** of placed parts. The three selected sheets total **454,075 mm²**. That yields **85.6%** utilization. The rest includes trim, gaps and usable remnants. This is a geometric measure, not a claim about emissions or money saved.

## Run locally

Use Node.js 22 or newer. The static studio and tests have no package installation step.

```sh
git clone https://github.com/RAGHAVOB/offcut.git
cd offcut
node --test tests/solver.test.js
node serve.js
```

Open [localhost](http://127.0.0.1:4173/). To exercise the peer boundary, run a second copy on another port using `PORT=4174 node serve.js` (PowerShell uses `$env:PORT=4174` before `node serve.js`). Open the [second console](http://127.0.0.1:4174/peer.html) and enter `http://127.0.0.1:4173` as the target.

## Verify the release

The [tests](tests/solver.test.js) compare allocations to exhaustive subset enumeration, exercise 500 deterministic geometry cases, check outages and invalid input, and test scale and the public read boundary.

Run the current [challenge checker](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) from its repository with Chrome installed.

```sh
node conformance/check_site.mjs https://offcut-relay-ten.vercel.app/
```

Without a provider key the checker skips the live model request. A scripted test alone cannot certify that request.

## Practical limits

The planner handles one rectangular part size per job, up to 200 pieces and 24 sheets. The 3D stack previews at most four sheets. Use the sheet selector or export to inspect the rest. Verify measurements, stock condition, grain, kerf and machine settings before cutting. SVGs contain nominal outlines only.

## License and credits

Released under [Apache 2.0](LICENSE). The vendored browser runtime comes from the [Open Agentic Web reference project](https://github.com/cognizant-ai-labs/agentic-web). See its [license](runtime/LICENSE.txt) and [implementation notes](runtime/README.md).
