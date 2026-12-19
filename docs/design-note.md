# Design note — draft

This is a placeholder for the required one-page final design note. The approved data model currently names companies, profiles, rooms, bookings, booking events and schedule updates; exact schema and relationships are deferred.

Approved key decisions: PostgreSQL validates and serializes booking operations; a GiST exclusion constraint protects against concurrent overlap; Gemini only interprets requests; backend filtering enforces company privacy; schedule revision notifications trigger authorized refreshes.

Trade-offs, scope cuts, test evidence and changes required before real customer use will be recorded as implementation proceeds. No live system or real-customer readiness is claimed in Phase 001.
