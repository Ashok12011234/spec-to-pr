# Example specs

The same content the GitHub issue form produces, as local files — so the
pipeline can be driven end to end with no GitHub involved:

```bash
npm run plan -- --issue 1 --spec-file examples/add-tax-row.md
npm run apply
npm run qa:sandbox
```

| File | Task id | Gate outcome |
|---|---|---|
| `add-tax-row.md` | `add-tax-row` | 🟢 passes — PR would be marked ready for review |
| `round-total-to-nearest-5.md` | `round-total-to-nearest-5` | 🔴 fails — PR would be held in draft |

Reset the working tree between runs with `git checkout -- src tests e2e`.
