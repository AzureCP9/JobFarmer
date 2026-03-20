# Job Farmer AI

## Intent

Small prototype exploring how LLMs and embeddings can be used to enrich and query job data more effectively.

Job listings are typically unstructured and inconsistent, so the goal is to ingest them, extract useful signals (tech stack, seniority, etc.), and make them easier to filter and search.

Currently scoped to **software engineering roles only** to keep the data domain focused and improve extraction quality.


## Stack

- **Backend:** Node.js (Fastify)
- **Processing:** Command-based runner (manual pipeline execution for ingestion and enrichment)
- **LLM:** GPT-4o mini (structured extraction)
- **Embeddings:** Qwen3 (vector generation)
- **Search:** Semantic search via vector similarity
- **Database:** PostgreSQL with pgvector


## Current State

Pipeline currently looks like:

- Ingest developer job listings  
- Run LLM extraction → structured fields (tech stack, seniority, etc.)  
- Generate embeddings for semantic search  
- Store both structured + vector data  

Supports:
- Hard filtering (e.g. tech stack, role type)
- Semantic search over job descriptions


## Notes

Semantic search is implemented, but query routing is still basic.

Right now:
- Structured filters and semantic search are separate

Planned:
- Use LLM at query time to decide between:
  - structured filtering
  - semantic search
  - or a hybrid approach


## What's Next

- LLM-based query routing (decide hard vs semantic filters)
- Combine structured + semantic ranking
- Improve extraction accuracy
- Add simple frontend to visualise results
- Expand beyond developer roles once the pipeline is stable


## Flow

[Scraper] → [Queue] → [LLM Enrichment] → [DB + Embeddings]  
                                           ↓  
                                   [Search / Filtering]
