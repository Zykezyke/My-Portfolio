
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
            "categories": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"media": {
                  Row: {
                    "alt": string,"bucket": string,"caption": string,"captions_vtt": string | null,"created_at": string,"filename": string,"height": number | null,"id": string,"kind": string,"mime": string,"owner_id": string,"path": string,"poster_id": string | null,"size": number,"updated_at": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string,"bucket"?: never,"caption"?: string,"captions_vtt"?: string | null,"created_at"?: string,"filename": string,"height"?: number | null,"id"?: string,"kind": string,"mime"?: string,"owner_id"?: string,"path": string,"poster_id"?: string | null,"size"?: number,"updated_at"?: string,"width"?: number | null
                  }
                  Update: {
                    "alt"?: string,"bucket"?: never,"caption"?: string,"captions_vtt"?: string | null,"created_at"?: string,"filename"?: string,"height"?: number | null,"id"?: string,"kind"?: string,"mime"?: string,"owner_id"?: string,"path"?: string,"poster_id"?: string | null,"size"?: number,"updated_at"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "media_poster_id_fkey"
      columns: ["poster_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    }
                  ]
                },"post_categories": {
                  Row: {
                    "category_id": string,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"post_id": string
                  }
                  Update: {
                    "category_id"?: string,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_categories_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_drafts": {
                  Row: {
                    "content": NonNullable<Json>,"post_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"post_id": string,"updated_at"?: string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"post_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_drafts_post_id_fkey"
      columns: ["post_id"]
isOneToOne: true
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_media": {
                  Row: {
                    "media_id": string,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "media_id": string,"post_id": string
                  }
                  Update: {
                    "media_id"?: string,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_media_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_media_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_pins": {
                  Row: {
                    "place": string,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "place": string,"post_id": string
                  }
                  Update: {
                    "place"?: string,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_pins_post_id_fkey"
      columns: ["post_id"]
isOneToOne: true
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_sections": {
                  Row: {
                    "post_id": string,"section_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "post_id": string,"section_id": string
                  }
                  Update: {
                    "post_id"?: string,"section_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_sections_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_sections_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "sections"
      referencedColumns: ["id"]
    }
                  ]
                },"post_tags": {
                  Row: {
                    "post_id": string,"tag_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "post_id": string,"tag_id": string
                  }
                  Update: {
                    "post_id"?: string,"tag_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_tags_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "blade": string,"body": string,"cover_id": string | null,"created_at": string,"excerpt": string,"id": string,"owner_id": string,"published_at": string | null,"slug": string | null,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blade"?: string,"body"?: string,"cover_id"?: string | null,"created_at"?: string,"excerpt"?: string,"id"?: string,"owner_id"?: string,"published_at"?: string | null,"slug"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Update: {
                    "blade"?: string,"body"?: string,"cover_id"?: string | null,"created_at"?: string,"excerpt"?: string,"id"?: string,"owner_id"?: string,"published_at"?: string | null,"slug"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_cover_id_fkey"
      columns: ["cover_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    }
                  ]
                },"sections": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tags": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"trial_records": {
                  Row: {
                    "blade": string,"category": string,"created_at": string,"id": string,"name": string,"player": string,"rules": number,"seed": number,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "blade": string,"category": string,"created_at"?: string,"id"?: string,"name": string,"player": string,"rules": number,"seed": number,"value": number
                  }
                  Update: {
                    "blade"?: string,"category"?: string,"created_at"?: string,"id"?: string,"name"?: string,"player"?: string,"rules"?: number,"seed"?: number,"value"?: number
                  }
                  Relationships: [
                    
                  ]
                },"trial_scores": {
                  Row: {
                    "blade": string,"created_at": string,"id": string,"level": number,"name": string,"player": string,"rules": number,"score": number,"seed": number
                  }
                  ComputedFields: never
                  Insert: {
                    "blade": string,"created_at"?: string,"id"?: string,"level": number,"name": string,"player": string,"rules": number,"score": number,"seed": number
                  }
                  Update: {
                    "blade"?: string,"created_at"?: string,"id"?: string,"level"?: number,"name"?: string,"player"?: string,"rules"?: number,"score"?: number,"seed"?: number
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "blog_access":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"claim_name_for":
{ Args: { "key": string,"name": string,"who": string }; Returns: string
                           },
"forget_device":
{ Args: { "device": string }; Returns: undefined
                           },
"pin_post":
{ Args: { "place": string,"post"?: string }; Returns: undefined
                           },
"save_post":
{ Args: { "content": Json,"expected"?: string,"post": string }; Returns: {
              "blade": string,
"body": string,
"cover_id": string | null,
"created_at": string,
"excerpt": string,
"id": string,
"owner_id": string,
"published_at": string | null,
"slug": string | null,
"status": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "posts"
        isOneToOne: true
        isSetofReturn: false
      } },
"trial_admit":
{ Args: { "who": string }; Returns: boolean
                           },
"trial_post":
{ Args: { "blade": string,"key": string,"level": number,"name": string,"rules": number,"score": number,"seed": number }; Returns: number
                           },
"trial_record":
{ Args: { "blade": string,"key": string,"name": string,"results": Json,"rules": number,"seed": number }; Returns: Json
                           },
"trust_device":
{ Args: { "key": string,"name": string }; Returns: undefined
                           },
"trusted_devices":
{ Args: Record<PropertyKey, never>; Returns: {
              "here": boolean,"id": string,"name": string,"used_at": string
            }[]
                           },
"use_trusted_device":
{ Args: { "key": string }; Returns: boolean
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
            
          }
        }
} as const
