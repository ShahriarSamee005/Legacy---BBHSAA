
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
      foreignKeyName: "invites_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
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
      foreignKeyName: "teams_owner_person_id_fkey"
      columns: ["owner_person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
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
            [_ in never]: never
          }
          Functions: {
            "add_unclaimed_player":
{ Args: { "p_batch_year": number,"p_full_name": string,"p_jersey_number": number,"p_position": Database["public"]['Enums']["football_position"],"p_team_id": string }; Returns: string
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
"admin_remove_photo":
{ Args: { "p_person_id": string,"p_reason": string }; Returns: undefined
                           },
"admin_unblock_email":
{ Args: { "p_email": string,"p_reason": string }; Returns: undefined
                           },
"admin_unlink_and_block":
{ Args: { "p_person_id": string,"p_reason": string }; Returns: undefined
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
"cancel_my_claim":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"create_football_id":
{ Args: { "p_batch_year": number,"p_full_name": string,"p_nickname": string,"p_phone": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: string
                           },
"current_football_team":
{ Args: { "p_person_id": string }; Returns: string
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
"my_person_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"register_team":
{ Args: { "p_jersey_path": string,"p_logo_path": string,"p_name": string,"p_primary_color": string,"p_short_name": string }; Returns: string
                           },
"remove_member":
{ Args: { "p_person_id": string,"p_team_id": string }; Returns: undefined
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
"submit_claim":
{ Args: { "p_message": string,"p_person_id": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: string
                           },
"tournament_visible":
{ Args: { "p_tournament_id": string }; Returns: boolean
                           },
"update_my_profile":
{ Args: { "p_batch_year": number,"p_bio": string,"p_full_name": string,"p_nickname": string,"p_phone": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: undefined
                           },
"update_team":
{ Args: { "p_jersey_path": string,"p_logo_path": string,"p_name": string,"p_primary_color": string,"p_short_name": string,"p_team_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"blocked","card_photo_mode": "cutout"|"original","claim_status": "pending"|"approved"|"rejected"|"cancelled","football_position": "GK"|"DEF"|"MID"|"FWD","invite_status": "pending"|"accepted"|"declined"|"cancelled","membership_end": "left"|"removed"|"merged","sport": "football"|"cricket","stage_type": "league"|"knockout","team_status": "pending"|"active"|"rejected"|"archived","tournament_status": "draft"|"upcoming"|"live"|"completed"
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
            "account_status": ["active", "blocked"],"card_photo_mode": ["cutout", "original"],"claim_status": ["pending", "approved", "rejected", "cancelled"],"football_position": ["GK", "DEF", "MID", "FWD"],"invite_status": ["pending", "accepted", "declined", "cancelled"],"membership_end": ["left", "removed", "merged"],"sport": ["football", "cricket"],"stage_type": ["league", "knockout"],"team_status": ["pending", "active", "rejected", "archived"],"tournament_status": ["draft", "upcoming", "live", "completed"]
          }
        }
} as const
