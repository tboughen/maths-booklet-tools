# MathsDock documentation

These files are the canonical guidance for MathsDock. `AGENTS.md` at the repository
root says which documents to read before each kind of work; this page maps the rest.

The [autonomous loop merge policy](AUTONOMOUS-LOOP-POLICY.md) says which pull requests may merge
without Tim, which gates they pass first, and what always needs his go-ahead.

## tools/ — designing and building booklet tools

Start here for any new tool or substantial tool change.

- [Creating MathsDock tools](tools/TOOL-CREATION-GUIDE.md): design principles and acceptance checklist.
- [Lessons from Graph tool and Ratio tables](tools/TOOL-EVOLUTION.md): worked examples behind the guide.
- [New tool brief](tools/TOOL-BRIEF-TEMPLATE.md): copy this for each proposed tool.
- [Adding a booklet tool](tools/ADDING-BOOKLET-TOOLS.md) and the [shared booklet editor contract](tools/BOOKLET-CONSISTENCY.md).
- [App house style](tools/APP-HOUSE-STYLE.md): the website's named colours and sizes, interface font, icon bank and app bar.
- [All tools card previews](tools/TOOL-CARD-PREVIEWS.md).
- [Using the guidance in future conversations](tools/USING-TOOL-GUIDANCE.md).
- [Novice benchmark](tools/USABILITY-BENCHMARK.md): the on-demand scripted usability proxy score for every diagram tool, and how to update its task scripts.

Per-tool records:

- Graph: [exam graph work: transformations, vectors, real-life and curve work](tools/GRAPH-EXAM-WORK.md), [MCP diagram outputs](tools/MCP-DIAGRAM-OUTPUTS.md), [direct SVG delivery](tools/DIRECT-SVG-DELIVERY.md), [six-tool MCP](tools/SIX-TOOL-MCP.md).
- Ratio tables: [editor](tools/RATIO-TABLE-TOOL.md), [MCP](tools/RATIO-TABLE-MCP.md).
- Plotting quadratics: [VALUE-GRAPH-TOOL.md](tools/VALUE-GRAPH-TOOL.md).
- Expanding and factorising: [editor](tools/EXPANDING-FACTORISING.md), [MCP](tools/ALGEBRA-GRID-MCP.md).
- Bar modelling: [brief](tools/BAR-MODEL-BRIEF.md), [MCP](tools/BAR-MODEL-MCP.md), [saved format](tools/BAR-MODEL-V3.md).
- [Statistical charts](tools/CHARTS-TOOL.md), [Cuboids](tools/CUBOID-TOOL.md), [Number lines](tools/NUMBER-LINE-TOOL.md), [Factor trees](tools/FACTOR-TREE-TOOL.md), [Function machines](tools/FUNCTION-MACHINE-TOOL.md), [Bubble method](tools/BUBBLE-METHOD-TOOL.md), [Spinners, dice and bags](tools/PROBABILITY-OBJECTS-TOOL.md), [Coins and notes](tools/MONEY-TOOL.md), [Early number](tools/EARLY-NUMBER-TOOL.md), [Fraction shapes](tools/FRACTION-SHAPES-TOOL.md), [Patterns](tools/PATTERNS-TOOL.md), [Calculator display](tools/CALCULATOR-DISPLAY-TOOL.md), [Measures](tools/MEASURES-TOOL.md), [Maps](tools/MAP-TOOL.md), [Algebra tiles](tools/ALGEBRA-TILES-TOOL.md), [Nets of 3D shapes](tools/NETS-TOOL.md), [Written methods](tools/WRITTEN-METHOD-TOOL.md), [Frequency trees](tools/FREQUENCY-TREE-TOOL.md), [Sample space diagrams](tools/SAMPLE-SPACE-TOOL.md), [Two-way tables](tools/TWO-WAY-TABLE-TOOL.md), [Constructions, loci and bearings](tools/CONSTRUCTION-TOOL.md), [Plans and elevations](tools/ELEVATIONS-TOOL.md), [Angle diagrams](tools/ANGLE-TOOL.md), [Area and perimeter](tools/AREA-TOOL.md), [Geometry figures](tools/FIGURES-TOOL.md), [3D solids](tools/SOLIDS-TOOL.md), [Probability trees](tools/PROBABILITY-TREE-TOOL.md), [Triangles](tools/TRIANGLE-TOOL.md), [Venn](tools/VENN-TOOL.md), [Assessment follow-up](tools/ASSESSMENT-FOLLOW-UP.md).
- [Settings and How MathsDock works](tools/SETTINGS-PAGE.md): each teacher's settings and classes, and the diagrams of how lessons, changes, Cover and ideas are built and checked.
- [Present a booklet](tools/PRESENT-BOOKLETS.md): teach from a Resource library booklet on the board with the Question Bank's pen, zoom and overlays.
- [Maths objects on the board](tools/PRESENT-MATHS-OBJECTS.md): the pen rail's Maths button (grids, number lines, paper, tables, bar models and Venn diagrams that keep their writing), and Move page.
- [Live tools](tools/LIVE-TOOLS.md): fold nets and build straight-line graphs in front of the class, and the rules every live tool follows (Tim, 5 Dec 2026).

## release/ — website and MCP publication

- [Release pipeline](release/RELEASE-PIPELINE.md) and [Cloudflare hosting](release/CLOUDFLARE-PUBLISHING.md).
- [Staff sign-in and the gated question bank](release/STAFF-SIGN-IN.md).
- [CI throughput](release/CI-THROUGHPUT.md): what each pull request runs, the lite bank, caches and batching.
- [MCP release playbook](release/MCP-RELEASE-PLAYBOOK.md), [checklist](release/MCP-RELEASE-CHECKLIST.md), [coverage map](release/MCP-RELEASE-COVERAGE.json) and [compatibility template](release/MCP-COMPATIBILITY-TEMPLATE.json).
- [MCP connector acceptance](release/MCP-CONNECTOR-ACCEPTANCE.md).
- Graph service: [runbook](release/GRAPH-MCP-RUNBOOK.md), [ChatGPT connection](release/GRAPH-MCP-CONNECTION.md) and [Claude connection](release/CLAUDE-CONNECTION.md).

## content/ — questions, worked solutions and lesson resources

- [Maths Resource Design Guide](content/MATHS-RESOURCE-DESIGN-GUIDE.md) (text copy; the [.docx](content/MATHS-RESOURCE-DESIGN-GUIDE.docx) is the master) and the [lesson resource project instructions](content/RESOURCE-PROJECT-INSTRUCTIONS.md), including the PLAN, FINALISE and PRODUCE commands.
- [Worksheet renderer](content/WORKSHEET-RENDERER.md): the A3 worksheet document, layout rules and the evidence behind the MathsDock style (wave 3).
- [Word output for worksheets](content/WORD-OUTPUT.md): how the pupil and answers `.docx` files are built so they cannot reflow, the rendering test and the real-Word check.
- [Resource library](content/RESOURCE-LIBRARY.md): the page listing every booklet, A3 worksheet, starter and skill sheet by year and unit, its list in the private bank, and how to add and publish resources.
- [Booklet maker](tools/BOOKLET-MAKER.md): the A4 unit booklet document, its layout and the AI lesson standard.
- [Silent starter tool](tools/SILENT-STARTER-TOOL.md): runs of six silent starters, A5 cards printed two per A4, and the board view.
- [Paper cutter](content/PAPER-CUTTER.md): how a new exam paper (GCSE, ELC test or task, A level) is cut into question-bank files, code first with a model only for flagged questions.
- [Worked solutions: the standard](content/WORKED-SOLUTIONS.md) and [their files and registration](content/WORKED-SOLUTION-REGISTRATION.md).
- [Automatic question accessibility](content/ACCESSIBILITY-TESTING.md).
- [Question engine](content/QUESTION-ENGINE.md): question families, difficulty levels, seeds and planned sets, the shared way MathsDock makes new-numbers questions (shadows, Model board whiteboards, starters, practice).
- [Typical grade](content/TYPICAL-GRADE.md): the cohort-free difficulty and Pearson's assessment objective of each question part, and how to use them when choosing questions.
- [Past-paper examples in Graph tool and Ratio tables](content/TOOL-SOURCE-EXAMPLES.md).
- Mock set 1: its evidence moved to the private bank with the catalogue (`public/bank/assets/data/mock-set-01/`).

## archive/ — historical records

Kept for context; do not follow them as current instructions.

- [Editor layout audit, 14 October 2026](archive/EDITOR-LAYOUT-AUDIT.md).
- [Free ChatGPT graph setup, 6 October 2026](archive/GRAPH-MCP-FREE-SETUP.md).

## Example and data folders

The example folders (`*-examples/`, `brand/`, `number-line-card-example.json`) stay at the top of
`docs/` because scripts, unit tests and browser tests read or regenerate them at these paths.
Exam data (the question catalogue, Pearson performance data, the performance import report and
mock-set evidence) lives in the private bank's `data/` folder, never here (`bankData.ts`).
