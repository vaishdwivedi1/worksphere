import express from "express";
import { verifyToken } from "../middlewares/authMiddleware.js";
import {
  getSalesMarketingOverview, listLeads, createLead, updateLead, deleteLead,
  listDeals, createDeal, updateDeal, listActivities, createActivity, completeActivity,
  listCampaigns, createCampaign, updateCampaign, listMembersForCrm,
} from "../controllers/salesMarketingController.js";

const router = express.Router();
router.use("/v1/crm", verifyToken);
router.get("/v1/crm/overview", getSalesMarketingOverview);
router.get("/v1/crm/members", listMembersForCrm);
router.get("/v1/crm/leads", listLeads);
router.post("/v1/crm/leads", createLead);
router.patch("/v1/crm/leads/:id", updateLead);
router.delete("/v1/crm/leads/:id", deleteLead);
router.get("/v1/crm/deals", listDeals);
router.post("/v1/crm/deals", createDeal);
router.patch("/v1/crm/deals/:id", updateDeal);
router.get("/v1/crm/activities", listActivities);
router.post("/v1/crm/activities", createActivity);
router.patch("/v1/crm/activities/:id/toggle", completeActivity);
router.get("/v1/crm/campaigns", listCampaigns);
router.post("/v1/crm/campaigns", createCampaign);
router.patch("/v1/crm/campaigns/:id", updateCampaign);
export default router;
