# Focus Order Audit

Compare a captured keyboard tab sequence to the tab order your team expects. Useful when a checkout, settings page, or wizard has changed and you want a compact report rather than clicking through by hand every time. The tool reads a local capture and does not open a browser, interact with a page, or transmit data.

## Run

Requires Node.js 18+; no dependencies.

```sh
node focus-order-audit.mjs examples/checkout.json
node --test
```

The synthetic checkout example intentionally exits 1. It shows a field that was skipped, a duplicate focus stop, an unexpectedly focusable preview, an element recorded in the wrong region, and a reordered pair. Findings tied to a step include a small excerpt of the recorded trace. Missing elements instead include their expected step.

## Capture format

- `regions` lists the expected tab-stop IDs in order, grouped by region. Region IDs and expected element IDs must be unique.
- `trace` lists the observed `{region, element}` stops in order. Use stable identifiers, not labels or input contents. Capture **one forward Tab pass** from a documented start state; stop before intentional wraparound. Capture separate variants for open dialogs, conditional fields, shortcuts, or different responsive layouts.
- A valid capture exits **0** if clean or **1** with findings. Exit **2** means the input or invocation was invalid. It emits no partial report.

Unexpected stops do not shift the relative order of expected stops. First visits to expected elements are compared in relative order; duplicates are reported separately. The baseline defines what is appropriate for this view. The tool does not determine WCAG compliance or replace screen-reader and keyboard testing.

MIT.
