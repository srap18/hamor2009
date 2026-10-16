export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_sanctions: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          kind: string
          player_id: string
          reason: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          kind: string
          player_id: string
          reason: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          kind?: string
          player_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_sanctions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_staff: {
        Row: {
          assigned_by: string
          permissions: string[]
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          assigned_by: string
          permissions?: string[]
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string
          permissions?: string[]
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_staff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_audit: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: Json
          id: string
          player_id: string
          request_id: string
          result: Json
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: Json
          id?: string
          player_id: string
          request_id: string
          result?: Json
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: Json
          id?: string
          player_id?: string
          request_id?: string
          result?: Json
        }
        Relationships: []
      }
      game_banned_devices: {
        Row: {
          actor_id: string
          created_at: string
          device_hash: string
          player_id: string | null
          reason: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          device_hash: string
          player_id?: string | null
          reason: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          device_hash?: string
          player_id?: string | null
          reason?: string
        }
        Relationships: []
      }
      game_banned_emails: {
        Row: {
          actor_id: string
          created_at: string
          email: string
          player_id: string | null
          reason: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          email: string
          player_id?: string | null
          reason: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          email?: string
          player_id?: string | null
          reason?: string
        }
        Relationships: []
      }
      game_banned_ips: {
        Row: {
          actor_id: string
          created_at: string
          ip: string
          player_id: string | null
          reason: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          ip: string
          player_id?: string | null
          reason: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          ip?: string
          player_id?: string | null
          reason?: string
        }
        Relationships: []
      }
      game_bans: {
        Row: {
          actor_id: string
          banned_until: string | null
          created_at: string
          kind: string
          player_id: string
          reason: string
        }
        Insert: {
          actor_id: string
          banned_until?: string | null
          created_at?: string
          kind: string
          player_id: string
          reason: string
        }
        Update: {
          actor_id?: string
          banned_until?: string | null
          created_at?: string
          kind?: string
          player_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_bans_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_catalog: {
        Row: {
          data: Json
          id: string
        }
        Insert: {
          data: Json
          id: string
        }
        Update: {
          data?: Json
          id?: string
        }
        Relationships: []
      }
      game_chat_messages: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: number
          reply_to: number | null
          request_id: string | null
          sender_id: string
        }
        Insert: {
          body: string
          channel: string
          created_at?: string
          id?: number
          reply_to?: number | null
          request_id?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: number
          reply_to?: number | null
          request_id?: string | null
          sender_id?: string
        }
        Relationships: []
      }
      game_chat_mutes: {
        Row: {
          actor_id: string
          muted_until: string
          player_id: string
          reason: string
          updated_at: string
        }
        Insert: {
          actor_id: string
          muted_until: string
          player_id: string
          reason: string
          updated_at?: string
        }
        Update: {
          actor_id?: string
          muted_until?: string
          player_id?: string
          reason?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_chat_mutes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_code_attempts: {
        Row: {
          created_at: string
          player_id: string
        }
        Insert: {
          created_at?: string
          player_id: string
        }
        Update: {
          created_at?: string
          player_id?: string
        }
        Relationships: []
      }
      game_code_redemptions: {
        Row: {
          code_id: string
          player_id: string
          redeemed_at: string
        }
        Insert: {
          code_id: string
          player_id: string
          redeemed_at?: string
        }
        Update: {
          code_id?: string
          player_id?: string
          redeemed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_code_redemptions_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "game_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_code_redemptions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_codes: {
        Row: {
          active: boolean
          archived_at: string | null
          code: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          max_uses: number
          rewards: Json
          uses: number
        }
        Insert: {
          active?: boolean
          archived_at?: string | null
          code: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          max_uses?: number
          rewards: Json
          uses?: number
        }
        Update: {
          active?: boolean
          archived_at?: string | null
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          max_uses?: number
          rewards?: Json
          uses?: number
        }
        Relationships: []
      }
      game_competitions: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          description: string
          ends_at: string
          fish_key: string | null
          id: string
          metric: string
          results: Json
          reward: Json
          settled_at: string | null
          starts_at: string
          title: string
          winners: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          description?: string
          ends_at: string
          fish_key?: string | null
          id?: string
          metric: string
          results?: Json
          reward: Json
          settled_at?: string | null
          starts_at: string
          title: string
          winners: number
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          description?: string
          ends_at?: string
          fish_key?: string | null
          id?: string
          metric?: string
          results?: Json
          reward?: Json
          settled_at?: string | null
          starts_at?: string
          title?: string
          winners?: number
        }
        Relationships: []
      }
      game_devices: {
        Row: {
          device_hash: string
          first_seen: string
          ip: string
          last_seen: string
          player_id: string
          user_agent: string
        }
        Insert: {
          device_hash: string
          first_seen?: string
          ip?: string
          last_seen?: string
          player_id: string
          user_agent?: string
        }
        Update: {
          device_hash?: string
          first_seen?: string
          ip?: string
          last_seen?: string
          player_id?: string
          user_agent?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_devices_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_event_claims: {
        Row: {
          claimed_at: string
          event_id: string
          player_id: string
        }
        Insert: {
          claimed_at?: string
          event_id: string
          player_id: string
        }
        Update: {
          claimed_at?: string
          event_id?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_event_claims_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "game_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_event_claims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_events: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          description: string
          ends_at: string
          id: string
          reward: Json
          starts_at: string
          title: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          description?: string
          ends_at: string
          id?: string
          reward: Json
          starts_at?: string
          title: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          description?: string
          ends_at?: string
          id?: string
          reward?: Json
          starts_at?: string
          title?: string
        }
        Relationships: []
      }
      game_friends: {
        Row: {
          addressee_id: string
          created_at: string
          requester_id: string
          status: string
        }
        Insert: {
          addressee_id: string
          created_at?: string
          requester_id: string
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          requester_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_friends_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_friends_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_monster_hits: {
        Row: {
          damage: number
          day: string
          gift_claimed: boolean
          hits: number
          monster_id: string
          player_id: string
        }
        Insert: {
          damage?: number
          day: string
          gift_claimed?: boolean
          hits?: number
          monster_id: string
          player_id: string
        }
        Update: {
          damage?: number
          day?: string
          gift_claimed?: boolean
          hits?: number
          monster_id?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_monster_hits_monster_id_fkey"
            columns: ["monster_id"]
            isOneToOne: false
            referencedRelation: "game_shared_monsters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_monster_hits_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_shared_monsters: {
        Row: {
          day: string
          defeated: boolean
          defeats: number
          hp: number
          id: string
          kind: string
          max_hp: number
          scope: string
          updated_at: string
        }
        Insert: {
          day: string
          defeated?: boolean
          defeats?: number
          hp: number
          id: string
          kind?: string
          max_hp: number
          scope: string
          updated_at?: string
        }
        Update: {
          day?: string
          defeated?: boolean
          defeats?: number
          hp?: number
          id?: string
          kind?: string
          max_hp?: number
          scope?: string
          updated_at?: string
        }
        Relationships: []
      }
      game_steal_penalties: {
        Row: {
          boat_id: string
          penalty_until: string
          player_id: string
          stopped_by: string
          updated_at: string
        }
        Insert: {
          boat_id: string
          penalty_until: string
          player_id: string
          stopped_by: string
          updated_at?: string
        }
        Update: {
          boat_id?: string
          penalty_until?: string
          player_id?: string
          stopped_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_steal_penalties_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_steal_penalties_stopped_by_fkey"
            columns: ["stopped_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_tribe_join_requests: {
        Row: {
          created_at: string
          player_id: string
          tribe_id: string
        }
        Insert: {
          created_at?: string
          player_id: string
          tribe_id: string
        }
        Update: {
          created_at?: string
          player_id?: string
          tribe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_tribe_join_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_tribe_join_requests_tribe_id_fkey"
            columns: ["tribe_id"]
            isOneToOne: false
            referencedRelation: "game_tribes"
            referencedColumns: ["id"]
          },
        ]
      }
      game_tribe_members: {
        Row: {
          attack_damage: number
          attack_day: string
          attack_points_today: number
          donations: number
          joined_at: string
          monster_damage: number
          monster_day: string
          monster_points_today: number
          player_id: string
          role: string
          tribe_id: string
        }
        Insert: {
          attack_damage?: number
          attack_day?: string
          attack_points_today?: number
          donations?: number
          joined_at?: string
          monster_damage?: number
          monster_day?: string
          monster_points_today?: number
          player_id: string
          role?: string
          tribe_id: string
        }
        Update: {
          attack_damage?: number
          attack_day?: string
          attack_points_today?: number
          donations?: number
          joined_at?: string
          monster_damage?: number
          monster_day?: string
          monster_points_today?: number
          player_id?: string
          role?: string
          tribe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_tribe_members_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_tribe_members_tribe_id_fkey"
            columns: ["tribe_id"]
            isOneToOne: false
            referencedRelation: "game_tribes"
            referencedColumns: ["id"]
          },
        ]
      }
      game_tribes: {
        Row: {
          created_at: string
          donation: number
          id: string
          leader_id: string
          level: number
          logo: string
          name: string
          statement: string
        }
        Insert: {
          created_at?: string
          donation?: number
          id?: string
          leader_id: string
          level?: number
          logo?: string
          name: string
          statement?: string
        }
        Update: {
          created_at?: string
          donation?: number
          id?: string
          leader_id?: string
          level?: number
          logo?: string
          name?: string
          statement?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_tribes_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      play_purchases: {
        Row: {
          consumed_at: string | null
          created_at: string
          credited: number
          order_id: string | null
          platform: string
          product_id: string
          purchase_token: string
          test_purchase: boolean
          user_id: string
        }
        Insert: {
          consumed_at?: string | null
          created_at?: string
          credited: number
          order_id?: string | null
          platform?: string
          product_id: string
          purchase_token: string
          test_purchase?: boolean
          user_id: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          credited?: number
          order_id?: string | null
          platform?: string
          product_id?: string
          purchase_token?: string
          test_purchase?: boolean
          user_id?: string
        }
        Relationships: []
      }
      player_games: {
        Row: {
          banned: boolean
          last_active_at: string | null
          state: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          banned?: boolean
          last_active_at?: string | null
          state?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          banned?: boolean
          last_active_at?: string | null
          state?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_games_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      player_signal_topics: {
        Row: {
          topic: string
          user_id: string
        }
        Insert: {
          topic?: string
          user_id: string
        }
        Update: {
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_signal_topics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string
          created_at: string
          display_name: string
          id: string
          player_number: number
          preferences: Json
        }
        Insert: {
          avatar_url?: string
          created_at?: string
          display_name?: string
          id: string
          player_number?: number
          preferences?: Json
        }
        Update: {
          avatar_url?: string
          created_at?: string
          display_name?: string
          id?: string
          player_number?: number
          preferences?: Json
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: string
          user_id: string
        }
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_allowed: {
        Args: { p_actor: string; p_permission: string }
        Returns: boolean
      }
      admin_currency_set: {
        Args: { k: string; n: number; s: Json }
        Returns: Json
      }
      admin_currency_value: { Args: { k: string; s: Json }; Returns: number }
      admin_transaction: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_player: string
          p_request: string
        }
        Returns: Json
      }
      archive_game_codes: {
        Args: {
          p_actor: string
          p_code: string
          p_reason: string
          p_request: string
          p_used_only: boolean
        }
        Returns: Json
      }
      atomic_attack_history: { Args: never; Returns: Json }
      chat_mute_message: { Args: { p_player: string }; Returns: string }
      claim_game_event: {
        Args: { p_actor: string; p_event: string; p_request: string }
        Returns: Json
      }
      code_admin: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_request: string
        }
        Returns: Json
      }
      competition_admin: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_request: string
        }
        Returns: Json
      }
      competition_delete: {
        Args: { p_actor: string; p_comp: string; p_request: string }
        Returns: Json
      }
      competition_scores: {
        Args: { p_comp: string }
        Returns: {
          display_name: string
          player_id: string
          score: number
        }[]
      }
      credit_play_purchase: {
        Args: {
          p_order: string
          p_product: string
          p_test: boolean
          p_token: string
          p_user: string
        }
        Returns: Json
      }
      credit_tribe_damage: {
        Args: { p_actor: string; p_damage: number; p_monster: boolean }
        Returns: Json
      }
      game_access_check: {
        Args: {
          p_device: string
          p_email: string
          p_ip: string
          p_player: string
          p_ua: string
        }
        Returns: Json
      }
      game_auto_cleanup: { Args: never; Returns: undefined }
      game_background_transition: {
        Args: { at_ms: number; p: Json; request_id: string; s: Json }
        Returns: Json
      }
      game_ban_admin: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_player: string
          p_request: string
        }
        Returns: Json
      }
      game_fish_augment: { Args: { p_player: string; r: Json }; Returns: Json }
      game_fish_freshness: {
        Args: { k: string; now_ms: number; s: Json }
        Returns: number
      }
      game_fish_hour_price: {
        Args: { p_catalog: Json; p_hour: number; p_key: string }
        Returns: number
      }
      game_fish_quality: {
        Args: { now_ms: number; zero_ms: number }
        Returns: number
      }
      game_fish_reconcile: { Args: { now_ms: number; s: Json }; Returns: Json }
      game_refresh_fish_prices: { Args: never; Returns: undefined }
      game_seeded01: { Args: { p_seed: string }; Returns: number }
      game_shield: {
        Args: {
          p_action: string
          p_actor: string
          p_key: string
          p_request: string
        }
        Returns: Json
      }
      game_ship_capacity: { Args: { b: Json; c: Json }; Returns: number }
      game_ship_health: { Args: { b: Json; c: Json }; Returns: number }
      game_signup_blocked: {
        Args: { p_device: string; p_email: string; p_ip: string }
        Returns: boolean
      }
      game_task_completed: {
        Args: { c: Json; k: string; s: Json }
        Returns: boolean
      }
      game_task_definitions: { Args: never; Returns: Json }
      game_task_facts: { Args: { p_player: string; s: Json }; Returns: Json }
      game_toolbox_heal: { Args: { k: string }; Returns: number }
      game_transaction: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_player: string
          p_request: string
        }
        Returns: Json
      }
      game_transaction_core: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_player: string
          p_request: string
        }
        Returns: Json
      }
      game_transaction_inner: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_player: string
          p_request: string
        }
        Returns: Json
      }
      game_weapon_definition: { Args: { c: Json; k: string }; Returns: Json }
      get_my_signal_topic: { Args: never; Returns: string }
      gift_background: {
        Args: {
          p_actor: string
          p_bg: string
          p_request: string
          p_target: string
        }
        Returns: Json
      }
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      mark_play_purchase_consumed: {
        Args: { p_token: string }
        Returns: undefined
      }
      moderate_game_chat: {
        Args: {
          p_actor: string
          p_hours: number
          p_mute: boolean
          p_player: string
          p_reason: string
          p_request: string
        }
        Returns: Json
      }
      normalize_game_chat: { Args: { t: string }; Returns: string }
      open_lucky_box: {
        Args: { p_actor: string; p_request: string }
        Returns: Json
      }
      play_pack_credits: { Args: { p_product: string }; Returns: number }
      profile_name_key: { Args: { t: string }; Returns: string }
      redeem_game_code: {
        Args: { p_actor: string; p_code: string; p_request: string }
        Returns: Json
      }
      rental_ship: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_request: string
        }
        Returns: Json
      }
      send_game_chat: {
        Args: {
          p_actor: string
          p_channel: string
          p_request: string
          p_text: string
        }
        Returns: Json
      }
      shared_monster: {
        Args: {
          p_action: string
          p_actor: string
          p_max_hp: number
          p_payload: Json
          p_request: string
          p_scope: string
        }
        Returns: Json
      }
      signal_player: {
        Args: { p_kind: string; p_user: string }
        Returns: undefined
      }
      stop_game_steal: {
        Args: { p_actor: string; p_request: string; p_thief: string }
        Returns: Json
      }
      tribe_economy: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_request: string
        }
        Returns: Json
      }
      tribe_join_transaction: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_request: string
        }
        Returns: Json
      }
      tribe_transaction: {
        Args: {
          p_action: string
          p_actor: string
          p_payload: Json
          p_request: string
        }
        Returns: Json
      }
      upgrade_tribe_ship: {
        Args: { p_actor: string; p_boat: string; p_request: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
