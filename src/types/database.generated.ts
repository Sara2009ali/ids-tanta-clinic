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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      appointment_status_history: {
        Row: {
          appointment_id: string
          changed_by: string | null
          clinic_id: string
          created_at: string
          from_status: Database["public"]["Enums"]["appointment_status"] | null
          id: string
          note: string | null
          to_status: Database["public"]["Enums"]["appointment_status"]
        }
        Insert: {
          appointment_id: string
          changed_by?: string | null
          clinic_id: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["appointment_status"] | null
          id?: string
          note?: string | null
          to_status: Database["public"]["Enums"]["appointment_status"]
        }
        Update: {
          appointment_id?: string
          changed_by?: string | null
          clinic_id?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["appointment_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["appointment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "appointment_status_history_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_status_history_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          branch_id: string
          chair_id: string | null
          chief_complaint: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          doctor_id: string
          id: string
          is_emergency: boolean
          notes: string | null
          patient_id: string
          priority: string
          scheduled_end: string
          scheduled_start: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
          updated_by: string | null
          visit_type_id: string
        }
        Insert: {
          branch_id?: string | null
          chair_id?: string | null
          chief_complaint?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          doctor_id: string
          id?: string
          is_emergency?: boolean
          notes?: string | null
          patient_id: string
          priority?: string
          scheduled_end: string
          scheduled_start: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
          updated_by?: string | null
          visit_type_id: string
        }
        Update: {
          branch_id?: string | null
          chair_id?: string | null
          chief_complaint?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          doctor_id?: string
          id?: string
          is_emergency?: boolean
          notes?: string | null
          patient_id?: string
          priority?: string
          scheduled_end?: string
          scheduled_start?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
          updated_by?: string | null
          visit_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_chair_id_fkey"
            columns: ["chair_id"]
            isOneToOne: false
            referencedRelation: "chairs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          changes: Json | null
          clinic_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          changes?: Json | null
          clinic_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          changes?: Json | null
          clinic_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_settings: {
        Row: {
          id: boolean
          trial_days: number
          updated_at: string
        }
        Insert: {
          id?: boolean
          trial_days?: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          trial_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      clinic_subscriptions: {
        Row: {
          clinic_id: string
          created_at: string
          current_period_end: string | null
          paymob_subscription_id: number | null
          plan_id: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          current_period_end?: string | null
          paymob_subscription_id?: number | null
          plan_id?: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          current_period_end?: string | null
          paymob_subscription_id?: number | null
          plan_id?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      subscription_checkouts: {
        Row: {
          amount_egp: number
          clinic_id: string
          created_at: string
          created_by: string
          id: string
          intention_id: string | null
          paymob_transaction_id: number | null
          plan_id: string
          special_reference: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_egp: number
          clinic_id: string
          created_at?: string
          created_by: string
          id?: string
          intention_id?: string | null
          paymob_transaction_id?: number | null
          plan_id: string
          special_reference: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_egp?: number
          clinic_id?: string
          created_at?: string
          created_by?: string
          id?: string
          intention_id?: string | null
          paymob_transaction_id?: number | null
          plan_id?: string
          special_reference?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_events: {
        Row: {
          event: string
          external_key: string
          id: string
          payload: Json
          received_at: string
          source: string
        }
        Insert: {
          event: string
          external_key: string
          id?: string
          payload: Json
          received_at?: string
          source: string
        }
        Update: {
          event?: string
          external_key?: string
          id?: string
          payload?: Json
          received_at?: string
          source?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          created_at: string
          frequency_days: number
          id: string
          is_active: boolean
          name_ar: string
          name_en: string
          paymob_plan_id: number | null
          price_egp: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          frequency_days: number
          id?: string
          is_active?: boolean
          name_ar: string
          name_en: string
          paymob_plan_id?: number | null
          price_egp: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          frequency_days?: number
          id?: string
          is_active?: boolean
          name_ar?: string
          name_en?: string
          paymob_plan_id?: number | null
          price_egp?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          address: string | null
          clinic_id: string
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          clinic_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          clinic_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chairs: {
        Row: {
          branch_id: string
          clinic_id: string
          created_at: string
          id: string
          is_active: boolean
          label: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          clinic_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          clinic_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chairs_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_counters: {
        Row: {
          clinic_id: string
          next_invoice_number: number
          next_patient_number: number
        }
        Insert: {
          clinic_id: string
          next_invoice_number?: number
          next_patient_number?: number
        }
        Update: {
          clinic_id?: string
          next_invoice_number?: number
          next_patient_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "clinic_counters_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: true
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      clinics: {
        Row: {
          address: string | null
          created_at: string
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          phone: string | null
          slug: string
          timezone: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          phone?: string | null
          slug: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          phone?: string | null
          slug?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      compensation_rules: {
        Row: {
          clinic_id: string
          config: Json
          created_at: string
          created_by: string | null
          doctor_id: string | null
          effective_from: string
          effective_to: string | null
          id: string
          type: string
          updated_at: string
          visit_type_id: string | null
        }
        Insert: {
          clinic_id: string
          config: Json
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          type: string
          updated_at?: string
          visit_type_id?: string | null
        }
        Update: {
          clinic_id?: string
          config?: Json
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          type?: string
          updated_at?: string
          visit_type_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compensation_rules_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compensation_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compensation_rules_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compensation_rules_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_earnings: {
        Row: {
          amount: number
          clinic_id: string
          compensation_rule_id: string | null
          created_at: string
          doctor_id: string
          entry_type: string
          id: string
          invoice_id: string
          payment_id: string
          rate_snapshot: Json | null
          settlement_id: string | null
          visit_type_id: string | null
          voided_at: string | null
        }
        Insert: {
          amount?: number
          clinic_id: string
          compensation_rule_id?: string | null
          created_at?: string
          doctor_id: string
          entry_type: string
          id?: string
          invoice_id: string
          payment_id: string
          rate_snapshot?: Json | null
          settlement_id?: string | null
          visit_type_id?: string | null
          voided_at?: string | null
        }
        Update: {
          amount?: number
          clinic_id?: string
          compensation_rule_id?: string | null
          created_at?: string
          doctor_id?: string
          entry_type?: string
          id?: string
          invoice_id?: string
          payment_id?: string
          rate_snapshot?: Json | null
          settlement_id?: string | null
          visit_type_id?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doctor_earnings_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_earnings_compensation_rule_id_fkey"
            columns: ["compensation_rule_id"]
            isOneToOne: false
            referencedRelation: "compensation_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_earnings_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_earnings_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_earnings_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_earnings_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "doctor_settlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_earnings_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_profiles: {
        Row: {
          bio: string | null
          clinic_id: string
          color: string
          created_at: string
          default_visit_type_id: string | null
          doctor_id: string
          license_number: string | null
          specialty: string | null
          updated_at: string
        }
        Insert: {
          bio?: string | null
          clinic_id: string
          color?: string
          created_at?: string
          default_visit_type_id?: string | null
          doctor_id: string
          license_number?: string | null
          specialty?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          clinic_id?: string
          color?: string
          created_at?: string
          default_visit_type_id?: string | null
          doctor_id?: string
          license_number?: string | null
          specialty?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctor_profiles_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_profiles_default_visit_type_id_fkey"
            columns: ["default_visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_profiles_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: true
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_schedule_exceptions: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          doctor_id: string
          end_minutes: number
          exception_date: string
          id: string
          reason: string | null
          start_minutes: number
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          doctor_id: string
          end_minutes: number
          exception_date: string
          id?: string
          reason?: string | null
          start_minutes: number
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          doctor_id?: string
          end_minutes?: number
          exception_date?: string
          id?: string
          reason?: string | null
          start_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "doctor_schedule_exceptions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_schedule_exceptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_schedule_exceptions_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_settlements: {
        Row: {
          clinic_id: string
          created_at: string
          doctor_id: string
          id: string
          period_end: string
          period_start: string
          settled_at: string
          settled_by: string | null
          status: string
          total_amount: number
        }
        Insert: {
          clinic_id: string
          created_at?: string
          doctor_id: string
          id?: string
          period_end: string
          period_start: string
          settled_at?: string
          settled_by?: string | null
          status?: string
          total_amount: number
        }
        Update: {
          clinic_id?: string
          created_at?: string
          doctor_id?: string
          id?: string
          period_end?: string
          period_start?: string
          settled_at?: string
          settled_by?: string | null
          status?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "doctor_settlements_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_settlements_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_settlements_settled_by_fkey"
            columns: ["settled_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_vacations: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          doctor_id: string
          end_date: string
          id: string
          reason: string | null
          start_date: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          doctor_id: string
          end_date: string
          id?: string
          reason?: string | null
          start_date: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          doctor_id?: string
          end_date?: string
          id?: string
          reason?: string | null
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctor_vacations_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_vacations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_vacations_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_weekly_hours: {
        Row: {
          branch_id: string | null
          clinic_id: string
          created_at: string
          day_of_week: number
          doctor_id: string
          end_minutes: number
          id: string
          start_minutes: number
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          clinic_id: string
          created_at?: string
          day_of_week: number
          doctor_id: string
          end_minutes: number
          id?: string
          start_minutes: number
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          clinic_id?: string
          created_at?: string
          day_of_week?: number
          doctor_id?: string
          end_minutes?: number
          id?: string
          start_minutes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctor_weekly_hours_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_weekly_hours_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      insurance_plans: {
        Row: {
          clinic_id: string
          coverage_percent: number
          created_at: string
          id: string
          insurer_id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          coverage_percent?: number
          created_at?: string
          id?: string
          insurer_id: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          coverage_percent?: number
          created_at?: string
          id?: string
          insurer_id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "insurance_plans_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "insurance_plans_insurer_id_fkey"
            columns: ["insurer_id"]
            isOneToOne: false
            referencedRelation: "insurers"
            referencedColumns: ["id"]
          },
        ]
      }
      insurers: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "insurers_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_categories: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_categories_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_low_stock_alerts: {
        Row: {
          clinic_id: string
          notified_at: string
          product_id: string
        }
        Insert: {
          clinic_id: string
          notified_at?: string
          product_id: string
        }
        Update: {
          clinic_id?: string
          notified_at?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_low_stock_alerts_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_low_stock_alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "inventory_products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          id: string
          movement_type: string
          notes: string | null
          product_id: string
          purchase_order_item_id: string | null
          quantity: number
          reference_id: string | null
          reference_type: string | null
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type: string
          notes?: string | null
          product_id: string
          purchase_order_item_id?: string | null
          quantity: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type?: string
          notes?: string | null
          product_id?: string
          purchase_order_item_id?: string | null
          quantity?: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "inventory_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_purchase_order_item_id_fkey"
            columns: ["purchase_order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_products: {
        Row: {
          category_id: string | null
          clinic_id: string
          created_at: string
          default_supplier_id: string | null
          id: string
          is_active: boolean
          name: string
          reorder_threshold: number
          sku: string | null
          unit: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          clinic_id: string
          created_at?: string
          default_supplier_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          reorder_threshold?: number
          sku?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          clinic_id?: string
          created_at?: string
          default_supplier_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          reorder_threshold?: number
          sku?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_products_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_products_default_supplier_id_fkey"
            columns: ["default_supplier_id"]
            isOneToOne: false
            referencedRelation: "inventory_suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_suppliers: {
        Row: {
          clinic_id: string
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          clinic_id: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_suppliers_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_installments: {
        Row: {
          amount: number
          clinic_id: string
          created_at: string
          created_by: string | null
          due_date: string
          id: string
          invoice_id: string
          sequence: number
        }
        Insert: {
          amount: number
          clinic_id: string
          created_at?: string
          created_by?: string | null
          due_date: string
          id?: string
          invoice_id: string
          sequence: number
        }
        Update: {
          amount?: number
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          due_date?: string
          id?: string
          invoice_id?: string
          sequence?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_installments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_installments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_installments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          clinic_id: string
          created_at: string
          description: string
          discount_amount: number
          id: string
          insurance_coverage_percent: number | null
          insurance_covered_amount: number
          invoice_id: string
          line_total: number
          patient_responsibility: number
          quantity: number
          unit_price: number
          updated_at: string
          visit_type_id: string | null
        }
        Insert: {
          clinic_id: string
          created_at?: string
          description: string
          discount_amount?: number
          id?: string
          insurance_coverage_percent?: number | null
          insurance_covered_amount?: number
          invoice_id: string
          line_total?: number
          patient_responsibility?: number
          quantity?: number
          unit_price?: number
          updated_at?: string
          visit_type_id?: string | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          description?: string
          discount_amount?: number
          id?: string
          insurance_coverage_percent?: number | null
          insurance_covered_amount?: number
          invoice_id?: string
          line_total?: number
          patient_responsibility?: number
          quantity?: number
          unit_price?: number
          updated_at?: string
          visit_type_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          branch_id: string
          appointment_id: string | null
          balance_due: number
          clinic_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          invoice_number: string
          issued_date: string
          notes: string | null
          paid_amount: number
          patient_id: string
          status: string
          subtotal: number
          tax_amount: number
          tax_percent: number
          total: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          branch_id?: string | null
          appointment_id?: string | null
          balance_due?: number
          clinic_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          invoice_number?: string
          issued_date?: string
          notes?: string | null
          paid_amount?: number
          patient_id: string
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_percent?: number
          total?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string | null
          appointment_id?: string | null
          balance_due?: number
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          invoice_number?: string
          issued_date?: string
          notes?: string | null
          paid_amount?: number
          patient_id?: string
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_percent?: number
          total?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_recipients: {
        Row: {
          archived_at: string | null
          created_at: string
          dismissed_at: string | null
          id: string
          notification_id: string
          read_at: string | null
          staff_id: string
          status: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          dismissed_at?: string | null
          id?: string
          notification_id: string
          read_at?: string | null
          staff_id: string
          status?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          dismissed_at?: string | null
          id?: string
          notification_id?: string
          read_at?: string | null
          staff_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_recipients_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_recipients_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_sources: {
        Row: {
          created_at: string
          default_priority: string
          default_type: string
          id: string
          key: string
          label: string
          module: string
        }
        Insert: {
          created_at?: string
          default_priority: string
          default_type: string
          id?: string
          key: string
          label: string
          module: string
        }
        Update: {
          created_at?: string
          default_priority?: string
          default_type?: string
          id?: string
          key?: string
          label?: string
          module?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_label: string | null
          action_url: string | null
          body: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          entity_id: string | null
          entity_type: string | null
          event_key: string | null
          id: string
          priority: string
          requires_action: boolean
          source: string
          title: string
          type: string
        }
        Insert: {
          action_label?: string | null
          action_url?: string | null
          body?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_key?: string | null
          id?: string
          priority: string
          requires_action?: boolean
          source: string
          title: string
          type: string
        }
        Update: {
          action_label?: string | null
          action_url?: string | null
          body?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_key?: string | null
          id?: string
          priority?: string
          requires_action?: boolean
          source?: string
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_source_fkey"
            columns: ["source"]
            isOneToOne: false
            referencedRelation: "notification_sources"
            referencedColumns: ["key"]
          },
        ]
      }
      patient_clinical_info: {
        Row: {
          allergies: string[]
          chief_complaint: string | null
          clinic_id: string
          current_medications: string[]
          dental_history: string | null
          has_bleeding_disorder: boolean
          has_diabetes: boolean
          has_heart_disease: boolean
          has_hypertension: boolean
          is_pregnant: boolean
          is_smoker: boolean
          medical_conditions: string[]
          notes: string | null
          patient_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          allergies?: string[]
          chief_complaint?: string | null
          clinic_id: string
          current_medications?: string[]
          dental_history?: string | null
          has_bleeding_disorder?: boolean
          has_diabetes?: boolean
          has_heart_disease?: boolean
          has_hypertension?: boolean
          is_pregnant?: boolean
          is_smoker?: boolean
          medical_conditions?: string[]
          notes?: string | null
          patient_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allergies?: string[]
          chief_complaint?: string | null
          clinic_id?: string
          current_medications?: string[]
          dental_history?: string | null
          has_bleeding_disorder?: boolean
          has_diabetes?: boolean
          has_heart_disease?: boolean
          has_hypertension?: boolean
          is_pregnant?: boolean
          is_smoker?: boolean
          medical_conditions?: string[]
          notes?: string | null
          patient_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_clinical_info_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_clinical_info_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_clinical_info_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_clinical_notes: {
        Row: {
          appointment_id: string | null
          author_id: string | null
          clinic_id: string
          created_at: string
          deleted_at: string | null
          id: string
          note: string
          patient_id: string
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          author_id?: string | null
          clinic_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          note: string
          patient_id: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          author_id?: string | null
          clinic_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string
          patient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_clinical_notes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_clinical_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_clinical_notes_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_clinical_notes_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_consents: {
        Row: {
          clinic_id: string
          given_by: string
          granted: boolean
          id: string
          kind: string
          method: string
          note: string | null
          patient_id: string
          recorded_at: string
          recorded_by: string | null
        }
        Insert: {
          clinic_id: string
          given_by?: string
          granted: boolean
          id?: string
          kind: string
          method: string
          note?: string | null
          patient_id: string
          recorded_at?: string
          recorded_by?: string | null
        }
        Update: {
          clinic_id?: string
          given_by?: string
          granted?: boolean
          id?: string
          kind?: string
          method?: string
          note?: string | null
          patient_id?: string
          recorded_at?: string
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_consents_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_files: {
        Row: {
          clinic_id: string
          description: string | null
          file_type: Database["public"]["Enums"]["patient_file_type"]
          id: string
          patient_id: string
          storage_path: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          clinic_id: string
          description?: string | null
          file_type: Database["public"]["Enums"]["patient_file_type"]
          id?: string
          patient_id: string
          storage_path: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          clinic_id?: string
          description?: string | null
          file_type?: Database["public"]["Enums"]["patient_file_type"]
          id?: string
          patient_id?: string
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_files_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_files_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_insurance: {
        Row: {
          clinic_id: string
          group_number: string | null
          insurance_plan_id: string | null
          member_id: string | null
          notes: string | null
          patient_id: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          group_number?: string | null
          insurance_plan_id?: string | null
          member_id?: string | null
          notes?: string | null
          patient_id: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          group_number?: string | null
          insurance_plan_id?: string | null
          member_id?: string | null
          notes?: string | null
          patient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_insurance_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_insurance_insurance_plan_id_fkey"
            columns: ["insurance_plan_id"]
            isOneToOne: false
            referencedRelation: "insurance_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_insurance_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_medical_alerts: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          id: string
          label: string
          patient_id: string
          severity: Database["public"]["Enums"]["alert_severity"]
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          patient_id: string
          severity?: Database["public"]["Enums"]["alert_severity"]
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          patient_id?: string
          severity?: Database["public"]["Enums"]["alert_severity"]
        }
        Relationships: [
          {
            foreignKeyName: "patient_medical_alerts_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_medical_alerts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_medical_alerts_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_messages: {
        Row: {
          appointment_id: string | null
          channel: string
          clinic_id: string
          id: string
          kind: string
          patient_id: string
          sent_at: string
          sent_by: string | null
        }
        Insert: {
          appointment_id?: string | null
          channel: string
          clinic_id: string
          id?: string
          kind: string
          patient_id: string
          sent_at?: string
          sent_by?: string | null
        }
        Update: {
          appointment_id?: string | null
          channel?: string
          clinic_id?: string
          id?: string
          kind?: string
          patient_id?: string
          sent_at?: string
          sent_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_messages_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_tooth_events: {
        Row: {
          appointment_id: string | null
          clinic_id: string
          condition: string | null
          created_at: string
          event_type: string
          fdi_number: number
          id: string
          notes: string | null
          patient_id: string
          previous_condition: string | null
          previous_status: string | null
          recorded_by: string | null
          status: string | null
        }
        Insert: {
          appointment_id?: string | null
          clinic_id: string
          condition?: string | null
          created_at?: string
          event_type: string
          fdi_number: number
          id?: string
          notes?: string | null
          patient_id: string
          previous_condition?: string | null
          previous_status?: string | null
          recorded_by?: string | null
          status?: string | null
        }
        Update: {
          appointment_id?: string | null
          clinic_id?: string
          condition?: string | null
          created_at?: string
          event_type?: string
          fdi_number?: number
          id?: string
          notes?: string | null
          patient_id?: string
          previous_condition?: string | null
          previous_status?: string | null
          recorded_by?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_tooth_events_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_tooth_events_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_tooth_events_fdi_number_fkey"
            columns: ["fdi_number"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["fdi_number"]
          },
          {
            foreignKeyName: "patient_tooth_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_tooth_events_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_tooth_state: {
        Row: {
          clinic_id: string
          condition: string | null
          created_at: string
          fdi_number: number
          id: string
          notes: string | null
          patient_id: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          clinic_id: string
          condition?: string | null
          created_at?: string
          fdi_number: number
          id?: string
          notes?: string | null
          patient_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          clinic_id?: string
          condition?: string | null
          created_at?: string
          fdi_number?: number
          id?: string
          notes?: string | null
          patient_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_tooth_state_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_tooth_state_fdi_number_fkey"
            columns: ["fdi_number"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["fdi_number"]
          },
          {
            foreignKeyName: "patient_tooth_state_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_tooth_state_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          branch_id: string
          clinic_id: string
          created_at: string
          created_by: string | null
          date_of_birth: string | null
          deleted_at: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          erased_at: string | null
          erased_by: string | null
          first_name: string
          full_name: string | null
          gender: string | null
          id: string
          insurance_policy_number: string | null
          insurance_provider: string | null
          last_name: string
          last_visit_at: string | null
          national_id: string | null
          occupation: string | null
          patient_number: string
          phone: string | null
          photo_path: string | null
          preferred_dentist_id: string | null
          price_list_id: string | null
          referral_source: string | null
          status: Database["public"]["Enums"]["patient_status"]
          tags: string[]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          address?: string | null
          branch_id?: string
          clinic_id: string
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          deleted_at?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          erased_at?: string | null
          erased_by?: string | null
          first_name?: string
          full_name?: string | null
          gender?: string | null
          id?: string
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          last_name?: string
          last_visit_at?: string | null
          national_id?: string | null
          occupation?: string | null
          patient_number?: string
          phone?: string | null
          photo_path?: string | null
          preferred_dentist_id?: string | null
          price_list_id?: string | null
          referral_source?: string | null
          status?: Database["public"]["Enums"]["patient_status"]
          tags?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string | null
          branch_id?: string
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          deleted_at?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          erased_at?: string | null
          erased_by?: string | null
          first_name?: string
          full_name?: string | null
          gender?: string | null
          id?: string
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          last_name?: string
          last_visit_at?: string | null
          national_id?: string | null
          occupation?: string | null
          patient_number?: string
          phone?: string | null
          photo_path?: string | null
          preferred_dentist_id?: string | null
          price_list_id?: string | null
          referral_source?: string | null
          status?: Database["public"]["Enums"]["patient_status"]
          tags?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_preferred_dentist_id_fkey"
            columns: ["preferred_dentist_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          clinic_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          invoice_id: string
          method: string
          notes: string | null
          paid_at: string
          reference: string | null
          type: string
        }
        Insert: {
          amount: number
          clinic_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          invoice_id: string
          method: string
          notes?: string | null
          paid_at?: string
          reference?: string | null
          type?: string
        }
        Update: {
          amount?: number
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          invoice_id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          reference?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          label: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          label: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          label?: string
        }
        Relationships: []
      }
      price_list_items: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          price: number
          price_list_id: string
          updated_at: string
          visit_type_id: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          price: number
          price_list_id: string
          updated_at?: string
          visit_type_id: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          price?: number
          price_list_id?: string
          updated_at?: string
          visit_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_list_items_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_list_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_list_items_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      price_lists: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_lists_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          clinic_id: string
          created_at: string
          expiration_date: string | null
          id: string
          product_id: string
          purchase_order_id: string
          quantity_ordered: number
          quantity_received: number
          unit_cost: number
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          expiration_date?: string | null
          id?: string
          product_id: string
          purchase_order_id: string
          quantity_ordered: number
          quantity_received?: number
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          expiration_date?: string | null
          id?: string
          product_id?: string
          purchase_order_id?: string
          quantity_ordered?: number
          quantity_received?: number
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "inventory_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          order_date: string
          received_date: string | null
          reference_number: string | null
          status: string
          supplier_id: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          received_date?: string | null
          reference_number?: string | null
          status?: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          received_date?: string | null
          reference_number?: string | null
          status?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "inventory_suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      recalls: {
        Row: {
          appointment_id: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          dismissed_reason: string | null
          doctor_id: string | null
          due_date: string
          id: string
          notes: string | null
          patient_id: string
          reason: string
          status: string
          treatment_record_id: string | null
          updated_at: string
          visit_type_id: string | null
        }
        Insert: {
          appointment_id?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          dismissed_reason?: string | null
          doctor_id?: string | null
          due_date: string
          id?: string
          notes?: string | null
          patient_id: string
          reason: string
          status?: string
          treatment_record_id?: string | null
          updated_at?: string
          visit_type_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          dismissed_reason?: string | null
          doctor_id?: string | null
          due_date?: string
          id?: string
          notes?: string | null
          patient_id?: string
          reason?: string
          status?: string
          treatment_record_id?: string | null
          updated_at?: string
          visit_type_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recalls_treatment_record_id_fkey"
            columns: ["treatment_record_id"]
            isOneToOne: true
            referencedRelation: "treatment_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recalls_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recalls_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recalls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recalls_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recalls_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recalls_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission_id: string
          role_id: string
        }
        Insert: {
          permission_id: string
          role_id: string
        }
        Update: {
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_system: boolean
          key: string
          label: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          key: string
          label: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          key?: string
          label?: string
        }
        Relationships: []
      }
      scheduler_runs: {
        Row: {
          created_at: string
          finished_at: string | null
          id: string
          results: Json | null
          started_at: string
          status: string
        }
        Insert: {
          created_at?: string
          finished_at?: string | null
          id?: string
          results?: Json | null
          started_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          id?: string
          results?: Json | null
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      staff_profiles: {
        Row: {
          avatar_url: string | null
          branch_id: string | null
          clinic_id: string | null
          created_at: string
          deleted_at: string | null
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          role: Database["public"]["Enums"]["staff_role"]
          role_id: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          branch_id?: string | null
          clinic_id?: string | null
          created_at?: string
          deleted_at?: string | null
          full_name: string
          id: string
          is_active?: boolean
          phone?: string | null
          role: Database["public"]["Enums"]["staff_role"]
          role_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          branch_id?: string | null
          clinic_id?: string | null
          created_at?: string
          deleted_at?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["staff_role"]
          role_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_profiles_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_profiles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      teeth: {
        Row: {
          arch: string | null
          created_at: string
          dentition: string | null
          fdi_number: number
          quadrant: number | null
          tooth_position: number | null
        }
        Insert: {
          arch?: string | null
          created_at?: string
          dentition?: string | null
          fdi_number: number
          quadrant?: number | null
          tooth_position?: number | null
        }
        Update: {
          arch?: string | null
          created_at?: string
          dentition?: string | null
          fdi_number?: number
          quadrant?: number | null
          tooth_position?: number | null
        }
        Relationships: []
      }
      treatment_plan_items: {
        Row: {
          appointment_id: string | null
          clinic_id: string
          created_at: string
          decided_at: string | null
          estimated_price: number
          id: string
          notes: string | null
          priority: string
          procedure_name: string
          quantity: number
          sequence: number
          status: string
          tooth_id: number | null
          tooth_reference: string | null
          treatment_plan_id: string
          updated_at: string
          visit_type_id: string | null
        }
        Insert: {
          appointment_id?: string | null
          clinic_id: string
          created_at?: string
          decided_at?: string | null
          estimated_price: number
          id?: string
          notes?: string | null
          priority?: string
          procedure_name: string
          quantity?: number
          sequence: number
          status?: string
          tooth_id?: number | null
          tooth_reference?: string | null
          treatment_plan_id: string
          updated_at?: string
          visit_type_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          clinic_id?: string
          created_at?: string
          decided_at?: string | null
          estimated_price?: number
          id?: string
          notes?: string | null
          priority?: string
          procedure_name?: string
          quantity?: number
          sequence?: number
          status?: string
          tooth_id?: number | null
          tooth_reference?: string | null
          treatment_plan_id?: string
          updated_at?: string
          visit_type_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "treatment_plan_items_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plan_items_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plan_items_tooth_id_fkey"
            columns: ["tooth_id"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["fdi_number"]
          },
          {
            foreignKeyName: "treatment_plan_items_treatment_plan_id_fkey"
            columns: ["treatment_plan_id"]
            isOneToOne: false
            referencedRelation: "treatment_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plan_items_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_plans: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          patient_id: string
          status: string
          title: string | null
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          patient_id: string
          status?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          patient_id?: string
          status?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_plans_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plans_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plans_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_records: {
        Row: {
          appointment_id: string
          clinic_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          doctor_id: string
          id: string
          notes: string | null
          patient_id: string
          tooth_id: number | null
          treatment_plan_item_id: string | null
          updated_at: string
          visit_type_id: string
        }
        Insert: {
          appointment_id: string
          clinic_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          doctor_id: string
          id?: string
          notes?: string | null
          patient_id: string
          tooth_id?: number | null
          treatment_plan_item_id?: string | null
          updated_at?: string
          visit_type_id: string
        }
        Update: {
          appointment_id?: string
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          doctor_id?: string
          id?: string
          notes?: string | null
          patient_id?: string
          tooth_id?: number | null
          treatment_plan_item_id?: string | null
          updated_at?: string
          visit_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_records_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_records_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_records_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_records_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_records_tooth_id_fkey"
            columns: ["tooth_id"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["fdi_number"]
          },
          {
            foreignKeyName: "treatment_records_treatment_plan_item_id_fkey"
            columns: ["treatment_plan_item_id"]
            isOneToOne: false
            referencedRelation: "treatment_plan_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_records_visit_type_id_fkey"
            columns: ["visit_type_id"]
            isOneToOne: false
            referencedRelation: "visit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      visit_types: {
        Row: {
          billing_code: string | null
          category: string | null
          clinic_id: string
          color: string
          created_at: string
          default_duration_minutes: number
          id: string
          is_active: boolean
          name: string
          price: number
          recall_interval_months: number | null
          updated_at: string
        }
        Insert: {
          billing_code?: string | null
          category?: string | null
          clinic_id: string
          color?: string
          created_at?: string
          default_duration_minutes?: number
          id?: string
          is_active?: boolean
          name: string
          price?: number
          recall_interval_months?: number | null
          updated_at?: string
        }
        Update: {
          billing_code?: string | null
          category?: string | null
          clinic_id?: string
          color?: string
          created_at?: string
          default_duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          recall_interval_months?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_types_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      erase_patient: {
        Args: { p_patient_id: string }
        Returns: string[]
      }
      check_auth_code: {
        Args: {
          p_code_hash: string
          p_consume: boolean
          p_email_hash: string
          p_id: string
          p_purpose: string
        }
        Returns: boolean
      }
      clear_auth_limits: {
        Args: { p_key_hashes: string[] }
        Returns: undefined
      }
      find_login_user: {
        Args: { p_email: string }
        Returns: string
      }
      issue_auth_code: {
        Args: { p_code_hash: string; p_email_hash: string; p_purpose: string }
        Returns: string
      }
      take_auth_limit: {
        Args: { p_key_hash: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      claim_scheduler_run: {
        Args: { p_stale_after_seconds?: number }
        Returns: string
      }
      compute_full_compensation: {
        Args: { p_config: Json; p_subtotal: number; p_type: string }
        Returns: number
      }
      create_notification: {
        Args: {
          p_action_label?: string
          p_action_url?: string
          p_body?: string
          p_clinic_id: string
          p_created_by?: string
          p_entity_id?: string
          p_entity_type?: string
          p_event_key?: string
          p_priority: string
          p_recipient_staff_ids: string[]
          p_requires_action?: boolean
          p_source: string
          p_title: string
          p_type: string
        }
        Returns: string
      }
      current_permissions: { Args: never; Returns: string[] }
      finish_scheduler_run: {
        Args: { p_results?: Json; p_run_id: string; p_status: string }
        Returns: undefined
      }
      recalculate_invoice_totals: {
        Args: { target_invoice_id: string }
        Returns: undefined
      }
      report_revenue_series: {
        Args: { p_branch_id?: string; p_bucket: string; p_end: string; p_start: string }
        Returns: {
          bucket_start: string
          revenue: number
        }[]
      }
      resolve_compensation_entry: {
        Args: { p_earning_id: string }
        Returns: string
      }
      resolve_compensation_rule: {
        Args: {
          p_as_of_date: string
          p_clinic_id: string
          p_doctor_id: string
          p_visit_type_id: string
        }
        Returns: {
          clinic_id: string
          config: Json
          created_at: string
          created_by: string | null
          doctor_id: string | null
          effective_from: string
          effective_to: string | null
          id: string
          type: string
          updated_at: string
          visit_type_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "compensation_rules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      run_doctor_settlement: {
        Args: {
          p_doctor_id: string
          p_period_end: string
          p_period_start: string
        }
        Returns: string
      }
      replace_invoice_installments: {
        Args: { p_invoice_id: string; p_items: Json }
        Returns: undefined
      }
      search_patients: {
        Args: {
          p_doctor_id?: string
          p_gender?: string
          p_page?: number
          p_page_size?: number
          p_query?: string
          p_sort_by?: string
          p_sort_dir?: string
          p_status?: Database["public"]["Enums"]["patient_status"]
        }
        Returns: {
          clinic_id: string
          created_at: string
          date_of_birth: string
          email: string
          first_name: string
          full_name: string
          gender: string
          id: string
          last_name: string
          last_visit_at: string
          patient_number: string
          phone: string
          photo_path: string
          preferred_dentist_id: string
          status: Database["public"]["Enums"]["patient_status"]
          tags: string[]
          total_count: number
          updated_at: string
        }[]
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
    }
    Enums: {
      subscription_status:
        | "complimentary"
        | "trialing"
        | "active"
        | "past_due"
        | "suspended"
        | "canceled"
      alert_severity: "info" | "warning" | "critical"
      appointment_status:
        | "scheduled"
        | "confirmed"
        | "checked_in"
        | "waiting"
        | "in_treatment"
        | "completed"
        | "cancelled"
        | "no_show"
      patient_file_type:
        | "photo"
        | "radiograph"
        | "pdf"
        | "consent_form"
        | "other"
      patient_status: "active" | "inactive" | "archived"
      staff_role:
        | "super_admin"
        | "admin"
        | "doctor"
        | "assistant"
        | "reception"
        | "accounting"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      subscription_status: ["complimentary", "trialing", "active", "past_due", "suspended", "canceled"],
      alert_severity: ["info", "warning", "critical"],
      appointment_status: [
        "scheduled",
        "confirmed",
        "checked_in",
        "waiting",
        "in_treatment",
        "completed",
        "cancelled",
        "no_show",
      ],
      patient_file_type: [
        "photo",
        "radiograph",
        "pdf",
        "consent_form",
        "other",
      ],
      patient_status: ["active", "inactive", "archived"],
      staff_role: [
        "super_admin",
        "admin",
        "doctor",
        "assistant",
        "reception",
        "accounting",
      ],
    },
  },
} as const
