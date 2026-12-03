# EWCPD FINAL — PATCH AUDIT

## Critical bug fixed
The previous `app.js` had an incorrect parenthesis in the APPK and Walk-in CSV parsing lines. The code attempted to call `.filter()` on the object returned by the `.map()` callback, causing:

`filter is not a function`

The corrected sequence is now:

`parseCSV → map → filter`

## Validation
- JavaScript syntax check with Node: PASS
- APPK CSV loading expression: corrected
- Walk-in CSV loading expression: corrected
- Existing filter logic retained
- Composite Risk Score formula retained: 40% Volume + 30% Growth + 20% Persistence + 10% Trend
- No change to the underlying clean CSV datasets in this patch

## Run requirement
Open the project folder in VS Code and run `index.html` with Live Server. Do not use `file://` / double-click because the dashboard loads CSV files using `fetch()`.
