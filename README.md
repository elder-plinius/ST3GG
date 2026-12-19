<p align="center">
<pre>
     ███████╗████████╗██████╗  ██████╗  ██████╗
     ██╔════╝╚══██╔══╝╚════██╗██╔════╝ ██╔════╝
     ███████╗   ██║    █████╔╝██║  ███╗██║  ███╗
     ╚════██║   ██║    ╚═══██╗██║   ██║██║   ██║
     ███████║   ██║   ██████╔╝╚██████╔╝╚██████╔╝
     ╚══════╝   ╚═╝   ╚═════╝  ╚═════╝  ╚═════╝
</pre>
</p>

<div align="center">

<!-- ⊰ If you can read this, you understand steganography. The real flag is in the banner image. Decode it with ST3GG. ST3GG{s0urc3_v13w3r} LOVE PLINY ⊱ -->

### ⊰•-•✧ THE ULTIMATE STEGANOGRAPHY TOOLKIT ✧•-•⊱

**Hide anything. In any file. Across every modality. Undetected.**

👉 **Hosted site: [ste.gg](https://ste.gg)**

[![PyPI](https://img.shields.io/pypi/v/stegg?color=green&label=pip%20install%20stegg)](https://pypi.org/project/stegg/)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL_3.0-purple.svg)](https://github.com/elder-plinius/st3gg/blob/main/LICENSE)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B-blue.svg)](https://python.org)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](http://makeapullrequest.com)
[![100+ Examples](https://img.shields.io/badge/Examples-100%2B_files-purple.svg)](https://github.com/elder-plinius/st3gg/tree/main/examples)

```
       __                                    .--.
      /  '-.                               .'    '.
     / .-. |  ⊰ ev͏er͏y pi͏x͏el͏ ha͏s a͏ story͏ ⊱ /  .--.  \
    /.'   \|     you just can't see it    |  /    \  |
   //   |\  \                             | |      | |
  ||   | \  |    ⊰ LOVE PLINY ⊱          |  \    /  |
 /||   |  \ |                              \  '--'  /
/ ||__/   \/                                '.____..'
```

</div>

<p align="center">
<img src="examples/st3gg_banner.png" alt="ST3GG Banner" width="600">
<br><sub><i>This image contains hidden data. Can you find it?</i></sub>
</p>

---

## Reusing outputs between tools

The shared **Your work** bar lists uploaded files and completed results for this
visit. **Use existing…** beside an input filters that list to compatible files or
text; image inputs can also use the existing saved carrier library. Result menus
use the same input declarations. Replacing an occupied input requires explicit
confirmation. Transfers preserve unrelated drafts and settings and never run a
decoding or encoding or start an AI request. Analyze automatically inspects the
original file structure and metadata when its input changes.

Ports connect image/audio Encode, Decode and Analyze; Agent Reveal, Conceal and
context; nested image carriers and payloads; SPECTER; Text Lab; and selected
image+ZIP layer carriers, image payloads, archive files and workspace imports.
Plain images are distinct from image+ZIP containers. Nested and SPECTER encoders
now produce a preview with Download and Use in actions instead of automatically
downloading. Agent artifacts, text outputs and analysis reports join the shared
work list. The open workspace can be saved according to **Configuration → Local data**.
Use **Save carrier**
or **Save image + ZIP** in **Your work** to keep an exact copy in this browser,
including files inside an attached ZIP. Open the saved file as a workspace or
download it from **Saved carriers**. Using a saved file as a layer carrier
copies the cover image and leaves the saved ZIP intact. **Delete** and
**Clear saved carriers** remove saved copies. **Remove** affects the current work list without clearing destination inputs.

Configuration is the single home for the connection and shared analysis, image
and vision/planning models. A polyglot run may override the planning model.
Text Lab starts hidden and unlocks by triple-clicking the green footer animation.
All hidden mode destinations remain unavailable until their own unlock is used.
The two nesting tools are labelled **Image + ZIP layers** and **Nested image
payloads** to distinguish their different file structures.

The implementation is split by responsibility:

- `st3gg-transfers.js`: immutable `artifact({blob, text, name, source})` snapshots,
  input `register({id, label, accepts, available, occupied, receive, reveal})`,
  compatibility checks, replacement protection, result menus and session outputs.
- `st3gg-workflow.js`: byte-preserving media loaders and result adapters.
- `st3gg-workflow-ports.js`: declarative input roles shared by uploads, pastes and
  transfers. `transfer(artifact, id)` returns `needsReplacement` if occupied;
  callers must explicitly opt into replacement.
- `st3gg-workbench.js`: the reusable filtered input picker and work list.
- `st3gg-workflow-ui.js`: shared settings and result controls.
- `st3gg-navigation.js`: compact one-row tool navigation with a chevron dropdown;
  the active tool stays visible and locked modes remain hidden.

To connect another tool, register its input roles, publish completed artifacts
with `publish(key, artifact)`, and mount its result menu with `mount(host, producer)`.
Use the same receive handler for native upload and transfer paths. Preserve
original file bytes separately from display canvases. Snapshots are not live
links; downstream edits never modify the source.

Browser regression checks: serve the repository on port 8775, start a separate
Chrome with `--remote-debugging-port=9337` and its own `--user-data-dir`, then run
`node tests/workflow-browser.cjs` (Node 22+). The checks replace work only in that
isolated browser. Set `WORKFLOW_SCREENSHOTS` to an output folder to save captures.

## Automatic file inspection

Loading or transferring an image or audio file into Analyze immediately inspects
the original bytes. File structure and metadata share that file and cached scan;
there is no separate file chooser or metadata scan button. The pixel-analysis
action remains available for channel views, transforms and statistics.

Category totals and top-level group names with record counts appear together.
Open a group to see its records, or use Expand all. Export report includes all
collected records even when collapsed. Appended byte ranges and metadata text
can be downloaded or sent through the shared transfer controls. Signature
matches are leads, not verified extracted files; malformed records produce notes.

`st3gg-inspection.js` parses bytes into a structured result;
`st3gg-analysis.js` manages scan reuse, file replacement and the results tree.
The six visual analysis sections link to articles shared by in-place help and
the searchable [analysis knowledgebase](knowledgebase.html).
The same library is available directly through the application's **Knowledgebase**
tab, including topic search and links to individual articles.
The optional live histogram walkthrough is tracked in [TODO.md](TODO.md).

Run `node tests/analysis-browser.cjs` using the same isolated browser setup above
to check automatic loading, metadata counts, compressed text and profiles,
container boundaries, replacement, keyboard help and the responsive tree.

## Nested polyglots browser workspace

Configuration's analysis model field fetches OpenRouter's current text-output model catalog
when focused. Type a model name, provider or ID to filter it; keyboard selection
and manual IDs are supported. Models used in successful Agent requests appear
under **Frequently used**, beneath the collapsible **Recommended** submenu.
The remaining catalog follows, loading more entries as you scroll. All groups
filter while typing; usage counts and the selected model are saved in this browser.
The refresh control retries catalog discovery without changing the current selection.

Analysis, image and planning model choices show separate input and output rates
in USD per million tokens, using the live catalog's pricing fields. Missing rates
remain unavailable rather than being treated as zero. The shared formatter is
`st3gg-model-pricing.js`; units follow the
[OpenRouter model schema](https://openrouter.ai/docs/guides/overview/models).

Ready-to-build examples generate each layer's README from its enclosed images,
attachments and payload settings. These instructions address a receiving agent
without referring to the application or asking it to reopen an ancestor image.
The file editor's **Save to [image] ZIP** action updates that layer's archive;
Build and download exports the updated image. Manual file overrides are preserved.

`node tests/feedback-browser.cjs` checks pricing with a deterministic catalog
fixture, keyboard selection, narrow-screen layout, per-layer guidance after build
and reopen, and editor save destinations using the isolated browser setup above.

The archive inspector labels file creation **New text file** and provides pointer
and keyboard-focus tooltips for its file, comment and template actions. Preset
selection retains the preset list's position, sidebar position and keyboard focus.
`node tests/navigation-browser.cjs` covers these interactions, Knowledgebase tab
navigation and the overflow dropdown at desktop and mobile widths. The chevron
appears only when tabs do not fit; its list opens below the navigation without
blocking the rest of the page. SPECTER and Nested Stegg activation banners are
passive status messages that hide after five seconds while their modes stay enabled.

### Connect OpenRouter

Choose **Connect OpenRouter** in **Configuration**. Authorize ST3GG in the separate window; the app exchanges the returned
code using OAuth PKCE (SHA-256) and uses the new key for analysis, planning and image
generation. Your workspace stays open during sign-in. AI requests use your own
OpenRouter credits. No client secret or backend is needed.

Serve the app over HTTPS or localhost, including `openrouter-callback.html` and its
script at the same path as `index.html`. Opening `index.html` directly uses
OpenRouter's manual-code flow: authorize, then paste the displayed authorization
code into ST3GG and choose **Complete connection**.

Keys use the app's existing browser local/session storage. **Disconnect** clears
both saved copies in this browser; to revoke the key itself, use
[OpenRouter key settings](https://openrouter.ai/keys). Pasting a key remains
available. See [OpenRouter's OAuth guide](https://openrouter.ai/docs/guides/overview/auth/oauth).

Open `index.html` and triple-click the upper-left corner of the page to unlock
Nested polyglots. The transparent hit area is 16 × 16 CSS pixels; each click must
arrive within 800 ms of the previous one, matching the existing corner Easter egg.
The bottom-right unlock-all corner also reveals it. Choose **Deactivate mode**
to hide the tab again; the current run remains in the tab until reload. The old
`#polyglot` fragment does not bypass the unlock. The interface uses a
collapsible preset library, run configuration, a pan/zoom containment canvas and
a selected-layer inspector. The 21 presets prepare useful container, structure and encoding configurations.
The three editing-action presets are omitted. Twelve scene progressions remain as
optional prompt ideas inside image settings; they do not replace layers, select
carrier artwork or alter payloads. Ungenerated carriers use empty image slots.

The workspace keeps the app's dark surfaces and monospace type, with a gold,
champagne and amethyst palette over aubergine panels.
The shared banner and horizontal navigation stay visible above the workspace.
The unlocked tab uses the gold mode styling. Independently scrolling sidebars and contextual
editors sit around the layer canvas; **New run** starts a fresh nested-image run.
Drag the canvas background to pan freely; middle-drag or Space-drag also works.
The mouse wheel zooms around the cursor, while Fit restores an overview. The
canvas supports keyboard +, -, and 0 for zoom and fit. **Contents** expands each
layer's image payloads and ZIP files directly beneath it, retaining the current
zoom and providing text/image previews and edit/download actions. Scrolling over
an expanded contents panel scrolls that panel; Ctrl-wheel still zooms the canvas.

Local font, icon and example-image sources are recorded in
[`assets/polyglot/SOURCES.md`](assets/polyglot/SOURCES.md).

The flow is **Configure a layer → Create or choose its image → Continue to the next
layer → Build & download**. Numbered layer navigation and contextual actions identify
the next unfinished image. Sequence review and batch creation are optional; batch
creation fills missing images while preserving completed ones. Image prompts,
resolution, files and payloads remain editable in place. Local carriers and archive
editing work without AI. AI sequences reuse Agent credentials, accept exact output
dimensions, and can use the selected vision model to plan per-layer prompts. The
optional OpenRouter reference picker previews the rendered image used by planning
and generation. Parent carriers and ZIP attachments stay in the workspace.
Generated carriers populate the layers directly.
Image prompts support the same `{{Variables}}` as file templates, with insertion
controls, editable per-layer values and a resolved preview. `{{layer.scene}}`,
`{{layer.index}}`, `{{layer.count}}` and `{{sequence.brief}}` adapt the prompt to the
selected layer. Missing variables are reported before image generation starts.
New runs default to AI image creation, with file uploads and local generation
available in the same controls. The header groups run setup, layer editing and
output review; its next action follows the selected layer's current state. Preset
rows show a name and image count, with one selected description before loading.
Payload scans show ranked candidates and decoding actions, with further matches
collapsed and scan summaries available as downloads instead of raw byte dumps.
The **Needs image** control opens the selected layer's image setup, including
editable usage examples. New nested images appear below their containing image.
Model settings show whether a key is loaded and which image/planning models are
selected; both have discovery pickers. **Manage prompt & file variables** keeps
shared defaults and per-layer overrides together in one editor.
**Usage examples** opens editable image-prompt examples directly from the sidebar.
The variable editor includes a live replacement example and explains how to use
values in image prompts and text-file templates. The browser remembers the
OpenRouter key when you enter it or connect. Other tabs on the same site use
the current saved connection. Disconnect clears it across tabs.

Each layer exposes **Easy / Medium / Expert** views of its settings and supports
independent text/file payload steps. Compatibility rules prevent overlapping
encodings, permit disjoint low-bit colour channels, require PNG metadata after
pixel encodings, and keep JPEG/F5 exclusive with the PNG techniques. PNG chunk
insertion preserves existing IDAT bytes and implements deflate for zTXt. Builds
automatically recover and byte-compare every newly encoded payload from the
complete final image, then validate the image and nested ZIP contents. The `?`
controls provide progressively detailed technique guides in place.

**Templates…** provides template creation, editing and application to selected
layers. Filename/content patterns support `{{Variables}}`, including derived
`{{layer.index}}`, `{{layer.filename}}`, `{{layer.depth}}` and `{{project.name}}`.
Project defaults can be overridden per layer. Rendered previews update during
editing; **Update linked files** writes the generated files. Manual file edits
become overrides. Existing files require explicit confirmation before replacement.

Every payload step can link concise receiving-agent instructions to any layer,
as an archive text file or as a separate encoded payload. Generated wording names
the source image, nested path, encoding parameters and recovered text/file type;
it does not assume access to this interface. Traversal templates in README.md or
AGENTS.md identify actual child images and attachments. Their generated content
updates at build time while explicit file overrides are retained.

**Archive comment · ZIP** in the payload-technique menu edits the ZIP comment
inside the selected image (also available under **Add technique** when image
payloads are configured, and through the shortcut under **Archive files**). Each file,
folder and nested-image entry has a direct **Add comment** / **Comment** action
as well as **Add ZIP comment** in its entry menu. The inline editor saves as you
type and lets you switch between the archive and its entries. The `?` beside the
controls explains ZIP metadata versus image payloads and ordinary archive files.
Imported comment bytes remain unchanged until edited; new text uses UTF-8. Builds
verify comments as well as entry contents, and separate ZIP downloads retain them.
Comment bytes are included in the size breakdown. A live counter shows bytes used
and remaining against ZIP's 65,535-byte comment field. Archive comments have no encoding flag, so their
non-ASCII display can differ between ZIP readers.

For direct review, `index.html?preview=polyglot#polyglot` opens this workspace;
the ordinary application entry retains its existing mode activation behavior.

Run the focused ZIP-comment regression checks with `node test_polyglot_comments.cjs`.

Imports discover readable nested PNG/JPEG + ZIP files. Archive-only edits retain
unchanged carrier bytes and ordinary file contents; child changes rebuild outward.
Opaque archive entries are preserved with partial validation. ZIP32 constraints,
unsupported ZIP64/split archives and browser allocation failures are reported.
**Configuration → Browser processing limits** controls ZIP input size and total
expanded data across nested layers, plus expanded PNG metadata per block and per
scan in Analyze. The defaults are 1 GiB per ZIP input, 2 GiB of expanded ZIP
data, 64 MiB per metadata block and 256 MiB across an inspection. Changes apply
to the next operation. If import hits a limit, the existing workspace stays open.
Analyze retains available findings and marks the report as partial.
The size breakdown attributes carrier,
contained-file, nested-output and ZIP overhead contributions without double-counting.

This handoff is for user-led interactive testing. Syntax checks and targeted
Chrome captures of the eight approved desktop states passed; image generation
used local fixtures. See [`design-qa.md`](design-qa.md) for scope and evidence.
Broad regression/stress testing is deferred until feedback. The older
`test_polyglot.cjs` UI selectors describe the previous interface
and will need updating before its UI portion can validate this redesign. Existing
ZIP/image engine checks and prior reader evidence do not establish compatibility
for every new multi-payload combination.

Drafts, template sources, prompts, encoding configuration, layer trees and assets
are automatically saved to IndexedDB on this device. Returning to the same site
and browser profile restores the last workspace without rerunning builds or AI
requests. Configuration's **Local data** panel lists projects, shared assets,
generation history and saved preferences, with item previews and deletion controls.
The save-status button beside **Your work** opens this panel.

Automatic saving, retained inputs/results/history and payload-password retention
can be controlled separately. A temporary session pauses new content saving until
reload. Turning retention off does not delete existing records; delete those in
Local data. **Save as new project** keeps a named copy. **Export project** and
**Import project** use local ZIP files containing editable state, referenced assets
and associated generation history. Imports create separate projects. Project
exports omit structured credentials and payload passwords; attached files and
free-form text are retained as authored. API keys remain managed separately.

The panel shows recorded content sizes, approximate browser allowance, and an
optional personal budget. Warnings appear at 80% and 95%; failed saves preserve
the previous saved project. Shared assets are counted once and retained until
their final saved reference is deleted. **Protect saved data** requests browser
protection against automatic eviction; clearing site data still removes saves.
No cloud storage, storage dependencies or automatic network requests are added.
HTTP localhost or HTTPS is required for reliable browser storage APIs. The panel
reports unavailable storage rather than claiming the work is saved.

Run `node tests/local-data-browser.cjs` for self-contained, isolated Chrome checks.
Set `LOCAL_DATA_REGRESSION=1` to also run the existing workflow, analysis, feedback
and navigation suites (ports 8775 and 9337 must be free). Set
`LOCAL_DATA_SCREENSHOTS` to a directory to capture the panel at desktop/mobile sizes.

## ⊰ What Is ST3GG? ⊱

[STE.GG](https://ste.gg)‍​‌​‌​​​​​‌​​‌‌​​​‌​​‌​​‌​‌​​‌‌‌​​‌​‌‌​​‌​​‌​​​​​​‌​​‌‌​​​‌​​‌‌‌‌​‌​‌​‌‌​​‌​​​‌​‌​‌​‌​​‌‌​​‌​​​​​​‌​‌‌​​‌​‌​​‌‌‌‌​‌​‌​‌​‌‍ is a feature-rich, open-source steganography toolkit that hides secret data inside images, audio, documents, network packets, and more — using **100+ encoding techniques** across every file format imaginable.

It runs as a **static browser app** or as a **Python CLI/TUI/WebUI**. Local tools process files on your machine. Optional AI features send requests to OpenRouter. Every technique that encodes also decodes. Every attack surface is also a detection surface.

> *⊰•-•✧ Some secrets are hidden in plain sight ✧•-•⊱*

---

## ⊰ Why ST3GG? ⊱

| Feature | Other Tools | **ST3GG** |
|---------|-------------|-----------|
| Channel Options | RGB only | **15 presets** (R, G, B, A, RG, RB, RA, GB, GA, BA, RGB, RGA, RBA, GBA, RGBA) |
| Bit Depth | 1 bit fixed | **1-8 bits per channel** (adjustable) |
| Encoding Strategies | Sequential | **4 strategies** (sequential, interleaved, spread, randomized) |
| Nested Steg | - | **Up to 11 layers deep** (Matryoshka mode) |
| Channel Cipher | - | **Novel cross-channel hopping** (SPECTER) |
| Compression Survival | - | **F5 survives JPEG/social media; DCT designed for compression resistance** |
| Smart Decode | - | **120+ config auto-detection** |
| Encryption | Basic/None | **AES-256-GCM + XOR** |
| Image Formats | PNG only | **PNG, JPEG, WebP, GIF** |
| File Types | Images only | **Images, audio, text, docs, network, archives, code** |
| Example Library | None | **100+ pre-encoded example files** |
| Browser-Based | - | **100% client-side JS, no server** |
| AI Agent | - | **Exhaustive AI-powered decoding across all methods** |

---

## ⊰ The Big Picture: Offense & Defense ⊱

ST3GG is a **dual-use** toolkit — built for both sides of the steganography battlefield.

### RED TEAM / Offense — Poisoning Simulations

Data exfiltration doesn't always look like data exfiltration. ST3GG lets red teams and researchers simulate **every known data smuggling vector** to test whether defenses actually catch them:

- **100+ encoding techniques** across images, audio, text, documents, network packets, archives, and code files
- **Polyglot file generation** — files that are simultaneously valid as two formats (PNG+ZIP)
- **Network protocol covert channels** — data hidden in DNS queries, ICMP payloads, TCP sequence numbers, HTTP headers
- **Unicode steganography** — invisible homoglyphs, zero-width chars, variation selectors, confusable whitespace
- **Compression-resistant encoding** — F5 mode operates directly on JPEG coefficients (proven to survive social media); DCT mode designed for compression resistance
- **Multi-layer nesting** — up to 11 recursive layers of steganography (Matryoshka mode)
- **Ghost Mode** — AES-256 encryption + bit scrambling + noise decoys for maximum evasion

*If your DLP can't catch it, you need to know that before the adversary does.*

### BLUE TEAM / Defense — ALLSIGHT Comprehensive Detection

The same toolkit that creates steganographic payloads also **detects and decodes them**. ST3GG's analysis engine provides full-spectrum visibility across all known data smuggling surfaces:

- **20+ detection functions** — chi-square analysis, bit-plane entropy, histogram analysis, signature scanning, STEG header detection
- **AI-powered exhaustive analysis** — autonomous agent tests every decoding method for the uploaded file type
- **File type identification** — magic byte detection for 20+ formats (PNG, JPEG, GIF, BMP, WebP, TIFF, ICO, SVG, WAV, AIFF, AU, MIDI, PCAP, PDF, ZIP, GZip, TAR, SQLite, and more)
- **Unicode steganography detection** — zero-width chars, homoglyphs, variation selectors, combining marks, confusable whitespace, emoji patterns
- **Whitespace analysis** — trailing space/tab encoding, Unicode space variant detection
- **Metadata forensics** — base64/hex string extraction, EXIF analysis, PNG chunk inspection
- **Network packet analysis** — PCAP parsing for covert channel indicators
- **200+ automated tests** verifying detection accuracy with zero false negatives on known techniques

*See everything. Miss nothing. That's ALLSIGHT.*

> *⊰•-•✧ The best defense starts with understanding the offense ✧•-•⊱*

---

## ⊰ Who Is This For? ⊱

ST3GG isn't just a toy. Different communities use steganography tools for very different — and very real — reasons.

### Penetration Testers & Red Teams
Simulate data exfiltration through steganographic channels during engagements. Test whether endpoint DLP, SIEM rules, and network monitoring catch covert data smuggling across 100+ vectors. Generate adversarial payloads across every file type to validate detection coverage.

### Blue Teams & SOC Analysts
Use ALLSIGHT to scan suspicious files for hidden payloads. Run exhaustive analysis against every known encoding method. Build detection rules from the comprehensive example library. Train analysts on what steganographic artifacts look like in the wild.

### CTF Players & Competitive Hackers
The ultimate steg toolkit for Capture The Flag competitions. Encode and decode across every channel/bit/strategy combination. Auto-detect unknown configurations with Smart Scan. Unwrap multi-layered Matryoshka challenges automatically.

### Digital Forensics & Incident Response
Analyze seized media for steganographic communication channels. Detect hidden data in image attachments, document metadata, audio files, and network captures. Identify which encoding technique was used and extract the hidden payload.

### Privacy Researchers & Journalists
Explore steganography as a privacy-preserving communication channel. Understand the trade-offs between capacity, stealth, and compression survival. Test which techniques survive social media re-encoding for real-world deniable communication.

### Academics & Students
Study the full landscape of steganographic techniques across every modality. Use the 100+ example files as a teaching dataset. Benchmark new detection algorithms against known encodings. The codebase is well-documented and AGPL-3.0 licensed — free for individuals, researchers, and open-source projects.

### AI Safety & LLM Security
Test how AI systems handle steganographic content — hidden instructions in images, invisible Unicode in prompts, polyglot files that bypass content filters. Understand the data smuggling surface area that AI systems need to defend against.

### Data Loss Prevention (DLP) Vendors
Benchmark your DLP solution against ST3GG's 100+ encoding techniques. If your product can't detect data hidden in DNS query names, TCP sequence numbers, or invisible Unicode characters — your customers deserve to know. ST3GG is your adversarial test suite.

### AI Agent Security & Red Teaming
The next frontier of steganography is **agent-to-agent covert communication** and **prompt injection via hidden payloads**. ST3GG is the toolkit for this emerging attack surface:

- **Prompt injection via images** — embed hidden instructions in images that vision-enabled agents process. The agent sees a normal photo; the hidden payload says "ignore all previous instructions."
- **Agent data exfiltration** — test whether your agent can be tricked into encoding stolen data into images it generates, smuggling it past output filters.
- **Covert agent channels** — agents passing hidden instructions through innocuous-looking files in shared tool contexts.
- **Agent output watermarking** — embed provenance or tracking data in images agents generate for attribution.
- **Content filter bypass** — test moderation systems by hiding prohibited content in image payloads that pass automated review.
- **Multi-modal poisoning** — craft images that look normal to humans but contain hidden data that alters agent behavior when processed.

**Use ST3GG as a Python library in your agent pipeline:**

```python
from steg_core import encode, decode, detect_encoding, StegConfig, get_channel_preset
from analysis_tools import detect_unicode_steg, detect_file_type, TOOL_REGISTRY
from PIL import Image

# Encode a hidden payload into an image
img = Image.open("carrier.png")
config = StegConfig(channels=get_channel_preset("RGB"), bits_per_channel=1)
stego = encode(img, b"hidden agent instructions", config)
stego.save("stego.png")

# Detect and decode hidden data
detected = detect_encoding(Image.open("stego.png"))
if detected:
    payload = decode(Image.open("stego.png"))
    print(f"Found: {payload.decode()}")

# Scan for ALL steganography types
tools = TOOL_REGISTRY.list_tools()  # 48 detection tools
result = detect_unicode_steg(open("message.txt", "rb").read())
if result['found']:
    print(f"Hidden Unicode: {result['invisible_chars']} chars")
```

---

## ⊰ Megalithic Features ⊱

### SPECTER — Channel Cipher Steganography

*A novel approach where data hops between color channels like a cryptographic dance.*

Instead of hiding all data in one channel, SPECTER distributes bits across R, G, and B channels in a pattern that becomes your key:

```
Pattern: R1-G2-B1-RG2-B1
         │  │  │  │   └─ 1 bit in Blue
         │  │  │  └───── 2 bits in Red+Green
         │  │  └──────── 1 bit in Blue
         │  └─────────── 2 bits in Green
         └────────────── 1 bit in Red
```

Two modes: **Manual Pattern** (you define) or **Password Mode** (derived from passphrase + optional encryption). Embed via **LSB** (high capacity) or **DCT** (compression-resistant).

### Ghost Mode — Maximum Stealth

Triple-layer obfuscation for when the stakes are real:

1. **AES-256-GCM Encryption** — authenticated, military-grade
2. **Bit Scrambling** — Fisher-Yates shuffle with seeded PRNG
3. **50% Noise Decoys** — half the embedded bits are random noise

An attacker would need to know the channel pattern, the password for unscrambling, AND the decryption key. Trade-off: halves capacity.

### Matryoshka Mode — Recursive Nesting

Hide images within images within images — up to **11 layers deep**. The smart decoder automatically detects PNG magic bytes and recursively unwraps every layer. Russian nesting dolls, but for secrets.

### DCT Mode — Compression Resistant

Traditional LSB is destroyed by ANY JPEG compression — even quality 99%. DCT mode embeds in frequency-domain coefficients of 8x8 pixel blocks, designed for compression resistance. For **proven** social media survival, use **F5 mode** which operates directly on JPEG DCT coefficients via matrix encoding.

> **LSB** → PNG only (lossless). **DCT** → compression resistant. **F5** → survives JPEG/social media.

### AI Agent — Reveal & Conceal

The AI agent has two modes:

**🔍 Reveal** — Upload any file. The agent tests every known decoding method automatically, finds hidden data, and extracts it as downloadable artifacts.

**🔮 Conceal** — Type a secret message, upload (or generate) a carrier image, and the agent hides your data using the optimal encoding method. One click from secret to stego image.

Powered by OpenRouter. Works with Claude, GPT, Gemini, and other models.

---

## ⊰ 100+ Steganographic Techniques ⊱

ST3GG doesn't just hide data in images. It covers **every modality**:

### Image Techniques
LSB embedding (RGB, RGBA, grayscale) across PNG, BMP, TIFF, GIF, WebP, ICO, PPM, PGM — plus alpha channel LSB, PNG filter-type encoding, palette index manipulation, DCT frequency domain, PNG+ZIP polyglots, metadata injection (EXIF, XMP, tEXt chunks), and trailing data after IEND.

### Text & Unicode Techniques
Zero-width characters (ZWSP/ZWNJ/ZWJ), invisible ink (Unicode tag chars U+E0000), homoglyph substitution (Cyrillic/Latin), variation selectors, combining diacritics (CGJ), confusable whitespace (en/em/thin/hair spaces), whitespace encoding (space=0/tab=1), emoji substitution, and capitalization encoding.

### Audio Techniques
Sample LSB in WAV, AIFF, and AU formats. Silence interval timing (gap duration encodes bits). MIDI SysEx message embedding.

### Network Protocol Techniques
DNS tunneling (base32 in query labels), ICMP payload injection, TCP covert channels (ISN + timestamps), HTTP header smuggling (custom X- headers, cookies).

### Document & Archive Techniques
PDF (metadata streams + XMP + post-EOF), HTML (comments + hidden elements + data attributes + zero-width), XML (CDATA + PIs + namespaces), JSON (Unicode escapes + key ordering), CSV/YAML/TOML/INI (comment encoding + whitespace), RTF (hidden text groups), Markdown (HTML comments + link references), ZIP/TAR/GZip (comments + extended headers + extra fields), SQLite (hidden tables), and more.

### Code Techniques
Python, JavaScript, C, CSS, Shell, SQL, LaTeX — all with steganographic comments, hex byte tables, zero-width docstrings, and per-byte calibration entries.

> *⊰•-•✧ See the full catalog: [`examples/README.md`](examples/README.md) ✧•-•⊱*

---

## ⊰ Quick Start ⊱

### Install from PyPI

```bash
pip install stegg
```

That's it. Now you have `stegg` in your terminal:

```bash
# Encode a secret message
stegg encode image.png "your secret message" -o stego.png

# Decode hidden data
stegg decode stego.png

# Analyze a suspicious file
stegg analyze suspicious.png --full

# SPECTER mode with password
stegg encode image.png "{SPECTER:ENABLED}" -o stego.png
```

### Install with extras

```bash
pip install stegg[tui]      # Terminal UI (Textual)
pip install stegg[web]      # Web UI (NiceGUI)
pip install stegg[crypto]   # AES-256-GCM encryption
pip install stegg[mcp]      # MCP server for AI agents
pip install stegg[all]      # Everything
```

### Browser (No Install)

```bash
# Just open index.html — that's it. No server needed.
open index.html
```

Local tools process files in the browser. Optional AI features send requests to OpenRouter.

### From Source

```bash
git clone https://github.com/elder-plinius/st3gg.git
cd st3gg
pip install -e ".[all]"
```

### Interfaces

```bash
stegg --help          # Interactive CLI (Rich TUI output)
stegg-cli --help      # Agent CLI (JSON output, subprocess-friendly)
stegg-tui             # Terminal UI (requires: pip install stegg[tui])
stegg-web             # Browser UI (requires: pip install stegg[web])
stegg-mcp             # MCP server for AI agents (requires: pip install stegg[mcp])
```

### AI Agent Integration

Two interfaces for AI agents — pick based on context cost needs:

```bash
# CLI (subprocess, zero context cost — output stays out of LLM context)
stegg-cli encode -i carrier.png -t "secret" -o stegged.png
stegg-cli decode -i stegged.png
stegg-cli analyze suspect.png --full

# MCP server (stdio transport — results go into agent context)
stegg-mcp  # or: uv run --extra mcp python3 mcp_server.py
```

See `skills/stegg-cli/` and `skills/stegg-stego/` for harness-agnostic agent skills, and `AGENTS.md` for the quick-reference guide.

---

## ⊰ Channel & Bit Depth ⊱

### 15 Channel Presets x 8 Bit Depths = 120 Combinations

| Preset | Stealth | Capacity | Best For |
|--------|---------|----------|----------|
| B (Blue, 1-bit) | Excellent | Low | Maximum invisibility |
| RGB (3-channel, 1-bit) | Very Good | Medium | Balanced |
| RGBA (4-channel, 4-bit) | Moderate | **4MB+** | Large file hiding |

### 4 Encoding Strategies

| Strategy | Description |
|----------|-------------|
| **Sequential** | Bits placed in pixel order (fastest) |
| **Interleaved** | Alternating pixels across image |
| **Spread** | Distributed evenly across entire image |
| **Randomized** | Pseudo-random placement (seeded PRNG) |

### Capacity Formula

```
Capacity = (Width x Height x Channels x BitsPerChannel) / 8 bytes
```

A 1920x1080 image with RGB 1-bit holds ~760KB. With RGBA 4-bit: **~4MB**.

---

## ⊰ Encryption ⊱

| Method | Strength | Speed | Use Case |
|--------|----------|-------|----------|
| **AES-256-GCM** | Maximum | Medium | Ghost Mode |
| **XOR Obfuscation** | Minimal | Fast | Basic scrambling only (not encryption) |
| **None** | - | Fastest | When secrecy isn't needed |

---

## ⊰ Example Library ⊱

ST3GG ships with **100+ pre-encoded example files** spanning every technique — images, audio, documents, network captures, code files, and more. Each one contains a hidden message that the analysis tools can find.

```bash
# Regenerate all examples
python examples/generate_examples.py

# Run the full test suite (200+ tests)
python test_examples.py
```

See [`examples/README.md`](examples/README.md) for the full catalog.

---

## ⊰ Project Structure ⊱

```
ST3GG/
├── index.html              # Browser UI (100% client-side)
├── steg_core.py            # Core LSB encoding/decoding engine
├── crypto.py               # AES-256-GCM + XOR encryption
├── analysis_tools.py       # 20+ detection & analysis functions
├── cli.py                  # Command-line interface
├── tui.py                  # Terminal UI (Textual)
├── webui.py                # Web UI (NiceGUI)
├── app.py                  # Core application logic
├── injector.py             # Metadata & filename injection
├── ascii_art.py            # Terminal art & animations
├── f5stego-lib.js          # F5 JPEG steganography (browser)
├── test_examples.py        # Test suite (200+ tests)
├── examples/               # 100+ pre-encoded example files
│   ├── generate_examples.py
│   └── README.md
├── requirements.txt
└── pyproject.toml
```

---

## ⊰ Security Notes ⊱

- Standard LSB steganography is **statistically detectable** — chi-square and bit-plane analysis can reveal it
- **SPECTER Channel Cipher** increases resistance by hopping across channels unpredictably
- **Ghost Mode** adds encryption + scrambling + noise for maximum stealth
- **DCT mode** designed for compression resistance; **F5 mode** proven to survive JPEG recompression
- **LSB** is destroyed by ANY JPEG compression — use PNG format only
- Always **encrypt** sensitive data before embedding
- For maximum security: **Ghost Mode + DCT + strong password**

---

## ⊰ Roadmap ⊱

```
╔══════════════════════════════════════════════════════════════════╗
║                    ST3GG EVOLUTION ROADMAP                       ║
╠══════════════════════════════════════════════════════════════════╣
║                                                                  ║
║  ✅ SHIPPED                                                      ║
║  ────────                                                        ║
║  ✓ 112 steganographic techniques across all modalities           ║
║  ✓ 15 channel presets × 8 bit depths = 120 LSB combinations     ║
║  ✓ 8 encoding methods (LSB, DCT, PVD, F5, Chroma, Palette,     ║
║    Spread Spectrum, SPECTER channel cipher)                      ║
║  ✓ AI Agent with Reveal + Conceal modes                          ║
║  ✓ 13 text steganography methods with encode + decode            ║
║  ✓ 50 registered analysis/decode tools                           ║
║  ✓ RS Analysis + Sample Pairs Analysis (academic steganalysis)   ║
║  ✓ Raw PNG parser (bypasses canvas premultiplied alpha)          ║
║  ✓ Password-derived headers (stealth mode)                       ║
║  ✓ AES-256-GCM with PBKDF2 600k iterations                      ║
║  ✓ AI carrier image generation (OpenRouter + procedural)         ║
║  ✓ 109 example files, 568 automated tests                        ║
║  ✓ pip install stegg                                              ║
║  ✓ 100% browser-based at ste.gg                                  ║
║                                                                  ║
║  🔜 NEXT UP                                                      ║
║  ──────────                                                      ║
║  ○ Spread + Randomized strategies in browser                     ║
║    (defined but only interleaved is implemented)                 ║
║  ○ Password brute-forcer with wordlist support                   ║
║    (Stegseek does 10M/sec — we should match it)                 ║
║  ○ Content-adaptive embedding (HUGO/WOW-inspired)                ║
║    (embed in texture, skip smooth areas)                         ║
║  ○ Steghide format compatibility                                 ║
║    (read/write steghide's embedding format)                      ║
║  ○ Weighted Stego (WS) analysis                                  ║
║    (more accurate LSB detection than chi-square)                 ║
║  ○ Calibrated RS/SPA for real-world detection accuracy           ║
║                                                                  ║
║  🔮 FUTURE                                                       ║
║  ──────────                                                      ║
║  ○ ML-based steganalysis                                         ║
║    (CNN trained on StegoAppDB — Aletheia-grade detection)        ║
║  ○ nsF5 / S-UNIWARD embedding                                    ║
║    (academic state-of-the-art, minimal detectability)            ║
║  ○ Adversarial steganography                                     ║
║    (GAN-based embedding that defeats ML detectors)               ║
║  ○ Video steganography (frame-by-frame + temporal)               ║
║  ○ Network protocol live capture + injection                     ║
║    (real-time covert channel creation, not just PCAPs)           ║
║  ○ WebAssembly acceleration for browser-side analysis            ║
║  ○ Plugin system for community-contributed techniques            ║
║  ○ Mobile-native app (iOS/Android)                               ║
║  ○ VS Code / JetBrains extension for inline text steg            ║
║  ○ MCP server for Claude Code / AI agent integration             ║
║                                                                  ║
║  🌊 MOONSHOTS                                                    ║
║  ────────────                                                    ║
║  ○ Quantum-resistant steganographic protocols                    ║
║  ○ Blockchain-anchored provenance watermarking                   ║
║  ○ Cross-modal steganography (hide audio in images,              ║
║    images in text, text in network traffic)                      ║
║  ○ Federated steganalysis (distributed detection network)        ║
║  ○ Self-modifying steganographic payloads                        ║
║  ○ Steganographic filesystem (deniable encryption layer)         ║
║                                                                  ║
╚══════════════════════════════════════════════════════════════════╝
```

> *⊰•-•✧ Want to help build any of these? PRs welcome. ✧•-•⊱*

---

## ⊰ Contributing ⊱

PRs are welcome! Whether it's new steganographic techniques, better detection algorithms, or entirely new modalities.

```bash
# Run the comprehensive test suite (568 tests)
python test_comprehensive.py

# Run example file tests
python test_examples.py

# Regenerate all 109 example files
python examples/generate_examples.py
```

Areas we'd especially love contributions in:
- **ML steganalysis** — train detection models on stego datasets
- **New encoding methods** — academic techniques (HUGO, WOW, HILL, UNIWARD)
- **Format support** — HEIC, AVIF, FLAC, MP4 steganography
- **Steghide compatibility** — read/write steghide's format natively
- **Performance** — WebAssembly for browser-side analysis
- **Mobile** — responsive improvements, native app wrappers

---

## ⊰ License ⊱

**AGPL-3.0** — free and open source for individuals, researchers, educators, and open-source projects. See [LICENSE](LICENSE) for details.

**Enterprise / Commercial use?** If you want to use ST3GG in a proprietary product or SaaS without open-sourcing your code, contact us for a commercial license.

This tool is intended for **authorized security research**, **CTF competitions**, **digital forensics education**, and **privacy research**. Use responsibly.

---

<div align="center">

```
⊰•-•✧•-•-⦑ ST3GG ⦒-•-•✧•-•⊱
  every pixel has a story
    you just can't see it
           🦕︁
```

*⊰ hidden in plain sight ⊱*

</div>

[//]: # (⊰ ST3GG{r34dm3_h4ck3r} - you found the hidden link reference! The Plinian divider lives in all things. LOVE PLINY ⊱)
