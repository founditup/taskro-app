# Analytics module

Shared analytics presentation and data shaping live in `apps/mobile/src/features/analytics`. Worker-specific route wrappers and operational dashboard queries consume authorized records. Charts should represent the current account and selected range, with the same units and status definitions as the backing query.

Distinguish zero activity, loading, unavailable data, and permission errors. Replacing a failed query with attractive sample values is not a production recovery strategy. Demo screens may use sample series, but must remain explicitly separated from live account analytics.

When adding a metric, define its numerator, denominator, date field, timezone, statuses, and aggregation window. Submitted, approved, assigned, and completed tasks are not interchangeable counts. Earnings totals, payment receipts, and bank payouts are also separate measures. Check date boundaries and integer-paise conversion before changing labels or tooltips.

Validate with a small known set of isolated fixtures spanning multiple statuses and dates. Compare chart totals with the corresponding authorized list, test empty periods and loading failures, and verify account switching does not leak the previous account's series. A chart rendering successfully does not validate the underlying business definition.
