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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      booking_events: {
        Row: {
          action: Database["public"]["Enums"]["booking_event_action"]
          actor_id: string
          booking_id: string
          id: string
          occurred_at: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["booking_event_action"]
          actor_id: string
          booking_id: string
          id?: string
          occurred_at?: string
        }
        Update: {
          action?: Database["public"]["Enums"]["booking_event_action"]
          actor_id?: string
          booking_id?: string
          id?: string
          occurred_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          attendee_count: number
          booked_by: string
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string | null
          created_at: string
          ends_at: string
          id: string
          room_id: string
          starts_at: string
          status: Database["public"]["Enums"]["booking_status"]
          title: string
        }
        ComputedFields: never
        Insert: {
          attendee_count: number
          booked_by: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id?: string | null
          created_at?: string
          ends_at: string
          id?: string
          room_id: string
          starts_at: string
          status?: Database["public"]["Enums"]["booking_status"]
          title: string
        }
        Update: {
          attendee_count?: number
          booked_by?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id?: string | null
          created_at?: string
          ends_at?: string
          id?: string
          room_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["booking_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_booked_by_fkey"
            columns: ["booked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          company_id: string | null
          created_at: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          company_id?: string | null
          created_at?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          capacity: number
          closing_time: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          opening_time: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          closing_time?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          opening_time?: string
        }
        Update: {
          capacity?: number
          closing_time?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          opening_time?: string
        }
        Relationships: []
      }
      schedule_updates: {
        Row: {
          id: number
          revision: number
        }
        ComputedFields: never
        Insert: {
          id: number
          revision?: number
        }
        Update: {
          id?: number
          revision?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _check_booking_window: {
        Args: { p_ends_at: string; p_starts_at: string }
        Returns: undefined
      }
      cancel_booking: {
        Args: { p_booking_id: string }
        Returns: {
          booking_id: string
          cancelled_at: string
          revision: number
        }[]
      }
      create_booking: {
        Args: {
          p_attendee_count: number
          p_ends_at: string
          p_room_id: string
          p_starts_at: string
          p_title: string
        }
        Returns: {
          attendee_count: number
          booked_by: string
          booking_id: string
          company_id: string
          created_at: string
          ends_at: string
          revision: number
          room_id: string
          starts_at: string
          title: string
        }[]
      }
      find_available_rooms: {
        Args: {
          p_attendee_count: number
          p_ends_at: string
          p_preferred_room_id?: string
          p_starts_at: string
        }
        Returns: {
          capacity: number
          closing_time: string
          opening_time: string
          room_id: string
          room_name: string
        }[]
      }
      get_day_schedule: {
        Args: { p_day: string }
        Returns: {
          attendee_count: number
          booked_by: string
          booker_name: string
          booking_id: string
          can_cancel: boolean
          company_id: string
          company_name: string
          ends_at: string
          is_mine: boolean
          is_private: boolean
          room_id: string
          room_name: string
          starts_at: string
          title: string
        }[]
      }
      get_admin_booking_history: {
        Args: { p_from?: string | null; p_to?: string | null }
        Returns: {
          event_id: string
          booking_id: string
          action: Database["public"]["Enums"]["booking_event_action"]
          occurred_at: string
          title: string
          room_name: string
          actor_name: string
        }[]
      }
      get_my_bookings: {
        Args: Record<PropertyKey, never>
        Returns: {
          attendee_count: number
          booking_id: string
          cancelled_at: string
          cancelled_by: string
          created_at: string
          ends_at: string
          room_id: string
          room_name: string
          starts_at: string
          status: Database["public"]["Enums"]["booking_status"]
          title: string
        }[]
      }
      get_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          company_name: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }[]
      }
    }
    Enums: {
      booking_event_action: "created" | "cancelled"
      booking_status: "confirmed" | "cancelled"
      user_role: "member" | "admin"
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
      booking_event_action: ["created", "cancelled"],
      booking_status: ["confirmed", "cancelled"],
      user_role: ["member", "admin"],
    },
  },
} as const
