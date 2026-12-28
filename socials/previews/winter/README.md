# Winter 2026–27

[Suggested posting order and event sources](calendar.md)

Each line of [stories.txt](stories.txt) describes one reviewed story. The pipe-separated fields are the FRC ID, scan rotation in degrees counterclockwise, comparison ID (or `back`), comparison rotation, occasion, main label, comparison label, title, opening, supporting fact and conclusion. Each spoken section is one sentence. The final sign-off and synchronized captions come from the standard workflow.

To rebuild a single local preview from the repository root, use the FRC ID in both commands.

```sh
socials/.venv/bin/python socials/previews/winter/build.py lady-jessica-1984-fleer-dune-s2
node socials/scripts/render-short.mjs socials/previews/winter/lady-jessica-1984-fleer-dune-s2
```

Omit the ID from the first command to rebuild all 40 storyboards and channel drafts. Generated frames, local briefs and MP4s stay on the rendering machine. Neither command contacts Buffer. Check any changed scans and narration against the [review notes](../../SHORTS.md) before replacing existing drafts.
