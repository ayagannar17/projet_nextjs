# Vehicle price estimation

Sale-vehicle detail pages automatically request an estimate in TND using the
provided `best_model.joblib` model and `scaler.pkl`. The separate estimator page
lets users review the vehicle profile and request another estimate after
editing the fields.

The eight demo sale vehicles store their full feature profiles from the supplied
CSV, which are loaded directly into the form, including their source row ID and
source `Price` value. Other listings pre-fill their known details and use the
closest matching vehicle from the same manufacturer to suggest the remaining
fields. Those CSV suggestions are editable and are passed to the supplied
model.

After deploying changes to the demo vehicles, an administrator can refresh
them from **Modération des annonces**. Existing seller listings and rental
demos are not replaced. Demo sale prices remain the site's illustrative TND
prices.

The model's source CSV does not specify the `Price` currency. The displayed
TND estimate therefore assumes the model predicts USD and converts it using a
fixed rate of 1 USD = 3.122065 TND, dated 2026-12-21. This currency and
conversion are assumptions, not verified source metadata or a live exchange
rate. The model input has no `Model` feature, so it cannot distinguish vehicle
model names such as Prius, Juke, or Q7; it uses manufacturer and the available
technical characteristics instead. The displayed price comes only from the
provided model; Tunisian listing comparisons are not used or displayed.

The scraper stores only listing IDs, vehicle attributes, TND asking prices,
URLs, and the snapshot date; it does not save descriptions or seller contact
details. Refresh the snapshot with `ml/collect_tunisia_listings.ps1`.

## Local setup

The prediction API runs the model in a Python process. Use Python 3.9–3.13 and
install the dependencies in the project's `.venv`. The API detects that
environment automatically. Set `CAR_PRICE_PYTHON` only when using a different
interpreter:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-ml.txt
npm run dev
```

The CSV is also used to prefill missing vehicle characteristics. A self-hosted
Node deployment must include the `ml/` folder, Python, and the dependencies
above. The Python subprocess approach is not compatible with Vercel's
serverless runtime; use a separately hosted price API or a Python-capable host
for that deployment target.
