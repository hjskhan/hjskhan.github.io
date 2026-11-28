// Long-form case studies for the project pages, keyed by project id (see DATA.projects in index.html).
window.DETAILS = {
 "trial": {
  "summary": "A matching engine that turns clinical-trial eligibility criteria into structured inclusion and exclusion rules and checks them against the practice data held on the MPIRIQ platform. Structured criteria run as deterministic SQL, only free-text criteria reach an LLM, and every decision links back to source evidence. Screening effort fell by about 80% and matching became 2.7x cheaper.",
  "problem": "Medical practices on the MPIRIQ platform screen patients against trial protocols whose eligibility criteria are written as dense prose: nested inclusion and exclusion conditions, thresholds, time windows and exceptions. Checking each criterion by hand against a record is slow, and study staff cannot act on a match they cannot verify. An earlier design that sent every criterion to an LLM was costly and non-deterministic for conditions, such as age or a lab threshold, that a database query answers exactly.",
  "solution": "The engine parses each protocol's eligibility text into typed inclusion and exclusion rules through LLM function calling against a fixed schema. A router then decides per rule: criteria that map to a column and an operator, such as age, diagnoses and labs, are compiled to parameterised SQL and executed deterministically, while only free-text criteria are passed to the LLM with the relevant record excerpts. Criteria groups are scored separately, and every decision carries a link to the evidence that produced it.",
  "architecture": [
   {
    "title": "Criteria parsing",
    "text": "Eligibility text is sent to the LLM with a function-calling schema that returns one rule per criterion: type (inclusion or exclusion), target concept, operator, value, unit and time window. Output is validated with Pydantic; malformed calls are retried with the validation error appended."
   },
   {
    "title": "Rule classification",
    "text": "Each parsed rule is checked against a catalogue of queryable fields. Rules that resolve to a known column and comparison operator are marked structured; anything else, including criteria that need interpretation of clinical notes, is marked free text and kept with its original wording."
   },
   {
    "title": "Deterministic SQL path",
    "text": "Structured rules compile to parameterised PostgreSQL predicates over the platform's patient tables: age ranges, coded diagnoses and lab values with units and dates. Queries run read-only and return both the verdict and the row identifiers that justify it, without any LLM call."
   },
   {
    "title": "LLM free-text path",
    "text": "Remaining criteria are evaluated by the LLM against retrieved excerpts of the candidate's documents. The model returns a structured verdict of met, not met or insufficient information, with the passage it relied on. Calls run asynchronously and only for candidates that pass the SQL filter."
   },
   {
    "title": "Separate group scoring",
    "text": "Inclusion and exclusion groups are scored separately rather than merged into one number. A met exclusion rule rules a candidate out regardless of inclusion coverage, while unresolved criteria are surfaced as open items instead of being counted as failures."
   },
   {
    "title": "Evidence-linked review",
    "text": "The React review screen lists each criterion with its verdict and its evidence: the database value for SQL rules, the highlighted source passage for LLM rules. Study staff confirm or override each decision, and overrides are stored for audit and evaluation."
   }
  ],
  "challenges": [
   {
    "title": "Compound and negated criteria",
    "text": "Protocol criteria often bundle several conditions, negations and exceptions into one sentence. The parsing schema forces decomposition into atomic rules with explicit and/or grouping, and rules the parser cannot express structurally fall back to the free-text path rather than being approximated in SQL."
   },
   {
    "title": "Missing data versus not met",
    "text": "Absence of a record is not evidence that a criterion fails. Both paths distinguish not met from insufficient information, so a missing lab value produces an open item for the reviewer instead of silently excluding an otherwise eligible candidate."
   },
   {
    "title": "LLM cost per candidate",
    "text": "Sending every criterion for every candidate to an LLM made cost grow with criteria multiplied by candidates. Running structured rules first as SQL narrows the candidate set, so LLM calls are spent only on free-text criteria for candidates still in consideration."
   }
  ],
  "outcome": "Screening effort was cut by about 80%, as staff review pre-scored candidates with evidence attached instead of reading records criterion by criterion. Moving structured criteria to deterministic SQL made matching 2.7x cheaper, and results for those criteria are reproducible across runs.",
  "skills": [
   "LLM Function Calling",
   "Structured Extraction",
   "Hybrid SQL + LLM Matching",
   "Text-to-SQL",
   "PostgreSQL",
   "Python",
   "FastAPI",
   "Pydantic",
   "RAG",
   "LLM Evaluation",
   "Prompt Engineering",
   "React.js",
   "TypeScript",
   "REST APIs",
   "GCP Pub/Sub",
   "Kubernetes",
   "Docker",
   "CI/CD"
  ],
  "specs": [
   {
    "k": "Backend",
    "v": "Python, FastAPI, async workers"
   },
   {
    "k": "Models",
    "v": "Hosted LLM API with function calling and schema-validated output"
   },
   {
    "k": "Matching",
    "v": "Deterministic SQL for structured criteria, LLM for free text only"
   },
   {
    "k": "Data store",
    "v": "PostgreSQL"
   },
   {
    "k": "Evaluation",
    "v": "Reference set of reviewed criteria and decisions, per-criterion agreement checks"
   },
   {
    "k": "Messaging",
    "v": "GCP Pub/Sub for matching jobs"
   },
   {
    "k": "Deployment",
    "v": "Docker, Kubernetes on GCP, Terraform, CI/CD"
   },
   {
    "k": "Interface",
    "v": "React review screen with per-criterion evidence"
   }
  ]
 },
 "cohort": {
  "summary": "A cohort query platform built from zero to one that turns clinicians' plain-language criteria into validated PostgreSQL queries. It covers the data model, scheduled re-runs and a review workflow in which a clinician approves the interpreted criteria before a cohort is saved. Cohort creation went from hours to minutes.",
  "problem": "Clinicians at practices on the MPIRIQ platform need patient cohorts, for example everyone with a given diagnosis, age range and lab trend, for research questions and feasibility checks. They describe these cohorts in plain language, but the data sits in relational tables, so each cohort required someone with SQL knowledge to write and check a query by hand, which took hours. Generated SQL cannot simply be trusted in a clinical setting: a subtly wrong join or filter produces a plausible but incorrect cohort.",
  "solution": "The platform translates a plain-language description into a structured criteria object first and into SQL second. The LLM fills a typed intermediate representation of fields, operators, values and and/or groups; a compiler then produces parameterised PostgreSQL from that representation, so the model never writes raw SQL against the database. Each query is validated before execution, shown back to the clinician as readable criteria with a result count, and saved as a versioned cohort that can be re-run on a schedule.",
  "architecture": [
   {
    "title": "Criteria interpretation",
    "text": "The clinician's text is sent to the LLM with a function-calling schema describing the available fields, operators and value types. The response is a typed criteria tree with inclusion and exclusion groups, validated with Pydantic before any query is built."
   },
   {
    "title": "Schema grounding",
    "text": "The prompt is built from a curated field catalogue rather than the raw database schema: each entry maps a clinical concept to a table, column, type and allowed operators. Diagnosis and lab terms are resolved against the catalogue, and unknown terms are returned as clarification questions."
   },
   {
    "title": "SQL compilation and validation",
    "text": "A compiler turns the criteria tree into a parameterised SELECT. Before execution the statement is parsed, checked against an allowlist of tables and columns, restricted to a read-only role with a statement timeout, and dry-run with EXPLAIN to catch invalid or runaway queries."
   },
   {
    "title": "Free-text criteria",
    "text": "Criteria with no matching column, such as findings described only in documents, are flagged and evaluated through the same hybrid SQL and LLM matching layer used for trial matching, after the SQL filter has narrowed the candidate set."
   },
   {
    "title": "Review workflow",
    "text": "The React interface shows the interpreted criteria next to the original wording, the generated query and the result count. A clinician edits or approves the criteria; only approved definitions become saved cohorts, and each change creates a new version."
   },
   {
    "title": "Data model and scheduling",
    "text": "Cohort definitions, versions, runs and memberships are stored as separate PostgreSQL tables. Scheduled re-runs are published as Pub/Sub messages and consumed by Kubernetes workers, which record each run's result so that changes in membership can be traced over time."
   }
  ],
  "challenges": [
   {
    "title": "Trusting generated queries",
    "text": "LLM-written SQL can be syntactically valid and clinically wrong. Constraining the model to a typed criteria representation and compiling SQL in code removed a class of errors such as invented columns and incorrect joins, and made every query explainable to a non-technical reviewer."
   },
   {
    "title": "Ambiguous clinical language",
    "text": "Words such as recent, elevated or poorly controlled have no single definition. Rather than guessing silently, the interpreter records the assumption it made as an explicit, editable value, such as a time window or threshold, which the clinician confirms in the review step."
   },
   {
    "title": "Temporal logic",
    "text": "Many criteria depend on time: a diagnosis before a treatment, or the latest lab value within a window. The criteria representation models time windows and first, latest or any-occurrence semantics explicitly, and the compiler generates the corresponding window functions and date predicates."
   }
  ],
  "outcome": "Cohort creation went from hours to minutes. Clinicians define and refine cohorts in plain language, review the interpreted criteria before saving, and keep cohorts current through scheduled re-runs instead of requesting a new hand-written query each time.",
  "skills": [
   "Text-to-SQL",
   "PostgreSQL",
   "SQL",
   "LLM Function Calling",
   "Structured Extraction",
   "Query Validation",
   "Data Modelling",
   "Python",
   "FastAPI",
   "Pydantic",
   "React.js",
   "TypeScript",
   "Job Scheduling",
   "GCP Pub/Sub",
   "Kubernetes",
   "Terraform",
   "LLM Evaluation",
   "CI/CD"
  ],
  "specs": [
   {
    "k": "Backend",
    "v": "Python, FastAPI, async workers"
   },
   {
    "k": "Models",
    "v": "Hosted LLM API with function calling into a typed criteria schema"
   },
   {
    "k": "Query generation",
    "v": "Criteria tree compiled to parameterised PostgreSQL"
   },
   {
    "k": "Query safety",
    "v": "Table and column allowlist, read-only role, statement timeout, EXPLAIN dry run"
   },
   {
    "k": "Data store",
    "v": "PostgreSQL: cohort definitions, versions, runs, memberships"
   },
   {
    "k": "Scheduling",
    "v": "GCP Pub/Sub messages consumed by Kubernetes workers"
   },
   {
    "k": "Evaluation",
    "v": "Reference set of plain-language criteria with expected queries, run in CI"
   },
   {
    "k": "Interface",
    "v": "React criteria editor and review workflow"
   }
  ]
 },
 "docs": {
  "summary": "An extraction pipeline that turns clinical PDF documents into structured fields on the MPIRIQ platform. A page classifier routes each page to the appropriate prompt, LLM calls run in async batches with retry and backoff, and every extracted field links to highlighted source text for clinician review. Throughput rose about 5x and failures fell about 50%.",
  "problem": "Much of the clinically relevant information in medical practices arrives as PDF documents such as physician letters, laboratory reports and findings, with mixed layouts and often several document types in one file. Processing whole documents with one generic prompt was slow and brittle: long inputs, rate limits and malformed responses caused failures, and a single failed call could lose a document. Clinicians also had no efficient way to check an extracted value against the page it came from, which limited how far the output could be trusted.",
  "solution": "The pipeline works per page instead of per document. A page classifier assigns each PDF page a type and routes it to a prompt and output schema written for that type, so each LLM call is short and specific. Calls run in asynchronous batches with bounded concurrency, retry and exponential backoff, and failures are isolated to the page. Every extracted field stores a reference to its source text, which the review interface highlights on the original page for a clinician to confirm or correct.",
  "architecture": [
   {
    "title": "Ingestion and page splitting",
    "text": "Uploaded PDFs are written to object storage and a Pub/Sub message starts processing. A worker splits the file into pages and extracts the text layer together with word positions; scanned pages without a text layer go through OCR first."
   },
   {
    "title": "Page classification",
    "text": "A classifier labels each page by type, for example laboratory report, physician letter, medication plan or an irrelevant page such as a cover sheet. The label selects the prompt and schema; pages classified as irrelevant are skipped and never reach the extraction model."
   },
   {
    "title": "Type-specific extraction",
    "text": "Each page type has its own prompt and Pydantic output schema, called through LLM structured output. Fields carry the value, unit and date where applicable, plus the verbatim source snippet the model used, which is the basis for evidence linking."
   },
   {
    "title": "Async batching and retries",
    "text": "Page-level calls run concurrently under an asyncio semaphore sized to the provider's rate limits. Rate-limit and timeout errors are retried with exponential backoff and jitter, schema validation failures are retried with the error fed back, and pages that still fail are marked for manual handling."
   },
   {
    "title": "Source linking",
    "text": "Each returned snippet is matched back to the page text, using whitespace-normalised and fuzzy matching to tolerate OCR noise, and resolved to a page number and bounding boxes. Fields whose snippet cannot be located are flagged as unverified instead of being shown as confirmed."
   },
   {
    "title": "Clinician review",
    "text": "The React review screen shows the PDF page beside the extracted fields. Selecting a field highlights its source text on the page; the clinician accepts, edits or rejects it, and only reviewed values are written to the structured PostgreSQL record."
   }
  ],
  "challenges": [
   {
    "title": "Mixed document types",
    "text": "A single PDF often contains several document types, and one prompt for all of them produced long, unfocused calls. Classifying and routing per page kept prompts short and schemas narrow, and results are merged back at document level after extraction."
   },
   {
    "title": "Rate limits and partial failure",
    "text": "Running many calls in parallel hit provider rate limits and transient errors. Bounded concurrency, backoff with jitter and idempotent page-level jobs mean that a retry never duplicates results and one failed page no longer fails the whole document."
   },
   {
    "title": "Values not in the source",
    "text": "An LLM can return a well-formed value that does not appear in the document. Requiring a verbatim snippet for each field and verifying it against the page text provides a mechanical check, and fields that cannot be verified are routed to the reviewer as flagged."
   }
  ],
  "outcome": "Throughput rose about 5x after the move to page-level async batches, and failures fell by about 50% with retry, backoff and per-page isolation. Every extracted field is traceable to highlighted source text, so clinicians check values against the original page rather than re-reading whole documents.",
  "skills": [
   "Structured Extraction",
   "Document AI",
   "Text Classification",
   "OCR",
   "Async Python (asyncio)",
   "Retry and Backoff",
   "LLM Structured Output",
   "Prompt Engineering",
   "Python",
   "FastAPI",
   "Pydantic",
   "PostgreSQL",
   "GCP Pub/Sub",
   "Kubernetes",
   "React.js",
   "TypeScript",
   "LLM Evaluation",
   "Human-in-the-loop Review"
  ],
  "specs": [
   {
    "k": "Backend",
    "v": "Python, FastAPI, asyncio workers"
   },
   {
    "k": "Models",
    "v": "Page classifier plus hosted LLM API with structured output per page type"
   },
   {
    "k": "Input",
    "v": "Clinical PDFs, text layer with OCR fallback for scanned pages"
   },
   {
    "k": "Reliability",
    "v": "Async batches, bounded concurrency, retry with exponential backoff, per-page isolation"
   },
   {
    "k": "Evidence linking",
    "v": "Verbatim snippet matched to page text and bounding boxes"
   },
   {
    "k": "Data store",
    "v": "PostgreSQL for extracted fields and review state, object storage for PDFs"
   },
   {
    "k": "Deployment",
    "v": "Docker, Kubernetes on GCP, Pub/Sub, Terraform, CI/CD"
   },
   {
    "k": "Interface",
    "v": "React side-by-side PDF viewer with source highlighting"
   }
  ]
 },
 "platform": {
  "summary": "A clinical data platform used by medical practices across Germany, owned end to end: FastAPI backend, React frontend, CI and GCP infrastructure. Product features were led from system design through to the UI, including an event-driven notification service and plan- and role-based access control.",
  "problem": "Medical practices across Germany use the platform to work with clinical data, and the AI features built on top of it, such as trial matching, cohort queries and document extraction, all depend on the same backend, permissions and infrastructure. Practices differ in subscription plan and in who may see or do what, so every endpoint and every screen has to respect both. Long-running jobs also had to report back to users without blocking requests, and the whole stack needed to be reproducible and deployable without manual steps.",
  "solution": "A FastAPI backend and React frontend were developed as one product, with features designed from data model and API contract through to the interface. Access control was modelled as two independent layers, subscription plan and user role, and enforced on the server in a single dependency so the UI only mirrors decisions it cannot make. Events are published to GCP Pub/Sub and consumed by a separate notification service, which keeps slow work out of the request path. Infrastructure is declared in Terraform and runs on Kubernetes, with CI gating each change.",
  "architecture": [
   {
    "title": "React frontend",
    "text": "A React single-page application written in TypeScript consumes the REST API. Navigation and actions are rendered from the permissions the backend returns for the signed-in user, so features outside a plan or role are hidden rather than failing on click."
   },
   {
    "title": "FastAPI backend",
    "text": "Async FastAPI services expose REST endpoints with Pydantic request and response schemas. Business logic sits in a service layer over PostgreSQL, and the generated OpenAPI schema keeps frontend types aligned with the API contract."
   },
   {
    "title": "Plan and role access control",
    "text": "Each request resolves the practice, its subscription plan and the user's role, then checks them against a central permission map in a shared FastAPI dependency. Queries are scoped to the practice, and denied requests return a consistent error the UI can explain."
   },
   {
    "title": "Pub/Sub event bus",
    "text": "Domain events, such as a finished background job or a changed record status, are published to GCP Pub/Sub topics after the database transaction commits. Publishers do not know their consumers, so new reactions can be added without touching the originating feature."
   },
   {
    "title": "Notification service",
    "text": "A subscriber service consumes events, decides who should be informed based on role and practice, and stores in-app notifications. Handlers are idempotent because Pub/Sub delivers at least once, and repeatedly failing messages go to a dead-letter topic for inspection."
   },
   {
    "title": "Infrastructure and CI",
    "text": "Services are packaged as Docker images and deployed to Kubernetes on GCP. Terraform declares the cluster, Pub/Sub topics, subscriptions and service accounts, and the CI pipeline runs linting, tests and image builds before any change is rolled out."
   }
  ],
  "challenges": [
   {
    "title": "Two axes of permission",
    "text": "Plan and role checks could easily scatter across endpoints and components. Permissions were defined once as named capabilities, enforced in the backend dependency and exposed to the frontend as a list, so adding a plan or role means editing one map."
   },
   {
    "title": "At-least-once delivery",
    "text": "Pub/Sub may redeliver a message, which would produce duplicate notifications. Each event carries a unique identifier that the consumer records before acting, making handling idempotent, while events are published only after commit so no notification refers to rolled-back state."
   },
   {
    "title": "Keeping the layers aligned",
    "text": "With backend, frontend, CI and infrastructure under one owner, drift between layers was the main risk. Typed API contracts, infrastructure as code and automated checks in CI replaced manual coordination and made each release repeatable."
   }
  ],
  "outcome": "The platform is in use by medical practices across Germany and serves as the base for the AI features built alongside it. Notifications are decoupled from the request path, plan and role rules are enforced in one place, and infrastructure changes go through Terraform and CI rather than manual steps.",
  "skills": [
   "FastAPI",
   "Python",
   "React.js",
   "TypeScript",
   "GCP Pub/Sub",
   "Kubernetes",
   "Terraform",
   "CI/CD",
   "Docker",
   "PostgreSQL",
   "REST APIs",
   "Event-driven architecture",
   "Role-based access control",
   "Plan-based entitlements",
   "System design",
   "Infrastructure as code",
   "Idempotent consumers"
  ],
  "specs": [
   {
    "k": "Role",
    "v": "End-to-end owner: backend, frontend, CI, infrastructure"
   },
   {
    "k": "Backend",
    "v": "Python, FastAPI, async REST APIs"
   },
   {
    "k": "Frontend",
    "v": "React.js, TypeScript"
   },
   {
    "k": "Data store",
    "v": "PostgreSQL"
   },
   {
    "k": "Messaging",
    "v": "GCP Pub/Sub, event-driven notification service"
   },
   {
    "k": "Access control",
    "v": "Plan- and role-based, enforced server-side"
   },
   {
    "k": "Deployment",
    "v": "Docker, Kubernetes on GCP, Terraform"
   },
   {
    "k": "Delivery",
    "v": "CI pipeline with linting, tests and image builds"
   }
  ]
 },
 "evals": {
  "summary": "An evaluation workflow for the team's LLM features: prompts are versioned, outputs are scored against hand-labelled gold sets for precision and recall, and the whole suite is re-run on every prompt or model change. The same workflow was used to mentor 2 junior AI researchers from experiment to production.",
  "problem": "The platform's LLM features, including trial matching, cohort queries, document extraction and medical coding, each depend on prompts and models that change often. Without a fixed reference, a prompt edit that fixed one case could silently break others, and a model upgrade could only be judged by spot checks. In clinical software an unnoticed regression is costly, and missed items and wrong items matter differently, so a single accuracy figure was not enough. Junior researchers also needed a clear route from a notebook experiment to something that could be shipped.",
  "solution": "Prompts were moved into version control as named, versioned artefacts, and each task received a hand-labelled gold set with expected outputs. A runner executes a given prompt and model against the gold set and reports precision and recall per task and per field, compared with the previous baseline. The key decision was to treat evaluation as a regression test: any prompt or model change triggers a re-run, and the result is reviewed before the change is merged. Deterministic scoring was preferred over model-graded judgement wherever the output is structured.",
  "architecture": [
   {
    "title": "Versioned prompts",
    "text": "Prompts live in the repository as files with an identifier and version, separate from application code. Every evaluation run and every production call records which prompt version and model produced it, so a result can always be traced to its inputs."
   },
   {
    "title": "Hand-labelled gold sets",
    "text": "For each task, a set of representative and deliberately difficult inputs was labelled by hand with the expected output. Examples are stored in a structured format beside the prompts, and changed only through review so the reference stays stable."
   },
   {
    "title": "Evaluation runner",
    "text": "A Python runner loads a gold set, calls the model with the chosen prompt version, and parses responses into the same schema production uses. Calls run concurrently with retries, and malformed outputs are counted as errors rather than dropped."
   },
   {
    "title": "Precision and recall scoring",
    "text": "Predictions are normalised and compared with labels to count true positives, false positives and false negatives. Precision and recall are reported per task and per field, with a list of failing examples so errors can be read, not just counted."
   },
   {
    "title": "Regression gate",
    "text": "The suite is re-run on every prompt or model change, triggered from CI for changes to prompt files or model configuration. The report is compared with the stored baseline, and a drop is examined before the change is merged."
   },
   {
    "title": "Experiment to production path",
    "text": "New ideas start as an experiment against the gold set, are compared with the baseline, and are promoted only when the scores and the failure review support it. The junior researchers were mentored through this sequence from first experiment to shipped change."
   }
  ],
  "challenges": [
   {
    "title": "Agreeing what correct means",
    "text": "Labelling exposed cases where reasonable reviewers disagreed. Written labelling guidelines were kept with each gold set, ambiguous examples were discussed and resolved before inclusion, and matching rules, such as normalisation and exact versus set matching, were fixed per field."
   },
   {
    "title": "Non-deterministic outputs",
    "text": "The same prompt can give different answers between runs, which makes small score changes hard to interpret. Evaluation runs use fixed sampling settings and structured outputs, and differences are judged by reading the changed examples rather than by the headline figure alone."
   },
   {
    "title": "Overfitting to the gold set",
    "text": "Repeated prompt tuning against the same examples risks fitting the set rather than the task. Gold sets were extended with new failure cases found in review, and results on newly added examples were watched separately from long-standing ones."
   }
  ],
  "outcome": "Every prompt or model change is checked against the same hand-labelled reference before release, with precision and recall reported per task. Regressions can be caught in evaluation rather than in production, and 2 junior AI researchers were mentored in taking work from experiment to production with this workflow.",
  "skills": [
   "LLM Evaluation",
   "Prompt versioning",
   "Gold-set labelling",
   "Precision and recall",
   "Regression testing",
   "Python",
   "Structured Extraction",
   "LLM Agents (Tool / Function Calling)",
   "Text-to-SQL",
   "Generative AI",
   "CI/CD",
   "Error analysis",
   "Pydantic schemas",
   "Experiment tracking",
   "Mentoring"
  ],
  "specs": [
   {
    "k": "Scope",
    "v": "LLM features across the clinical data platform"
   },
   {
    "k": "Prompts",
    "v": "Versioned files in Git, referenced by identifier and version"
   },
   {
    "k": "Reference data",
    "v": "Hand-labelled gold sets per task"
   },
   {
    "k": "Metrics",
    "v": "Precision and recall, per task and per field"
   },
   {
    "k": "Trigger",
    "v": "Re-run on every prompt or model change"
   },
   {
    "k": "Tooling",
    "v": "Python runner, Pydantic schemas, CI integration"
   },
   {
    "k": "Models",
    "v": "Model-agnostic: any prompt and model pair can be run"
   },
   {
    "k": "Mentoring",
    "v": "2 junior AI researchers, experiment to production"
   }
  ]
 },
 "coding": {
  "summary": "A tool-calling agent that assigns MedDRA and ICD-10-CM codes to clinical terms. It searches the code dictionary, validates candidates against the code hierarchy, and sends low-confidence cases to human review instead of guessing.",
  "problem": "Clinical documentation describes diagnoses and adverse events in free text, while analysis, trial matching and reporting need standard codes. MedDRA and ICD-10-CM are large, hierarchical dictionaries with many near-synonyms, and the right code often depends on specificity that the text may or may not support. A language model asked to produce a code directly can return one that looks plausible but does not exist or sits at the wrong level. Manual coding is slow and needs trained staff, so the task called for automation that still knows when to defer.",
  "solution": "Coding was built as an agent that can only choose from codes it has retrieved. The model calls a search tool over the dictionary, inspects the candidates, and calls a validation tool that checks each one against the code hierarchy before anything is returned. The key design decision was to keep the dictionary and hierarchy as deterministic tools and use the model only for interpretation and selection. Each result carries a confidence signal, and cases below the threshold are routed to a human reviewer with the candidates attached.",
  "architecture": [
   {
    "title": "Term intake",
    "text": "The agent receives a clinical term or short phrase, typically produced by the document extraction pipeline, together with the target dictionary. Input is normalised for casing, punctuation and whitespace, and surrounding context is passed along so the model can judge specificity."
   },
   {
    "title": "Dictionary search tool",
    "text": "A search tool queries the dictionary, held in PostgreSQL with its release version, using hybrid retrieval: BM25 keyword matching for exact terminology and vector similarity for paraphrases. It returns a ranked shortlist of codes with their official descriptions."
   },
   {
    "title": "Agent loop",
    "text": "The model works through function calling: it issues searches, reads results, and may reformulate the query with synonyms or a broader term when nothing fits. Iterations are capped, and the final answer must reference a code returned by a tool."
   },
   {
    "title": "Hierarchy validation",
    "text": "A validation tool looks each candidate up in the hierarchy. For MedDRA it confirms the term is a current Lowest Level Term and resolves its Preferred Term and System Organ Class; for ICD-10-CM it checks that the code exists and is at the most specific level available."
   },
   {
    "title": "Confidence and routing",
    "text": "The agent returns a structured result with the chosen code, a short rationale and a confidence signal derived from search agreement and validation outcome. Results above the threshold are accepted, and the rest are queued for human review."
   },
   {
    "title": "Human review queue",
    "text": "Reviewers see the original term, the ranked candidates and the agent's rationale in the platform UI, then confirm or correct the code. Decisions are stored with the dictionary version and feed the gold set used to evaluate the agent."
   }
  ],
  "challenges": [
   {
    "title": "Non-existent codes",
    "text": "A model can produce a well-formed code that is not in the dictionary. The output schema only accepts codes that appeared in tool results during the run, and the validation tool rejects anything missing from the loaded dictionary version."
   },
   {
    "title": "Choosing the right specificity",
    "text": "Hierarchical dictionaries offer both broad and narrow codes for the same concept. The agent is instructed to choose the most specific code the text supports and no further, with hierarchy lookups showing parent and sibling codes for comparison."
   },
   {
    "title": "Calibrating the review threshold",
    "text": "Too low a threshold lets wrong codes through, and too high a threshold floods reviewers. The threshold was set using the hand-labelled gold set, comparing precision and recall of auto-accepted codes at different cut-offs before settling on a setting."
   }
  ],
  "outcome": "Codes returned by the agent come from the dictionary and have passed a hierarchy check, and uncertain cases reach a human reviewer rather than being coded automatically. The agent is evaluated with the team's gold-set workflow, so prompt and model changes are checked for precision and recall before release.",
  "skills": [
   "LLM Agents (Tool / Function Calling)",
   "MedDRA",
   "ICD-10-CM",
   "Medical coding",
   "Hybrid Search (BM25 + Vector)",
   "Structured Extraction",
   "Human-in-the-loop review",
   "Confidence thresholding",
   "LLM Evaluation",
   "Python",
   "FastAPI",
   "PostgreSQL",
   "NLP",
   "Text Classification",
   "Generative AI",
   "Pydantic schemas"
  ],
  "specs": [
   {
    "k": "Task",
    "v": "Assigning standard codes to free-text clinical terms"
   },
   {
    "k": "Dictionaries",
    "v": "MedDRA, ICD-10-CM"
   },
   {
    "k": "Agent",
    "v": "LLM function calling with search and validation tools"
   },
   {
    "k": "Retrieval",
    "v": "Hybrid search (BM25 + vector) over the code dictionary"
   },
   {
    "k": "Validation",
    "v": "Deterministic lookup against the code hierarchy"
   },
   {
    "k": "Fallback",
    "v": "Low-confidence cases sent to human review"
   },
   {
    "k": "Backend",
    "v": "Python, FastAPI, PostgreSQL"
   },
   {
    "k": "Evaluation",
    "v": "Hand-labelled gold set, precision and recall"
   }
  ]
 },
 "icmr": {
  "summary": "A retrieval-augmented chatbot answering questions over Indian Council of Medical Research (ICMR) material. Reworking chunking, adding metadata filters and reranking, and grounding answers in retrieved text raised accuracy on a fixed question set from 65% to 97%. Redis caching cut average response time from 12s to 5s.",
  "problem": "The ICMR chatbot answered questions over medical research material, but only 65% of answers on a fixed question set were correct and an average response took 12s. In a medical setting a fluent but unsupported answer is worse than no answer, so accuracy had to rise without the model filling gaps from its own general knowledge. The failures were spread across the pipeline: chunks split related content apart, retrieval returned passages from the wrong documents, and generation was not constrained to what had been retrieved, so no single change would fix it.",
  "solution": "The retrieval pipeline was rebuilt stage by stage, with each change measured against the same fixed question set. Chunking was reworked so passages follow the structure of the source documents, metadata was attached to every chunk so retrieval could be filtered to the relevant subset, and a reranking step reorders candidates before generation. The prompt restricts the model to the retrieved text and has it decline when that text does not contain the answer. A Redis cache in front of the pipeline serves repeated questions without rerunning retrieval and generation.",
  "architecture": [
   {
    "title": "Ingestion and chunking",
    "text": "Source documents are parsed to text and split along their own structure, such as headings and sections, rather than at fixed character offsets. Each chunk keeps its section heading so a passage remains interpretable when read in isolation by the retriever and the model."
   },
   {
    "title": "Metadata tagging",
    "text": "Each chunk is stored with metadata fields such as source document, section and topic. The fields are written at ingestion time and indexed alongside the embedding, so a query can be narrowed to the relevant subset before any similarity search is run."
   },
   {
    "title": "Filtered vector retrieval",
    "text": "The question is embedded and matched against the vector store, with metadata filters applied to exclude documents that are out of scope for the query. Filtering before similarity search removes lookalike passages from unrelated documents that previously crowded out the correct one."
   },
   {
    "title": "Reranking",
    "text": "A reranking model scores each retrieved candidate against the question as a pair and reorders the list. Only the highest-ranked passages are passed to the model, which keeps the context short and places the most relevant evidence first."
   },
   {
    "title": "Grounded answer generation",
    "text": "The prompt instructs the model to answer only from the supplied passages and to state that the information is not available when they do not cover the question. This removes answers drawn from the model's general knowledge rather than from ICMR material."
   },
   {
    "title": "Redis response cache",
    "text": "Responses are cached in Redis keyed on the normalised question, so a repeated question is returned without running retrieval, reranking or generation. Entries are invalidated when the underlying documents are re-indexed so that a stale answer is not served."
   }
  ],
  "challenges": [
   {
    "title": "Locating the accuracy loss",
    "text": "A wrong answer could originate in chunking, retrieval or generation. The fixed question set was rerun after every change and failures were traced to the stage that caused them, so each fix was kept only when it improved the measured score."
   },
   {
    "title": "Similar passages across documents",
    "text": "Medical documents repeat terminology, so passages from unrelated documents scored as close matches. Metadata filters narrowed the candidate set before similarity search, and reranking resolved the remaining ordering errors among passages that were all superficially relevant."
   },
   {
    "title": "Speed without stale answers",
    "text": "Reranking adds a model call to every request, which works against response time. Caching complete responses in Redis removed the full pipeline cost for repeated questions, with invalidation on re-indexing so cached answers stay consistent with the current documents."
   }
  ],
  "outcome": "Answer accuracy on the fixed question set rose from 65% to 97%, and average response time fell from 12s to 5s with Redis caching. Answers are grounded in retrieved text, so the chatbot declines rather than guessing when the source material does not cover a question.",
  "skills": [
   "RAG",
   "Chunking strategy",
   "Metadata filtering",
   "Reranking",
   "Grounded generation",
   "Redis caching",
   "LLM Evaluation",
   "Vector search",
   "Embeddings",
   "Prompt engineering",
   "Python",
   "FastAPI",
   "REST APIs",
   "Pinecone",
   "OpenAI",
   "Docker",
   "Generative AI"
  ],
  "specs": [
   {
    "k": "Backend",
    "v": "Python, FastAPI"
   },
   {
    "k": "Retrieval",
    "v": "Metadata-filtered vector search with reranking"
   },
   {
    "k": "Vector store",
    "v": "Pinecone, with chunk metadata indexed for filtering"
   },
   {
    "k": "Models",
    "v": "OpenAI LLM and embeddings, cross-encoder reranking model"
   },
   {
    "k": "Caching",
    "v": "Redis response cache keyed on the normalised question"
   },
   {
    "k": "Evaluation",
    "v": "Fixed question set, rerun after each pipeline change"
   },
   {
    "k": "Deployment",
    "v": "Docker container"
   },
   {
    "k": "Interface",
    "v": "Chat interface over a REST API"
   }
  ]
 },
 "voice": {
  "summary": "A real-time voice bot for client campaigns and FAQs, deployed on AWS. Audio travels over WebRTC, VAD detects the end of each turn, and STT, LLM and TTS are streamed over WebSockets so speech starts before the answer is complete. Latency is held at about 1s.",
  "problem": "Clients wanted users to hear campaign information and FAQ answers in a spoken conversation rather than a text chat. A voice pipeline run step by step, where the whole utterance is transcribed, the whole answer generated and the whole reply synthesised before anything plays, leaves a silence long enough for the user to assume the bot has stopped working. Conversation also has no send button: the system has to decide from the audio alone when the user has finished speaking, and it must do so without cutting people off mid-sentence.",
  "solution": "The bot was built as a streaming pipeline on AWS in which every stage passes partial output to the next. Audio is carried between the client and the server over WebRTC, and voice activity detection marks the end of each user turn. Speech-to-text, the language model and text-to-speech are connected over WebSockets, so output from the model is synthesised as it arrives and speech starts before the answer is complete. The key decision was to optimise time to first audio rather than total generation time, which keeps latency at about 1s.",
  "architecture": [
   {
    "title": "WebRTC audio transport",
    "text": "Microphone audio is sent from the client to the server over a WebRTC connection, and synthesised audio returns on the same connection. WebRTC provides low-delay media transport with jitter buffering and echo cancellation, which a plain request and response API does not."
   },
   {
    "title": "VAD turn detection",
    "text": "Voice activity detection runs on the incoming audio stream and classifies frames as speech or silence. A sustained silence after speech marks the end of the user's turn and triggers the response, replacing any explicit signal from the user that they have finished."
   },
   {
    "title": "Streaming speech-to-text",
    "text": "Audio frames are forwarded over a WebSocket to the speech-to-text service, which returns partial and final transcripts while the user speaks. The transcript is therefore already available when the turn ends, instead of being produced from a completed recording afterwards."
   },
   {
    "title": "Streaming LLM response",
    "text": "The final transcript and the conversation history are sent to the language model with the campaign and FAQ content as context. The response is requested in streaming mode, so tokens are passed to the next stage as soon as they are generated."
   },
   {
    "title": "Streaming text-to-speech",
    "text": "Model output is buffered into sentence-sized segments and sent to the text-to-speech service over a WebSocket. Each segment is synthesised and played while later segments are still being generated, which is how speech starts before the answer is complete."
   },
   {
    "title": "AWS session service",
    "text": "The service runs on AWS as a containerised backend that holds a session per active conversation, covering its WebRTC connection, WebSocket streams and dialogue state. Sessions are released when the connection closes so that streams to the speech and model services are not left open."
   }
  ],
  "challenges": [
   {
    "title": "End-of-turn detection",
    "text": "A short silence threshold cuts users off during natural pauses, while a long one adds dead time to every reply. The VAD silence window was tuned during testing to balance the two, since it contributes directly to the latency a user perceives."
   },
   {
    "title": "Time to first audio",
    "text": "Waiting for a complete answer before synthesis made the delay grow with answer length. Streaming model output into text-to-speech in sentence-sized segments decoupled the wait from the length of the answer, so the user hears the opening words while the rest is generated."
   },
   {
    "title": "Handling interruptions",
    "text": "Users often speak while the bot is still talking. When VAD detects speech during playback, the outgoing audio is stopped and the in-flight model and synthesis streams are cancelled, so the bot responds to the new input instead of finishing a stale answer."
   }
  ],
  "outcome": "The voice bot handles client campaign and FAQ conversations on AWS with latency kept at about 1s. Because STT, LLM and TTS are streamed over WebSockets, speech starts before the answer is complete, so the wait before the bot speaks does not grow with the length of the answer.",
  "skills": [
   "Voice AI (STT, TTS, VAD)",
   "WebRTC",
   "WebSockets",
   "Streaming LLM responses",
   "Turn detection",
   "Speech-to-text",
   "Text-to-speech",
   "Low-latency pipelines",
   "Real-time systems",
   "AWS",
   "Python",
   "FastAPI",
   "Asynchronous I/O",
   "Interruption handling",
   "Session management",
   "Docker",
   "Generative AI"
  ],
  "specs": [
   {
    "k": "Audio transport",
    "v": "WebRTC"
   },
   {
    "k": "Turn detection",
    "v": "Voice activity detection (VAD)"
   },
   {
    "k": "Pipeline",
    "v": "STT, LLM and TTS streamed over WebSockets"
   },
   {
    "k": "Backend",
    "v": "Python, FastAPI (asynchronous)"
   },
   {
    "k": "Latency",
    "v": "About 1s"
   },
   {
    "k": "Cloud",
    "v": "AWS"
   },
   {
    "k": "Deployment",
    "v": "Docker containers on AWS"
   },
   {
    "k": "Use cases",
    "v": "Client campaigns and FAQs"
   }
  ]
 },
 "legal": {
  "summary": "A multi-step legal research chatbot over 50,000+ documents, integrated into the client's systems. Retrieval combines BM25 and vector search with reranking, and every answer is backed by citations. Search latency was cut from 15s to 5s.",
  "problem": "The client's staff researched questions across a corpus of more than 50,000 legal documents, and a search took 15s. Legal queries mix exact terms, such as statute names, section numbers and defined phrases, with conceptual questions worded differently from the source text, so neither keyword search nor semantic search alone finds everything. Research questions also rarely resolve in a single lookup; they depend on several documents read together. An answer is of little use to a legal professional unless each statement can be traced back to the document it came from.",
  "solution": "A research chatbot was built that breaks a question into steps, retrieves evidence for each, and writes an answer in which statements cite their source documents. Retrieval is hybrid: BM25 handles exact legal terms and identifiers while vector search handles paraphrased and conceptual queries, and the merged candidates are reranked before the model sees them. The key decision was to keep keyword and semantic retrieval as parallel paths rather than choosing one. The chatbot was integrated into the client's systems and search latency was reduced from 15s to 5s.",
  "architecture": [
   {
    "title": "Ingestion and indexing",
    "text": "Documents are parsed, split into passages and written to a BM25 keyword index and a vector index of passage embeddings. Each passage keeps its document identifier, title and position so that it can be cited precisely later in the pipeline."
   },
   {
    "title": "Query planning",
    "text": "A language model step reads the research question and, where it spans several issues, decomposes it into narrower sub-questions. Each sub-question is retrieved separately, and later steps can use findings from earlier ones to refine what is searched next."
   },
   {
    "title": "Hybrid retrieval",
    "text": "Each query runs against the BM25 index and the vector index in parallel. The ranked lists are merged with rank fusion and deduplicated, so a passage found by either method becomes a candidate and a passage found by both is promoted."
   },
   {
    "title": "Reranking",
    "text": "A reranking model scores the merged candidates against the query and keeps the strongest passages. This corrects for the differing score scales of keyword and vector search and limits the context passed to the model to evidence that directly addresses the question."
   },
   {
    "title": "Cited answer generation",
    "text": "The model writes the answer from the reranked passages only and attaches a citation to each statement, referencing the source document and passage. Citations are checked against the retrieved set, so a reference to a document that was not retrieved is rejected."
   },
   {
    "title": "Client system integration",
    "text": "The chatbot is exposed as a REST API and connected to the client's existing systems, so research is run from the tools staff already use. Answers return with their citations as structured data that the client interface can render as references to the source documents."
   }
  ],
  "challenges": [
   {
    "title": "Exact terms and concepts",
    "text": "Vector search missed exact identifiers such as section numbers, while BM25 missed questions worded differently from the source text. Running both and fusing the rankings covered the blind spot of each method, with reranking settling the final order of the candidates."
   },
   {
    "title": "Latency at corpus scale",
    "text": "Searching 50,000+ documents across several retrieval steps multiplied the cost of each query. Running BM25 and vector retrieval in parallel and reranking only a bounded candidate set, rather than everything retrieved, brought search latency down from 15s to 5s."
   },
   {
    "title": "Trustworthy citations",
    "text": "A model can produce a citation that looks valid but points to the wrong source. Passages carry stable identifiers through the pipeline, the model cites by identifier, and each citation is validated against the retrieved passages before the answer is returned."
   }
  ],
  "outcome": "The chatbot answers multi-step research questions over 50,000+ documents with citation-backed answers and runs inside the client's systems. Search latency fell from 15s to 5s. Hybrid search with reranking means both exact legal references and conceptually phrased questions retrieve the relevant passages.",
  "skills": [
   "RAG",
   "Hybrid Search (BM25 + Vector)",
   "Reranking",
   "Citation-backed answers",
   "Multi-step retrieval",
   "Query decomposition",
   "LLM Agents (Tool / Function Calling)",
   "Rank fusion",
   "Embeddings",
   "Vector search",
   "Grounded generation",
   "Python",
   "FastAPI",
   "REST APIs",
   "Pinecone",
   "Docker",
   "System integration"
  ],
  "specs": [
   {
    "k": "Corpus",
    "v": "50,000+ legal documents"
   },
   {
    "k": "Retrieval",
    "v": "Hybrid search (BM25 + vectors) merged with rank fusion"
   },
   {
    "k": "Indexes",
    "v": "BM25 keyword index and Pinecone vector index"
   },
   {
    "k": "Reranking",
    "v": "Cross-encoder reranking model over merged candidates"
   },
   {
    "k": "Answers",
    "v": "Citation-backed, written from retrieved passages only"
   },
   {
    "k": "Backend",
    "v": "Python, FastAPI"
   },
   {
    "k": "Search latency",
    "v": "15s reduced to 5s"
   },
   {
    "k": "Interface",
    "v": "REST API integrated into the client's systems"
   }
  ]
 },
 "cost": {
  "summary": "A production LLM chatbot was re-architected to reduce its running cost without changing what end users saw. Semantic caching, intent-based model routing and prompt context trimming together cut API and infrastructure spend by about $150K per year.",
  "problem": "The chatbot was already in production and sent every incoming message, however simple, to a large hosted model with a long prompt containing full instructions, retrieved context and conversation history. Many queries were repeats or near-repeats of earlier ones, and many were simple intents that did not need a large model. Spend grew with traffic. Reducing it was hard because the system was live: any saving had to come without degrading answer quality, and a wrongly reused cached answer or an under-powered model on a difficult question would be visible to end users.",
  "solution": "The request path was redesigned as a sequence of cheaper checks placed in front of the large model. Repeat queries are answered from a semantic cache keyed on query embeddings. Remaining queries are classified by intent, and simple intents are routed to smaller models while complex ones continue to the large model. Prompts were trimmed so each call carries only the context it needs. The key design decision was to treat the large model as the fallback path rather than the default, with each cheaper stage able to decline and pass the request on.",
  "architecture": [
   {
    "title": "Query normalisation and embedding",
    "text": "Incoming messages are normalised for whitespace, casing and boilerplate greetings, then embedded. The same embedding serves both the cache lookup and later retrieval, so the vector is computed once per request and reused across stages."
   },
   {
    "title": "Semantic cache lookup",
    "text": "The embedding is compared against stored query vectors held in Redis. A match above a similarity threshold returns the stored answer directly. Entries are scoped by deployment and knowledge-base version and carry a time-to-live so stale answers expire."
   },
   {
    "title": "Intent classification and routing",
    "text": "Cache misses pass to a lightweight intent classifier. Simple intents such as greetings, FAQs and short factual lookups are routed to a smaller model; multi-step or ambiguous requests go to the larger model. Low-confidence classifications default to the larger model."
   },
   {
    "title": "Prompt context trimming",
    "text": "Prompt assembly was reworked: the system prompt was shortened, retrieved passages are limited to the highest-ranked chunks, and older conversation turns are replaced with a running summary. Token counts per request are measured before and after assembly."
   },
   {
    "title": "Generation and fallback",
    "text": "The selected model generates the answer through a common FastAPI interface, so models can be swapped by configuration. If the smaller model returns an invalid, empty or refused response, the request is retried on the larger model."
   },
   {
    "title": "Write-back and monitoring",
    "text": "Successful answers are written back to the cache with their embedding and metadata. Per-request logs record the route taken, token usage and cache hits, feeding cost reporting and an evaluation set used to check quality after each change."
   }
  ],
  "challenges": [
   {
    "title": "Avoiding false cache hits",
    "text": "Queries that look alike can need different answers, for example when an identifier or date differs. The similarity threshold was tuned on logged query pairs, and personalised or account-specific requests bypass the cache entirely."
   },
   {
    "title": "Routing without quality loss",
    "text": "Sending a hard question to a small model produces a visibly worse answer. Routing was validated offline against an evaluation set comparing small and large model outputs per intent, and only intents where the smaller model matched were moved."
   },
   {
    "title": "Keeping cached answers current",
    "text": "Cached answers become wrong when the underlying knowledge changes. Cache entries are tied to a content version and expire on a time-to-live, so updates to source documents invalidate affected entries rather than relying on manual flushes."
   }
  ],
  "outcome": "The redesigned architecture cut API and infrastructure spend by about $150K per year. Repeat queries are served from the semantic cache, simple intents are handled by smaller models, and each remaining call carries a trimmed prompt context.",
  "skills": [
   "Semantic Caching",
   "LLM Cost Optimisation",
   "Model Routing",
   "Intent Classification",
   "Prompt Optimisation",
   "Context Trimming",
   "Embeddings",
   "Redis",
   "Python",
   "FastAPI",
   "OpenAI",
   "LLM Evaluation",
   "RAG",
   "Text Classification",
   "REST APIs",
   "Docker"
  ],
  "specs": [
   {
    "k": "Backend",
    "v": "Python, FastAPI"
   },
   {
    "k": "Caching",
    "v": "Semantic cache on query embeddings, Redis"
   },
   {
    "k": "Routing",
    "v": "Intent classifier; simple intents to smaller models"
   },
   {
    "k": "Models",
    "v": "Large hosted LLM with smaller models for simple intents"
   },
   {
    "k": "Prompting",
    "v": "Shortened system prompt, ranked context, summarised history"
   },
   {
    "k": "Validation",
    "v": "Offline evaluation set per intent before routing changes"
   },
   {
    "k": "Monitoring",
    "v": "Per-request route, token usage and cache-hit logging"
   },
   {
    "k": "Result",
    "v": "API and infrastructure spend down ~$150K/year"
   }
  ]
 },
 "finetune": {
  "summary": "Open-weight Llama, Mistral and Gemma models were fine-tuned with QLoRA using Unsloth on more than 220K domain records. The fine-tuned models improved accuracy on a held-out evaluation set by about 25% over the base models.",
  "problem": "Client chatbots in specialised domains relied on general-purpose models that handled domain terminology, phrasing and answer formats inconsistently. Base open models, used as they were, fell short on domain questions, and prompting alone did not close the gap. A large body of domain records existed, but in raw form, with inconsistent formatting, duplicates and uneven quality. Full fine-tuning of several model families was impractical on the available GPU memory, and without a clean held-out set there was no reliable way to tell whether a tuned model was better or had only memorised its training data.",
  "solution": "A repeatable fine-tuning pipeline was built that takes domain records through to evaluated adapters. Records were cleaned, deduplicated and converted to instruction format, with a held-out evaluation set separated before training. Llama, Mistral and Gemma were each fine-tuned with QLoRA through Unsloth, training low-rank adapters on quantised base weights so runs fit on a single GPU. The key design decision was to run every model family through the same data, the same training recipe and the same evaluation harness, so base and fine-tuned models could be compared directly.",
  "architecture": [
   {
    "title": "Data preparation",
    "text": "The 220K+ domain records were cleaned, deduplicated and filtered for incomplete or malformed entries. Each record was mapped to an instruction, input and response structure and stored as JSONL."
   },
   {
    "title": "Held-out split",
    "text": "An evaluation set was split off before any training and checked against the training data, so near-identical records could not appear on both sides. The split was fixed and reused across every model and every run."
   },
   {
    "title": "Chat templating",
    "text": "Records were rendered with each model's own chat template, since Llama, Mistral and Gemma use different special tokens and turn formats. Template mismatches were caught by decoding tokenised samples and inspecting them before training started."
   },
   {
    "title": "QLoRA training with Unsloth",
    "text": "Base models were loaded with quantised weights and low-rank adapters attached to attention and projection layers. Only adapter weights were trained. Loss was tracked on a validation slice, with checkpoints saved so the best step could be selected."
   },
   {
    "title": "Evaluation harness",
    "text": "Base and fine-tuned models were run over the same held-out set with identical prompts and decoding settings. Outputs were scored against reference answers, giving a like-for-like accuracy comparison for each model family."
   },
   {
    "title": "Export and serving",
    "text": "Selected adapters were merged into their base weights and exported for inference. Models were served with vLLM behind an OpenAI-compatible endpoint, so existing chatbot code could switch between hosted and fine-tuned models by configuration."
   }
  ],
  "challenges": [
   {
    "title": "Preventing evaluation leakage",
    "text": "Domain records contained many near-duplicates, which would inflate evaluation scores if they landed in both splits. Deduplication was applied before splitting, and the held-out set was checked against the training data for overlap."
   },
   {
    "title": "Differing model formats",
    "text": "Each model family expects a different chat template and tokeniser behaviour, and a wrong template silently degrades results. Templates were applied from each tokeniser and rendered samples verified, keeping the dataset itself model-agnostic."
   },
   {
    "title": "Fitting within GPU memory",
    "text": "Full-precision fine-tuning did not fit the available hardware. Quantised base weights with low-rank adapters, gradient accumulation and capped sequence lengths kept memory within a single GPU while preserving the effective batch size."
   }
  ],
  "outcome": "Fine-tuning on 220K+ domain records improved accuracy on the held-out evaluation set by about 25% over the base models. Llama, Mistral and Gemma were all tuned and evaluated through the same pipeline, giving a direct comparison between base and fine-tuned versions.",
  "skills": [
   "Fine-tuning",
   "QLoRA",
   "Unsloth",
   "Llama",
   "Mistral",
   "Gemma",
   "Hugging Face",
   "LoRA Adapters",
   "Quantisation",
   "LLM Evaluation",
   "Dataset Preparation",
   "Instruction Tuning",
   "Chat Templates",
   "Python",
   "PyTorch",
   "vLLM",
   "NLP"
  ],
  "specs": [
   {
    "k": "Models",
    "v": "Llama, Mistral, Gemma"
   },
   {
    "k": "Training",
    "v": "QLoRA with Unsloth; low-rank adapters on quantised base weights"
   },
   {
    "k": "Data",
    "v": "220K+ domain records in instruction format"
   },
   {
    "k": "Evaluation",
    "v": "Held-out set, base versus fine-tuned, identical prompts"
   },
   {
    "k": "Tooling",
    "v": "Python, Hugging Face Transformers and Datasets, PyTorch"
   },
   {
    "k": "Compute",
    "v": "Single-GPU training runs"
   },
   {
    "k": "Serving",
    "v": "vLLM, OpenAI-compatible endpoint"
   },
   {
    "k": "Result",
    "v": "~25% accuracy improvement over base models"
   }
  ]
 },
 "invoice": {
  "summary": "An invoice extraction pipeline combining OCR, LLM field extraction and rule-based checks on totals and tax. It automated about 90% of manual data entry across more than 10,000 invoices per month, with the remainder routed to human review.",
  "problem": "Invoices arrived at a volume of more than 10,000 per month and were keyed into the finance system by hand. They came from many suppliers in different layouts, as native PDFs, scans and photographs, so template-based extraction broke whenever a layout changed. Manual entry was slow and error-prone, but the data is financial: a wrong total or tax figure posted automatically is worse than a slow one. Any automation therefore needed a dependable way to tell which invoices it had read correctly and which it had not.",
  "solution": "A pipeline was built in three stages: OCR converts each invoice to text, an LLM extracts the fields into a fixed schema, and rule-based checks verify totals and tax arithmetic. Invoices that pass every check are processed automatically; any that fail are routed to a human reviewer with the failing fields flagged. The key design decision was to let deterministic rules, not the model's own confidence, decide what is automated, so the LLM handles layout variation while arithmetic decides trust.",
  "architecture": [
   {
    "title": "Ingestion and queueing",
    "text": "Invoices are received as PDFs or images, stored, and placed on a queue so OCR and extraction run asynchronously. Each document gets an identifier and a content hash, which makes processing idempotent and catches duplicate submissions."
   },
   {
    "title": "OCR and preprocessing",
    "text": "Native PDFs have their text layer read directly; scans and photographs are deskewed and passed through OCR. The output retains page and line structure so that line-item tables stay associated with their columns."
   },
   {
    "title": "LLM field extraction",
    "text": "The OCR text is passed to an LLM with a fixed JSON schema covering supplier, invoice number, dates, currency, line items, subtotal, tax and total. Structured output is enforced and parsed with Pydantic; schema failures trigger a retry."
   },
   {
    "title": "Rule-based validation",
    "text": "Deterministic checks run on the extracted values: line items must sum to the subtotal, subtotal plus tax must equal the total, tax must be consistent with the stated rate, and required fields and dates must be present and valid."
   },
   {
    "title": "Routing and human review",
    "text": "Invoices passing all checks are written to the downstream system. Failures go to a review queue showing the document beside the extracted fields with the failed rule highlighted, so a reviewer corrects only what is wrong."
   },
   {
    "title": "Storage and audit",
    "text": "Extracted records, validation results and reviewer corrections are stored in PostgreSQL. Corrections provide an audit trail and a labelled set for measuring extraction accuracy and refining prompts and rules over time."
   }
  ],
  "challenges": [
   {
    "title": "Supplier layout variation",
    "text": "Suppliers use different layouts, labels and table structures, and a template per supplier does not scale. Extraction is schema-driven rather than position-driven, so the LLM maps varied labels to the same fields without per-supplier configuration."
   },
   {
    "title": "Plausible but wrong values",
    "text": "An LLM can return a well-formed figure that is not on the page. Arithmetic cross-checks between line items, subtotal, tax and total catch these, since an invented or misread number rarely reconciles with the others."
   },
   {
    "title": "Low-quality scans",
    "text": "Poor scans produce OCR errors such as confused digits and broken table rows. Preprocessing improves legibility, and where errors survive they surface as failed totals checks and reach human review rather than being accepted."
   }
  ],
  "outcome": "The pipeline automated about 90% of manual data entry across more than 10,000 invoices per month. The remaining invoices are routed to human review, with rule-based checks on totals and tax guarding what is accepted automatically.",
  "skills": [
   "OCR",
   "Structured Extraction",
   "LLM Field Extraction",
   "Rule-based Validation",
   "Document Processing",
   "Human-in-the-loop Review",
   "JSON Schema",
   "Pydantic",
   "Python",
   "FastAPI",
   "OpenAI",
   "PostgreSQL",
   "GCP Pub/Sub",
   "Prompt Engineering",
   "LLM Evaluation",
   "REST APIs",
   "Docker"
  ],
  "specs": [
   {
    "k": "Backend",
    "v": "Python, FastAPI"
   },
   {
    "k": "OCR",
    "v": "Text layer for native PDFs, OCR for scans and photographs"
   },
   {
    "k": "Extraction",
    "v": "LLM with fixed JSON schema, parsed with Pydantic"
   },
   {
    "k": "Validation",
    "v": "Rule-based checks on totals and tax"
   },
   {
    "k": "Review",
    "v": "Human review queue for invoices failing checks"
   },
   {
    "k": "Queueing",
    "v": "GCP Pub/Sub, asynchronous workers"
   },
   {
    "k": "Storage",
    "v": "PostgreSQL"
   },
   {
    "k": "Volume",
    "v": "10,000+ invoices per month, ~90% of data entry automated"
   }
  ]
 },
 "dcgan": {
  "summary": "A Deep Convolutional GAN trained with PyTorch and PyTorch Ignite on 63,632 anime faces from Kaggle to generate 64x64 colour images. Training was compared at 5, 25 and 50 epochs using Frechet Inception Distance and Inception Score, and the 50-epoch generator is served through a FastAPI app packaged with Docker for Azure.",
  "problem": "The goal was to reproduce the DCGAN architecture from the 2016 paper by Radford et al. on a large image set and take it through to a deployed service. Adversarial training is unstable: generator and discriminator losses oscillate, and loss curves alone do not show whether image quality is improving. The run also had to fit a Kaggle Tesla T4 x2 session, which constrained model width and the number of epochs.",
  "solution": "A five-layer transposed-convolution generator and a mirrored five-layer convolutional discriminator were implemented in PyTorch, with the widest layer reduced from the paper's 1024 channels to 512 to control compute cost. Training runs on a PyTorch Ignite Engine with event handlers for weight initialisation, loss logging and image snapshots. A second Ignite engine computes FID and Inception Score after every epoch on a 3,000-image subset. The saved generator weights are loaded on CPU by a FastAPI app that returns a grid of 64 generated faces.",
  "architecture": [
   {
    "title": "Data pipeline",
    "text": "The Kaggle Anime Face Dataset (63,632 images) is loaded with ImageFolder, resized and centre-cropped to 64x64, converted to tensors and normalised to the range -1 to 1 with mean and standard deviation 0.5. Ignite auto_dataloader builds shuffled batches of 128 with two workers."
   },
   {
    "title": "Generator network",
    "text": "A 100-dimensional latent vector passes through five ConvTranspose2d layers with kernel size 4: 100 to 512 at 4x4, then 256, 128, 64 and 3 channels, doubling resolution to 64x64. Batch normalisation and ReLU follow each hidden layer, with Tanh on the output."
   },
   {
    "title": "Discriminator network",
    "text": "Five Conv2d layers with kernel size 4 and stride 2 downsample a 3x64x64 image through 64, 128, 256 and 512 channels to a single 1x1 value. Hidden layers use batch normalisation and LeakyReLU with slope 0.2, and a Sigmoid produces the real or fake probability."
   },
   {
    "title": "Ignite training loop",
    "text": "Each step updates the discriminator on a real batch and a detached fake batch, then updates the generator against real labels, using BCELoss and Adam with learning rate 0.0002 and betas 0.5 and 0.999. Weights are initialised from a normal distribution with standard deviation 0.02 when the engine starts."
   },
   {
    "title": "Per-epoch evaluation",
    "text": "A separate Ignite evaluator runs on EPOCH_COMPLETED over the first 3,000 images. Real and generated batches are resized to 299x299 with bilinear interpolation and passed to Ignite's FID and InceptionScore metrics. Fixed-noise image grids are stored every 500 iterations for visual comparison."
   },
   {
    "title": "FastAPI and Docker",
    "text": "The app rebuilds the generator class, loads generator_50_epoch.pth on CPU and exposes GET / and POST /generate/. Each request samples 64 latent vectors, builds an image grid with torchvision and returns it as a base64 PNG in a Jinja2 template. The Dockerfile uses python:3.7-slim and runs uvicorn on port 5000."
   }
  ],
  "challenges": [
   {
    "title": "Training instability",
    "text": "Loss curves at 5 epochs fluctuate heavily with high generator loss. Following the DCGAN paper, the Adam beta1 term was lowered from the default 0.9 to 0.5, batch normalisation was used in both networks, and training was extended to 50 epochs, where the curves are visibly steadier."
   },
   {
    "title": "Compute budget on Kaggle",
    "text": "The README reports about 3 hours for the 50-epoch run and about 20 hours across all experiments on Tesla T4 x2 GPUs. The widest layer was therefore cut from 1024 to 512 channels and feature map sizes kept at 64, with wider models noted as future work."
   },
   {
    "title": "Loading multi-GPU weights",
    "text": "Ignite's auto_model wrapped both networks in torch DataParallel, so the saved state dict keys carry a module prefix. The serving code detects the prefix, strips it from every key and maps the weights to CPU before loading them into a plain Generator instance."
   }
  ],
  "outcome": "The repository contains trained generator and discriminator weights, loss and metric plots for 5, 25 and 50 epochs, and a containerised FastAPI app that generates a grid of 64 anime faces per request. The 50-epoch notebook logs an Ignite FID of 0.0174 and an Inception Score of 1.949 at the final epoch.",
  "skills": [
   "PyTorch",
   "PyTorch Ignite",
   "DCGAN",
   "Generative adversarial networks",
   "Transposed convolutions",
   "Batch normalisation",
   "Frechet Inception Distance",
   "Inception Score",
   "Adam optimisation",
   "torchvision",
   "FastAPI",
   "Uvicorn",
   "Jinja2",
   "Docker",
   "Azure Container Registry",
   "Azure Web App",
   "GitHub Actions",
   "Kaggle GPU training"
  ],
  "specs": [
   {
    "k": "Framework",
    "v": "PyTorch, PyTorch Ignite, torchvision, torchsummary"
   },
   {
    "k": "Architecture",
    "v": "DCGAN: 5-layer ConvTranspose2d generator (100 to 512, 256, 128, 64, 3) and 5-layer Conv2d discriminator (3 to 64, 128, 256, 512, 1)"
   },
   {
    "k": "Dataset",
    "v": "Kaggle Anime Face Dataset, 63,632 images, resized and centre-cropped to 64x64"
   },
   {
    "k": "Hyperparameters",
    "v": "Batch size 128, latent dimension 100, Adam with learning rate 0.0002 and beta1 0.5, BCELoss, seed 999, 50 epochs"
   },
   {
    "k": "Hardware",
    "v": "Kaggle Tesla T4 x2, DataParallel via ignite.distributed with the gloo backend"
   },
   {
    "k": "Evaluation",
    "v": "Ignite FID and InceptionScore per epoch on a 3,000-image subset; final epoch FID 0.0174, IS 1.949"
   },
   {
    "k": "Serving",
    "v": "FastAPI with Jinja2 templates, POST /generate/ returns a base64 PNG grid of 64 images; uvicorn on port 5000"
   },
   {
    "k": "Deployment",
    "v": "Docker image on python:3.7-slim, Azure Container Registry and Azure Web App, GitHub Actions workflow documented in the deployment README"
   }
  ]
 },
 "pdfquery": {
  "summary": "A document question-answering app that extracts text from uploaded PDF and Word files and from a web page, embeds it with OpenAI through LangChain and stores the vectors in AstraDB (Cassandra). Questions are answered by retrieving the relevant chunks and passing them to an OpenAI model, with a Flask front end deployed to Azure.",
  "problem": "Long reference documents such as statistical reports are slow to search by hand, and a language model cannot answer from a document it has not seen or that exceeds its context. The project set out to make an arbitrary uploaded document queryable in natural language, which requires reliable text extraction, splitting the text into retrievable pieces, storing embeddings in a vector database and keeping the extracted content available between the upload and query requests.",
  "solution": "A prototype notebook first proved the pipeline on the India Tourism Statistics 2019 PDF: PyPDF2 extraction, LangChain CharacterTextSplitter chunking, OpenAI embeddings and a Cassandra vector store on AstraDB initialised through cassio. The same pipeline was then wrapped in a Flask app with separate upload and query routes, extended to Word documents and web pages, and given server-side sessions to hold the extracted chunks. LangChain's VectorStoreIndexWrapper performs retrieval and answer generation in one call. A GitHub Actions workflow deploys the app to an Azure Web App.",
  "architecture": [
   {
    "title": "Upload interface",
    "text": "A Flask index page presents a multipart form that accepts multiple .pdf, .doc and .docx files together with a URL field and posts them to the /upload route. A second template, query.html, holds the question form and renders the query and its answer."
   },
   {
    "title": "Text extraction",
    "text": "PDF pages are read with PyPDF2 PdfReader and concatenated into one string. Word files are read paragraph by paragraph with python-docx. Web pages are fetched with requests and parsed with BeautifulSoup, with script and style elements removed before the visible text is taken."
   },
   {
    "title": "Text chunking",
    "text": "Every source passes through LangChain's CharacterTextSplitter with a newline separator, a chunk size of 800 characters and an overlap of 200, measured with len. In the notebook this produced 423 chunks from the tourism statistics PDF."
   },
   {
    "title": "Session storage",
    "text": "Flask-Session is configured with the filesystem backend and non-permanent sessions. The list of chunks produced at upload is stored in the session under a texts key, so the later /query request can retrieve it without re-uploading the files."
   },
   {
    "title": "Embedding and vector store",
    "text": "cassio.init connects to AstraDB using an application token and database ID from environment variables. LangChain's Cassandra vector store is created with OpenAIEmbeddings and the table pdfquery02, and add_texts embeds and writes the chunks."
   },
   {
    "title": "Query and deployment",
    "text": "The /query route wraps the store in VectorStoreIndexWrapper and calls query with a LangChain OpenAI LLM to produce the answer. GitHub Actions builds on Python 3.11, zips the app and deploys it to the Azure Web App ChatBot-PDF-Website with azure/webapps-deploy."
   }
  ],
  "challenges": [
   {
    "title": "State across requests",
    "text": "Upload and query are separate HTTP requests, and the chunk list is too large for a cookie. Server-side filesystem sessions through Flask-Session carry the extracted text from /upload to /query, replacing an earlier hidden form field that is still commented out in the template."
   },
   {
    "title": "Uneven chunk sizes",
    "text": "Splitting only on newlines means long lines exceed the limit; the notebook logs chunks of 1,070 and 877 characters against the specified 800. A 200-character overlap between neighbouring chunks keeps context that would otherwise be cut at a boundary."
   },
   {
    "title": "Multiple source types",
    "text": "PDF, Word and web content each need a different parser. A single preprocessor function dispatches on file extension and appends URL text, so all sources yield the same list of chunks and share one embedding and retrieval path."
   }
  ],
  "outcome": "The app answers natural-language questions over uploaded PDF and Word files and a supplied web page. In the notebook, the 2019 India tourism report was split into 423 chunks and a question about the month with the most NRI arrivals in 2018 returned a specific month and figure from the document. The repository reports no accuracy metrics.",
  "skills": [
   "LangChain",
   "OpenAI API",
   "Retrieval-augmented generation",
   "OpenAI embeddings",
   "AstraDB",
   "Apache Cassandra",
   "cassio",
   "Vector search",
   "Text chunking",
   "PyPDF2",
   "python-docx",
   "BeautifulSoup",
   "Flask",
   "Flask-Session",
   "Jinja2",
   "GitHub Actions",
   "Azure Web App",
   "python-dotenv"
  ],
  "specs": [
   {
    "k": "Framework",
    "v": "LangChain, Flask, Flask-Session"
   },
   {
    "k": "LLM and embeddings",
    "v": "LangChain OpenAI LLM and OpenAIEmbeddings, library default models"
   },
   {
    "k": "Vector store",
    "v": "AstraDB (Cassandra) through cassio and LangChain's Cassandra store, table pdfquery02"
   },
   {
    "k": "Chunking",
    "v": "CharacterTextSplitter, newline separator, chunk size 800, overlap 200"
   },
   {
    "k": "Input formats",
    "v": "PDF (PyPDF2), .doc and .docx (python-docx), web page URL (requests, BeautifulSoup)"
   },
   {
    "k": "Retrieval",
    "v": "VectorStoreIndexWrapper.query over the Cassandra vector store"
   },
   {
    "k": "Test document",
    "v": "India Tourism Statistics 2019 PDF, 423 chunks in the notebook"
   },
   {
    "k": "CI/CD",
    "v": "GitHub Actions on push to main: Python 3.11 build, zipped artefact, azure/webapps-deploy to an Azure Web App"
   }
  ]
 },
 "ragbot": {
  "summary": "A pop-up chat widget backed by a Flask API that answers questions from files and web pages a user attaches during the session. Content is chunked, embedded with OpenAI and stored in a per-run AstraDB collection; answers come from an OpenAI chat model grounded in the retrieved chunk, with a fallback path for follow-up questions.",
  "problem": "The project set out to build an embeddable chatbot that answers only from material the user supplies, across several file formats and web pages. Grounding is the difficult part: the bot must decide whether a retrieved passage is relevant enough to answer from, handle follow-up questions that refer to the previous answer and so match nothing in the documents, and decline when no supporting content exists.",
  "solution": "A Flask backend exposes upload, URL, chat and clean-up routes behind a floating chat widget written in plain JavaScript. Uploaded content is split with LangChain, embedded with OpenAI and written to an AstraDB collection whose name is randomly generated at start-up. Each message triggers a top-1 similarity search; a score threshold of 0.89 selects between a context-grounded prompt and a second step that asks the model to rewrite the message as a standalone question or return NO. The collection is deleted when the page is closed.",
  "architecture": [
   {
    "title": "Chat widget",
    "text": "A floating button opens a chat panel built with HTML, CSS and a JavaScript Chatbox class. Messages are posted to /chat with fetch, files and URLs are sent to /upload and /upload_url with XMLHttpRequest, and a loading overlay disables the chat button while content is processed."
   },
   {
    "title": "Multi-format ingestion",
    "text": "A dispatcher selects a parser by file extension: PyPDF2 for PDF, python-docx for Word, python-pptx for slide text, and UTF-8 decoding for .txt, .md and .html files. Web pages are fetched with requests and cleaned with BeautifulSoup, dropping script and style elements."
   },
   {
    "title": "Chunking and embedding",
    "text": "All text is split by LangChain's CharacterTextSplitter with a newline separator, a chunk size of 900 characters and an overlap of 200. Chunks are embedded with OpenAIEmbeddings and written to the store through add_texts on each upload."
   },
   {
    "title": "AstraDB vector store",
    "text": "AstraDBVectorStore from langchain-astradb connects with an API endpoint and application token read from environment variables. The collection name is a random 10-character string generated at start-up, and the store object is held in the Flask app config."
   },
   {
    "title": "Threshold-gated answering",
    "text": "The /chat route runs similarity_search_with_score with k=1. A score of 0.89 or above inserts the retrieved chunk into a prompt that tells the model to answer only from the context or state that the answer is not available, then calls the chat model."
   },
   {
    "title": "Follow-up handling and clean-up",
    "text": "Below the threshold, the model is asked to rewrite the message as a standalone question using the last assistant reply, or return NO, which produces a fixed no-answer message. A beforeunload handler calls /deleteCollection, which drops the collection through astrapy."
   }
  ],
  "challenges": [
   {
    "title": "Judging retrieval relevance",
    "text": "A vector search always returns its nearest chunk, relevant or not. The app retrieves a single chunk with its similarity score and only answers from it when the score reaches 0.89, and the prompt instructs the model to say when the answer is not in the context."
   },
   {
    "title": "Follow-up questions",
    "text": "Requests such as asking for a summary or more detail score poorly against the documents. A contextualising prompt passes the last assistant reply and the new message to the model, which either reformulates a standalone question for the running message history or returns NO."
   },
   {
    "title": "Collection lifecycle",
    "text": "Embedding uploads into a shared table would mix content between runs. Each application start generates a random collection name, and the browser calls the /deleteCollection route on page unload so that the temporary collection is removed from AstraDB."
   }
  ],
  "outcome": "The finished app is a chat pop-up that accepts PDF, Word, PowerPoint, text, Markdown and HTML files or a URL, and answers questions from that content with a refusal message when nothing relevant is found. A GitHub Actions workflow deploys it to an Azure Web App. The repository reports no evaluation metrics.",
  "skills": [
   "Retrieval-augmented generation",
   "LangChain",
   "OpenAI Chat Completions",
   "OpenAI embeddings",
   "AstraDB",
   "Vector similarity search",
   "Prompt engineering",
   "Query reformulation",
   "Flask",
   "Flask-Session",
   "Text chunking",
   "PyPDF2",
   "python-docx",
   "python-pptx",
   "BeautifulSoup",
   "JavaScript",
   "GitHub Actions",
   "Azure Web App"
  ],
  "specs": [
   {
    "k": "Framework",
    "v": "Flask 3.0.2, Flask-Session 0.6.0, LangChain 0.1.11, langchain-astradb 0.0.1, langchain-openai 0.0.8"
   },
   {
    "k": "LLM",
    "v": "OpenAI chat completions (gpt-3.5-turbo), openai 1.13.3"
   },
   {
    "k": "Generation settings",
    "v": "Temperature 0.7, max tokens 800, top_p 0.95, frequency and presence penalty 0"
   },
   {
    "k": "Vector store",
    "v": "AstraDBVectorStore with OpenAIEmbeddings, astrapy 0.7.7, random 10-character collection per run"
   },
   {
    "k": "Chunking",
    "v": "CharacterTextSplitter, newline separator, chunk size 900, overlap 200"
   },
   {
    "k": "Retrieval",
    "v": "similarity_search_with_score, k=1, answer threshold 0.89"
   },
   {
    "k": "Input formats",
    "v": ".pdf, .doc, .docx, .pptx, .txt, .md, .htm, .html and web page URLs"
   },
   {
    "k": "CI/CD",
    "v": "GitHub Actions on push to main: Python 3.11 build, zipped artefact, azure/login and azure/webapps-deploy to the Azure Web App pop-chatbot"
   }
  ]
 },
 "books": {
  "summary": "A content-based book recommender built on a books metadata file of 212,404 rows. Titles, authors, publishers and categories are cleaned with NLTK, vectorised as Bag-of-Words and TF-IDF, and ranked by cosine similarity. A Flask app returns five recommendations with cover, metadata and preview link for a free-text query.",
  "problem": "The goal was to recommend books from a free-text query without any user rating history, using only catalogue metadata. The source CSV holds 212,404 rows with heavy gaps: 162,652 missing rating counts and 75,886 missing publishers, with author and category fields stored as stringified lists. A query may be an exact title, an author or a loose topic, so the system had to map arbitrary text onto the catalogue and fail cleanly when nothing matches.",
  "solution": "A content-based pipeline was built with pandas, NLTK and scikit-learn. Rows with missing values were dropped, the catalogue was restricted to books with more than 50 ratings and de-duplicated by cover image, leaving 1,053 titles. Title, author, publisher and category were concatenated into one document per book, lemmatised and vectorised. Retrieval runs in two passes: the query is first matched to its closest book, then the full document of that book is used as the query for the final top five. A Flask app serves the results.",
  "architecture": [
   {
    "title": "Data cleaning",
    "text": "books_data.csv (212,404 rows, 10 columns) is loaded with pandas. The duplicate infoLink column is dropped, rows with any missing value are removed (40,635 remain), and the list-formatted authors and categories fields are flattened to plain words with a regular expression."
   },
   {
    "title": "Catalogue filtering",
    "text": "The median ratingsCount is 2, so only books with more than 50 ratings are kept (1,349 rows). Duplicates are removed on the image URL, leaving 1,053 books. A four-digit publication year is extracted from publishedDate by regular expression."
   },
   {
    "title": "Text preprocessing",
    "text": "Title, authors, publisher and categories are concatenated into one content field. Each document is reduced to word tokens, lower-cased, tokenised with NLTK word_tokenize, filtered against a custom stopword list (NLTK stopwords plus single letters) and lemmatised with WordNetLemmatizer."
   },
   {
    "title": "Text vectorisation",
    "text": "scikit-learn CountVectorizer and TfidfVectorizer, both with ngram_range (1,1), are fitted on the cleaned documents. The app refits both vectorisers at start-up from the pickled books_small dataframe instead of loading the pickled Bag-of-Words and TF-IDF matrices."
   },
   {
    "title": "Two-pass retrieval",
    "text": "The query receives the same preprocessing, is vectorised and compared with the TF-IDF document matrix by cosine similarity. The document of the best-matching book then becomes a second query, and the five highest-scoring books are returned with a TF-IDF similarity score."
   },
   {
    "title": "Flask web app",
    "text": "Flask exposes a search form at the root route and a POST /recommend endpoint. Jinja templates render five cards with title, cover image, author, publication year, publisher, categories and a preview link. A Procfile starts the app with gunicorn."
   }
  ],
  "challenges": [
   {
    "title": "Sparse, skewed metadata",
    "text": "Most rows lacked rating counts, publishers or descriptions, and rating counts were heavily skewed (75th percentile of 5, maximum of 4,895). Dropping incomplete rows and thresholding on ratingsCount traded coverage for quality and reduced the similarity computation to 1,053 documents."
   },
   {
    "title": "Short free-text queries",
    "text": "A query of two or three words gives a very sparse vector. Matching the query to its nearest book first, then recommending from the complete title, author, publisher and category text of that book, gives the second pass a richer query."
   },
   {
    "title": "Queries with no match",
    "text": "A query with no vocabulary overlap scores zero against every book. The endpoint checks the top cosine score and renders a dedicated warning page reading No Match Found instead of returning arbitrary titles."
   }
  ],
  "outcome": "The finished app accepts a title, author or topic and returns five related books from a 1,053-title catalogue, each with cover, metadata and preview link, or a No Match Found page for unknown terms. The repository reports no offline ranking metric; results are checked by inspection in the notebook.",
  "skills": [
   "Python",
   "NLTK",
   "scikit-learn",
   "TF-IDF",
   "Bag-of-Words",
   "Cosine similarity",
   "Content-based recommendation",
   "Lemmatisation",
   "Tokenisation",
   "Stopword removal",
   "pandas",
   "NumPy",
   "Flask",
   "Jinja templates",
   "Regular expressions",
   "Exploratory data analysis",
   "Matplotlib and Seaborn",
   "Gunicorn"
  ],
  "specs": [
   {
    "k": "Framework",
    "v": "Flask, scikit-learn, NLTK, pandas"
   },
   {
    "k": "Dataset",
    "v": "books_data.csv, 212,404 rows and 10 columns"
   },
   {
    "k": "Catalogue served",
    "v": "1,053 books (ratingsCount above 50, de-duplicated on image URL)"
   },
   {
    "k": "Features",
    "v": "Title, authors, publisher and categories merged into one text document"
   },
   {
    "k": "Preprocessing",
    "v": "Regex word extraction, lower-casing, word_tokenize, custom stopwords, WordNetLemmatizer"
   },
   {
    "k": "Vectorisers",
    "v": "CountVectorizer and TfidfVectorizer, ngram_range (1,1)"
   },
   {
    "k": "Ranking",
    "v": "Cosine similarity, two-pass, top 5 results"
   },
   {
    "k": "Serving",
    "v": "Flask routes / and POST /recommend; Procfile with gunicorn app:app"
   }
  ]
 },
 "emotion": {
  "summary": "A binary facial-emotion classifier that labels a face as happy or sad. A convolutional network with about 6.5 million parameters was trained in TensorFlow and Keras on 48x48 greyscale FER images, and a Flask app uses RetinaFace to locate the face in an uploaded photograph before classifying it. Deployment to an Azure Web App is automated with GitHub Actions.",
  "problem": "The task was to decide from a single photograph whether a person looks happy or sad. FER images are 48x48 greyscale crops, low in resolution and varied in pose and lighting, so a deep network overfits easily. Uploaded photographs differ from the training data: they are in colour, arbitrarily sized, and the face may occupy only a small region. The model therefore needed regularisation during training and a face-localisation step before inference.",
  "solution": "A Sequential CNN was trained on the happy and sad classes of FER: 12,154 images, 6,077 per class, split 80/20 by an ImageDataGenerator with light augmentation. Five convolution blocks widen from 64 to 1,024 filters, followed by four dense layers and a sigmoid output, with batch normalisation and 0.2 dropout after every block. At inference a Flask endpoint detects the face with RetinaFace, crops it, converts it to 48x48 greyscale and thresholds the sigmoid output at 0.5.",
  "architecture": [
   {
    "title": "FER image subset",
    "text": "The happy and sad classes of the FER dataset are stored as class folders, 6,077 images each and 12,154 in total. flow_from_directory loads them as 48x48 greyscale images with binary labels, giving 9,724 training and 2,430 validation images."
   },
   {
    "title": "Image augmentation",
    "text": "ImageDataGenerator rescales pixels by 1/255 and applies rotation of up to 10 degrees, width and height shifts of 0.05, shear of 0.5, zoom of 0.05 and horizontal flips, with validation_split 0.2 and a batch size of 32."
   },
   {
    "title": "Convolutional backbone",
    "text": "Five blocks of Conv2D (3x3 kernel, ReLU, same padding, he_normal initialisation) use 64, 128, 256, 512 and 1,024 filters on a 48x48x1 input. Each block is followed by batch normalisation, 2x2 max pooling and dropout of 0.2."
   },
   {
    "title": "Classifier head",
    "text": "The flattened features pass through dense layers of 64, 128, 256 and 512 units, each with ReLU, batch normalisation and 0.2 dropout, ending in a single sigmoid unit. The model has 6,520,257 parameters, of which 6,514,369 are trainable."
   },
   {
    "title": "Training setup",
    "text": "The model is compiled with Adam at a learning rate of 0.0001 and binary cross-entropy loss, tracking accuracy. Training was set to 70 epochs with early stopping on validation loss (patience 25), and the result saved as model_4.h5."
   },
   {
    "title": "Inference service",
    "text": "Flask POST /prediction saves the upload to a temporary file, reads it with OpenCV and runs RetinaFace.detect_faces. The first face is cropped, converted to greyscale, resized to 48x48 and scaled; an output above 0.5 is reported as Sad Person, otherwise Happy Person."
   }
  ],
  "challenges": [
   {
    "title": "Training and upload mismatch",
    "text": "Training images are tight face crops, while uploads are full photographs. RetinaFace supplies the facial_area bounding box so that only the face reaches the network, and a No face detected result is returned when detection finds nothing."
   },
   {
    "title": "Overfitting on small images",
    "text": "A network of about 6.5 million parameters trained on 9,724 images of 48x48 pixels is prone to memorisation. Batch normalisation and 0.2 dropout after every block, geometric augmentation and early stopping with a patience of 25 were applied."
   },
   {
    "title": "Deploying heavy dependencies",
    "text": "The service needs TensorFlow, OpenCV and RetinaFace at runtime. A GitHub Actions workflow builds on Python 3.7, installs requirements.txt and publishes to the Azure Web App named HumanEmotionPredict on each push to the main branch."
   }
  ],
  "outcome": "The app accepts an uploaded photograph and returns Happy Person or Sad Person with the model probability, or reports that no face was detected. The repository includes accuracy and loss curves for the 70-epoch run.",
  "skills": [
   "TensorFlow",
   "Keras",
   "Convolutional neural networks",
   "Computer vision",
   "OpenCV",
   "RetinaFace face detection",
   "Image augmentation",
   "Batch normalisation",
   "Dropout",
   "Early stopping",
   "Binary classification",
   "Flask",
   "GitHub Actions",
   "Azure Web App",
   "CI/CD",
   "NumPy",
   "Matplotlib",
   "visualkeras"
  ],
  "specs": [
   {
    "k": "Framework",
    "v": "TensorFlow, Keras, OpenCV, Flask"
   },
   {
    "k": "Architecture",
    "v": "5 Conv2D blocks (64 to 1,024 filters), 4 dense layers (64 to 512 units), sigmoid output"
   },
   {
    "k": "Parameters",
    "v": "6,520,257 total, 6,514,369 trainable"
   },
   {
    "k": "Dataset",
    "v": "FER happy and sad classes: 12,154 images, 9,724 training and 2,430 validation"
   },
   {
    "k": "Input",
    "v": "48x48x1 greyscale, pixels scaled by 1/255"
   },
   {
    "k": "Hyperparameters",
    "v": "Adam, learning rate 0.0001, binary cross-entropy, batch 32, 70 epochs, early stopping patience 25"
   },
   {
    "k": "Serving",
    "v": "Flask POST /prediction; RetinaFace crop of the first detected face; threshold 0.5"
   },
   {
    "k": "Deployment",
    "v": "GitHub Actions to Azure Web App, Python 3.7"
   }
  ]
 },
 "ipl": {
  "summary": "A win predictor for the second innings of IPL cricket matches. Ball-by-ball delivery data from the 2008 to 2019 seasons is turned into match-state features such as runs left, wickets left and required run rate, and a dense neural network with a 2,048-unit first layer and dropout predicts whether the chasing side wins. A Flask form serves the predictions.",
  "problem": "The aim was to predict the winner of an IPL match from the state of the chase at any ball. The raw data is two tables, one row per match and one row per delivery, with no match-state columns. Franchise renames, infrequent teams, drawn matches and overs with more than six deliveries all distort naive aggregates, and derived rates produce infinities and missing values when no balls or runs remain.",
  "solution": "The deliveries table was reduced to second-innings rows and enriched with cumulative runs, wickets fallen, balls left, target, current run rate and required run rate. After a correlation check, eight features were kept and standardised. Random forest, logistic regression, decision tree and KNN baselines were compared with 5-fold cross-validation, then an ANN was tuned by widening its largest layer from 256 to 2,048 units and adding 0.2 dropout. The saved Keras model is served by a Flask app that derives the rate features from six form inputs.",
  "architecture": [
   {
    "title": "Data cleaning",
    "text": "matches.csv (756 matches, seasons 2008 to 2019) and deliveries.csv are loaded. Missing city, winner and umpire values are filled, Deccan Chargers and Delhi Daredevils are renamed to their successor franchises, and only matches between eight regular teams are kept."
   },
   {
    "title": "Ball-level features",
    "text": "Runs are accumulated per match and innings, ball numbers above six are capped at six, and each delivery receives a current run rate, total balls bowled, balls left out of 120 and a running wicket count derived from the player_dismissed column."
   },
   {
    "title": "Chase state and label",
    "text": "The first-innings total is merged in as the target and only second-innings rows are kept. Runs left, wickets left and required run rate are derived, drawn matches are dropped, and the label is 1 when the batting side wins, giving 73,277 rows."
   },
   {
    "title": "Selection and scaling",
    "text": "A correlation heatmap led to dropping over, cumulative runs, total balls, balls left and wickets fallen, leaving eight features. A 90/10 split is taken with random_state 0, and the training means and standard deviations are pickled as scaler_data.pkl."
   },
   {
    "title": "Baselines and ANN",
    "text": "Four scikit-learn classifiers were evaluated with 5-fold KFold. The ANN stacks dense layers of 2,048, 1,024, 512, 256, 128 and 32 ReLU units, each followed by 0.2 dropout, with a sigmoid output, Adam at 0.0001 and binary cross-entropy loss."
   },
   {
    "title": "Flask serving",
    "text": "POST /prediction reads both teams, target, runs left, balls left and wickets left, computes runs scored and both run rates, standardises them with the saved statistics and rounds the sigmoid output to name the winning team. JavaScript blocks identical team selections."
   }
  ],
  "challenges": [
   {
    "title": "Degenerate run rates",
    "text": "Required run rate divides by balls left, which gives missing or infinite values at the end of an innings (39 missing values were reported). Runs left is floored at zero, and affected rows take the value of the previous ball."
   },
   {
    "title": "Capacity and overfitting",
    "text": "Networks capped at 256, 512 and 1,024 units showed irregular validation loss and slow convergence. The 2,048-unit model trained well, and adding 0.2 dropout after each layer gave the lowest loss, with early stopping (patience 25) restoring the best weights."
   },
   {
    "title": "Scaling at inference",
    "text": "The model expects standardised inputs, while the web app receives raw values. Training-set means and standard deviations are stored in a pickle and applied manually in the app, so no scikit-learn scaler object is needed at serving time."
   }
  ],
  "outcome": "On the 10 percent hold-out of ball-level rows the ANN reaches 0.9868 accuracy with a loss of 0.0315 and an RMSE of 0.0959, against 0.9838 for random forest, 0.9526 for decision tree, 0.9217 for KNN and 0.7740 for logistic regression. The split is random across deliveries, not across matches.",
  "skills": [
   "Keras",
   "Artificial neural networks",
   "Feature engineering",
   "Binary classification",
   "scikit-learn",
   "pandas",
   "Dropout regularisation",
   "Early stopping",
   "Hyperparameter tuning",
   "K-fold cross-validation",
   "Feature standardisation",
   "Random forest",
   "Logistic regression",
   "Correlation analysis",
   "Flask",
   "Exploratory data analysis",
   "Matplotlib and Seaborn",
   "NumPy"
  ],
  "specs": [
   {
    "k": "Framework",
    "v": "Keras, scikit-learn, pandas, Flask"
   },
   {
    "k": "Architecture",
    "v": "Dense 2048-1024-512-256-128-32-1, ReLU, dropout 0.2 after each hidden layer, sigmoid output"
   },
   {
    "k": "Dataset",
    "v": "matches.csv and deliveries.csv, IPL 2008 to 2019; 73,277 second-innings deliveries after filtering"
   },
   {
    "k": "Features",
    "v": "batting_team, bowling_team, run_scored, curr_run_rate, target, wickets_left, Req_run_rate, runs_left"
   },
   {
    "k": "Hyperparameters",
    "v": "Adam, learning rate 0.0001, binary cross-entropy, batch 32, up to 100 epochs, validation split 0.1, early stopping patience 25"
   },
   {
    "k": "Evaluation",
    "v": "10 percent hold-out: accuracy 0.9868, loss 0.0315, RMSE 0.0959"
   },
   {
    "k": "Baselines (hold-out accuracy)",
    "v": "Random forest 0.9838, decision tree 0.9526, KNN 0.9217, logistic regression 0.7740"
   },
   {
    "k": "Serving",
    "v": "Flask POST /prediction with model_ann2048_dp.h5 and scaler_data.pkl"
   }
  ]
 },
 "rent": {
  "summary": "A modular scikit-learn regression pipeline with a Flask front end, deployed to an Azure Web App through GitHub Actions. Despite the repository name, the target is house sale price (SalePrice) on a 1,460-row, 81-column housing dataset. Separate components handle ingestion, transformation, feature selection, model comparison, grid-search tuning, prediction and inverse transformation.",
  "problem": "The project set out to turn a notebook experiment on tabular housing data into a reproducible, deployable pipeline. The dataset has 81 columns mixing continuous areas, ordinal quality grades and nominal categories, with missing values that often mean the absence of a feature such as a garage or basement. The web form collects only ten raw inputs, so every training-time transformation has to be reproducible on a single unseen row.",
  "solution": "The notebook was refactored into a src package of single-purpose components with dataclass configs, a custom exception class and dill-based artefact storage. Training data is imputed, ordinal and label encoded, log-transformed and min-max scaled, with per-column minima and maxima saved. A random forest ranks the features and the top ten are kept. Six regressors are compared, the best is tuned with GridSearchCV, and the fitted search object is saved as model.pkl. The Flask app reapplies the saved scaling and inverts the prediction to a price.",
  "architecture": [
   {
    "title": "Data ingestion",
    "text": "data_ingestion.py reads notebook/data.csv (1,460 rows), drops the Utilities column, writes raw_data.csv and splits 80/20 with random_state 0 into train.csv (1,168 rows) and test.csv (292 rows), all written to the artifacts folder."
   },
   {
    "title": "Training transformation",
    "text": "A scikit-learn Pipeline of FunctionTransformers fills missing categories with explicit labels such as No Garage, applies OrdinalEncoder with hand-written orderings to 28 columns, label-encodes 14 nominal columns, applies log1p to 15 area columns and SalePrice, then min-max scales every column."
   },
   {
    "title": "Feature selection",
    "text": "A RandomForestRegressor (200 trees, max depth 7, min_samples_split 5, min_samples_leaf 2) is fitted on the transformed training set, and the ten features with the highest importance are saved to features.pkl for use at inference."
   },
   {
    "title": "Model comparison",
    "text": "Linear regression, decision tree, elastic net, random forest, SVR and gradient boosting are fitted on an 80/20 train and validation split and scored by RMSE, R2 and 10-fold cross-validation. The model with the lowest validation RMSE is selected."
   },
   {
    "title": "Hyperparameter tuning",
    "text": "GridSearchCV with 5-fold shuffled KFold and a negative mean squared error scorer searches a grid per model. For gradient boosting the grid is n_estimators 100, 200, 300, learning rate 0.05, 0.1, 0.2 and max depth 3, 4, 5. The fitted search is saved as model.pkl."
   },
   {
    "title": "Prediction and serving",
    "text": "Flask POST /predict builds a one-row dataframe from ten form fields, applies the input transformer with the saved minima and maxima, calls the model, then reverses the min-max scaling and applies expm1 to return a price."
   }
  ],
  "challenges": [
   {
    "title": "Missing values with meaning",
    "text": "In most categorical columns a missing value denotes an absent feature, not unknown data. These are filled with labels such as No Basement, No Garage, No Pool and No Fence, which are then placed at the bottom of the ordinal encodings."
   },
   {
    "title": "Transforming a single row",
    "text": "Scaling cannot be refitted on one form submission. Column minima and maxima from training are stored in min_max_data.pkl, and a separate input transformer encodes only the selected features and scales them with those stored values."
   },
   {
    "title": "Target on a transformed scale",
    "text": "The model predicts a log1p-transformed, min-max scaled SalePrice. A dedicated inverse component restores the original units, and test RMSE is computed on real prices and divided by the training price range of 34,900 to 755,000."
   }
  ],
  "outcome": "The deployed artefact is a grid-searched GradientBoostingRegressor over ten features, served through a Flask form. The exploratory notebook reports a tuned SVR at RMSE 0.0516 and R2 0.869 on the scaled target, equal to an RMSE of 25,178 in price units (0.035 of the price range).",
  "skills": [
   "scikit-learn",
   "Regression",
   "ML pipeline design",
   "Feature engineering",
   "Feature selection",
   "GridSearchCV",
   "Gradient boosting",
   "Random forest",
   "Ordinal encoding",
   "Log transformation",
   "Min-max scaling",
   "Cross-validation",
   "Flask",
   "GitHub Actions",
   "Azure Web App",
   "pandas",
   "NumPy",
   "dill"
  ],
  "specs": [
   {
    "k": "Framework",
    "v": "scikit-learn, pandas, NumPy, Flask, dill"
   },
   {
    "k": "Dataset",
    "v": "1,460 rows, 81 columns, target SalePrice; 1,168 training and 292 test rows"
   },
   {
    "k": "Features",
    "v": "OverallQual, GrLivArea, TotalBsmtSF, GarageCars, GarageArea, firstFlrSF, BsmtFinSF1, MSZoning, CentralAir, OverallCond"
   },
   {
    "k": "Candidate models",
    "v": "Linear regression, decision tree, elastic net, random forest, SVR, gradient boosting"
   },
   {
    "k": "Tuning",
    "v": "GridSearchCV, 5-fold KFold (shuffle, random_state 42), negative MSE scorer"
   },
   {
    "k": "Saved model",
    "v": "GridSearchCV over GradientBoostingRegressor, stored as artifacts/model.pkl"
   },
   {
    "k": "Evaluation",
    "v": "Notebook SVR: RMSE 0.0516 and R2 0.869 on scaled target; RMSE 25,178 in price units"
   },
   {
    "k": "Serving",
    "v": "Flask POST /predict; GitHub Actions deployment to Azure Web App on Python 3.9"
   }
  ]
 }
};
