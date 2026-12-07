Skills, ranked by how often they appear (out of 10 postings)

| #   | Skill                                              | Postings |
| --- | -------------------------------------------------- | -------- |
| 1   | Python                                             | 9        |
| 2   | LLM app development and prompt engineering        | 7        |
| 3   | RAG: embeddings, vector search, hybrid retrieval   | 6        |
| 4   | Tool use, MCP and API integration                  | 6        |
| 5   | AI observability and monitoring (Langfuse, drift)  | 6        |
| 6   | Agent design and frameworks (LangGraph, CrewAI)    | 5        |
| 7   | Evaluation and guardrails                          | 5        |
| 8   | Backend APIs (FastAPI, async, SSE)                 | 5        |
| 9   | Docker, CI/CD, shipping to production              | 5        |
| 10  | Cloud (AWS, Azure or GCP)                          | 4        |
| 11  | Data engineering: SQL, ETL, data quality           | 4        |
| 12  | Communication and turning business needs into solutions | 4   |
| 13  | AI security (prompt injection, OWASP LLM Top 10)   | 4        |
| 14  | Embedded or manufacturing domain knowledge         | 5        |
| 15  | Kubernetes, infrastructure-as-code, MLOps          | 3        |
| 16  | Demo frontend (Streamlit, React)                   | 3        |
| 17  | Edge AI (quantisation, ONNX, C++)                  | 1        |

# Projects:

| No | Title | Priority | Skills learned | Description and why this priority |
| --- | --- | --- | --- | --- |
| 1 | [Design a RAG-based Q&A agent](https://codemia.io/agentic-ai/design-a-rag-based-qa-agent) | High | RAG (embeddings, vector search, hybrid retrieval), prompt engineering, evaluation, hallucination control, observability | Start here. RAG appears in 6 of 10 postings, and LLM apps in 7. Every later agent reuses retrieval. It maps to Project 1 (Engineering Knowledge Assistant) and Project 3 (data ingestion). |
| 2 | [Design a customer support agent](https://codemia.io/agentic-ai/design-a-customer-support-agent) | High | Tool use and API integration (MCP), agent orchestration, human-in-the-loop, guardrails, RAG plus actions | This is RAG plus actions. It matches the Lavu, Motorola and congatec "support and automation" wording, and Project 2 (ticket triage agent). Do it second, since it builds on #1. |
| 3 | [Design a deep research agent](https://codemia.io/agentic-ai/design-a-deep-research-agent) | High | Planning and reasoning, multi-step and multi-agent flows, memory, reflection, tool use | This covers what the Oppstar posting asks for: planning, reasoning, memory, tool use and reflection. It is the most advanced agent design here and the strongest interview talking point. |
| 4 | [Design a query understanding system](https://codemia.io/ml-system-design/design-a-query-understanding-system) | High | Intent classification, named entity recognition, query rewriting and expansion, spell correction, shared-encoder multi-head models, latency budgets | Do it right after the first three agents. It is the front door of a RAG pipeline: query rewriting and intent routing directly improve #1 and #2. Easy, about 45 min, and it reuses embeddings and vector search. |
| 5 | [Design a harmful content detection system](https://codemia.io/ml-system-design/design-a-harmful-content-detection-system) | High | Multi-label text classification, tiered model routing (regex to BERT to LLM fallback), label quality, adversarial robustness, fairness audits | This is guardrails in practice. Evaluation and guardrails appear in 5 of 10 postings and AI security in 4. The tiered cheap-model-then-LLM-fallback pattern is also a strong cost and latency talking point. |
| 6 | [Design a similar listings system](https://codemia.io/ml-system-design/design-a-similar-listings-system) | High | Embeddings, two-tower models, negative sampling, approximate nearest neighbour search, index updates, cold start | This is the retrieval foundation under RAG, taught from the embedding and ANN side. Easy, about 45 min, and it makes the vector-search part of #1 much deeper. |
| 7 | [Design a code generation agent](https://codemia.io/agentic-ai/design-a-code-generation-agent) | Medium | Tool use, sandboxed execution, self-correction loops, test-driven evaluation, security | It is relevant to Motorola's "agentic AI across the development lifecycle" and Bitdeer's sandbox execution. Its tests-as-feedback loop is a good evaluation pattern. It is more niche, so it comes after the core agent skills. |
| 8 | [Design a sentiment analysis system](https://codemia.io/ml-system-design/design-a-sentiment-analysis-system) | Medium | Text classification, aspect-based extraction, model ladder (fastText to BERT to distilled multilingual), LLM fallback, ONNX serving, drift detection, sliced evaluation | Good for observability and evaluation (drift, sliced F1) and for the LLM-fallback pattern. Useful but a classic NLP task, so it comes after the retrieval and guardrail designs. |
| 9 | [Design a visual search system](https://codemia.io/ml-system-design/design-a-visual-search-system) | Medium | Contrastive (CLIP-style) embeddings, ANN indexes (HNSW, IVF-PQ), sharding, retrieve-then-rerank, Recall@K and NDCG | Extends similar listings to images at scale and gives you the retrieve-then-rerank pipeline used in advanced RAG. Medium difficulty, about 70 min. Do it after the similar listings design, and only if your roles touch vision or multimodal work. |
| 10 | [Design a fraud detection system](https://codemia.io/ml-system-design/design-a-fraud-detection-system) | Low | Imbalanced classification, gradient-boosted trees, calibration, cost-sensitive thresholds, graph features, low-latency serving, rollback | Strong ML fundamentals (imbalance, calibration, delayed labels), but it is classical ML and fintech, which none of your postings mention. Do it only if time allows. |
| 11 | [Design an AI travel planning agent](https://codemia.io/agentic-ai/design-an-ai-travel-planning-agent) | Low | API and tool integration, constraint-based planning, multi-source aggregation | This is good practice for tool calling and planning, but travel isn't a domain any of your postings mention. Do it near the end, or skip it if time is short. |
| 12 | [Design a video recommendation system](https://codemia.io/ml-system-design/design-a-video-recommendation-system) | Low | Multi-stage funnel (candidate generation, ranking, re-ranking), embeddings, implicit feedback, cold start, diversity, serving optimisation | Recommender systems are not in your postings. The candidate-generation and re-ranking funnel is worth knowing, but most of it is covered by the similar listings and visual search designs. Low priority. |
| 13 | [Design a news feed ranking system](https://codemia.io/ml-system-design/design-a-news-feed-ranking-system) | Low | Multi-task ranking (DLRM, MMoE), position-bias correction, diversity re-ranking, continuous training, A/B testing | The hardest design here (hard, about 75 min) and the furthest from your postings: a large-scale recommender-systems topic. Do it last, or skip it. |
