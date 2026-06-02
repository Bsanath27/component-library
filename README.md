# GitHub Analytics Mesh

Interactive GitHub analytics dashboard built with:

- `Next.js` (App Router)
- `shadcn` components
- `reactflow` graph visualization
- `framer-motion` animated gradient mesh background
- `ux-ui-pro-max-skills` as a git submodule

## Run

```bash
make install
make run
```

Open `http://localhost:3000`.

## Supported Input

Paste any of these in the input box:

- GitHub username: `torvalds`
- owner/repo: `muonium-ai/muontickets-unpacked`
- Full URL: `https://github.com/muonium-ai/muontickets-unpacked.git`

The app extracts analytics and renders:

- Summary cards
- Top signals (contributors/languages or top repos)
- React Flow graph view

## Optional GitHub Token

For higher GitHub API rate limits, set:

```bash
export GITHUB_TOKEN=your_token_here
```

Then run `make run` again.
