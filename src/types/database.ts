
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "accounts": {
                  Row: {
                    "blocked_at": string | null,"blocked_by": string | null,"blocked_reason": string | null,"created_at": string,"display_name": string | null,"email": string | null,"id": string,"is_admin": boolean,"status": Database["public"]['Enums']["account_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_at"?: string | null,"blocked_by"?: string | null,"blocked_reason"?: string | null,"created_at"?: string,"display_name"?: string | null,"email"?: string | null,"id": string,"is_admin"?: boolean,"status"?: Database["public"]['Enums']["account_status"]
                  }
                  Update: {
                    "blocked_at"?: string | null,"blocked_by"?: string | null,"blocked_reason"?: string | null,"created_at"?: string,"display_name"?: string | null,"email"?: string | null,"id"?: string,"is_admin"?: boolean,"status"?: Database["public"]['Enums']["account_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "accounts_blocked_by_fkey"
      columns: ["blocked_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor": string | null,"after": Json | null,"before": Json | null,"created_at": string,"id": number,"reason": string | null,"row_id": string | null,"table_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"row_id"?: string | null,"table_name"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"row_id"?: string | null,"table_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_actor_fkey"
      columns: ["actor"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"blocked_emails": {
                  Row: {
                    "blocked_at": string,"blocked_by": string | null,"email": string,"person_id": string | null,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_at"?: string,"blocked_by"?: string | null,"email": string,"person_id"?: string | null,"reason": string
                  }
                  Update: {
                    "blocked_at"?: string,"blocked_by"?: string | null,"email"?: string,"person_id"?: string | null,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocked_emails_blocked_by_fkey"
      columns: ["blocked_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocked_emails_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocked_emails_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    }
                  ]
                },"claims": {
                  Row: {
                    "account_id": string,"created_at": string,"id": string,"message": string | null,"person_id": string,"position": Database["public"]['Enums']["football_position"] | null,"reject_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["claim_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"created_at"?: string,"id"?: string,"message"?: string | null,"person_id": string,"position"?: Database["public"]['Enums']["football_position"] | null,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["claim_status"]
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"id"?: string,"message"?: string | null,"person_id"?: string,"position"?: Database["public"]['Enums']["football_position"] | null,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["claim_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "claims_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "claims_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "claims_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "claims_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"football_profiles": {
                  Row: {
                    "bio": string | null,"card_crop": Json | null,"card_cutout_path": string | null,"card_photo_mode": Database["public"]['Enums']["card_photo_mode"],"card_version": number,"created_at": string,"person_id": string,"position": Database["public"]['Enums']["football_position"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"card_crop"?: Json | null,"card_cutout_path"?: string | null,"card_photo_mode"?: Database["public"]['Enums']["card_photo_mode"],"card_version"?: number,"created_at"?: string,"person_id": string,"position": Database["public"]['Enums']["football_position"],"updated_at"?: string
                  }
                  Update: {
                    "bio"?: string | null,"card_crop"?: Json | null,"card_cutout_path"?: string | null,"card_photo_mode"?: Database["public"]['Enums']["card_photo_mode"],"card_version"?: number,"created_at"?: string,"person_id"?: string,"position"?: Database["public"]['Enums']["football_position"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "football_profiles_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "football_profiles_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    }
                  ]
                },"football_ratings": {
                  Row: {
                    "appearances": number,"person_id": string,"rating": number | null,"total_points": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appearances": number,"person_id": string,"rating"?: number | null,"total_points": number,"updated_at"?: string
                  }
                  Update: {
                    "appearances"?: number,"person_id"?: string,"rating"?: number | null,"total_points"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "football_ratings_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "football_ratings_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    }
                  ]
                },"group_teams": {
                  Row: {
                    "group_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"team_id": string
                  }
                  Update: {
                    "group_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "v_standings"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "id": string,"name": string,"stage_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"stage_id": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"stage_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "created_at": string,"id": string,"invited_by": string | null,"person_id": string,"responded_at": string | null,"status": Database["public"]['Enums']["invite_status"],"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"invited_by"?: string | null,"person_id": string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["invite_status"],"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"invited_by"?: string | null,"person_id"?: string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["invite_status"],"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "invites_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"match_awards": {
                  Row: {
                    "match_id": string,"person_id": string,"type": Database["public"]['Enums']["match_award_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "match_id": string,"person_id": string,"type": Database["public"]['Enums']["match_award_type"]
                  }
                  Update: {
                    "match_id"?: string,"person_id"?: string,"type"?: Database["public"]['Enums']["match_award_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_awards_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_awards_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "v_match_conceded"
      referencedColumns: ["match_id"]
    },{
      foreignKeyName: "match_awards_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_awards_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    }
                  ]
                },"match_events": {
                  Row: {
                    "assist_person_id": string | null,"created_at": string,"created_by": string | null,"id": string,"match_id": string,"minute": number | null,"person_id": string,"team_id": string,"type": Database["public"]['Enums']["football_event"]
                  }
                  ComputedFields: never
                  Insert: {
                    "assist_person_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"match_id": string,"minute"?: number | null,"person_id": string,"team_id": string,"type": Database["public"]['Enums']["football_event"]
                  }
                  Update: {
                    "assist_person_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"match_id"?: string,"minute"?: number | null,"person_id"?: string,"team_id"?: string,"type"?: Database["public"]['Enums']["football_event"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_events_assist_person_id_fkey"
      columns: ["assist_person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_events_assist_person_id_fkey"
      columns: ["assist_person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "match_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_events_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_events_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "v_match_conceded"
      referencedColumns: ["match_id"]
    },{
      foreignKeyName: "match_events_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_events_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "match_events_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"match_lineups": {
                  Row: {
                    "appeared": boolean,"is_starter": boolean,"jersey_number": number | null,"match_id": string,"person_id": string,"position": Database["public"]['Enums']["football_position"],"sheet_order": number,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appeared"?: boolean,"is_starter": boolean,"jersey_number"?: number | null,"match_id": string,"person_id": string,"position": Database["public"]['Enums']["football_position"],"sheet_order": number,"team_id": string
                  }
                  Update: {
                    "appeared"?: boolean,"is_starter"?: boolean,"jersey_number"?: number | null,"match_id"?: string,"person_id"?: string,"position"?: Database["public"]['Enums']["football_position"],"sheet_order"?: number,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_lineups_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_lineups_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "v_match_conceded"
      referencedColumns: ["match_id"]
    },{
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "match_lineups_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"match_player_stats": {
                  Row: {
                    "clean_sheet_override": boolean | null,"match_id": string,"person_id": string,"saves": number
                  }
                  ComputedFields: never
                  Insert: {
                    "clean_sheet_override"?: boolean | null,"match_id": string,"person_id": string,"saves"?: number
                  }
                  Update: {
                    "clean_sheet_override"?: boolean | null,"match_id"?: string,"person_id"?: string,"saves"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_player_stats_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_player_stats_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "v_match_conceded"
      referencedColumns: ["match_id"]
    },{
      foreignKeyName: "match_player_stats_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_player_stats_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    }
                  ]
                },"match_team_sheets": {
                  Row: {
                    "entered_at": string,"entered_by": string | null,"match_id": string,"photo_path": string | null,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "entered_at"?: string,"entered_by"?: string | null,"match_id": string,"photo_path"?: string | null,"team_id": string
                  }
                  Update: {
                    "entered_at"?: string,"entered_by"?: string | null,"match_id"?: string,"photo_path"?: string | null,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_team_sheets_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_team_sheets_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_team_sheets_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "v_match_conceded"
      referencedColumns: ["match_id"]
    },{
      foreignKeyName: "match_team_sheets_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "away_pens": number | null,"away_score": number,"away_team_id": string | null,"created_at": string,"finished_at": string | null,"finished_by": string | null,"group_id": string | null,"home_pens": number | null,"home_score": number,"home_team_id": string | null,"id": string,"kickoff_at": string | null,"match_no": number | null,"next_match_id": string | null,"next_match_side": Database["public"]['Enums']["match_side"] | null,"round_label": string | null,"round_no": number | null,"stage_id": string,"started_at": string | null,"status": Database["public"]['Enums']["match_status"],"tournament_id": string,"updated_at": string,"venue": string | null,"winner_team_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "away_pens"?: number | null,"away_score"?: number,"away_team_id"?: string | null,"created_at"?: string,"finished_at"?: string | null,"finished_by"?: string | null,"group_id"?: string | null,"home_pens"?: number | null,"home_score"?: number,"home_team_id"?: string | null,"id"?: string,"kickoff_at"?: string | null,"match_no"?: number | null,"next_match_id"?: string | null,"next_match_side"?: Database["public"]['Enums']["match_side"] | null,"round_label"?: string | null,"round_no"?: number | null,"stage_id": string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["match_status"],"tournament_id": string,"updated_at"?: string,"venue"?: string | null,"winner_team_id"?: string | null
                  }
                  Update: {
                    "away_pens"?: number | null,"away_score"?: number,"away_team_id"?: string | null,"created_at"?: string,"finished_at"?: string | null,"finished_by"?: string | null,"group_id"?: string | null,"home_pens"?: number | null,"home_score"?: number,"home_team_id"?: string | null,"id"?: string,"kickoff_at"?: string | null,"match_no"?: number | null,"next_match_id"?: string | null,"next_match_side"?: Database["public"]['Enums']["match_side"] | null,"round_label"?: string | null,"round_no"?: number | null,"stage_id"?: string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["match_status"],"tournament_id"?: string,"updated_at"?: string,"venue"?: string | null,"winner_team_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_finished_by_fkey"
      columns: ["finished_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "v_standings"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "matches_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_next_match_id_fkey"
      columns: ["next_match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_next_match_id_fkey"
      columns: ["next_match_id"]
isOneToOne: false
      referencedRelation: "v_match_conceded"
      referencedColumns: ["match_id"]
    },{
      foreignKeyName: "matches_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_winner_team_id_fkey"
      columns: ["winner_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"operation_keys": {
                  Row: {
                    "actor": string,"created_at": string,"key": string,"operation": string,"result": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor": string,"created_at"?: string,"key": string,"operation": string,"result"?: Json | null
                  }
                  Update: {
                    "actor"?: string,"created_at"?: string,"key"?: string,"operation"?: string,"result"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "operation_keys_actor_fkey"
      columns: ["actor"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"people": {
                  Row: {
                    "account_id": string | null,"batch_year": number | null,"created_at": string,"created_by": string | null,"delete_reason": string | null,"deleted_at": string | null,"deleted_by": string | null,"full_name": string,"id": string,"nickname": string | null,"photo_path": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"batch_year"?: number | null,"created_at"?: string,"created_by"?: string | null,"delete_reason"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"full_name": string,"id"?: string,"nickname"?: string | null,"photo_path"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "account_id"?: string | null,"batch_year"?: number | null,"created_at"?: string,"created_by"?: string | null,"delete_reason"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"full_name"?: string,"id"?: string,"nickname"?: string | null,"photo_path"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "people_account_id_fkey"
      columns: ["account_id"]
isOneToOne: true
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "people_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "people_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"people_private": {
                  Row: {
                    "person_id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "person_id": string,"phone"?: string | null
                  }
                  Update: {
                    "person_id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "people_private_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "people_private_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    }
                  ]
                },"profile_reports": {
                  Row: {
                    "action_taken": string | null,"created_at": string,"id": string,"note": string | null,"person_id": string,"reason": Database["public"]['Enums']["report_reason"],"reported_by": string,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "action_taken"?: string | null,"created_at"?: string,"id"?: string,"note"?: string | null,"person_id": string,"reason": Database["public"]['Enums']["report_reason"],"reported_by": string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Update: {
                    "action_taken"?: string | null,"created_at"?: string,"id"?: string,"note"?: string | null,"person_id"?: string,"reason"?: Database["public"]['Enums']["report_reason"],"reported_by"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_reports_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_reports_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "profile_reports_reported_by_fkey"
      columns: ["reported_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"rating_config": {
                  Row: {
                    "sport": Database["public"]['Enums']["sport"],"updated_at": string,"updated_by": string | null,"weights": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "sport": Database["public"]['Enums']["sport"],"updated_at"?: string,"updated_by"?: string | null,"weights": NonNullable<Json>
                  }
                  Update: {
                    "sport"?: Database["public"]['Enums']["sport"],"updated_at"?: string,"updated_by"?: string | null,"weights"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "rating_config_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"stages": {
                  Row: {
                    "id": string,"name": string,"order_no": number,"tournament_id": string,"type": Database["public"]['Enums']["stage_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"order_no": number,"tournament_id": string,"type": Database["public"]['Enums']["stage_type"]
                  }
                  Update: {
                    "id"?: string,"name"?: string,"order_no"?: number,"tournament_id"?: string,"type"?: Database["public"]['Enums']["stage_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "stages_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"team_members": {
                  Row: {
                    "added_by": string | null,"end_reason": Database["public"]['Enums']["membership_end"] | null,"id": string,"jersey_number": number | null,"joined_at": string,"left_at": string | null,"person_id": string,"sport": Database["public"]['Enums']["sport"],"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"end_reason"?: Database["public"]['Enums']["membership_end"] | null,"id"?: string,"jersey_number"?: number | null,"joined_at"?: string,"left_at"?: string | null,"person_id": string,"sport": Database["public"]['Enums']["sport"],"team_id": string
                  }
                  Update: {
                    "added_by"?: string | null,"end_reason"?: Database["public"]['Enums']["membership_end"] | null,"id"?: string,"jersey_number"?: number | null,"joined_at"?: string,"left_at"?: string | null,"person_id"?: string,"sport"?: Database["public"]['Enums']["sport"],"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_members_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "team_members_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "captain_person_id": string | null,"created_at": string,"id": string,"jersey_path": string | null,"logo_path": string | null,"name": string,"owner_person_id": string,"primary_color": string,"reject_reason": string | null,"requested_by": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"short_name": string,"sport": Database["public"]['Enums']["sport"],"status": Database["public"]['Enums']["team_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "captain_person_id"?: string | null,"created_at"?: string,"id"?: string,"jersey_path"?: string | null,"logo_path"?: string | null,"name": string,"owner_person_id": string,"primary_color"?: string,"reject_reason"?: string | null,"requested_by"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"short_name": string,"sport"?: Database["public"]['Enums']["sport"],"status"?: Database["public"]['Enums']["team_status"],"updated_at"?: string
                  }
                  Update: {
                    "captain_person_id"?: string | null,"created_at"?: string,"id"?: string,"jersey_path"?: string | null,"logo_path"?: string | null,"name"?: string,"owner_person_id"?: string,"primary_color"?: string,"reject_reason"?: string | null,"requested_by"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"short_name"?: string,"sport"?: Database["public"]['Enums']["sport"],"status"?: Database["public"]['Enums']["team_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_captain_person_id_fkey"
      columns: ["captain_person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_captain_person_id_fkey"
      columns: ["captain_person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "teams_owner_person_id_fkey"
      columns: ["owner_person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_owner_person_id_fkey"
      columns: ["owner_person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "teams_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"tournament_awards": {
                  Row: {
                    "award": string,"note": string | null,"person_id": string,"tournament_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "award": string,"note"?: string | null,"person_id": string,"tournament_id": string
                  }
                  Update: {
                    "award"?: string,"note"?: string | null,"person_id"?: string,"tournament_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tournament_awards_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tournament_awards_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "tournament_awards_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"tournament_teams": {
                  Row: {
                    "team_id": string,"tournament_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "team_id": string,"tournament_id": string
                  }
                  Update: {
                    "team_id"?: string,"tournament_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tournament_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tournament_teams_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"tournaments": {
                  Row: {
                    "banner_path": string | null,"created_at": string,"created_by": string | null,"end_date": string | null,"id": string,"logo_path": string | null,"match_minutes": number,"name": string,"players_on_field": number,"points_draw": number,"points_loss": number,"points_win": number,"season_year": number,"slug": string,"sport": Database["public"]['Enums']["sport"],"squad_size": number,"start_date": string | null,"status": Database["public"]['Enums']["tournament_status"],"tiebreakers": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "banner_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"end_date"?: string | null,"id"?: string,"logo_path"?: string | null,"match_minutes"?: number,"name": string,"players_on_field"?: number,"points_draw"?: number,"points_loss"?: number,"points_win"?: number,"season_year": number,"slug": string,"sport"?: Database["public"]['Enums']["sport"],"squad_size"?: number,"start_date"?: string | null,"status"?: Database["public"]['Enums']["tournament_status"],"tiebreakers"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "banner_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"end_date"?: string | null,"id"?: string,"logo_path"?: string | null,"match_minutes"?: number,"name"?: string,"players_on_field"?: number,"points_draw"?: number,"points_loss"?: number,"points_win"?: number,"season_year"?: number,"slug"?: string,"sport"?: Database["public"]['Enums']["sport"],"squad_size"?: number,"start_date"?: string | null,"status"?: Database["public"]['Enums']["tournament_status"],"tiebreakers"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tournaments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "v_leaderboards": {
                  Row: {
                    "category": string | null,"person_id": string,"rank": number | null,"sort_order": number | null,"team_id": string | null,"tournament_id": string,"value": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "matches_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"v_match_conceded": {
                  Row: {
                    "conceded": number | null,"goals_for": number | null,"match_id": string,"opponent_team_id": string | null,"team_id": string | null,"tournament_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "matches_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"v_player_career_stats": {
                  Row: {
                    "appearances": number | null,"assists": number | null,"best_defender": number | null,"clean_sheets": number | null,"goals": number | null,"goals_plus_assists": number | null,"motm": number | null,"person_id": string,"reds": number | null,"saves": number | null,"starts": number | null,"wins": number | null,"yellows": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    }
                  ]
                },"v_player_match_stats": {
                  Row: {
                    "assists": number | null,"best_defender": boolean | null,"clean_sheet": boolean | null,"finished_at": string | null,"goals": number | null,"goals_against": number | null,"goals_for": number | null,"is_starter": boolean,"match_id": string,"motm": boolean | null,"opponent_team_id": string | null,"own_goals": number | null,"person_id": string,"position": Database["public"]['Enums']["football_position"],"reds": number | null,"result": string | null,"saves": number | null,"team_id": string,"tournament_id": string,"won": boolean | null,"yellows": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "match_lineups_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_lineups_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "v_match_conceded"
      referencedColumns: ["match_id"]
    },{
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "match_lineups_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"v_player_teams": {
                  Row: {
                    "current_team_id": string | null,"person_id": string,"previous_team_ids": (string)[] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "team_members_team_id_fkey"
      columns: ["current_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"v_player_tournament_stats": {
                  Row: {
                    "appearances": number | null,"assists": number | null,"best_defender": number | null,"clean_sheets": number | null,"goals": number | null,"goals_plus_assists": number | null,"motm": number | null,"person_id": string,"reds": number | null,"saves": number | null,"starts": number | null,"team_id": string | null,"tournament_id": string,"wins": number | null,"yellows": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_lineups_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "v_player_teams"
      referencedColumns: ["person_id"]
    },{
      foreignKeyName: "matches_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"v_standings": {
                  Row: {
                    "drawn": number | null,"goal_diff": number | null,"goals_against": number | null,"goals_for": number | null,"group_id": string,"lost": number | null,"played": number | null,"points": number | null,"rank": number | null,"sort_order": number | null,"stage_id": string,"team_id": string | null,"tournament_id": string,"won": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "groups_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stages_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "add_unclaimed_player":
{ Args: { "p_batch_year": number,"p_full_name": string,"p_jersey_number": number,"p_position": Database["public"]['Enums']["football_position"],"p_team_id": string }; Returns: string
                           },
"admin_audit_entries":
{ Args: { "p_actor_id"?: string,"p_before_id"?: number,"p_match_id"?: string,"p_page_size"?: number,"p_person_id"?: string }; Returns: {
              "action": string,"actor": string,"actor_email": string,"actor_name": string,"after": Json,"before": Json,"created_at": string,"id": number,"reason": string,"row_id": string,"table_name": string
            }[]
                           },
"admin_blocked_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "blocked_at": string,"blocked_by_name": string,"email": string,"person_deleted": boolean,"person_id": string,"person_name": string,"reason": string
            }[]
                           },
"admin_create_person":
{ Args: { "p_batch_year": number,"p_full_name": string,"p_phone": string }; Returns: string
                           },
"admin_create_team":
{ Args: { "p_jersey_path": string,"p_logo_path": string,"p_name": string,"p_owner_person_id": string,"p_primary_color": string,"p_short_name": string }; Returns: string
                           },
"admin_delete_profile":
{ Args: { "p_person_id": string,"p_reason": string }; Returns: undefined
                           },
"admin_dismiss_reports":
{ Args: { "p_person_id": string,"p_reason": string }; Returns: number
                           },
"admin_remove_photo":
{ Args: { "p_person_id": string,"p_reason": string }; Returns: undefined
                           },
"admin_set_admin":
{ Args: { "p_account_id": string,"p_is_admin": boolean,"p_reason": string }; Returns: undefined
                           },
"admin_unblock_email":
{ Args: { "p_email": string,"p_reason": string }; Returns: undefined
                           },
"admin_unlink_and_block":
{ Args: { "p_person_id": string,"p_reason": string }; Returns: undefined
                           },
"admin_update_person":
{ Args: { "p_batch_year": number,"p_bio": string,"p_full_name": string,"p_nickname": string,"p_person_id": string,"p_phone": string,"p_position": Database["public"]['Enums']["football_position"],"p_reason": string }; Returns: undefined
                           },
"app_timezone":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"can_manage_team":
{ Args: { "p_team_id": string }; Returns: boolean
                           },
"cancel_invite":
{ Args: { "p_invite_id": string }; Returns: undefined
                           },
"cancel_match":
{ Args: { "p_match_id": string,"p_operation_key"?: string,"p_reason": string }; Returns: Json
                           },
"cancel_my_claim":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"copy_last_lineup":
{ Args: { "p_match_id": string,"p_operation_key"?: string,"p_team_id": string }; Returns: Json
                           },
"create_football_id":
{ Args: { "p_batch_year": number,"p_full_name": string,"p_nickname": string,"p_phone": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: string
                           },
"create_match":
{ Args: { "p_away_team_id": string,"p_group_id": string,"p_home_team_id": string,"p_kickoff_at": string,"p_match_no": number,"p_next_match_id": string,"p_next_match_side": Database["public"]['Enums']["match_side"],"p_round_label": string,"p_round_no": number,"p_stage_id": string,"p_tournament_id": string,"p_venue": string }; Returns: string
                           },
"current_football_team":
{ Args: { "p_person_id": string }; Returns: string
                           },
"delete_event":
{ Args: { "p_event_id": string,"p_operation_key"?: string }; Returns: Json
                           },
"delete_match":
{ Args: { "p_match_id": string }; Returns: undefined
                           },
"finish_match":
{ Args: { "p_match_id": string,"p_operation_key"?: string,"p_payload"?: Json }; Returns: Json
                           },
"group_standings":
{ Args: { "p_group_id": string }; Returns: {
              "drawn": number,"goal_diff": number,"goals_against": number,"goals_for": number,"lost": number,"played": number,"points": number,"rank": number,"sort_order": number,"team_id": string,"won": number
            }[]
                           },
"group_visible":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"invite_player":
{ Args: { "p_person_id": string,"p_team_id": string }; Returns: string
                           },
"is_active":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_team_captain":
{ Args: { "p_team_id": string }; Returns: boolean
                           },
"is_team_owner":
{ Args: { "p_team_id": string }; Returns: boolean
                           },
"leave_team":
{ Args: { "p_team_id": string }; Returns: undefined
                           },
"match_visible":
{ Args: { "p_match_id": string }; Returns: boolean
                           },
"merge_people":
{ Args: { "p_drop_id": string,"p_keep_id": string,"p_reason": string }; Returns: Json
                           },
"merge_people_preview":
{ Args: { "p_drop_id": string,"p_keep_id": string }; Returns: Json
                           },
"my_person_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"record_event":
{ Args: { "p_assist_person_id"?: string,"p_match_id": string,"p_minute"?: number,"p_operation_key"?: string,"p_person_id": string,"p_team_id": string,"p_type": Database["public"]['Enums']["football_event"] }; Returns: Json
                           },
"register_team":
{ Args: { "p_jersey_path": string,"p_logo_path": string,"p_name": string,"p_primary_color": string,"p_short_name": string }; Returns: string
                           },
"remove_member":
{ Args: { "p_person_id": string,"p_team_id": string }; Returns: undefined
                           },
"reopen_match":
{ Args: { "p_match_id": string,"p_operation_key"?: string,"p_reason": string }; Returns: Json
                           },
"report_profile":
{ Args: { "p_note"?: string,"p_person_id": string,"p_reason": Database["public"]['Enums']["report_reason"] }; Returns: string
                           },
"respond_invite":
{ Args: { "p_accept": boolean,"p_invite_id": string }; Returns: undefined
                           },
"review_claim":
{ Args: { "p_approve": boolean,"p_claim_id": string,"p_reason": string }; Returns: undefined
                           },
"review_team":
{ Args: { "p_approve": boolean,"p_reason": string,"p_team_id": string }; Returns: undefined
                           },
"reviewable_claims":
{ Args: { "p_team_id": string }; Returns: {
              "claim_id": string,"claim_position": Database["public"]['Enums']["football_position"],"claimant_email": string,"claimant_name": string,"created_at": string,"message": string,"person_batch_year": number,"person_id": string,"person_name": string,"person_photo_path": string,"person_position": Database["public"]['Enums']["football_position"],"person_team_id": string
            }[]
                           },
"save_team_sheet":
{ Args: { "p_jersey_numbers": (number)[],"p_match_id": string,"p_operation_key"?: string,"p_photo_path"?: string,"p_positions"?: (Database["public"]['Enums']["football_position"])[],"p_team_id": string }; Returns: Json
                           },
"set_captain":
{ Args: { "p_person_id": string,"p_team_id": string }; Returns: undefined
                           },
"set_card_photo":
{ Args: { "p_crop": Json,"p_cutout_path": string,"p_mode": Database["public"]['Enums']["card_photo_mode"],"p_person_id": string,"p_photo_path": string }; Returns: undefined
                           },
"set_jersey":
{ Args: { "p_number": number,"p_person_id": string,"p_team_id": string }; Returns: undefined
                           },
"set_player_position":
{ Args: { "p_person_id": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: undefined
                           },
"stage_visible":
{ Args: { "p_stage_id": string }; Returns: boolean
                           },
"start_match":
{ Args: { "p_match_id": string,"p_operation_key"?: string }; Returns: Json
                           },
"submit_claim":
{ Args: { "p_message": string,"p_person_id": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: string
                           },
"tournament_publish_problems":
{ Args: { "p_tournament_id": string }; Returns: (string)[]
                           },
"tournament_visible":
{ Args: { "p_tournament_id": string }; Returns: boolean
                           },
"update_event":
{ Args: { "p_assist_person_id"?: string,"p_event_id": string,"p_minute"?: number,"p_operation_key"?: string,"p_person_id": string,"p_type": Database["public"]['Enums']["football_event"] }; Returns: Json
                           },
"update_match":
{ Args: { "p_away_team_id": string,"p_group_id": string,"p_home_team_id": string,"p_kickoff_at": string,"p_match_id": string,"p_match_no": number,"p_next_match_id": string,"p_next_match_side": Database["public"]['Enums']["match_side"],"p_round_label": string,"p_round_no": number,"p_stage_id": string,"p_venue": string }; Returns: undefined
                           },
"update_my_profile":
{ Args: { "p_batch_year": number,"p_bio": string,"p_full_name": string,"p_nickname": string,"p_phone": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: undefined
                           },
"update_team":
{ Args: { "p_jersey_path": string,"p_logo_path": string,"p_name": string,"p_primary_color": string,"p_short_name": string,"p_team_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"blocked","card_photo_mode": "cutout"|"original","claim_status": "pending"|"approved"|"rejected"|"cancelled","football_event": "goal"|"own_goal"|"yellow_card"|"red_card","football_position": "GK"|"DEF"|"MID"|"FWD","invite_status": "pending"|"accepted"|"declined"|"cancelled","match_award_type": "motm"|"best_defender","match_side": "home"|"away","match_status": "scheduled"|"live"|"finished"|"cancelled","membership_end": "left"|"removed"|"merged","report_reason": "fake_or_impersonation"|"inappropriate_photo"|"other","report_status": "open"|"dismissed"|"actioned","sport": "football"|"cricket","stage_type": "league"|"knockout","team_status": "pending"|"active"|"rejected"|"archived","tournament_status": "draft"|"upcoming"|"live"|"completed"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_status": ["active", "blocked"],"card_photo_mode": ["cutout", "original"],"claim_status": ["pending", "approved", "rejected", "cancelled"],"football_event": ["goal", "own_goal", "yellow_card", "red_card"],"football_position": ["GK", "DEF", "MID", "FWD"],"invite_status": ["pending", "accepted", "declined", "cancelled"],"match_award_type": ["motm", "best_defender"],"match_side": ["home", "away"],"match_status": ["scheduled", "live", "finished", "cancelled"],"membership_end": ["left", "removed", "merged"],"report_reason": ["fake_or_impersonation", "inappropriate_photo", "other"],"report_status": ["open", "dismissed", "actioned"],"sport": ["football", "cricket"],"stage_type": ["league", "knockout"],"team_status": ["pending", "active", "rejected", "archived"],"tournament_status": ["draft", "upcoming", "live", "completed"]
          }
        }
} as const
