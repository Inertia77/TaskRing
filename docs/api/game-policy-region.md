# Game region: GUCC single source of truth

GUCC `public.game_play_policies.server_scope` is the **only persistent game-level region configuration**. Allowed values are `CN` (mainland China), `GLOBAL` (international), and `NULL` (unconfirmed/inapplicable). GUCC owns edits, validation, and reads.

TaskRing `public.game_play_policies` keeps game tiers and task policy but **does not store a region**. Its game configuration does not offer region selection, and it must not maintain a synchronization job or a second region table. Ordinary routine and execution flows remain available if GUCC is offline.

New game operations receive an explicit `game_ops_tasks.server` value verified against GUCC and the official event source by the operator or AI. The creation UI never defaults to a guessed region and requires a verification acknowledgment. This event-specific historical value is retained even if GUCC's current game region changes.

G00-A/B/C, redemption code, research, and Calendar-related workflows consult GUCC when a region matters. TaskRing owns task tiers, routines, operation facts, and execution. Google Calendar stores confirmed schedule facts, not a copy of game region configuration.

After deploying a compatible frontend and operation-saving RPC, remove the redundant TaskRing `server_scope` column. Preserve Auth, RLS, owner isolation, tiers, routines, and all historical event regions. Do not expose private GUCC game policies through a public unauthenticated cross-project endpoint.
