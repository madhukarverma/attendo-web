export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      attendance_marks: {
        Row: {
          client_updated_at: string;
          created_at: string;
          date: string;
          deleted_at: string | null;
          id: string;
          sessions: number;
          status: Database['public']['Enums']['mark_status'];
          subject_id: string;
          sync_seq: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_updated_at: string;
          created_at?: string;
          date: string;
          deleted_at?: string | null;
          id: string;
          sessions?: number;
          status: Database['public']['Enums']['mark_status'];
          subject_id: string;
          sync_seq: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          client_updated_at?: string;
          created_at?: string;
          date?: string;
          deleted_at?: string | null;
          id?: string;
          sessions?: number;
          status?: Database['public']['Enums']['mark_status'];
          subject_id?: string;
          sync_seq?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attendance_marks_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attendance_marks_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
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
      calendar_events: {
        Row: {
          created_at: string;
          ends_on: string;
          id: string;
          institution_id: string;
          kind: Database['public']['Enums']['calendar_kind'];
          note: string | null;
          programme_id: string | null;
          semesters: number[] | null;
          session: string | null;
          starts_on: string;
          status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on: string;
          id?: string;
          institution_id: string;
          kind: Database['public']['Enums']['calendar_kind'];
          note?: string | null;
          programme_id?: string | null;
          semesters?: number[] | null;
          session?: string | null;
          starts_on: string;
          status?: string;
          title: string;
        };
        Update: {
          created_at?: string;
          ends_on?: string;
          id?: string;
          institution_id?: string;
          kind?: Database['public']['Enums']['calendar_kind'];
          note?: string | null;
          programme_id?: string | null;
          semesters?: number[] | null;
          session?: string | null;
          starts_on?: string;
          status?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'calendar_events_institution_id_fkey';
            columns: ['institution_id'];
            isOneToOne: false;
            referencedRelation: 'institutions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendar_events_programme_id_institution_id_fkey';
            columns: ['programme_id', 'institution_id'];
            isOneToOne: false;
            referencedRelation: 'programmes';
            referencedColumns: ['id', 'institution_id'];
          },
        ];
      };
      course_outcomes: {
        Row: {
          course_id: string;
          created_at: string;
          id: string;
          position: number;
          text: string;
        };
        ComputedFields: never;
        Insert: {
          course_id: string;
          created_at?: string;
          id?: string;
          position: number;
          text: string;
        };
        Update: {
          course_id?: string;
          created_at?: string;
          id?: string;
          position?: number;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'course_outcomes_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
      course_units: {
        Row: {
          course_id: string;
          created_at: string;
          id: string;
          position: number;
          title: string;
          topics: string[];
          unit_number: string;
        };
        ComputedFields: never;
        Insert: {
          course_id: string;
          created_at?: string;
          id?: string;
          position: number;
          title: string;
          topics?: string[];
          unit_number: string;
        };
        Update: {
          course_id?: string;
          created_at?: string;
          id?: string;
          position?: number;
          title?: string;
          topics?: string[];
          unit_number?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'course_units_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
      courses: {
        Row: {
          code: string;
          created_at: string;
          credits: number | null;
          elective_group: string | null;
          id: string;
          lecture_hours: number | null;
          name: string;
          programme_id: string;
          semester_number: number | null;
          short_name: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          credits?: number | null;
          elective_group?: string | null;
          id?: string;
          lecture_hours?: number | null;
          name: string;
          programme_id: string;
          semester_number?: number | null;
          short_name: string;
          type: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          credits?: number | null;
          elective_group?: string | null;
          id?: string;
          lecture_hours?: number | null;
          name?: string;
          programme_id?: string;
          semester_number?: number | null;
          short_name?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'courses_programme_id_fkey';
            columns: ['programme_id'];
            isOneToOne: false;
            referencedRelation: 'programmes';
            referencedColumns: ['id'];
          },
        ];
      };
      elective_slots: {
        Row: {
          created_at: string;
          credits: number | null;
          elective_group: string;
          id: string;
          name: string;
          programme_id: string;
          semester_number: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          credits?: number | null;
          elective_group: string;
          id?: string;
          name: string;
          programme_id: string;
          semester_number: number;
        };
        Update: {
          created_at?: string;
          credits?: number | null;
          elective_group?: string;
          id?: string;
          name?: string;
          programme_id?: string;
          semester_number?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'elective_slots_programme_id_fkey';
            columns: ['programme_id'];
            isOneToOne: false;
            referencedRelation: 'programmes';
            referencedColumns: ['id'];
          },
        ];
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
      grading_schemes: {
        Row: {
          created_at: string;
          entries: NonNullable<Json>;
          id: string;
          institution_id: string;
          mode: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          entries: NonNullable<Json>;
          id?: string;
          institution_id: string;
          mode: string;
          name: string;
        };
        Update: {
          created_at?: string;
          entries?: NonNullable<Json>;
          id?: string;
          institution_id?: string;
          mode?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'grading_schemes_institution_id_fkey';
            columns: ['institution_id'];
            isOneToOne: false;
            referencedRelation: 'institutions';
            referencedColumns: ['id'];
          },
        ];
      };
      ical_tokens: {
        Row: {
          created_at: string;
          last_used_at: string | null;
          token_hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          last_used_at?: string | null;
          token_hash: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          last_used_at?: string | null;
          token_hash?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ical_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      institutions: {
        Row: {
          city: string | null;
          country: string;
          created_at: string;
          grading_scheme_id: string | null;
          id: string;
          min_attendance_percent: number;
          name: string;
          short_name: string;
          slug: string;
          state: string | null;
          status: string;
          timezone: string;
          weekend_days: number[];
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          country: string;
          created_at?: string;
          grading_scheme_id?: string | null;
          id?: string;
          min_attendance_percent?: number;
          name: string;
          short_name: string;
          slug: string;
          state?: string | null;
          status?: string;
          timezone: string;
          weekend_days?: number[];
        };
        Update: {
          city?: string | null;
          country?: string;
          created_at?: string;
          grading_scheme_id?: string | null;
          id?: string;
          min_attendance_percent?: number;
          name?: string;
          short_name?: string;
          slug?: string;
          state?: string | null;
          status?: string;
          timezone?: string;
          weekend_days?: number[];
        };
        Relationships: [
          {
            foreignKeyName: 'institutions_grading_scheme_fk';
            columns: ['grading_scheme_id', 'id'];
            isOneToOne: false;
            referencedRelation: 'grading_schemes';
            referencedColumns: ['id', 'institution_id'];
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
      pack_versions: {
        Row: {
          created_at: string;
          id: string;
          institution_id: string;
          notes: string | null;
          published_at: string;
          published_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          institution_id: string;
          notes?: string | null;
          published_at?: string;
          published_by?: string | null;
          version: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          institution_id?: string;
          notes?: string | null;
          published_at?: string;
          published_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'pack_versions_institution_id_fkey';
            columns: ['institution_id'];
            isOneToOne: false;
            referencedRelation: 'institutions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pack_versions_published_by_fkey';
            columns: ['published_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      personal_events: {
        Row: {
          client_updated_at: string;
          created_at: string;
          deleted_at: string | null;
          ends_on: string;
          id: string;
          kind: Database['public']['Enums']['calendar_kind'];
          note: string | null;
          starts_on: string;
          sync_seq: number;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_updated_at: string;
          created_at?: string;
          deleted_at?: string | null;
          ends_on: string;
          id: string;
          kind: Database['public']['Enums']['calendar_kind'];
          note?: string | null;
          starts_on: string;
          sync_seq: number;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          client_updated_at?: string;
          created_at?: string;
          deleted_at?: string | null;
          ends_on?: string;
          id?: string;
          kind?: Database['public']['Enums']['calendar_kind'];
          note?: string | null;
          starts_on?: string;
          sync_seq?: number;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'personal_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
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
        Relationships: [
          {
            foreignKeyName: 'profiles_current_term_id_fkey';
            columns: ['current_term_id'];
            isOneToOne: false;
            referencedRelation: 'terms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profiles_institution_id_fkey';
            columns: ['institution_id'];
            isOneToOne: false;
            referencedRelation: 'institutions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profiles_programme_id_fkey';
            columns: ['programme_id'];
            isOneToOne: false;
            referencedRelation: 'programmes';
            referencedColumns: ['id'];
          },
        ];
      };
      programmes: {
        Row: {
          batch_label: string | null;
          code: string;
          created_at: string;
          duration_semesters: number;
          id: string;
          institution_id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          batch_label?: string | null;
          code: string;
          created_at?: string;
          duration_semesters: number;
          id?: string;
          institution_id: string;
          name: string;
        };
        Update: {
          batch_label?: string | null;
          code?: string;
          created_at?: string;
          duration_semesters?: number;
          id?: string;
          institution_id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'programmes_institution_id_fkey';
            columns: ['institution_id'];
            isOneToOne: false;
            referencedRelation: 'institutions';
            referencedColumns: ['id'];
          },
        ];
      };
      subjects: {
        Row: {
          archived_at: string | null;
          client_updated_at: string;
          code: string | null;
          color_index: number;
          course_id: string | null;
          created_at: string;
          credits: number | null;
          deleted_at: string | null;
          id: string;
          lecture_hours: number | null;
          name: string;
          sync_seq: number;
          target_percent: number;
          term_id: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          client_updated_at: string;
          code?: string | null;
          color_index: number;
          course_id?: string | null;
          created_at?: string;
          credits?: number | null;
          deleted_at?: string | null;
          id: string;
          lecture_hours?: number | null;
          name: string;
          sync_seq: number;
          target_percent: number;
          term_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          archived_at?: string | null;
          client_updated_at?: string;
          code?: string | null;
          color_index?: number;
          course_id?: string | null;
          created_at?: string;
          credits?: number | null;
          deleted_at?: string | null;
          id?: string;
          lecture_hours?: number | null;
          name?: string;
          sync_seq?: number;
          target_percent?: number;
          term_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subjects_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subjects_term_id_fkey';
            columns: ['term_id'];
            isOneToOne: false;
            referencedRelation: 'terms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subjects_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      sync_applied_ops: {
        Row: {
          applied_at: string;
          created_at: string;
          op_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          applied_at?: string;
          created_at?: string;
          op_id: string;
          user_id: string;
        };
        Update: {
          applied_at?: string;
          created_at?: string;
          op_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sync_applied_ops_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      terms: {
        Row: {
          created_at: string;
          ends_on: string;
          id: string;
          name: string;
          programme_id: string;
          semester_number: number;
          session: string;
          starts_on: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on: string;
          id?: string;
          name: string;
          programme_id: string;
          semester_number: number;
          session: string;
          starts_on: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          ends_on?: string;
          id?: string;
          name?: string;
          programme_id?: string;
          semester_number?: number;
          session?: string;
          starts_on?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'terms_programme_id_fkey';
            columns: ['programme_id'];
            isOneToOne: false;
            referencedRelation: 'programmes';
            referencedColumns: ['id'];
          },
        ];
      };
      timetable_slots: {
        Row: {
          client_updated_at: string;
          created_at: string;
          deleted_at: string | null;
          ends_at: string;
          id: string;
          room: string | null;
          starts_at: string;
          subject_id: string;
          sync_seq: number;
          updated_at: string;
          user_id: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          client_updated_at: string;
          created_at?: string;
          deleted_at?: string | null;
          ends_at: string;
          id: string;
          room?: string | null;
          starts_at: string;
          subject_id: string;
          sync_seq: number;
          updated_at?: string;
          user_id: string;
          weekday: number;
        };
        Update: {
          client_updated_at?: string;
          created_at?: string;
          deleted_at?: string | null;
          ends_at?: string;
          id?: string;
          room?: string | null;
          starts_at?: string;
          subject_id?: string;
          sync_seq?: number;
          updated_at?: string;
          user_id?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'timetable_slots_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'timetable_slots_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_preferences: {
        Row: {
          client_updated_at: string;
          created_at: string;
          deleted_at: string | null;
          focus_settings: NonNullable<Json>;
          font: string;
          home_layout: NonNullable<Json>;
          id: string;
          motion_mode: string;
          notification_prefs: NonNullable<Json>;
          sync_seq: number;
          theme: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_updated_at: string;
          created_at?: string;
          deleted_at?: string | null;
          focus_settings?: NonNullable<Json>;
          font?: string;
          home_layout?: NonNullable<Json>;
          id: string;
          motion_mode?: string;
          notification_prefs?: NonNullable<Json>;
          sync_seq: number;
          theme?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          client_updated_at?: string;
          created_at?: string;
          deleted_at?: string | null;
          focus_settings?: NonNullable<Json>;
          font?: string;
          home_layout?: NonNullable<Json>;
          id?: string;
          motion_mode?: string;
          notification_prefs?: NonNullable<Json>;
          sync_seq?: number;
          theme?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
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
      complete_onboarding: { Args: Record<PropertyKey, never>; Returns: string };
      current_institution_id: { Args: Record<PropertyKey, never>; Returns: string };
      has_platform_role: {
        Args: { wanted: Database['public']['Enums']['platform_role'][] };
        Returns: boolean;
      };
      health: { Args: Record<PropertyKey, never>; Returns: string };
      ical_feed: { Args: { p_token_hash: string }; Returns: Json };
      is_home_layout: { Args: { layout: Json }; Returns: boolean };
      is_pack_editor: { Args: Record<PropertyKey, never>; Returns: boolean };
      natural_key_id: { Args: { key: string }; Returns: string };
      new_friend_code: { Args: Record<PropertyKey, never>; Returns: string };
      purge_sync_applied_ops: { Args: Record<PropertyKey, never>; Returns: number };
      record_consent: {
        Args: { p_display_name: string; p_terms_version: string };
        Returns: undefined;
      };
      set_academic_context: {
        Args: { p_institution_id: string; p_programme_id?: string; p_term_id?: string };
        Returns: undefined;
      };
      sync_apply_attendance_mark: {
        Args: { caller: string; changed_at: string; item: Json; kind: string };
        Returns: string;
      };
      sync_apply_op: { Args: { caller: string; op: Json }; Returns: Json };
      sync_apply_personal_event: {
        Args: { caller: string; changed_at: string; item: Json; kind: string };
        Returns: string;
      };
      sync_apply_subject: {
        Args: { caller: string; changed_at: string; item: Json; kind: string };
        Returns: string;
      };
      sync_apply_timetable_slot: {
        Args: { caller: string; changed_at: string; item: Json; kind: string };
        Returns: string;
      };
      sync_apply_user_preferences: {
        Args: { caller: string; changed_at: string; item: Json; kind: string };
        Returns: string;
      };
      sync_pull: { Args: { p_limit?: number; p_since_seq?: number }; Returns: Json };
      sync_push: { Args: { ops: Json }; Returns: Json };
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
