# ADR-001: Dual-Layer CAT Exam Answer Persistence
- **Status:** Accepted | **Author:** Muhammad Alwi Abdul Aziz

100-minute CAT SKD exams (110 questions) run on connections prone to packet loss. `CatExamClient` uses a **Dual-Layer Persistence** pattern: synchronous `localStorage` checkpoints per `exam_session_id` paired with debounced PostgreSQL `upsert` synchronization and a final flush on submission (~75% fewer DB writes, zero answer loss).
