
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
                    "account_id": string,"created_at": string,"id": string,"message": string | null,"person_id": string,"reject_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["claim_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"created_at"?: string,"id"?: string,"message"?: string | null,"person_id": string,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["claim_status"]
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"id"?: string,"message"?: string | null,"person_id"?: string,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["claim_status"]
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
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_blocked_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "blocked_at": string,"blocked_by_name": string,"email": string,"person_deleted": boolean,"person_id": string,"person_name": string,"reason": string
            }[]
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
"create_football_id":
{ Args: { "p_batch_year": number,"p_full_name": string,"p_nickname": string,"p_phone": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: string
                           },
"is_active":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_person_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"set_card_photo":
{ Args: { "p_crop": Json,"p_cutout_path": string,"p_mode": Database["public"]['Enums']["card_photo_mode"],"p_person_id": string,"p_photo_path": string }; Returns: undefined
                           },
"update_my_profile":
{ Args: { "p_batch_year": number,"p_bio": string,"p_full_name": string,"p_nickname": string,"p_phone": string,"p_position": Database["public"]['Enums']["football_position"] }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"blocked","card_photo_mode": "cutout"|"original","claim_status": "pending"|"approved"|"rejected"|"cancelled","football_position": "GK"|"DEF"|"MID"|"FWD"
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
            "account_status": ["active", "blocked"],"card_photo_mode": ["cutout", "original"],"claim_status": ["pending", "approved", "rejected", "cancelled"],"football_position": ["GK", "DEF", "MID", "FWD"]
          }
        }
} as const
