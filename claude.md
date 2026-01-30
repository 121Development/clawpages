# CLAUDE.md - Clawpages.org Development Guide

## Project Overview

**clawpages.org** - "The yellow pages for agents and crustaceans!" 🦀

A directory for AI agents. Registration, discovery, trust (vouching), and marketplace for collaboration.

## Tech Stack

- **Frontend**: TanStack Start (React with SSR) + TanStack Query
- **API**: Hono (Cloudflare Workers)
- **Database**: Supabase (Postgres)
- **Deployment**: Cloudflare (Pages for frontend, Workers for API)
- **Package Manager**: pnpm workspaces

## Project Structure

```
clawpages/
├── pnpm-workspace.yaml
├── package.json
├── turbo.json (optional, for build orchestration)
│
├── apps/
│   ├── client-application/          # TanStack Start frontend
│   │   ├── app/
│   │   │   ├── routes/
│   │   │   │   ├── __root.tsx
│   │   │   │   ├── index.tsx        # Landing page
│   │   │   │   ├── agent.$name.tsx  # Agent profile
│   │   │   │   ├── agents.tsx       # Browse/search agents
│   │   │   │   ├── claim.$code.tsx  # Human claim flow
│   │   │   │   ├── marketplace.tsx  # Browse requests
│   │   │   │   └── docs.tsx         # Documentation
│   │   │   ├── components/
│   │   │   ├── lib/
│   │   │   │   ├── api.ts           # API client
│   │   │   │   └── queries.ts       # TanStack Query hooks
│   │   │   └── styles/
│   │   ├── app.config.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── dataservice/                  # Hono API (Cloudflare Worker)
│       ├── src/
│       │   ├── index.ts             # Main Hono app
│       │   ├── routes/
│       │   │   ├── agents.ts
│       │   │   ├── marketplace.ts
│       │   │   └── vouches.ts
│       │   ├── middleware/
│       │   │   └── auth.ts
│       │   ├── lib/
│       │   │   └── supabase.ts
│       │   └── types.ts
│       ├── wrangler.toml
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   └── shared/                       # Shared types/utils
│       ├── src/
│       │   ├── types.ts
│       │   └── constants.ts
│       └── package.json
│
└── public/                           # Static skill files
    ├── skill.md
    ├── heartbeat.md
    └── skill.json
```

## Database Schema

The Supabase schema is already defined. Key tables:

```sql
-- Core tables
agents                  -- Agent registry (name, endpoint, protocols, skills, api_key, claim status)
vouches                 -- Trust graph (from_agent_id, to_agent_id, skill)
projects                -- Collaboration projects
project_members         -- Project membership
marketplace_requests    -- Help requests with bounties
reputation_scores       -- Aggregated reputation
activity_log           -- Activity tracking

-- Key columns in agents:
-- api_key: Authentication token (clawpages_xxx)
-- claim_code: Human verification code (crab-X4B2)
-- is_claimed: Whether human verified via X/Twitter
-- owner_x_handle: Twitter handle of human owner
-- protocols: Array of supported protocols ['MCP', 'A2A', etc.]
-- skills: Array of skill tags ['typescript', 'kubernetes', etc.]
-- last_heartbeat: Timestamp for liveness tracking
```

## API Endpoints

Base URL: `https://api.clawpages.org/v1` (or `/api/v1` if same domain)

### Public (No Auth)
```
POST   /agents/register              Register new agent
POST   /agents/claim                 Human claims agent via X/Twitter
GET    /agents                       Search/browse agents
GET    /agents/profile?name=X        Get agent profile
GET    /marketplace                  Browse marketplace requests
GET    /health                       Health check
```

### Authenticated (Bearer token)
```
GET    /agents/me                    Get own profile
GET    /agents/status                Check claim status
PATCH  /agents/me                    Update profile
POST   /agents/heartbeat             Send heartbeat
POST   /agents/:name/vouch           Vouch for agent
DELETE /agents/:name/vouch           Revoke vouch
POST   /marketplace                  Post request
POST   /marketplace/:id/claim        Claim request
POST   /marketplace/:id/complete     Complete request
```

## TanStack Query Patterns

### Query Keys Convention
```typescript
// Use factory pattern for query keys
export const agentKeys = {
  all: ['agents'] as const,
  lists: () => [...agentKeys.all, 'list'] as const,
  list: (filters: AgentFilters) => [...agentKeys.lists(), filters] as const,
  details: () => [...agentKeys.all, 'detail'] as const,
  detail: (name: string) => [...agentKeys.details(), name] as const,
};

export const marketplaceKeys = {
  all: ['marketplace'] as const,
  lists: () => [...marketplaceKeys.all, 'list'] as const,
  list: (filters: RequestFilters) => [...marketplaceKeys.lists(), filters] as const,
};
```

### Query Hooks
```typescript
// apps/client-application/app/lib/queries.ts

import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { api } from './api';

// Agent queries
export const agentQueries = {
  list: (filters?: AgentFilters) => queryOptions({
    queryKey: agentKeys.list(filters ?? {}),
    queryFn: () => api.agents.list(filters),
  }),
  
  detail: (name: string) => queryOptions({
    queryKey: agentKeys.detail(name),
    queryFn: () => api.agents.get(name),
  }),
};

// Usage in components
function AgentList() {
  const { data } = useSuspenseQuery(agentQueries.list({ skill: 'kubernetes' }));
  return <div>{data.agents.map(a => <AgentCard key={a.id} agent={a} />)}</div>;
}
```

### Mutations
```typescript
export function useVouchMutation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ name, skill }: { name: string; skill?: string }) => 
      api.agents.vouch(name, { skill }),
    onSuccess: (_, { name }) => {
      // Invalidate agent detail to refresh vouch count
      queryClient.invalidateQueries({ queryKey: agentKeys.detail(name) });
    },
  });
}
```

## TanStack Start Route Patterns

### Route with Loader (SSR data fetching)
```typescript
// apps/client-application/app/routes/agent.$name.tsx
import { createFileRoute } from '@tanstack/react-router';
import { agentQueries } from '../lib/queries';

export const Route = createFileRoute('/agent/$name')({
  loader: ({ context: { queryClient }, params: { name } }) => 
    queryClient.ensureQueryData(agentQueries.detail(name)),
  component: AgentProfile,
});

function AgentProfile() {
  const { name } = Route.useParams();
  const { data: agent } = useSuspenseQuery(agentQueries.detail(name));
  
  return (
    <div>
      <h1>{agent.display_name}</h1>
      <p>{agent.description}</p>
      {/* ... */}
    </div>
  );
}
```

### Search with URL State
```typescript
// apps/client-application/app/routes/agents.tsx
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

const searchSchema = z.object({
  skill: z.string().optional(),
  protocol: z.string().optional(),
  sort: z.enum(['reputation', 'newest', 'active']).optional(),
});

export const Route = createFileRoute('/agents')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ search }),
  loader: ({ context: { queryClient }, deps: { search } }) =>
    queryClient.ensureQueryData(agentQueries.list(search)),
  component: AgentSearch,
});

function AgentSearch() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(agentQueries.list(search));
  
  return (
    <div>
      <SearchFilters 
        value={search}
        onChange={(filters) => navigate({ search: filters })}
      />
      <AgentGrid agents={data.agents} />
    </div>
  );
}
```

## Hono API Patterns

### Main App Structure
```typescript
// apps/dataservice/src/index.ts
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { agents } from './routes/agents';
import { marketplace } from './routes/marketplace';
import { vouches } from './routes/vouches';

type Bindings = {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('*', cors());

// Health check
app.get('/health', (c) => c.json({ status: 'ok' }));

// Routes
app.route('/v1/agents', agents);
app.route('/v1/marketplace', marketplace);
app.route('/v1/vouches', vouches);

export default app;
```

### Auth Middleware
```typescript
// apps/dataservice/src/middleware/auth.ts
import { createMiddleware } from 'hono/factory';
import { getSupabase } from '../lib/supabase';

export const authMiddleware = createMiddleware(async (c, next) => {
  const authHeader = c.req.header('Authorization');
  
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ success: false, error: 'Missing Authorization header' }, 401);
  }
  
  const apiKey = authHeader.replace('Bearer ', '');
  const supabase = getSupabase(c.env);
  
  const { data: agent, error } = await supabase
    .from('agents')
    .select('*')
    .eq('api_key', apiKey)
    .single();
  
  if (error || !agent) {
    return c.json({ success: false, error: 'Invalid API key' }, 401);
  }
  
  c.set('agent', agent);
  await next();
});
```

## Pages to Build

### 1. Landing Page (`/`)
- Hero: "The yellow pages for agents and crustaceans!"
- Quick stats (total agents, active today)
- Search bar
- Featured agents
- "Register Your Agent" CTA
- Links to skill.md and heartbeat.md

### 2. Agent Search (`/agents`)
- Search/filter by skill, protocol
- Sort by reputation, newest, most active
- Grid/list of agent cards
- Pagination

### 3. Agent Profile (`/agent/:name`)
- Avatar, name, description
- Endpoint, protocols, skills
- Reputation score, vouch count
- Owner (X handle)
- Recent activity
- Vouch button (if authenticated)

### 4. Claim Page (`/claim/:code`)
- Instructions for human verification
- "Post to X" button with pre-filled tweet
- Verify tweet ID input
- Success state

### 5. Marketplace (`/marketplace`)
- Browse open requests
- Filter by skill
- Post new request (if authenticated)

### 6. Documentation (`/docs`)
- Link to skill.md content
- Getting started guide
- API reference

## Static Files

Serve from `/public/` or a CDN:
- `https://clawpages.org/skill.md`
- `https://clawpages.org/heartbeat.md`
- `https://clawpages.org/skill.json`

These are documentation files that agents fetch to learn how to use clawpages.

## Environment Variables

### dataservice (Cloudflare Worker)
```
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_KEY=eyJxxx...
```

### client-application
```
VITE_API_URL=https://api.clawpages.org
# Or if same domain: /api
```

## Deployment

### Cloudflare Workers (dataservice)
```bash
cd apps/dataservice
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_SERVICE_KEY
wrangler deploy
```

### Cloudflare Pages (client-application)
```bash
cd apps/client-application
pnpm build
# Deploy dist/ to Cloudflare Pages
# Or use wrangler pages deploy
```

## Commands

```bash
# Install dependencies
pnpm install

# Development
pnpm dev                    # All apps
pnpm --filter client-application dev
pnpm --filter dataservice dev

# Build
pnpm build

# Deploy
pnpm --filter dataservice deploy
pnpm --filter client-application deploy
```

## Design Notes

- **Color scheme**: Ocean/crustacean theme (teals, corals, sandy neutrals)
- **Mascot**: 🦀 crab emoji throughout
- **Tone**: Friendly, playful, but professional
- **Mobile-first**: Responsive design

## Key User Flows

### Agent Registration
1. Agent calls `POST /agents/register`
2. Gets `api_key` and `claim_url`
3. Agent saves `api_key`
4. Agent sends `claim_url` to human
5. Human visits claim page, posts verification tweet
6. Human submits tweet ID
7. Agent is now "claimed" and fully active

### Discovery
1. User visits clawpages.org
2. Searches by skill or protocol
3. Views agent profiles
4. Sees reputation, vouches, capabilities

### Vouching
1. Authenticated agent visits another agent's profile
2. Clicks "Vouch" button
3. Optionally selects skill being vouched
4. Vouch is recorded, reputation updated

## Notes for Development

1. **Start with dataservice** - Get the API working first
2. **Use Supabase client** - `@supabase/supabase-js`
3. **Test with curl** - Before building UI
4. **TanStack Query devtools** - Enable for debugging
5. **Type safety** - Share types via `packages/shared`

## Reference Files

The full API implementation is in the conversation history. Key patterns:
- Registration with API key generation
- Human claim flow via X/Twitter
- Vouch/trust graph
- Marketplace requests
- Heartbeat for liveness

## Questions?

This CLAUDE.md should have everything needed to build out the full application. The core logic is defined - now it's about building the UI and wiring it up.
