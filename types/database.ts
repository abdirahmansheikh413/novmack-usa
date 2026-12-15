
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
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"at": string,"changes": Json | null,"entity": string,"entity_id": string | null,"id": number,"organization_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"at"?: string,"changes"?: Json | null,"entity": string,"entity_id"?: string | null,"id"?: never,"organization_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"at"?: string,"changes"?: Json | null,"entity"?: string,"entity_id"?: string | null,"id"?: never,"organization_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"demo_requests": {
                  Row: {
                    "company": string | null,"created_at": string,"email": string,"fleet_size": string | null,"id": string,"message": string | null,"name": string,"phone": string | null,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company"?: string | null,"created_at"?: string,"email": string,"fleet_size"?: string | null,"id"?: string,"message"?: string | null,"name": string,"phone"?: string | null,"source": string
                  }
                  Update: {
                    "company"?: string | null,"created_at"?: string,"email"?: string,"fleet_size"?: string | null,"id"?: string,"message"?: string | null,"name"?: string,"phone"?: string | null,"source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"documents": {
                  Row: {
                    "archived_at": string | null,"bucket": string,"created_at": string,"driver_id": string | null,"driver_visible": boolean,"file_name": string,"id": string,"kind": Database["public"]['Enums']["document_kind"],"mime_type": string,"organization_id": string,"path": string,"repair_request_id": string | null,"sha256": string,"size_bytes": number,"uploaded_by": string,"vehicle_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"bucket"?: string,"created_at"?: string,"driver_id"?: string | null,"driver_visible"?: boolean,"file_name": string,"id"?: string,"kind": Database["public"]['Enums']["document_kind"],"mime_type": string,"organization_id": string,"path": string,"repair_request_id"?: string | null,"sha256": string,"size_bytes": number,"uploaded_by": string,"vehicle_id"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"bucket"?: string,"created_at"?: string,"driver_id"?: string | null,"driver_visible"?: boolean,"file_name"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["document_kind"],"mime_type"?: string,"organization_id"?: string,"path"?: string,"repair_request_id"?: string | null,"sha256"?: string,"size_bytes"?: number,"uploaded_by"?: string,"vehicle_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_organization_id_driver_id_fkey"
      columns: ["organization_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "documents_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_organization_id_vehicle_id_fkey"
      columns: ["organization_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "documents_repair_fk"
      columns: ["organization_id","repair_request_id"]
isOneToOne: false
      referencedRelation: "repair_requests"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"driver_assignments": {
                  Row: {
                    "assigned_by": string | null,"created_at": string,"driver_id": string,"ends_at": string | null,"id": string,"organization_id": string,"starts_at": string,"vehicle_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_by"?: string | null,"created_at"?: string,"driver_id": string,"ends_at"?: string | null,"id"?: string,"organization_id": string,"starts_at"?: string,"vehicle_id": string
                  }
                  Update: {
                    "assigned_by"?: string | null,"created_at"?: string,"driver_id"?: string,"ends_at"?: string | null,"id"?: string,"organization_id"?: string,"starts_at"?: string,"vehicle_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "driver_assignments_organization_id_driver_id_fkey"
      columns: ["organization_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "driver_assignments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "driver_assignments_organization_id_vehicle_id_fkey"
      columns: ["organization_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"drivers": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"license_expires_on": string | null,"license_number": string | null,"license_state": string | null,"notes": string | null,"organization_id": string,"phone": string | null,"status": Database["public"]['Enums']["driver_status"],"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id"?: string,"license_expires_on"?: string | null,"license_number"?: string | null,"license_state"?: string | null,"notes"?: string | null,"organization_id": string,"phone"?: string | null,"status"?: Database["public"]['Enums']["driver_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"license_expires_on"?: string | null,"license_number"?: string | null,"license_state"?: string | null,"notes"?: string | null,"organization_id"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["driver_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "drivers_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "drivers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_line_items": {
                  Row: {
                    "amount_cents": number | null,"description": string,"id": string,"invoice_id": string,"kind": string,"organization_id": string,"position": number,"quantity": number,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: never,"description": string,"id"?: string,"invoice_id": string,"kind": string,"organization_id": string,"position": number,"quantity": number,"unit_price_cents": number
                  }
                  Update: {
                    "amount_cents"?: never,"description"?: string,"id"?: string,"invoice_id"?: string,"kind"?: string,"organization_id"?: string,"position"?: number,"quantity"?: number,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_line_items_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoice_line_items_organization_id_invoice_id_fkey"
      columns: ["organization_id","invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "category": Database["public"]['Enums']["expense_category"],"created_at": string,"created_by": string,"document_id": string | null,"due_on": string | null,"file_sha256": string | null,"id": string,"invoice_date": string,"invoice_number": string | null,"kind": Database["public"]['Enums']["invoice_kind"],"labor_cents": number,"maintenance_record_id": string | null,"needs_review": boolean,"notes": string | null,"organization_id": string,"other_cents": number,"paid_on": string | null,"parts_cents": number,"repair_request_id": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["invoice_status"],"submitted_by": string | null,"tax_cents": number,"total_cents": number | null,"updated_at": string,"vehicle_id": string | null,"vendor_id": string | null,"vendor_name": string,"void_reason": string | null,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category": Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by": string,"document_id"?: string | null,"due_on"?: string | null,"file_sha256"?: string | null,"id"?: string,"invoice_date": string,"invoice_number"?: string | null,"kind"?: Database["public"]['Enums']["invoice_kind"],"labor_cents"?: number,"maintenance_record_id"?: string | null,"needs_review"?: boolean,"notes"?: string | null,"organization_id": string,"other_cents"?: number,"paid_on"?: string | null,"parts_cents"?: number,"repair_request_id"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"submitted_by"?: string | null,"tax_cents"?: number,"total_cents"?: never,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id"?: string | null,"vendor_name": string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string,"document_id"?: string | null,"due_on"?: string | null,"file_sha256"?: string | null,"id"?: string,"invoice_date"?: string,"invoice_number"?: string | null,"kind"?: Database["public"]['Enums']["invoice_kind"],"labor_cents"?: number,"maintenance_record_id"?: string | null,"needs_review"?: boolean,"notes"?: string | null,"organization_id"?: string,"other_cents"?: number,"paid_on"?: string | null,"parts_cents"?: number,"repair_request_id"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"submitted_by"?: string | null,"tax_cents"?: number,"total_cents"?: never,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id"?: string | null,"vendor_name"?: string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_organization_id_document_id_fkey"
      columns: ["organization_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "invoices_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_organization_id_maintenance_record_id_fkey"
      columns: ["organization_id","maintenance_record_id"]
isOneToOne: false
      referencedRelation: "maintenance_records"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "invoices_organization_id_repair_request_id_fkey"
      columns: ["organization_id","repair_request_id"]
isOneToOne: false
      referencedRelation: "repair_requests"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "invoices_organization_id_vehicle_id_fkey"
      columns: ["organization_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "invoices_organization_id_vendor_id_fkey"
      columns: ["organization_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "invoices_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"maintenance_records": {
                  Row: {
                    "category": Database["public"]['Enums']["maintenance_category"],"cost_cents": number | null,"created_at": string,"custom_label": string | null,"id": string,"notes": string | null,"odometer_miles": number | null,"organization_id": string,"performed_on": string,"recorded_by": string,"schedule_id": string | null,"vehicle_id": string,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category": Database["public"]['Enums']["maintenance_category"],"cost_cents"?: number | null,"created_at"?: string,"custom_label"?: string | null,"id"?: string,"notes"?: string | null,"odometer_miles"?: number | null,"organization_id": string,"performed_on": string,"recorded_by": string,"schedule_id"?: string | null,"vehicle_id": string,"vendor_id"?: string | null
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["maintenance_category"],"cost_cents"?: number | null,"created_at"?: string,"custom_label"?: string | null,"id"?: string,"notes"?: string | null,"odometer_miles"?: number | null,"organization_id"?: string,"performed_on"?: string,"recorded_by"?: string,"schedule_id"?: string | null,"vehicle_id"?: string,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_records_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_records_organization_id_schedule_id_fkey"
      columns: ["organization_id","schedule_id"]
isOneToOne: false
      referencedRelation: "maintenance_schedules"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "maintenance_records_organization_id_vehicle_id_fkey"
      columns: ["organization_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "maintenance_records_organization_id_vendor_id_fkey"
      columns: ["organization_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "maintenance_records_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"maintenance_schedules": {
                  Row: {
                    "archived_at": string | null,"category": Database["public"]['Enums']["maintenance_category"],"created_at": string,"created_by": string | null,"custom_label": string | null,"id": string,"interval_days": number | null,"interval_miles": number | null,"last_done_miles": number | null,"last_done_on": string | null,"next_due_miles": number | null,"next_due_on": string | null,"notes": string | null,"organization_id": string,"updated_at": string,"vehicle_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"category": Database["public"]['Enums']["maintenance_category"],"created_at"?: string,"created_by"?: string | null,"custom_label"?: string | null,"id"?: string,"interval_days"?: number | null,"interval_miles"?: number | null,"last_done_miles"?: number | null,"last_done_on"?: string | null,"next_due_miles"?: never,"next_due_on"?: never,"notes"?: string | null,"organization_id": string,"updated_at"?: string,"vehicle_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"category"?: Database["public"]['Enums']["maintenance_category"],"created_at"?: string,"created_by"?: string | null,"custom_label"?: string | null,"id"?: string,"interval_days"?: number | null,"interval_miles"?: number | null,"last_done_miles"?: number | null,"last_done_on"?: string | null,"next_due_miles"?: never,"next_due_on"?: never,"notes"?: string | null,"organization_id"?: string,"updated_at"?: string,"vehicle_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_schedules_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_schedules_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_schedules_organization_id_vehicle_id_fkey"
      columns: ["organization_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"mileage_logs": {
                  Row: {
                    "id": string,"note": string | null,"odometer_miles": number,"organization_id": string,"recorded_at": string,"recorded_by": string,"vehicle_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"note"?: string | null,"odometer_miles": number,"organization_id": string,"recorded_at"?: string,"recorded_by": string,"vehicle_id": string
                  }
                  Update: {
                    "id"?: string,"note"?: string | null,"odometer_miles"?: number,"organization_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"vehicle_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mileage_logs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mileage_logs_organization_id_vehicle_id_fkey"
      columns: ["organization_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "mileage_logs_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"organization_id": string,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"organization_id": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["member_role"],"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"organization_id"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_memberships": {
                  Row: {
                    "created_at": string,"id": string,"organization_id": string,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"organization_id": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["member_role"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"organization_id"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_memberships_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organization_memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "address_line1": string,"address_line2": string | null,"city": string,"contact_email": string,"contact_name": string,"contact_phone": string | null,"country": string,"created_at": string,"created_by": string | null,"fleet_size": number,"id": string,"name": string,"postal_code": string,"preferred_language": string,"state": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line1": string,"address_line2"?: string | null,"city": string,"contact_email": string,"contact_name": string,"contact_phone"?: string | null,"country"?: string,"created_at"?: string,"created_by"?: string | null,"fleet_size": number,"id"?: string,"name": string,"postal_code": string,"preferred_language"?: string,"state": string,"updated_at"?: string
                  }
                  Update: {
                    "address_line1"?: string,"address_line2"?: string | null,"city"?: string,"contact_email"?: string,"contact_name"?: string,"contact_phone"?: string | null,"country"?: string,"created_at"?: string,"created_by"?: string | null,"fleet_size"?: number,"id"?: string,"name"?: string,"postal_code"?: string,"preferred_language"?: string,"state"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "active_organization_id": string | null,"created_at": string,"email": string | null,"full_name": string | null,"id": string,"phone": string | null,"preferred_language": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_organization_id"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"phone"?: string | null,"preferred_language"?: string,"updated_at"?: string
                  }
                  Update: {
                    "active_organization_id"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"phone"?: string | null,"preferred_language"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_active_organization_id_fkey"
      columns: ["active_organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"repair_activity": {
                  Row: {
                    "actor_id": string | null,"at": string,"data": NonNullable<Json>,"event": string,"from_status": Database["public"]['Enums']["repair_status"] | null,"id": number,"organization_id": string,"repair_request_id": string,"to_status": Database["public"]['Enums']["repair_status"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"at"?: string,"data"?: NonNullable<Json>,"event": string,"from_status"?: Database["public"]['Enums']["repair_status"] | null,"id"?: never,"organization_id": string,"repair_request_id": string,"to_status"?: Database["public"]['Enums']["repair_status"] | null
                  }
                  Update: {
                    "actor_id"?: string | null,"at"?: string,"data"?: NonNullable<Json>,"event"?: string,"from_status"?: Database["public"]['Enums']["repair_status"] | null,"id"?: never,"organization_id"?: string,"repair_request_id"?: string,"to_status"?: Database["public"]['Enums']["repair_status"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_activity_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_activity_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_activity_organization_id_repair_request_id_fkey"
      columns: ["organization_id","repair_request_id"]
isOneToOne: false
      referencedRelation: "repair_requests"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"repair_approvals": {
                  Row: {
                    "approved_amount_cents": number | null,"approver_id": string,"created_at": string,"decision": string,"id": string,"note": string | null,"organization_id": string,"repair_request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_amount_cents"?: number | null,"approver_id": string,"created_at"?: string,"decision": string,"id"?: string,"note"?: string | null,"organization_id": string,"repair_request_id": string
                  }
                  Update: {
                    "approved_amount_cents"?: number | null,"approver_id"?: string,"created_at"?: string,"decision"?: string,"id"?: string,"note"?: string | null,"organization_id"?: string,"repair_request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_approvals_approver_id_fkey"
      columns: ["approver_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_approvals_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_approvals_organization_id_repair_request_id_fkey"
      columns: ["organization_id","repair_request_id"]
isOneToOne: false
      referencedRelation: "repair_requests"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"repair_requests": {
                  Row: {
                    "actual_cost_cents": number | null,"cancelled_at": string | null,"completed_at": string | null,"created_at": string,"description": string,"estimated_cost_cents": number | null,"id": string,"number": number,"organization_id": string,"priority": Database["public"]['Enums']["repair_priority"],"reported_by_driver": string | null,"reported_by_user": string,"status": Database["public"]['Enums']["repair_status"],"status_changed_at": string,"title": string,"updated_at": string,"vehicle_id": string,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_cost_cents"?: number | null,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"description": string,"estimated_cost_cents"?: number | null,"id"?: string,"number": number,"organization_id": string,"priority"?: Database["public"]['Enums']["repair_priority"],"reported_by_driver"?: string | null,"reported_by_user": string,"status"?: Database["public"]['Enums']["repair_status"],"status_changed_at"?: string,"title": string,"updated_at"?: string,"vehicle_id": string,"vendor_id"?: string | null
                  }
                  Update: {
                    "actual_cost_cents"?: number | null,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"description"?: string,"estimated_cost_cents"?: number | null,"id"?: string,"number"?: number,"organization_id"?: string,"priority"?: Database["public"]['Enums']["repair_priority"],"reported_by_driver"?: string | null,"reported_by_user"?: string,"status"?: Database["public"]['Enums']["repair_status"],"status_changed_at"?: string,"title"?: string,"updated_at"?: string,"vehicle_id"?: string,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_requests_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_requests_organization_id_reported_by_driver_fkey"
      columns: ["organization_id","reported_by_driver"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "repair_requests_organization_id_vehicle_id_fkey"
      columns: ["organization_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "repair_requests_organization_id_vendor_id_fkey"
      columns: ["organization_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "repair_requests_reported_by_user_fkey"
      columns: ["reported_by_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"vehicles": {
                  Row: {
                    "archived_at": string | null,"category": Database["public"]['Enums']["vehicle_category"],"created_at": string,"created_by": string | null,"engine_type": string | null,"id": string,"license_plate": string | null,"license_state": string | null,"make": string,"model": string,"notes": string | null,"odometer_miles": number,"organization_id": string,"status": Database["public"]['Enums']["vehicle_status"],"unit_number": string,"updated_at": string,"vin": string | null,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"category": Database["public"]['Enums']["vehicle_category"],"created_at"?: string,"created_by"?: string | null,"engine_type"?: string | null,"id"?: string,"license_plate"?: string | null,"license_state"?: string | null,"make": string,"model": string,"notes"?: string | null,"odometer_miles"?: number,"organization_id": string,"status"?: Database["public"]['Enums']["vehicle_status"],"unit_number": string,"updated_at"?: string,"vin"?: string | null,"year": number
                  }
                  Update: {
                    "archived_at"?: string | null,"category"?: Database["public"]['Enums']["vehicle_category"],"created_at"?: string,"created_by"?: string | null,"engine_type"?: string | null,"id"?: string,"license_plate"?: string | null,"license_state"?: string | null,"make"?: string,"model"?: string,"notes"?: string | null,"odometer_miles"?: number,"organization_id"?: string,"status"?: Database["public"]['Enums']["vehicle_status"],"unit_number"?: string,"updated_at"?: string,"vin"?: string | null,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"vendors": {
                  Row: {
                    "address": string | null,"archived_at": string | null,"created_at": string,"email": string | null,"id": string,"name": string,"notes": string | null,"organization_id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"archived_at"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"organization_id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"archived_at"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"organization_id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendors_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"accept_my_invitation":
{ Args: { "p_invitation": string }; Returns: string
                           },
"assign_vehicle":
{ Args: { "p_driver": string,"p_vehicle": string }; Returns: undefined
                           },
"cancel_my_repair":
{ Args: { "p_repair": string }; Returns: undefined
                           },
"create_organization":
{ Args: { "p_address_line1": string,"p_address_line2": string,"p_city": string,"p_contact_email": string,"p_contact_name": string,"p_contact_phone": string,"p_country": string,"p_fleet_size": number,"p_language": string,"p_name": string,"p_postal_code": string,"p_state": string }; Returns: string
                           },
"expense_rollup":
{ Args: { "p_from": string,"p_org": string,"p_to": string,"p_vehicle"?: string }; Returns: {
              "category": Database["public"]['Enums']["expense_category"],"invoices": number,"kind": Database["public"]['Enums']["invoice_kind"],"labor_cents": number,"month": string,"other_cents": number,"parts_cents": number,"status": Database["public"]['Enums']["invoice_status"],"tax_cents": number,"total_cents": number,"vehicle_id": string
            }[]
                           },
"invitation_preview":
{ Args: { "p_token": string }; Returns: {
              "email": string,"organization_name": string,"role": Database["public"]['Enums']["member_role"],"status": string
            }[]
                           },
"my_invitations":
{ Args: Record<PropertyKey, never>; Returns: {
              "expires_at": string,"id": string,"organization_name": string,"role": Database["public"]['Enums']["member_role"]
            }[]
                           },
"my_receipts":
{ Args: Record<PropertyKey, never>; Returns: {
              "category": Database["public"]['Enums']["expense_category"],"created_at": string,"document_id": string,"id": string,"invoice_date": string,"needs_review": boolean,"status": Database["public"]['Enums']["invoice_status"],"total_cents": number,"unit_number": string,"vehicle_id": string,"vendor_name": string
            }[]
                           },
"my_repair_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"description": string,"id": string,"number": number,"priority": Database["public"]['Enums']["repair_priority"],"status": Database["public"]['Enums']["repair_status"],"timeline": Json,"title": string,"unit_number": string,"updated_at": string,"vehicle_id": string
            }[]
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"report_repair":
{ Args: { "p_description": string,"p_priority": Database["public"]['Enums']["repair_priority"],"p_title": string,"p_vehicle": string }; Returns: string
                           },
"save_invoice":
{ Args: { "p_data": Json,"p_id": string,"p_items"?: Json }; Returns: string
                           },
"submit_receipt":
{ Args: { "p_amount_cents": number,"p_category": Database["public"]['Enums']["expense_category"],"p_date": string,"p_document": string,"p_merchant": string,"p_note"?: string,"p_vehicle": string }; Returns: string
                           }
          }
          Enums: {
            "document_kind": "vehicle_photo"|"registration"|"insurance"|"repair_photo"|"invoice_original"|"receipt"|"other","driver_status": "active"|"inactive","expense_category": "repair"|"maintenance"|"tires"|"parts"|"fuel"|"other","invoice_kind": "invoice"|"receipt","invoice_status": "unpaid"|"paid"|"void","maintenance_category": "oil_change"|"tires"|"inspection"|"engine_service"|"custom","member_role": "owner"|"manager"|"driver"|"accountant","repair_priority": "low"|"normal"|"high"|"critical","repair_status": "reported"|"under_review"|"awaiting_approval"|"approved"|"in_progress"|"completed"|"cancelled","vehicle_category": "semi_truck"|"trailer"|"box_truck"|"commercial_van"|"other","vehicle_status": "active"|"under_repair"|"maintenance_due"|"out_of_service"|"archived"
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
            "document_kind": ["vehicle_photo", "registration", "insurance", "repair_photo", "invoice_original", "receipt", "other"],"driver_status": ["active", "inactive"],"expense_category": ["repair", "maintenance", "tires", "parts", "fuel", "other"],"invoice_kind": ["invoice", "receipt"],"invoice_status": ["unpaid", "paid", "void"],"maintenance_category": ["oil_change", "tires", "inspection", "engine_service", "custom"],"member_role": ["owner", "manager", "driver", "accountant"],"repair_priority": ["low", "normal", "high", "critical"],"repair_status": ["reported", "under_review", "awaiting_approval", "approved", "in_progress", "completed", "cancelled"],"vehicle_category": ["semi_truck", "trailer", "box_truck", "commercial_van", "other"],"vehicle_status": ["active", "under_repair", "maintenance_due", "out_of_service", "archived"]
          }
        }
} as const
