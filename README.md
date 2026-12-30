<p align="center"><img src="mark.svg" width="68" alt="" /></p>
<h1 align="center">Offcut Relay</h1>
<p align="center"><b>One job. Many scraps.</b></p>
<p align="center">A school needs 24 exhibition signs. The largest available offcut fits nine.<br>Four workshop websites each answer through their own agent. The studio pools the offers and finds a backup when one drops out.</p>

<p align="center">
  <a href="https://offcut-relay-ten.vercel.app/"><b>Open the cutting studio</b></a> ·
  <a href="https://offcut-relay-ten.vercel.app/peer.html"><b>Try the peer console</b></a> ·
  <a href="https://offcut-relay-ten.vercel.app/agent-manifest.json">Inspect the manifest</a> ·
  <a href="#run-locally">Run locally</a>
</p>
<p align="center">
  <img alt="Browser runtime" src="https://img.shields.io/badge/runtime-browser-ccfb68?style=flat-square&labelColor=23272a">
  <img alt="No key needed" src="https://img.shields.io/badge/demo-no_key_required-a69aff?style=flat-square&labelColor=23272a">
  <img alt="Scale SVG and JSON" src="https://img.shields.io/badge/export-SVG_%2B_JSON-7cd7df?style=flat-square&labelColor=23272a">
  <a href="LICENSE"><img alt="Apache 2.0" src="https://img.shields.io/badge/license-Apache_2.0-ffac72?style=flat-square&labelColor=23272a"></a>
</p>

![The studio shows a stack of three plywood layouts, with 9, 8 and 7 signs assigned to different workshops](studio.jpg)

## Try to break the plan

Open the [studio](https://offcut-relay-ten.vercel.app/) on a phone or laptop. The example runs immediately. No sign-up, model key or setup is required.

1. **Choose Lose Form Studio.** Nine signs lose their sheet. Bench Five steps in, all 24 still fit, and utilization drops from 85.6% to 75.6%.
2. **Choose Lose Oak & Pin too.** Only 16 pieces fit. The studio reports the missing eight instead of hiding them. Choose **All four** to recover.
3. **Open Agent site on a workshop card.** Each workshop is a separate site with its own manifest, agent network, bridge and public stock file. Ask it for a quote there, or open **Agent log** in the studio to see who answered and how long it took.
4. **Choose Ask agents and send “Ask each workshop what it can cut.”** The coordinator calls the sourcing agent, which calls the four workshop networks. No key is needed.
5. **Connect or publish a workshop.** Paste another workshop's address under **Connect workshop**. To offer your own leftovers, add your sheets, then choose **Inventory → Publish your workshop** and upload the ZIP to any static host.
6. **Export the plan.** The ZIP holds a scale SVG per selected sheet and a JSON report with every rectangle's origin and dimensions.

| Sample scenario | Placed | Pickups | Utilization |
| --- | ---: | ---: | ---: |
| All workshops available | 24 / 24 | 3 | 85.6% |
| Form Studio unavailable | 24 / 24 | 3 | 75.6% |
| Form Studio and Oak & Pin unavailable | 16 / 24 | 2 | 70.8% |

The four workshops are fictional examples published from this repository under one address. Each listing represents one pickup. The app plans cuts without reserving stock or driving equipment.

## Why a network?

A school, exhibition team or makerspace can know what it needs without knowing what every local shop has left. One shop might never bid on a 24-piece job if it can only supply seven. Here, a partial offer is useful. The coordinator sees how it complements the others, and a separate website can request a calculation through the public bridge.

```mermaid
flowchart LR
  V[Visitor] --> S[Studio and solver]
  V --> C[Coordinator agent]
  C --> A[Analyst agent]
  C --> Q[Sourcing agent]
  Q -- agent network --> W1[Form Studio]
  Q -- agent network --> W2[Oak & Pin]
  Q -- agent network --> W3[Layer Works]
  Q -- agent network --> W4[Bench Five]
  S -- action bridge --> W1 & W2 & W3 & W4
  S -. after consent .-> X[Any other workshop site]
```

**Planning needs no model.** The studio asks each workshop's site for a quote through its action bridge, checks every layout that comes back and lets the solver allocate the job. Sheets you add yourself are calculated in local workers and never sent anywhere.

**Chat uses the published agent networks.** Every agent runs in the visitor's browser and calls the same tools. With no key, a [scripted guide](api/_guide.js) picks the next tool call. It is a small script, not an AI model, and the chat says so. For open questions, choose **Model settings** and add your own router, model and key.

| Component | Responsibility | Source |
| --- | --- | --- |
| Workshop sites | Publish stock and quote partial offers | [Sites](workshops/) · [Actions](workshop-actions.js) |
| Exchange | Opens each workshop's bridge, with time limits and a retry | [Exchange](exchange.js) |
| Solver | Checks offers, allocates pieces and computes shortfalls | [Solver](solver.js) |
| Agents | Coordinator, analyst and sourcing agent | [Agent network](offcut.network.json) |
| Studio | Shows the stacked and flat views, edits and undo | [Interface](studio.js) · [Geometry](scene.js) |
| Action bridge | Exposes two public reads and keeps the write local | [Bridge](bridge/bridge-actions.js) |
| Workshop kit | Builds a site you can host from your own sheets | [Kit](kit.js) |
| Peer client | Discovers a site, checks its catalog and requests a plan | [Client](peer.js) |

## Publish your own workshop

The kit is for any shop with leftover sheets, and it works without this site. It is a folder of static files with no build step: a page with a quote form, a manifest, an agent network, an action bridge and `stock.json`. Host it, then paste its address into any copy of the studio. Edit `stock.json` when a sheet is used or added.

A workshop site publishes two read-only actions. Another program can call them through the [open agentic web](https://github.com/cognizant-ai-labs/agentic-web) bridge:

| Action | Input | Answer |
| --- | --- | --- |
| `list_stock` | none | Every public sheet with its reference and size |
| `quote_parts` | `width`, `height`, `quantity`, optional `gap`, `rotate`, `layout` | How many pieces fit on each sheet and, on request, each rectangle's position |

The chat on a published workshop uses this project's scripted guide by default. Change `llm_router` in its manifest to use another one. The quote form, stock and bridge do not depend on it.

## Connect another website

A site that wants a whole plan, not one shop's offer, can ask the studio. Use the [peer console](https://offcut-relay-ten.vercel.app/peer.html) to request a public plan. Its default target is the same site. Enter another trusted installation's HTTPS origin to try a cross-origin request. The console asks before contacting it.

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

## Trust between sites

An offer from another website is input, not fact.

- **Offers are checked again.** The studio recomputes each received layout. It refuses overlapping, oversized or miscounted pieces and any sheet that differs from the one listed. The log gives the reason.
- **Silence is visible.** A workshop that fails or times out is retried once, then marked **No answer** and left out of the plan.
- **Consent comes first.** A site on another origin is contacted only after you approve its address. It receives the piece size, quantity, gap and rotation setting. Your own sheets are not sent.
- **The write stays home.** Other sites can call two reads. The quantity change runs only for the visitor's own agents and can be undone.
- **Agents have a closed peer policy.** They may contact this origin and no other.
- **Keys stay with your provider.** The guide takes no key and refuses a request that carries one. It stores nothing. With your own model, your provider receives your questions and requested job data and may charge you.
- **Pages use a content security policy** with no inline scripts and no third-party scripts.

## How the numbers work

All lengths are integer millimetres. The starter job uses 180 × 90 mm rectangles, a 3 mm gap and a 5 mm margin on each edge of 6 mm plywood. A workshop tries horizontal and vertical strips, varying the split between regular and rotated rows. Each offer includes feasible coordinates.

A bounded dynamic program keeps the best set of sheets at each achievable part count. It maximizes completed pieces first. For ties it minimizes selected sheet area or pickup count, using the other measure as a secondary criterion. The allocation is optimal for the bids supplied. The strip search can miss more complex two-dimensional packings.

For the opening plan, 24 × 180 × 90 = **388,800 mm²** of placed parts. The three selected sheets total **454,075 mm²**. That yields **85.6%** utilization. The rest includes trim, gaps and usable remnants. This is a geometric measure, not a claim about emissions or money saved.

## Run locally

Use Node.js 22 or newer. There is nothing to install. The server sends the headers in [vercel.json](vercel.json), runs the guide and points the manifests at itself, so a local copy never calls the public site.

```sh
git clone https://github.com/RAGHAVOB/offcut.git
cd offcut
node --test tests/*.test.js
node serve.js
```

Open [localhost](http://127.0.0.1:4173/). To exercise the peer boundary, run a second copy on another port using `PORT=4174 node serve.js` (PowerShell uses `$env:PORT=4174` before `node serve.js`). Open the [second console](http://127.0.0.1:4174/peer.html) and enter `http://127.0.0.1:4173` as the target. In the studio, connect `http://127.0.0.1:4174/workshops/bench-five/` to use a workshop from another origin.

The four sample sites are generated. After changing `stock` in [solver.js](solver.js) or the kit, run `node scripts/workshops.mjs`.

## Verify the release

The [solver tests](tests/solver.test.js) compare allocations to exhaustive subset enumeration, exercise 500 deterministic geometry cases, check outages and invalid input, and test scale and the public read boundary. The [agent tests](tests/agents.test.js) cover dishonest offers, workshop quotes, the kit, network references and the guide.

Run the current [challenge checker](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) from its repository with Chrome installed.

```sh
node conformance/check_site.mjs https://offcut-relay-ten.vercel.app/
```

The checker also passes on each address under `/workshops/`. Its model request reaches the scripted guide, so a pass does not show how a particular AI model behaves.

A [scheduled check](.github/workflows/monitor.yml) asks the public site, each sample workshop and the guide for an answer every four hours.

## Practical limits

The planner handles one rectangular part size per job, up to 200 pieces and 24 sheets. The 3D stack previews at most four sheets. Use the sheet selector or export to inspect the rest. Verify measurements, stock condition, grain, kerf and machine settings before cutting. SVGs contain nominal outlines only. The sample workshops share one origin. Separate origins work the same way after consent, and the steps above show how to try that.

## License and credits

Released under [Apache 2.0](LICENSE). The vendored browser runtime comes from the [Open Agentic Web reference project](https://github.com/cognizant-ai-labs/agentic-web). See its [license](runtime/LICENSE.txt) and [implementation notes](runtime/README.md).
