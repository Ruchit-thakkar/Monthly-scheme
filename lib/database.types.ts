export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      app_settings: {
        Row: {
          default_member_amount: number | null;
          id: string;
          singleton_key: boolean;
          theme_mode: "light" | "dark";
          total_balance: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          default_member_amount?: number | null;
          id?: string;
          singleton_key?: boolean;
          theme_mode?: "light" | "dark";
          total_balance?: number;
          updated_at?: string;
        };
        Update: {
          default_member_amount?: number | null;
          id?: string;
          singleton_key?: boolean;
          theme_mode?: "light" | "dark";
          total_balance?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          amount: number;
          description: string;
          expense_date: string;
          id: string;
          month: number;
          title: string;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          description?: string;
          expense_date?: string;
          id?: string;
          month: number;
          title: string;
          year: number;
        };
        Update: {
          amount?: number;
          description?: string;
          expense_date?: string;
          id?: string;
          month?: number;
          title?: string;
          year?: number;
        };
        Relationships: [];
      };
      member_payments: {
        Row: {
          amount: number;
          id: string;
          member_id: string;
          member_name: string;
          month: number;
          payment_date: string;
          status: "Paid" | "Pending";
          year: number;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          id?: string;
          member_id: string;
          member_name: string;
          month: number;
          payment_date?: string;
          status?: "Paid" | "Pending";
          year: number;
        };
        Update: {
          amount?: number;
          id?: string;
          member_id?: string;
          member_name?: string;
          month?: number;
          payment_date?: string;
          status?: "Paid" | "Pending";
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "member_payments_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "members";
            referencedColumns: ["id"];
          },
        ];
      };
      members: {
        Row: {
          created_at: string;
          id: string;
          mobile_number: string | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          mobile_number?: string | null;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          mobile_number?: string | null;
          name?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      adjust_total_balance: {
        Args: { p_amount: number; p_mode: string };
        Returns: Json;
      };
      delete_expense: {
        Args: { p_expense_id: string };
        Returns: Json;
      };
      record_expense: {
        Args: {
          p_amount?: number;
          p_description?: string;
          p_expense_date?: string;
          p_month?: number;
          p_title: string;
          p_year?: number;
        };
        Returns: Json;
      };
      record_member_payment: {
        Args: {
          p_amount?: number;
          p_member_id: string;
          p_month: number;
          p_payment_date?: string;
          p_status?: string;
          p_year: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type AppSettings = Database["public"]["Tables"]["app_settings"]["Row"];
export type Member = Database["public"]["Tables"]["members"]["Row"];
export type MemberPayment = Database["public"]["Tables"]["member_payments"]["Row"];
export type Expense = Database["public"]["Tables"]["expenses"]["Row"];
