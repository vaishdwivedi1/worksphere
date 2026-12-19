import express from "express";
import { verifyToken } from "../middlewares/authMiddleware.js";
import APIPATHS from "../utils/APIPATHS.js";

import {
  getSalesMarketingOverview,
  listLeads,
  createLead,
  updateLead,
  deleteLead,
  listDeals,
  createDeal,
  updateDeal,
  listActivities,
  createActivity,
  completeActivity,
  listCampaigns,
  createCampaign,
  updateCampaign,
  listMembersForCrm,
} from "../controllers/salesMarketingController.js";

const router = express.Router();

// Apply authentication to all CRM routes
router.use("/v1/crm", verifyToken);

router.get(APIPATHS.getSalesMarketingOverview, getSalesMarketingOverview);

router.get(APIPATHS.getCrmMembers, listMembersForCrm);

// Leads
router.get(APIPATHS.getLeads, listLeads);
router.post(APIPATHS.createLead, createLead);
router.patch(APIPATHS.updateLead, updateLead);
router.delete(APIPATHS.deleteLead, deleteLead);

// Deals
router.get(APIPATHS.getDeals, listDeals);
router.post(APIPATHS.createDeal, createDeal);
router.patch(APIPATHS.updateDeal, updateDeal);

// Activities
router.get(APIPATHS.getActivities, listActivities);
router.post(APIPATHS.createActivity, createActivity);
router.patch(APIPATHS.toggleActivity, completeActivity);

// Campaigns
router.get(APIPATHS.getCampaigns, listCampaigns);
router.post(APIPATHS.createCampaign, createCampaign);
router.patch(APIPATHS.updateCampaign, updateCampaign);

export default router;
