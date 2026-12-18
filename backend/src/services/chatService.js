import pool from "../config/postgres.js";
import { ChatConversation } from "../models/Chat.js";

export async function assertActiveOrganizationMember(memberId, organizationId, userId = null) {
  if ((!memberId && !userId) || !organizationId) {
    const error = new Error("Organization membership is required"); error.status = 403; throw error;
  }
  const result = await pool.query(
    `SELECT om.id, om.organization_id, om.user_id, om.email, om.role,
            u.name AS user_name, u.profile_picture
       FROM organization_members om
       LEFT JOIN users u ON u.id = om.user_id
      WHERE (($1::uuid IS NOT NULL AND om.id = $1) OR ($3::uuid IS NOT NULL AND om.user_id = $3))
        AND om.organization_id = $2 AND om.status = 'active'
      LIMIT 1`, [memberId || null, organizationId, userId || null]
  );
  if (!result.rows.length) { const error = new Error("Active organization membership not found"); error.status = 403; throw error; }
  const member = result.rows[0];
  return { id: member.id, organizationId: member.organization_id, name: member.user_name || member.email, email: member.email, role: member.role, profilePicture: member.profile_picture || null };
}

export async function assertConversationAccess(conversationId, memberId, organizationId) {
  const conversation = await ChatConversation.findOne({ _id: conversationId, organizationId, archivedAt: null });
  if (!conversation) { const error = new Error("Conversation not found"); error.status = 404; throw error; }
  const isMember = conversation.members.some((member) => member.memberId === String(memberId));
  if (!isMember) { const error = new Error("You are not a member of this conversation"); error.status = 403; throw error; }
  return conversation;
}

export function publicMessage(message) {
  const item = message.toObject ? message.toObject() : message;
  return { ...item, id: String(item._id), _id: String(item._id) };
}
