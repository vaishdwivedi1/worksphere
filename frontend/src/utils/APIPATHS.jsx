const APIPATHS = {
  // PAYMENTS
  createPaymentCheckout: "/worksphere/api/v1/payments/checkout",
  getSubscriptionStatus: "/worksphere/api/v1/payments/subscription",

  // AUTH
  verifyOrganization: "/worksphere/api/v1/organization/verify-otp",
  createOrganization: "/worksphere/api/v1/organization/create",
  login: "/worksphere/api/v1/auth/login",
  forgotPassword: "/worksphere/api/v1/auth/forgot-password",
  changePassword: "/worksphere/api/v1/auth/change-password",
  logout: "/worksphere/api/v1/auth/logout",
  verifyMemberInvitationLink:
    "/worksphere/api/v1/organization/member/verify-invitation-link",

  // MEMBERS
  getAllMember: "/worksphere/api/v1/organization/members",
  addMember: "/worksphere/api/v1/organization/member/add",
  updateMember: "/worksphere/api/v1/organization/member/update",
  deleteMember: "/worksphere/api/v1/organization/member/delete",
  changeStatusOfMember: "/worksphere/api/v1/organization/member/change-status",
  generateMemberInvitationLink:
    "/worksphere/api/v1/organization/member/generate-invitation-link",

  // TEAMS
  getAllTeams: "/worksphere/api/v1/organization/teams",
  getTeamById: "/worksphere/api/v1/organization/team",
  createTeam: "/worksphere/api/v1/organization/team/create",
  updateTeam: "/worksphere/api/v1/organization/team/update",
  deleteTeam: "/worksphere/api/v1/organization/team/delete",
  getTeamMembers: "/worksphere/api/v1/organization/team/members",
  addTeamMember: "/worksphere/api/v1/organization/team/members/add",
  removeTeamMember: "/worksphere/api/v1/organization/team/members/remove",

  // JOBS
  createJob: "/worksphere/api/v1/jobs/create",
  getAllJobs: "/worksphere/api/v1/jobs",
  getJobById: "/worksphere/api/v1/jobs/:id",
  updateJob: "/worksphere/api/v1/jobs/update/:id",
  updateJobStatus: "/worksphere/api/v1/jobs/update-status/:id",
  deleteJob: "/worksphere/api/v1/jobs/delete/:id",

  // CANDIDATES
  createCandidate: "/worksphere/api/v1/candidates/create",
  getAllCandidates: "/worksphere/api/v1/candidates",
  getCandidateById: "/worksphere/api/v1/candidates/:id",
  updateCandidate: "/worksphere/api/v1/candidates/update/:id",
  updateCandidateStatus: "/worksphere/api/v1/candidates/update-status/:id",
  deleteCandidate: "/worksphere/api/v1/candidates/delete/:id",

  // CANDIDATE ROUNDS
  createRound: "/worksphere/api/v1/candidates/round/create",
  updateRound: "/worksphere/api/v1/candidates/round/update/:id",
  deleteRound: "/worksphere/api/v1/candidates/round/delete/:id",

  // INTERVIEWS
  createInterview: "/worksphere/api/v1/interviews/create",
  getInterviewsByCandidate:
    "/worksphere/api/v1/interviews/candidate/:candidateId",
  updateInterview: "/worksphere/api/v1/interviews/update/:id",
  deleteInterview: "/worksphere/api/v1/interviews/delete/:id",

  // LEAVES
  createLeaveType: "/worksphere/api/v1/leaves/types/create",
  getAllLeaveTypes: "/worksphere/api/v1/leaves/types",
  getLeaveTypeById: "/worksphere/api/v1/leaves/types/:id",
  updateLeaveType: "/worksphere/api/v1/leaves/types/update/:id",
  deleteLeaveType: "/worksphere/api/v1/leaves/types/delete/:id",

  applyLeave: "/worksphere/api/v1/leaves/apply",
  getAllLeaves: "/worksphere/api/v1/leaves",
  getLeaveById: "/worksphere/api/v1/leaves/:id",
  approveLeave: "/worksphere/api/v1/leaves/approve/:id",
  rejectLeave: "/worksphere/api/v1/leaves/reject/:id",
  cancelLeave: "/worksphere/api/v1/leaves/cancel/:id",
  updateLeave: "/worksphere/api/v1/leaves/update/:id",

  // REQUESTS
  createRequest: "/worksphere/api/v1/requests/create",
  getAllRequests: "/worksphere/api/v1/requests",
  getRequestById: "/worksphere/api/v1/requests/:id",
  updateRequest: "/worksphere/api/v1/requests/update/:id",
  deleteRequest: "/worksphere/api/v1/requests/delete/:id",
  closeRequest: "/worksphere/api/v1/requests/close/:id",
  addRequestComment: "/worksphere/api/v1/requests/:id/comments",
  getRequestComments: "/worksphere/api/v1/requests/:id/comments",

  // ANNOUNCEMENTS
  createAnnouncement: "/worksphere/api/v1/announcements/create",
  getAllAnnouncements: "/worksphere/api/v1/announcements",
  updateAnnouncement: "/worksphere/api/v1/announcements/update/:id",
  deleteAnnouncement: "/worksphere/api/v1/announcements/delete/:id",
  archiveAnnouncement: "/worksphere/api/v1/announcements/archive/:id",

  // TODOS
  createTodo: "/worksphere/api/v1/todos/create",
  getAllTodos: "/worksphere/api/v1/todos",
  getTodoById: "/worksphere/api/v1/todos/:id",
  updateTodo: "/worksphere/api/v1/todos/update/:id",
  deleteTodo: "/worksphere/api/v1/todos/delete/:id",

  // TICKETS
  createTicket: "/worksphere/api/v1/tickets",
  getAllTickets: "/worksphere/api/v1/tickets",
  getTicketById: "/worksphere/api/v1/tickets/:ticketId",
  updateTicket: "/worksphere/api/v1/tickets/:ticketId",
  deleteTicket: "/worksphere/api/v1/tickets/:ticketId",
  updateTicketAssignees: "/worksphere/api/v1/tickets/:ticketId/assignees",

  // TICKET COMMENTS
  getTicketComments: "/worksphere/api/v1/tickets/:ticketId/comments",
  createTicketComment: "/worksphere/api/v1/tickets/:ticketId/comments",
  updateTicketComment:
    "/worksphere/api/v1/tickets/:ticketId/comments/:commentId",
  deleteTicketComment:
    "/worksphere/api/v1/tickets/:ticketId/comments/:commentId",

  // TICKET LABELS
  getTicketLabels: "/worksphere/api/v1/tickets/meta/labels",
  createTicketLabel: "/worksphere/api/v1/tickets/meta/labels",
  deleteTicketLabel: "/worksphere/api/v1/tickets/meta/labels/:labelId",
  addLabelToTicket: "/worksphere/api/v1/tickets/:ticketId/labels/:labelId",
  removeLabelFromTicket: "/worksphere/api/v1/tickets/:ticketId/labels/:labelId",

  // TICKET SPRINTS
  getTicketSprints: "/worksphere/api/v1/tickets/meta/sprints",
  createTicketSprint: "/worksphere/api/v1/tickets/meta/sprints",
  updateTicketSprint: "/worksphere/api/v1/tickets/meta/sprints/:sprintId",
  deleteTicketSprint: "/worksphere/api/v1/tickets/meta/sprints/:sprintId",

  // TICKET ACTIVITY
  getTicketActivity: "/worksphere/api/v1/tickets/:ticketId/activity",

  // TICKET ATTACHMENTS
  getTicketAttachments: "/worksphere/api/v1/tickets/:ticketId/attachments",
  addTicketAttachment: "/worksphere/api/v1/tickets/:ticketId/attachments",
  deleteTicketAttachment:
    "/worksphere/api/v1/tickets/:ticketId/attachments/:attachmentId",

  // CHAT - MEMBERS
  getChatMembers: "/worksphere/api/v1/chat/members",

  // CHAT - CHANNELS
  discoverChatChannels: "/worksphere/api/v1/chat/channels/discover",
  joinChatChannel: "/worksphere/api/v1/chat/channels/:conversationId/join",

  // CHAT - CONVERSATIONS
  getConversations: "/worksphere/api/v1/chat/conversations",
  createConversation: "/worksphere/api/v1/chat/conversations",
  getUnreadCounts: "/worksphere/api/v1/chat/conversations/unread",
  getConversation: "/worksphere/api/v1/chat/conversations/:conversationId",
  updateConversation: "/worksphere/api/v1/chat/conversations/:conversationId",
  archiveConversation: "/worksphere/api/v1/chat/conversations/:conversationId",
  leaveConversation:
    "/worksphere/api/v1/chat/conversations/:conversationId/leave",
  updateConversationPreferences:
    "/worksphere/api/v1/chat/conversations/:conversationId/preferences",

  // CHAT - CONVERSATION MEMBERS
  addConversationMembers:
    "/worksphere/api/v1/chat/conversations/:conversationId/members",
  removeConversationMember:
    "/worksphere/api/v1/chat/conversations/:conversationId/members/:memberId",

  // CHAT - MESSAGES
  getMessages: "/worksphere/api/v1/chat/conversations/:conversationId/messages",
  sendMessage: "/worksphere/api/v1/chat/conversations/:conversationId/messages",
  markConversationRead:
    "/worksphere/api/v1/chat/conversations/:conversationId/read",
  updateMessage: "/worksphere/api/v1/chat/messages/:messageId",
  deleteMessage: "/worksphere/api/v1/chat/messages/:messageId",

  // CHAT - REACTIONS AND PINS
  toggleMessageReaction:
    "/worksphere/api/v1/chat/messages/:messageId/reactions",
  pinMessage: "/worksphere/api/v1/chat/messages/:messageId/pin",
  getPinnedMessages:
    "/worksphere/api/v1/chat/conversations/:conversationId/pins",

  // CHAT - ATTACHMENTS
  uploadChatAttachment:
    "/worksphere/api/v1/chat/conversations/:conversationId/attachments",

  // CHAT - SEARCH
  searchChatMessages: "/worksphere/api/v1/chat/search",

  // CHAT - NOTIFICATIONS
  getChatNotifications: "/worksphere/api/v1/chat/notifications",
  markChatNotificationRead:
    "/worksphere/api/v1/chat/notifications/:notificationId/read",
  markAllChatNotificationsRead:
    "/worksphere/api/v1/chat/notifications/read-all",
};

export default APIPATHS;
