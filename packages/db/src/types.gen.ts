export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: number;
          metadata: NonNullable<Json>;
          target_id: string | null;
          target_type: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          target_id?: string | null;
          target_type?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          target_id?: string | null;
          target_type?: string | null;
        };
        Relationships: [];
      };
      feature_flags: {
        Row: {
          created_at: string;
          description: string | null;
          enabled: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          enabled?: boolean;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          enabled?: boolean;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'feature_flags_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      job_runs: {
        Row: {
          counts: Json | null;
          created_at: string;
          error_code: string | null;
          finished_at: string | null;
          id: number;
          job: string;
          ok: boolean | null;
          started_at: string;
        };
        ComputedFields: never;
        Insert: {
          counts?: Json | null;
          created_at?: string;
          error_code?: string | null;
          finished_at?: string | null;
          id?: never;
          job: string;
          ok?: boolean | null;
          started_at?: string;
        };
        Update: {
          counts?: Json | null;
          created_at?: string;
          error_code?: string | null;
          finished_at?: string | null;
          id?: never;
          job?: string;
          ok?: boolean | null;
          started_at?: string;
        };
        Relationships: [];
      };
      platform_roles: {
        Row: {
          created_at: string;
          granted_at: string;
          granted_by: string | null;
          role: Database['public']['Enums']['platform_role'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          granted_at?: string;
          granted_by?: string | null;
          role: Database['public']['Enums']['platform_role'];
          user_id: string;
        };
        Update: {
          created_at?: string;
          granted_at?: string;
          granted_by?: string | null;
          role?: Database['public']['Enums']['platform_role'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'platform_roles_granted_by_fkey';
            columns: ['granted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'platform_roles_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          age_confirmed_at: string | null;
          avatar_url: string | null;
          created_at: string;
          current_term_id: string | null;
          deletion_requested_at: string | null;
          display_name: string;
          friend_code: string;
          id: string;
          institution_id: string | null;
          is_teacher_verified: boolean;
          onboarded_at: string | null;
          programme_id: string | null;
          share_attendance_with_friends: boolean;
          share_grades_with_friends: boolean;
          share_with_teachers: boolean;
          suspended_until: string | null;
          terms_version: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          age_confirmed_at?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          current_term_id?: string | null;
          deletion_requested_at?: string | null;
          display_name: string;
          friend_code: string;
          id: string;
          institution_id?: string | null;
          is_teacher_verified?: boolean;
          onboarded_at?: string | null;
          programme_id?: string | null;
          share_attendance_with_friends?: boolean;
          share_grades_with_friends?: boolean;
          share_with_teachers?: boolean;
          suspended_until?: string | null;
          terms_version?: string | null;
          updated_at?: string;
        };
        Update: {
          age_confirmed_at?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          current_term_id?: string | null;
          deletion_requested_at?: string | null;
          display_name?: string;
          friend_code?: string;
          id?: string;
          institution_id?: string | null;
          is_teacher_verified?: boolean;
          onboarded_at?: string | null;
          programme_id?: string | null;
          share_attendance_with_friends?: boolean;
          share_grades_with_friends?: boolean;
          share_with_teachers?: boolean;
          suspended_until?: string | null;
          terms_version?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      audit_log_actions: {
        Row: {
          action: string;
          created_at: string;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          action?: string | null;
          created_at?: string | null;
          id?: number | null;
        };
        Update: {
          action?: string | null;
          created_at?: string | null;
          id?: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      has_platform_role: {
        Args: { wanted: Database['public']['Enums']['platform_role'][] };
        Returns: boolean;
      };
      health: { Args: Record<PropertyKey, never>; Returns: string };
      new_friend_code: { Args: Record<PropertyKey, never>; Returns: string };
    };
    Enums: {
      calendar_kind: 'classes_start' | 'classes_end' | 'holiday' | 'exam' | 'deadline' | 'event';
      card_priority: 'none' | 'low' | 'medium' | 'high';
      change_kind: 'cancelled' | 'room_change' | 'time_change' | 'extra_class';
      focus_kind: 'focus' | 'short_break' | 'long_break';
      group_role: 'student' | 'class_rep' | 'teacher';
      mark_status: 'present' | 'absent' | 'cancelled';
      platform_role: 'super_admin' | 'admin' | 'moderator' | 'maintainer' | 'developer';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      calendar_kind: ['classes_start', 'classes_end', 'holiday', 'exam', 'deadline', 'event'],
      card_priority: ['none', 'low', 'medium', 'high'],
      change_kind: ['cancelled', 'room_change', 'time_change', 'extra_class'],
      focus_kind: ['focus', 'short_break', 'long_break'],
      group_role: ['student', 'class_rep', 'teacher'],
      mark_status: ['present', 'absent', 'cancelled'],
      platform_role: ['super_admin', 'admin', 'moderator', 'maintainer', 'developer'],
    },
  },
} as const;
