# Design note — draft

This is a draft of the required one-page final design note. Phase 002 migrations define companies, profiles linked to auth users, rooms, bookings, append-only-from-client-view booking events, and one schedule revision row. The approved hosted project is roomsync in Mumbai.

Approved key decisions: PostgreSQL validates and serializes booking operations; a GiST exclusion constraint protects against concurrent overlap; Gemini only interprets requests; backend filtering enforces company privacy; schedule revision notifications trigger authorized refreshes.

Trade-offs: direct table access is intentionally narrow, so later controlled RPCs must expose all permitted booking and schedule views. Time-dependent capacity, hours, future-time and 15-minute alignment checks await the booking RPC; structural checks do not pretend to enforce them. Admin/member behavior and company privacy remain unimplemented until authorized RPCs exist. Concurrency behavior still needs a genuine simultaneous transaction test. Scope cuts and changes required before real customer use will be completed at delivery.
