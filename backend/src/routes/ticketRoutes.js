import express from "express";
import APIPATHS from "../utils/APIPATHS.js";

import {
  createTicket,
  deleteTicket,
  getTicketById,
  getTickets,
  resolveTicketMember,
  updateTicket,
  updateTicketAssignees,
} from "../controllers/ticketController.js";

import {
  addAttachment,
  addLabelToTicket,
  createComment,
  createLabel,
  createSprint,
  deleteAttachment,
  deleteComment,
  deleteLabel,
  deleteSprint,
  getAttachments,
  getComments,
  getLabels,
  getSprints,
  getTicketActivity,
  removeLabelFromTicket,
  updateComment,
  updateSprint,
} from "../controllers/ticketRelatedController.js";
import verifyToken from "../middlewares/authMiddleware.js";
import upload from "../middlewares/ticketUploadMiddleware.js";

const router = express.Router();

router.use(verifyToken);
router.use(resolveTicketMember);

// TICKETS
router.post(APIPATHS.createTicket, createTicket);
router.get(APIPATHS.getAllTickets, getTickets);
router.get(APIPATHS.getTicketById, getTicketById);
router.patch(APIPATHS.updateTicket, updateTicket);
router.delete(APIPATHS.deleteTicket, deleteTicket);
router.put(APIPATHS.updateTicketAssignees, updateTicketAssignees);

// TICKET COMMENTS
router.get(APIPATHS.getTicketComments, getComments);
router.post(APIPATHS.createTicketComment, createComment);
router.patch(APIPATHS.updateTicketComment, updateComment);
router.delete(APIPATHS.deleteTicketComment, deleteComment);

// TICKET LABELS
router.get(APIPATHS.getTicketLabels, getLabels);
router.post(APIPATHS.createTicketLabel, createLabel);
router.delete(APIPATHS.deleteTicketLabel, deleteLabel);
router.post(APIPATHS.addLabelToTicket, addLabelToTicket);
router.delete(APIPATHS.removeLabelFromTicket, removeLabelFromTicket);

// TICKET SPRINTS
router.get(APIPATHS.getTicketSprints, getSprints);
router.post(APIPATHS.createTicketSprint, createSprint);
router.patch(APIPATHS.updateTicketSprint, updateSprint);
router.delete(APIPATHS.deleteTicketSprint, deleteSprint);

// TICKET ACTIVITY
router.get(APIPATHS.getTicketActivity, getTicketActivity);

// TICKET ATTACHMENTS
router.get(APIPATHS.getTicketAttachments, getAttachments);
router.post(APIPATHS.addTicketAttachment, upload.single("file"), addAttachment);
router.delete(APIPATHS.deleteTicketAttachment, deleteAttachment);

export default router;
