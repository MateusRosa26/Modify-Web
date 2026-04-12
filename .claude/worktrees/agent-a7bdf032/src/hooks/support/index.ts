/**
 * Barrel export for support hooks
 */

export { 
  useSupportCategories,
  useUserSupportCategories,
  useSellerSupportCategories,
  useSupportTickets,
  useSupportTicket,
  useSupportMessages,
  useCreateSupportTicket,
  useMarkTicketResolved,
  useDeleteTicket,
  useCreateSupportMessage,
  useUpdateTicketStatus
} from './use-support-tickets';

export type { 
  SupportCategory, 
  SupportTicket, 
  SupportMessage, 
  CreateTicketData, 
  CreateMessageData 
} from './use-support-tickets';

