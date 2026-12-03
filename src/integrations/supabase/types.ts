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
      animals: {
        Row: {
          active: boolean
          animal_rg: string | null
          birth_date: string | null
          breed_id: string | null
          coat_id: string | null
          created_at: string
          has_pedigree: boolean | null
          id: string
          microchip: string | null
          name: string
          neutered: boolean | null
          notes: string | null
          origin_id: string | null
          pedigree_number: string | null
          photo_path: string | null
          sex: string | null
          size_id: string | null
          species: string
          tags: string[]
          tutor_id: string
          updated_at: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          animal_rg?: string | null
          birth_date?: string | null
          breed_id?: string | null
          coat_id?: string | null
          created_at?: string
          has_pedigree?: boolean | null
          id?: string
          microchip?: string | null
          name: string
          neutered?: boolean | null
          notes?: string | null
          origin_id?: string | null
          pedigree_number?: string | null
          photo_path?: string | null
          sex?: string | null
          size_id?: string | null
          species: string
          tags?: string[]
          tutor_id: string
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          active?: boolean
          animal_rg?: string | null
          birth_date?: string | null
          breed_id?: string | null
          coat_id?: string | null
          created_at?: string
          has_pedigree?: boolean | null
          id?: string
          microchip?: string | null
          name?: string
          neutered?: boolean | null
          notes?: string | null
          origin_id?: string | null
          pedigree_number?: string | null
          photo_path?: string | null
          sex?: string | null
          size_id?: string | null
          species?: string
          tags?: string[]
          tutor_id?: string
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "animals_breed_id_fkey"
            columns: ["breed_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animals_coat_id_fkey"
            columns: ["coat_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animals_origin_id_fkey"
            columns: ["origin_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animals_size_id_fkey"
            columns: ["size_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animals_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          active: boolean
          created_at: string
          id: string
          kind: string
          name: string
          species: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          kind: string
          name: string
          species?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          name?: string
          species?: string | null
        }
        Relationships: []
      }
      settings: {
        Row: {
          avg_minutes: number
          daily_limit: number | null
          id: number
        }
        ComputedFields: never
        Insert: {
          avg_minutes?: number
          daily_limit?: number | null
          id?: number
        }
        Update: {
          avg_minutes?: number
          daily_limit?: number | null
          id?: number
        }
        Relationships: []
      }
      tickets: {
        Row: {
          access_token: string
          animal_id: string | null
          animal_name: string
          called_at: string | null
          cep: string
          code: string
          cpf: string
          created_at: string
          doc_path: string | null
          finished_at: string | null
          id: string
          neighborhood: string
          number: string
          phone: string
          service: string
          species: string
          status: string
          street: string
          tutor_id: string | null
          tutor_name: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          animal_id?: string | null
          animal_name: string
          called_at?: string | null
          cep: string
          code: string
          cpf: string
          created_at?: string
          doc_path?: string | null
          finished_at?: string | null
          id?: string
          neighborhood: string
          number: string
          phone: string
          service: string
          species: string
          status?: string
          street: string
          tutor_id?: string | null
          tutor_name: string
        }
        Update: {
          access_token?: string
          animal_id?: string | null
          animal_name?: string
          called_at?: string | null
          cep?: string
          code?: string
          cpf?: string
          created_at?: string
          doc_path?: string | null
          finished_at?: string | null
          id?: string
          neighborhood?: string
          number?: string
          phone?: string
          service?: string
          species?: string
          status?: string
          street?: string
          tutor_id?: string | null
          tutor_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_contacts: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          notes: string | null
          notify: boolean
          tutor_id: string
          type: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          notes?: string | null
          notify?: boolean
          tutor_id: string
          type?: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          notes?: string | null
          notify?: boolean
          tutor_id?: string
          type?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_contacts_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutors: {
        Row: {
          active: boolean
          birth_date: string | null
          cep: string | null
          cpf: string
          created_at: string
          doc_path: string | null
          id: string
          name: string | null
          neighborhood: string | null
          notes: string | null
          number: string | null
          phone: string | null
          referral_id: string | null
          rg: string | null
          street: string | null
          tags: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          birth_date?: string | null
          cep?: string | null
          cpf: string
          created_at?: string
          doc_path?: string | null
          id?: string
          name?: string | null
          neighborhood?: string | null
          notes?: string | null
          number?: string | null
          phone?: string | null
          referral_id?: string | null
          rg?: string | null
          street?: string | null
          tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          birth_date?: string | null
          cep?: string | null
          cpf?: string
          created_at?: string
          doc_path?: string | null
          id?: string
          name?: string | null
          neighborhood?: string | null
          notes?: string | null
          number?: string | null
          phone?: string | null
          referral_id?: string | null
          rg?: string | null
          street?: string | null
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutors_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      cancel_my_ticket: { Args: { p_ticket_id: string }; Returns: boolean }
      claim_first_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      create_ticket: {
        Args: { p_animal_id: string; p_service: string }
        Returns: {
          code: string
          id: string
          status: string
        }[]
      }
      get_my_ticket_status: {
        Args: { p_ticket_id: string }
        Returns: {
          animal_name: string
          avg_minutes: number
          code: string
          pessoas_na_frente: number
          service: string
          status: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_privileged_caller: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_staff_or_admin: { Args: { _user_id: string }; Returns: boolean }
      next_ticket_code: { Args: { _service: string }; Returns: string }
      owns_tutor: { Args: { _tutor_id: string }; Returns: boolean }
      queue_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_minutes: number
          daily_limit: number
          issued_today: number
          remaining: number
          waiting: number
        }[]
      }
      staff_create_ticket: {
        Args: { p_animal_id: string; p_service: string; p_tutor_id: string }
        Returns: {
          code: string
          id: string
          status: string
        }[]
      }
      tickets_issued_today: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      app_role: "staff" | "admin"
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
    Enums: {
      app_role: ["staff", "admin"],
    },
  },
} as const
