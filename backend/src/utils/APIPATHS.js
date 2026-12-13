const APIPATHS = {
  // AUTH
  login: "/v1/auth/login",
  forgotPassword: "/v1/auth/forgot-password",
  changePassword: "/v1/auth/change-password",
  logout: "/v1/auth/logout",
  refreshToken: "/v1/auth/refresh-token",
  me: "/v1/auth/me",

  // ORGANIZATION
  createOrganization: "/v1/organization/create",
  verifyOrganizationOTP: "/v1/organization/verify-otp",

  // ORGANIZATION MEMBERS
  getAllMembers: "/v1/organization/members/:orgId",
  addMember: "/v1/organization/member/add",
  updateMember: "/v1/organization/member/update",
  deleteMember: "/v1/organization/member/delete",
  changeMemberStatus: "/v1/organization/member/change-status",
  generateMemberInvitationLink:
    "/v1/organization/member/generate-invitation-link",
  verifyMemberInvitationLink: "/v1/organization/member/verify-invitation-link",

  // TEAMS
  getTeams: "/v1/organization/teams/:orgId",
  getTeamById: "/v1/organization/team/:orgId/:teamId",
  createTeam: "/v1/organization/team/create",
  updateTeam: "/v1/organization/team/update",
  deleteTeam: "/v1/organization/team/delete/:orgId/:teamId",

  // TEAM MEMBERS
  getTeamMembers: "/v1/organization/team/members/:teamId",
  addTeamMember: "/v1/organization/team/members/add",
  removeTeamMember:
    "/v1/organization/team/members/remove/:orgId/:teamId/:memberId",

  // JOBS
  createJob: "/v1/jobs/create",
  getAllJobs: "/v1/jobs",
  getJobById: "/v1/jobs/:id",
  updateJob: "/v1/jobs/update/:id",
  updateJobStatus: "/v1/jobs/update-status/:id",
  deleteJob: "/v1/jobs/delete/:id",

  // CANDIDATES
  createCandidate: "/v1/candidates/create",
  getAllCandidates: "/v1/candidates",
  getCandidateById: "/v1/candidates/:id",
  updateCandidate: "/v1/candidates/update/:id",
  updateCandidateStatus: "/v1/candidates/update-status/:id",
  deleteCandidate: "/v1/candidates/delete/:id",

  // INTERVIEWS
  createInterview: "/v1/interviews/create",
  getInterviewsByCandidate: "/v1/interviews/candidate/:candidateId",
  updateInterview: "/v1/interviews/update/:id",
  deleteInterview: "/v1/interviews/delete/:id",

  // LEAVES
  createLeaveType: "/v1/leaves/types/create",
  getAllLeaveTypes: "/v1/leaves/types",
  getLeaveTypeById: "/v1/leaves/types/:id",
  updateLeaveType: "/v1/leaves/types/update/:id",
  deleteLeaveType: "/v1/leaves/types/delete/:id",

  applyLeave: "/v1/leaves/apply",
  getAllLeaves: "/v1/leaves",
  getLeaveById: "/v1/leaves/:id",
  approveLeave: "/v1/leaves/approve/:id",
  rejectLeave: "/v1/leaves/reject/:id",
  cancelLeave: "/v1/leaves/cancel/:id",
  updateLeave: "/v1/leaves/update/:id",

  // REQUESTS
  createRequest: "/v1/requests/create",
  getAllRequests: "/v1/requests",
  getRequestById: "/v1/requests/:id",
  updateRequest: "/v1/requests/update/:id",
  deleteRequest: "/v1/requests/delete/:id",
  closeRequest: "/v1/requests/close/:id",
  addRequestComment: "/v1/requests/:id/comments",
  getRequestComments: "/v1/requests/:id/comments",

  // ANNOUNCEMENTS
  createAnnouncement: "/v1/announcements/create",
  getAllAnnouncements: "/v1/announcements",
  updateAnnouncement: "/v1/announcements/update/:id",
  deleteAnnouncement: "/v1/announcements/delete/:id",
  archiveAnnouncement: "/v1/announcements/archive/:id",

  // TODO
  createTodo: "/v1/todos/create",
  getAllTodo: "/v1/todos",
  getTodoById: "/v1/todos/:id",
  updateTodo: "/v1/todos/update/:id",
  deleteTodo: "/v1/todos/delete/:id",

  // ============================================
  // TICKETING SYSTEM
  // ============================================

  // TICKETS
  createTicket: "/v1/tickets",
  getAllTickets: "/v1/tickets",
  getTicketById: "/v1/tickets/:ticketId",
  updateTicket: "/v1/tickets/:ticketId",
  deleteTicket: "/v1/tickets/:ticketId",
  updateTicketAssignees: "/v1/tickets/:ticketId/assignees",

  // TICKET COMMENTS
  getTicketComments: "/v1/tickets/:ticketId/comments",
  createTicketComment: "/v1/tickets/:ticketId/comments",
  updateTicketComment: "/v1/tickets/:ticketId/comments/:commentId",
  deleteTicketComment: "/v1/tickets/:ticketId/comments/:commentId",

  // TICKET LABELS
  getTicketLabels: "/v1/tickets/meta/labels",
  createTicketLabel: "/v1/tickets/meta/labels",
  deleteTicketLabel: "/v1/tickets/meta/labels/:labelId",
  addLabelToTicket: "/v1/tickets/:ticketId/labels/:labelId",
  removeLabelFromTicket: "/v1/tickets/:ticketId/labels/:labelId",

  // TICKET SPRINTS
  getTicketSprints: "/v1/tickets/meta/sprints",
  createTicketSprint: "/v1/tickets/meta/sprints",
  updateTicketSprint: "/v1/tickets/meta/sprints/:sprintId",
  deleteTicketSprint: "/v1/tickets/meta/sprints/:sprintId",

  // TICKET ACTIVITY
  getTicketActivity: "/v1/tickets/:ticketId/activity",

  // TICKET ATTACHMENTS
  getTicketAttachments: "/v1/tickets/:ticketId/attachments",
  addTicketAttachment: "/v1/tickets/:ticketId/attachments",
  deleteTicketAttachment: "/v1/tickets/:ticketId/attachments/:attachmentId",
};

export default APIPATHS;
