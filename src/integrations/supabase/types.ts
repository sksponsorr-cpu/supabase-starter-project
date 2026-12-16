export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      admin_actions: {
        Row: {
          action: string;
          admin_id: string;
          created_at: string;
          details: NonNullable<Json>;
          id: string;
          target_user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          admin_id: string;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          target_user_id?: string | null;
        };
        Update: {
          action?: string;
          admin_id?: string;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          target_user_id?: string | null;
        };
        Relationships: [];
      };
      agent_flash_skills: {
        Row: {
          content: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          id?: string;
          updated_at?: string;
        };
        Update: {
          content?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_jobs: {
        Row: {
          cost_charged: number;
          created_at: string;
          error: string | null;
          id: string;
          kie_task_id: string | null;
          reconciled: boolean;
          refunded: boolean;
          result_url: string | null;
          seconds: number;
          status: string;
          tool: string;
          updated_at: string;
          user_id: string;
          variant: string;
        };
        ComputedFields: never;
        Insert: {
          cost_charged: number;
          created_at?: string;
          error?: string | null;
          id?: string;
          kie_task_id?: string | null;
          reconciled?: boolean;
          refunded?: boolean;
          result_url?: string | null;
          seconds: number;
          status?: string;
          tool: string;
          updated_at?: string;
          user_id: string;
          variant: string;
        };
        Update: {
          cost_charged?: number;
          created_at?: string;
          error?: string | null;
          id?: string;
          kie_task_id?: string | null;
          reconciled?: boolean;
          refunded?: boolean;
          result_url?: string | null;
          seconds?: number;
          status?: string;
          tool?: string;
          updated_at?: string;
          user_id?: string;
          variant?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          created_at: string;
          id: string;
          promo_enabled: boolean;
          promo_prices: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          promo_enabled?: boolean;
          promo_prices?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          promo_enabled?: boolean;
          promo_prices?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      community_gallery: {
        Row: {
          created_at: string;
          generation_id: string | null;
          id: string;
          media_type: string;
          media_url: string | null;
          moderated_at: string | null;
          prompt: string;
          rejection_reason: string | null;
          status: string;
          storage_path: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          generation_id?: string | null;
          id?: string;
          media_type?: string;
          media_url?: string | null;
          moderated_at?: string | null;
          prompt: string;
          rejection_reason?: string | null;
          status?: string;
          storage_path?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          generation_id?: string | null;
          id?: string;
          media_type?: string;
          media_url?: string | null;
          moderated_at?: string | null;
          prompt?: string;
          rejection_reason?: string | null;
          status?: string;
          storage_path?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_gallery_generation_id_fkey";
            columns: ["generation_id"];
            isOneToOne: false;
            referencedRelation: "generations";
            referencedColumns: ["id"];
          },
        ];
      };
      credit_grants: {
        Row: {
          amount: number;
          created_at: string;
          expires_at: string;
          id: string;
          kind: string;
          ref: string | null;
          remaining: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          expires_at: string;
          id?: string;
          kind: string;
          ref?: string | null;
          remaining: number;
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          expires_at?: string;
          id?: string;
          kind?: string;
          ref?: string | null;
          remaining?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      daily_usage: {
        Row: {
          created_at: string;
          id: string;
          images_used: number;
          seconds_used: number;
          tier: string;
          updated_at: string;
          usage_date: string;
          user_id: string;
          video_pause_until: string | null;
          videos_used: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          images_used?: number;
          seconds_used?: number;
          tier?: string;
          updated_at?: string;
          usage_date?: string;
          user_id: string;
          video_pause_until?: string | null;
          videos_used?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          images_used?: number;
          seconds_used?: number;
          tier?: string;
          updated_at?: string;
          usage_date?: string;
          user_id?: string;
          video_pause_until?: string | null;
          videos_used?: number;
        };
        Relationships: [];
      };
      developer_earnings: {
        Row: {
          amount_eur: number;
          created_at: string;
          developer_id: string;
          id: string;
          order_id: string | null;
          rate: number;
        };
        ComputedFields: never;
        Insert: {
          amount_eur?: number;
          created_at?: string;
          developer_id: string;
          id?: string;
          order_id?: string | null;
          rate?: number;
        };
        Update: {
          amount_eur?: number;
          created_at?: string;
          developer_id?: string;
          id?: string;
          order_id?: string | null;
          rate?: number;
        };
        Relationships: [
          {
            foreignKeyName: "developer_earnings_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      device_fingerprints: {
        Row: {
          created_at: string;
          fingerprint: string;
          first_user_id: string;
          free_used: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          fingerprint: string;
          first_user_id: string;
          free_used?: boolean;
        };
        Update: {
          created_at?: string;
          fingerprint?: string;
          first_user_id?: string;
          free_used?: boolean;
        };
        Relationships: [];
      };
      generations: {
        Row: {
          credits_spent: number | null
          approved: boolean;
          aspect_ratio: string | null;
          created_at: string;
          duration: string | null;
          duration_seconds: number;
          error_message: string | null;
          id: string;
          media_type: string;
          media_url: string | null;
          moderated_at: string | null;
          moderation_status: string;
          project_id: string | null;
          prompt: string;
          rejection_reason: string | null;
          resolution: string | null;
          status: string;
          storage_path: string | null;
          submitted_public: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          credits_spent?: number | null
          approved?: boolean;
          aspect_ratio?: string | null;
          created_at?: string;
          duration?: string | null;
          duration_seconds?: number;
          error_message?: string | null;
          id?: string;
          media_type?: string;
          media_url?: string | null;
          moderated_at?: string | null;
          moderation_status?: string;
          project_id?: string | null;
          prompt: string;
          rejection_reason?: string | null;
          resolution?: string | null;
          status?: string;
          storage_path?: string | null;
          submitted_public?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          credits_spent?: number | null
          approved?: boolean;
          aspect_ratio?: string | null;
          created_at?: string;
          duration?: string | null;
          duration_seconds?: number;
          error_message?: string | null;
          id?: string;
          media_type?: string;
          media_url?: string | null;
          moderated_at?: string | null;
          moderation_status?: string;
          project_id?: string | null;
          prompt?: string;
          rejection_reason?: string | null;
          resolution?: string | null;
          status?: string;
          storage_path?: string | null;
          submitted_public?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "generations_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          amount_eur: number;
          amount_local: number;
          country_code: string;
          created_at: string;
          currency: string;
          customer_email: string;
          customer_name: string;
          error_message: string | null;
          exchange_rate: number;
          id: string;
          last_checked_at: string | null;
          mobile: string;
          payment_link: string | null;
          payment_method: string;
          period: string;
          product_id: string;
          provider: string;
          provider_message: string | null;
          provider_response: Json | null;
          provider_session_id: string | null;
          provider_transaction_id: string | null;
          status: string;
          tier: string;
          transaction_id: string;
          updated_at: string;
          user_id: string | null;
          webhook_payload: Json | null;
        };
        ComputedFields: never;
        Insert: {
          amount_eur: number;
          amount_local: number;
          country_code: string;
          created_at?: string;
          currency: string;
          customer_email: string;
          customer_name: string;
          error_message?: string | null;
          exchange_rate: number;
          id?: string;
          last_checked_at?: string | null;
          mobile: string;
          payment_link?: string | null;
          payment_method: string;
          period?: string;
          product_id: string;
          provider?: string;
          provider_message?: string | null;
          provider_response?: Json | null;
          provider_session_id?: string | null;
          provider_transaction_id?: string | null;
          status?: string;
          tier: string;
          transaction_id: string;
          updated_at?: string;
          user_id?: string | null;
          webhook_payload?: Json | null;
        };
        Update: {
          amount_eur?: number;
          amount_local?: number;
          country_code?: string;
          created_at?: string;
          currency?: string;
          customer_email?: string;
          customer_name?: string;
          error_message?: string | null;
          exchange_rate?: number;
          id?: string;
          last_checked_at?: string | null;
          mobile?: string;
          payment_link?: string | null;
          payment_method?: string;
          period?: string;
          product_id?: string;
          provider?: string;
          provider_message?: string | null;
          provider_response?: Json | null;
          provider_session_id?: string | null;
          provider_transaction_id?: string | null;
          status?: string;
          tier?: string;
          transaction_id?: string;
          updated_at?: string;
          user_id?: string | null;
          webhook_payload?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: "orders_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "product_prices";
            referencedColumns: ["id"];
          },
        ];
      };
      partner_applications: {
        Row: {
          admin_note: string | null;
          audience: string;
          channels: string;
          country_code: string;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          phone: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          audience?: string;
          channels: string;
          country_code: string;
          created_at?: string;
          email: string;
          full_name: string;
          id?: string;
          phone: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          user_id: string;
        };
        Update: {
          admin_note?: string | null;
          audience?: string;
          channels?: string;
          country_code?: string;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          phone?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      partner_commissions: {
        Row: {
          commission_eur: number;
          created_at: string;
          id: string;
          order_amount_eur: number;
          order_id: string | null;
          referred_id: string;
          referrer_id: string;
          status: string;
          withdrawal_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          commission_eur: number;
          created_at?: string;
          id?: string;
          order_amount_eur: number;
          order_id?: string | null;
          referred_id: string;
          referrer_id: string;
          status?: string;
          withdrawal_id?: string | null;
        };
        Update: {
          commission_eur?: number;
          created_at?: string;
          id?: string;
          order_amount_eur?: number;
          order_id?: string | null;
          referred_id?: string;
          referrer_id?: string;
          status?: string;
          withdrawal_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "partner_commissions_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: true;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "partner_commissions_withdrawal_id_fkey";
            columns: ["withdrawal_id"];
            isOneToOne: false;
            referencedRelation: "partner_withdrawals";
            referencedColumns: ["id"];
          },
        ];
      };
      partner_withdrawals: {
        Row: {
          admin_note: string | null;
          amount_eur: number;
          amount_local: number;
          country_code: string;
          created_at: string;
          currency: string;
          id: string;
          method: string;
          mobile: string;
          processed_at: string | null;
          processed_by: string | null;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          amount_eur: number;
          amount_local: number;
          country_code: string;
          created_at?: string;
          currency: string;
          id?: string;
          method: string;
          mobile: string;
          processed_at?: string | null;
          processed_by?: string | null;
          status?: string;
          user_id: string;
        };
        Update: {
          admin_note?: string | null;
          amount_eur?: number;
          amount_local?: number;
          country_code?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          method?: string;
          mobile?: string;
          processed_at?: string | null;
          processed_by?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      payment_attempts: {
        Row: {
          amount: number;
          checkout_url: string | null;
          created_at: string;
          currency: string;
          error_message: string | null;
          id: string;
          last_webhook_at: string | null;
          last_webhook_payload: Json | null;
          last_webhook_status: string | null;
          provider: string;
          reference: string;
          status: string;
          tier: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          checkout_url?: string | null;
          created_at?: string;
          currency?: string;
          error_message?: string | null;
          id?: string;
          last_webhook_at?: string | null;
          last_webhook_payload?: Json | null;
          last_webhook_status?: string | null;
          provider?: string;
          reference: string;
          status?: string;
          tier: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          checkout_url?: string | null;
          created_at?: string;
          currency?: string;
          error_message?: string | null;
          id?: string;
          last_webhook_at?: string | null;
          last_webhook_payload?: Json | null;
          last_webhook_status?: string | null;
          provider?: string;
          reference?: string;
          status?: string;
          tier?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      payment_orders: {
        Row: {
          amount_local: number;
          country_code: string;
          created_at: string;
          credits: number;
          currency: string;
          id: string;
          mode: string;
          paid_at: string | null;
          period: string;
          price_id: string;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_local: number;
          country_code: string;
          created_at?: string;
          credits?: number;
          currency: string;
          id: string;
          mode?: string;
          paid_at?: string | null;
          period?: string;
          price_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          amount_local?: number;
          country_code?: string;
          created_at?: string;
          credits?: number;
          currency?: string;
          id?: string;
          mode?: string;
          paid_at?: string | null;
          period?: string;
          price_id?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      payout_requests: {
        Row: {
          admin_note: string | null;
          amount_eur: number;
          created_at: string;
          developer_id: string;
          id: string;
          method: string;
          mobile: string | null;
          note: string | null;
          processed_at: string | null;
          processed_by: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          amount_eur: number;
          created_at?: string;
          developer_id: string;
          id?: string;
          method?: string;
          mobile?: string | null;
          note?: string | null;
          processed_at?: string | null;
          processed_by?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          admin_note?: string | null;
          amount_eur?: number;
          created_at?: string;
          developer_id?: string;
          id?: string;
          method?: string;
          mobile?: string | null;
          note?: string | null;
          processed_at?: string | null;
          processed_by?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_prices: {
        Row: {
          active: boolean;
          amount_eur: number;
          amount_eur_yearly: number | null;
          amount_fcfa: number | null;
          amount_fcfa_yearly: number | null;
          created_at: string;
          discount_percent: number;
          id: string;
          label: string;
          sort_order: number;
          tier: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          amount_eur: number;
          amount_eur_yearly?: number | null;
          amount_fcfa?: number | null;
          amount_fcfa_yearly?: number | null;
          created_at?: string;
          discount_percent?: number;
          id: string;
          label: string;
          sort_order?: number;
          tier: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          amount_eur?: number;
          amount_eur_yearly?: number | null;
          amount_fcfa?: number | null;
          amount_fcfa_yearly?: number | null;
          created_at?: string;
          discount_percent?: number;
          id?: string;
          label?: string;
          sort_order?: number;
          tier?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          credits_balance: number;
          credits_fraction: number;
          email: string | null;
          full_name: string | null;
          id: string;
          preferences: NonNullable<Json>;
          promo_claimed_at: string | null;
          role: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          credits_balance?: number;
          credits_fraction?: number;
          email?: string | null;
          full_name?: string | null;
          id: string;
          preferences?: NonNullable<Json>;
          promo_claimed_at?: string | null;
          role?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          credits_balance?: number;
          credits_fraction?: number;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          preferences?: NonNullable<Json>;
          promo_claimed_at?: string | null;
          role?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          created_at: string;
          id: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          title?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      referral_codes: {
        Row: {
          code: string;
          created_at: string;
          team_eligible_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          team_eligible_at?: string | null;
          user_id: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          team_eligible_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      referrals: {
        Row: {
          code: string;
          converted_at: string | null;
          created_at: string;
          id: string;
          order_id: string | null;
          referred_id: string;
          referrer_id: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          converted_at?: string | null;
          created_at?: string;
          id?: string;
          order_id?: string | null;
          referred_id: string;
          referrer_id: string;
        };
        Update: {
          code?: string;
          converted_at?: string | null;
          created_at?: string;
          id?: string;
          order_id?: string | null;
          referred_id?: string;
          referrer_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "referrals_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_order_events: {
        Row: {
          created_at: string;
          id: string;
          note: string;
          order_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          note?: string;
          order_id: string;
          status: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          note?: string;
          order_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shop_order_events_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "shop_orders";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_orders: {
        Row: {
          created_at: string;
          customer_address: string;
          customer_id: string | null;
          customer_name: string;
          customer_phone: string;
          delivery_method: string;
          id: string;
          product_id: string | null;
          product_name: string;
          quantity: number;
          status: string;
          tracking_code: string;
          unit_price: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          customer_address?: string;
          customer_id?: string | null;
          customer_name?: string;
          customer_phone?: string;
          delivery_method?: string;
          id?: string;
          product_id?: string | null;
          product_name?: string;
          quantity?: number;
          status?: string;
          tracking_code?: string;
          unit_price?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          customer_address?: string;
          customer_id?: string | null;
          customer_name?: string;
          customer_phone?: string;
          delivery_method?: string;
          id?: string;
          product_id?: string | null;
          product_name?: string;
          quantity?: number;
          status?: string;
          tracking_code?: string;
          unit_price?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shop_orders_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "shop_products";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_products: {
        Row: {
          category: string;
          created_at: string;
          description: string;
          id: string;
          image_url: string | null;
          is_active: boolean;
          name: string;
          price: string;
          stock: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          description?: string;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          name: string;
          price?: string;
          stock?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          name?: string;
          price?: string;
          stock?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      shops: {
        Row: {
          address: string;
          category: string;
          country: string;
          created_at: string;
          description: string;
          id: string;
          logo_url: string | null;
          name: string;
          phone: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          category?: string;
          country?: string;
          created_at?: string;
          description?: string;
          id?: string;
          logo_url?: string | null;
          name: string;
          phone?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          address?: string;
          category?: string;
          country?: string;
          created_at?: string;
          description?: string;
          id?: string;
          logo_url?: string | null;
          name?: string;
          phone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          auto_renew: boolean;
          created_at: string;
          ends_at: string | null;
          id: string;
          is_active: boolean;
          plan_type: string | null;
          started_at: string;
          status: string;
          tier: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auto_renew?: boolean;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          plan_type?: string | null;
          started_at?: string;
          status?: string;
          tier?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          auto_renew?: boolean;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          plan_type?: string | null;
          started_at?: string;
          status?: string;
          tier?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      support_messages: {
        Row: {
          body: string;
          created_at: string;
          email: string | null;
          id: string;
          status: string;
          subject: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          email?: string | null;
          id?: string;
          status?: string;
          subject: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          email?: string | null;
          id?: string;
          status?: string;
          subject?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      support_replies: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          is_staff: boolean;
          message_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          is_staff?: boolean;
          message_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          is_staff?: boolean;
          message_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_replies_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "support_messages";
            referencedColumns: ["id"];
          },
        ];
      };
      team_invitations: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          email: string;
          id: string;
          invited_by: string | null;
          role: Database["public"]["Enums"]["app_role"];
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          invited_by?: string | null;
          role: Database["public"]["Enums"]["app_role"];
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          invited_by?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Relationships: [];
      };
      trial_grants: {
        Row: {
          amount: number;
          granted_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          granted_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          granted_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_devices: {
        Row: {
          created_at: string;
          fingerprint: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          fingerprint: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          fingerprint?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_notifications: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          kind: string;
          read_at: string | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          kind?: string;
          read_at?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          read_at?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_quotas: {
        Row: {
          created_at: string;
          daily_video_limit_seconds: number;
          daily_video_remaining_seconds: number;
          daily_video_used_seconds: number;
          quota_period_end: string;
          quota_period_start: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          daily_video_limit_seconds?: number;
          daily_video_remaining_seconds?: number;
          daily_video_used_seconds?: number;
          quota_period_end?: string;
          quota_period_start?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          daily_video_limit_seconds?: number;
          daily_video_remaining_seconds?: number;
          daily_video_used_seconds?: number;
          quota_period_end?: string;
          quota_period_start?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_credits: {
        Args: {
          p_amount: number;
          p_kind: string;
          p_ref?: string;
          p_user: string;
        };
        Returns: number;
      };
      admin_remove_credits: {
        Args: { p_amount: number; p_reason: string; p_user: string };
        Returns: number;
      };
      current_tier: { Args: { _user_id: string }; Returns: string };
      debit_ai_credits: {
        Args: { p_cost: number; p_ref?: string; p_user: string };
        Returns: boolean;
      };
      expire_credits: { Args: Record<PropertyKey, never>; Returns: number };
      grant_trial_credits_once: {
        Args: { p_amount: number; p_user: string };
        Returns: boolean;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      place_shop_order: {
        Args: {
          p_address: string;
          p_customer: string;
          p_delivery: string;
          p_name: string;
          p_phone: string;
          p_product: string;
          p_quantity: number;
          p_shop_user: string;
        };
        Returns: {
          created_at: string;
          customer_address: string;
          customer_id: string | null;
          customer_name: string;
          customer_phone: string;
          delivery_method: string;
          id: string;
          product_id: string | null;
          product_name: string;
          quantity: number;
          status: string;
          tracking_code: string;
          unit_price: string;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "shop_orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      plan_video_seconds: { Args: { _plan: string }; Returns: number };
      recent_subscriptions: {
        Args: { _limit?: number };
        Returns: {
          country_code: string;
          created_at: string;
          first_initial: string;
          tier: string;
        }[];
      };
      refund_ai_credits: {
        Args: { p_cost: number; p_ref?: string; p_user: string };
        Returns: boolean;
      };
      refund_media_quota: {
        Args: { _media_type: string; _user_id: string };
        Returns: undefined;
      };
      refund_quota: {
        Args: { _seconds: number; _user_id: string };
        Returns: undefined;
      };
      refund_video_seconds: {
        Args: { _seconds: number; _user_id: string };
        Returns: undefined;
      };
      reserve_media_quota: {
        Args: { _media_type: string; _user_id: string };
        Returns: {
          allowed: boolean;
          images_used: number;
          reason: string;
          retry_at: string;
          videos_used: number;
        }[];
      };
      reserve_quota: {
        Args: { _seconds: number; _user_id: string };
        Returns: {
          allowed: boolean;
          seconds_limit: number;
          seconds_used: number;
          tier: string;
        }[];
      };
      reserve_video_seconds: {
        Args: { _seconds: number; _user_id: string };
        Returns: {
          allowed: boolean;
          expires_at: string;
          limit_seconds: number;
          period_end: string;
          plan_type: string;
          reason: string;
          remaining_seconds: number;
          used_seconds: number;
        }[];
      };
      spend_credits: {
        Args: { p_amount: number; p_ref?: string; p_user: string };
        Returns: boolean;
      };
      spendable_credits: { Args: { p_user: string }; Returns: number };
      tier_daily_seconds: { Args: { _tier: string }; Returns: number };
      update_shop_order_status: {
        Args: {
          p_note?: string;
          p_order: string;
          p_seller: string;
          p_status: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role:
        "admin" | "moderator" | "user" | "support" | "finance" | "developer";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "moderator",
        "user",
        "support",
        "finance",
        "developer",
      ],
    },
  },
} as const;
