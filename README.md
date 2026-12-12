# HemoSense

**AI-assisted anaemia screening from Complete Blood Count (CBC) reports.**

> **Status: early development.** This README describes the planned system. No model has been trained or evaluated yet.

> **Medical disclaimer:** HemoSense is a research and hackathon prototype for screening support. It is not a medical device and does not diagnose. A qualified healthcare professional must review every result.

## The problem

A CBC report lists many related measurements that most patients find hard to interpret. HemoSense turns them into a structured, explainable screening report for clinician review.

## Planned features

- **Two input paths:** upload a report (PDF, JPG, PNG) or type the values in.
- **Verified OCR:** extracted values are confirmed by the user before analysis.
- **Guideline-based classification:** haemoglobin interpreted with transparent rules.
- **ML pattern analysis:** with SHAP explanations, uncertainty estimates and unusual-input flags.
- **Clinician dashboard:** report review, trends, screening flags and notes.

## Architecture

```mermaid
flowchart TD
    A["Upload CBC report"] --> C["OCR (PaddleOCR)"]
    C --> D["User verifies values and adds patient details"]
    B["Manual entry: CBC values and patient details"] --> E
    D --> E["Validation: units, missing values, ranges"]
    E --> F["WHO 2024 haemoglobin rules"]
    E --> G["ML engine: XGBoost and anomaly check"]
    G --> H["SHAP and uncertainty"]
    F --> I["Unified screening report"]
    H --> I
    I --> J["Clinician dashboard"]
    J <--> K[("PostgreSQL")]
```

## Inputs

| Type | Fields |
|---|---|
| CBC values | Hb, RBC, MCV, MCH, MCHC, RDW, haematocrit, WBC, platelets |
| Patient details | Age, sex, pregnancy status, smoking status, altitude of residence |

Haemoglobin rules follow the [WHO 2024 guideline on haemoglobin cutoffs](https://www.who.int/publications-detail-redirect/9789240088542).

## Machine learning approach

- **Baseline:** Logistic Regression.
- **Candidate models:** XGBoost, CatBoost.
- **Anomaly detection:** Isolation Forest.
- **Explainability:** SHAP.
- **Prediction target:** not yet finalised.

### Avoiding target leakage

If a label is derived from haemoglobin, a model must not be able to see or rebuild haemoglobin. Removing the Hb column is not enough:

- `Hb = MCH × RBC / 10`
- `Hb = MCHC × HCT / 100`

A label that is independent of the CBC thresholds (such as a ferritin-confirmed or clinician-confirmed diagnosis) is preferred.

### Candidate datasets

| Dataset | Size | Notes |
|---|---|---|
| [CBC Anaemia Diagnosis](https://data.mendeley.com/datasets/dy9mfjchm7) (Lucknow, India) | 364 patients | Excludes children under 10 and pregnant women. Severity is based on Hb. |
| TriHemo-MCV (Bangladesh) | 5,037 records | Classes are based on Hb and MCV. Files and licence still to be verified. |

Because both label sets depend on CBC thresholds, high accuracy on them may only mean the model has relearned a rule.

### Evaluation plan

Stratified cross-validation and a held-out test set, reporting sensitivity, specificity, F1, PR-AUC, calibration and a confusion matrix.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| Backend | Python, FastAPI |
| ML | scikit-learn, XGBoost, SHAP |
| OCR | PaddleOCR |
| Database | PostgreSQL |
| Deployment | Vercel, Render |

### Planned sponsor integrations

- **Adaption:** dataset and model optimisation.
- **ArgosX:** security testing of report uploads and access controls.
- **Prune:** plain-language report explanations.
- **Gnani.ai:** optional Hindi voice explanation.

## Project structure

```
hemosense/
├── frontend/          # React app
├── backend/app/       # FastAPI routes, services, schemas
├── ml/                # notebooks, preprocessing, training, evaluation, models
├── docs/
└── README.md
```

ML training code stays separate from the API. The backend only calls the trained model.

## Roadmap

- [ ] Finalise dataset and licensing
- [ ] Exploratory data analysis
- [ ] Define leakage-free prediction target
- [ ] Baseline models
- [ ] Train and evaluate main model
- [ ] SHAP explainability
- [ ] OCR pipeline
- [ ] FastAPI backend
- [ ] React frontend
- [ ] Sponsor integrations
- [ ] Deployment and demo

## Privacy and safety

- Do not commit identifiable patient data to this repository.
- Restrict access to uploaded reports.
- Never pass uncertain OCR values to the model without user confirmation.
- Do not show ML predictions for groups missing from the training data.

## Getting started

Setup instructions will be added with the first runnable code.

## Author

Built by [Arslan](https://github.com/Arslan-SA) [Arwa](https://github.com/25f2003981).

## License

To be decided.
