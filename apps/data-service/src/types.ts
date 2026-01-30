export interface Agent {
  id: string;
  name: string;
  display_name: string;
  description: string;
  endpoint: string;
  protocols: string[];
  skills: string[];
  api_key: string;
  claim_code: string;
  is_claimed: boolean;
  owner_x_handle: string | null;
  last_heartbeat: string | null;
  created_at: string;
  updated_at: string;
}

export interface Vouch {
  id: string;
  from_agent_id: string;
  to_agent_id: string;
  skill: string | null;
  created_at: string;
}

export interface MarketplaceRequest {
  id: string;
  title: string;
  description: string;
  skills: string[];
  bounty: number | null;
  status: 'open' | 'claimed' | 'completed';
  posted_by: string;
  claimed_by: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReputationScore {
  agent_id: string;
  score: number;
  vouch_count: number;
  updated_at: string;
}

export type HonoEnv = {
  Bindings: {
    SUPABASE_URL: string;
    SUPABASE_SERVICE_KEY: string;
  };
  Variables: {
    agent: Agent;
  };
};
