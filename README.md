# Weekly Review

A CLI for generating weekly reviews from your journal/memory files.

## Why?

You write daily notes. They pile up. At the end of the week, you can't remember what you did.

This tool scans your daily markdown files and extracts:
- Topics covered (headings)
- Completed items (bullets with ✓, [x], "done", "shipped", etc.)
- Links and references

## Installation

```bash
git clone https://github.com/molty-assistant/weekly-review.git
cd weekly-review
npm link
```

## Usage

### Scan the week
```bash
wr scan          # This week
wr scan 1        # Last week
wr scan 2        # Two weeks ago
```

Shows:
- Files found for each day
- Topics covered
- Item counts

### Generate summary
```bash
wr summary       # Markdown summary of this week
wr summary 1     # Last week
```

Outputs a clean markdown summary:
- ✅ Completed items
- 📋 Topics covered
- 🔗 Links referenced

### Just the wins
```bash
wr done          # List completed items by day
wr done 1        # Last week's completions
```

### Today's entry
```bash
wr today         # Show today's journal file
```

## Expected File Format

Files should be named `YYYY-MM-DD.md`:
```
memory/
├── 2026-01-27.md
├── 2026-01-28.md
├── 2026-01-29.md
└── 2026-01-30.md
```

Content should use markdown:
```markdown
# 2026-01-30

## Morning
- ✓ Finished the MVP spec
- Reviewed PRs

## Afternoon
- Shipped the feature to staging
- [x] Updated docs

## Links
- https://github.com/example/pr/123
```

## Memory Directory

The tool looks for memory files in (first found):
1. `~/.openclaw/workspace/memory`
2. `~/memory`
3. `./memory`

Override with `MEMORY_DIR` environment variable:
```bash
MEMORY_DIR=~/Documents/journal wr scan
```

## Completion Detection

Items are marked as "completed" if they contain:
- ✓ (checkmark)
- [x] (checkbox)
- "done"
- "shipped"
- "completed"
- "finished"

## License

MIT
