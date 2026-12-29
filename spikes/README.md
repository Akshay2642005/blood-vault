# Stage 0 probe workspace

This standalone Blood workspace holds the G0 probes from spec 0002. It is not part of the product workspace.

Run from this directory:

```sh
blood pkg fetch
blood test
blood run probes/portable.blood
```

The portable runner prints one result line for every check registered for the host target. Evidence and verdicts live in `docs/spikes/`.
