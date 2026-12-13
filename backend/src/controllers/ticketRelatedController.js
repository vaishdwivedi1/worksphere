import { handleSuccess, handleError } from "../commonFunctions/commonError.js";
import pool from "../config/postgres.js";
import { addTicketActivity } from "./ticketController.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "node:stream";

const ticketExists = async (ticketId, organizationId) => {
  const r = await pool.query(
    `SELECT id FROM tickets WHERE id = $1 AND organization_id = $2`,
    [ticketId, organizationId],
  );
  return r.rows[0];
};

// COMMENTS
export const getComments = async (req, res) => {
  const fn = "getComments";
  try {
    const exists = await ticketExists(req.params.ticketId, req.organizationId);
    if (!exists) return handleError(res, 404, "Ticket not found", null, fn);
    const result = await pool.query(
      `SELECT c.*, om.email AS author_email, om.role AS author_role
       FROM ticket_comments c
       JOIN organization_members om ON om.id = c.author_id
       WHERE c.ticket_id = $1 AND c.organization_id = $2
       ORDER BY c.created_at ASC`,
      [req.params.ticketId, req.organizationId],
    );
    return handleSuccess(res, 200, "Comments fetched", result.rows, fn);
  } catch (error) {
    return handleError(res, 500, "Unable to fetch comments", error, fn);
  }
};

export const createComment = async (req, res) => {
  const fn = "createComment";
  const client = await pool.connect();
  try {
    const comment = req.body?.comment?.trim();
    if (!comment) return handleError(res, 400, "Comment is required", null, fn);
    await client.query("BEGIN");
    const ticket = await client.query(
      `SELECT id FROM tickets WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
      [req.params.ticketId, req.organizationId],
    );
    if (!ticket.rowCount) {
      await client.query("ROLLBACK");
      return handleError(res, 404, "Ticket not found", null, fn);
    }
    const result = await client.query(
      `INSERT INTO ticket_comments (organization_id, ticket_id, author_id, comment)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [req.organizationId, req.params.ticketId, req.memberId, comment],
    );
    await addTicketActivity(client, {
      organizationId: req.organizationId,
      ticketId: req.params.ticketId,
      actorId: req.memberId,
      action: "COMMENT_ADDED",
      newValue: { commentId: result.rows[0].id },
    });
    await client.query("COMMIT");
    return handleSuccess(res, 201, "Comment added", result.rows[0], fn);
  } catch (error) {
    await client.query("ROLLBACK");
    return handleError(res, 500, "Unable to add comment", error, fn);
  } finally {
    client.release();
  }
};

export const updateComment = async (req, res) => {
  const fn = "updateComment";
  try {
    const comment = req.body?.comment?.trim();
    if (!comment) return handleError(res, 400, "Comment is required", null, fn);
    const result = await pool.query(
      `UPDATE ticket_comments
       SET comment = $1
       WHERE id = $2 AND ticket_id = $3 AND organization_id = $4
         AND author_id = $5
       RETURNING *`,
      [
        comment,
        req.params.commentId,
        req.params.ticketId,
        req.organizationId,
        req.memberId,
      ],
    );
    if (!result.rowCount)
      return handleError(
        res,
        404,
        "Comment not found or you cannot edit it",
        null,
        fn,
      );
    return handleSuccess(res, 200, "Comment updated", result.rows[0], fn);
  } catch (error) {
    return handleError(res, 500, "Unable to update comment", error, fn);
  }
};

export const deleteComment = async (req, res) => {
  const fn = "deleteComment";
  try {
    const result = await pool.query(
      `DELETE FROM ticket_comments
       WHERE id = $1 AND ticket_id = $2 AND organization_id = $3
         AND (author_id = $4 OR $5 IN ('owner', 'admin'))
       RETURNING id`,
      [
        req.params.commentId,
        req.params.ticketId,
        req.organizationId,
        req.memberId,
        req.organizationMember.role,
      ],
    );
    if (!result.rowCount)
      return handleError(
        res,
        404,
        "Comment not found or you cannot delete it",
        null,
        fn,
      );
    return handleSuccess(res, 200, "Comment deleted", result.rows[0], fn);
  } catch (error) {
    return handleError(res, 500, "Unable to delete comment", error, fn);
  }
};

// LABELS
export const getLabels = async (req, res) => {
  const fn = "getLabels";
  try {
    const result = await pool.query(
      `SELECT * FROM ticket_labels WHERE organization_id = $1 ORDER BY name`,
      [req.organizationId],
    );
    return handleSuccess(res, 200, "Labels fetched", result.rows, fn);
  } catch (error) {
    return handleError(res, 500, "Unable to fetch labels", error, fn);
  }
};

export const createLabel = async (req, res) => {
  const fn = "createLabel";
  try {
    const name = req.body?.name?.trim();
    const color = req.body?.color || null;
    if (!name) return handleError(res, 400, "Label name is required", null, fn);
    const result = await pool.query(
      `INSERT INTO ticket_labels (organization_id, name, color, created_by)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [req.organizationId, name, color, req.memberId],
    );
    return handleSuccess(res, 201, "Label created", result.rows[0], fn);
  } catch (error) {
    if (error.code === "23505")
      return handleError(
        res,
        409,
        "A label with this name already exists",
        null,
        fn,
      );
    return handleError(res, 500, "Unable to create label", error, fn);
  }
};

export const deleteLabel = async (req, res) => {
  const fn = "deleteLabel";
  try {
    const result = await pool.query(
      `DELETE FROM ticket_labels WHERE id = $1 AND organization_id = $2 RETURNING id`,
      [req.params.labelId, req.organizationId],
    );
    if (!result.rowCount)
      return handleError(res, 404, "Label not found", null, fn);
    return handleSuccess(res, 200, "Label deleted", result.rows[0], fn);
  } catch (error) {
    return handleError(res, 500, "Unable to delete label", error, fn);
  }
};

export const addLabelToTicket = async (req, res) => {
  const fn = "addLabelToTicket";
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ticket = await client.query(
      `SELECT id FROM tickets WHERE id = $1 AND organization_id = $2`,
      [req.params.ticketId, req.organizationId],
    );
    const label = await client.query(
      `SELECT id FROM ticket_labels WHERE id = $1 AND organization_id = $2`,
      [req.params.labelId, req.organizationId],
    );
    if (!ticket.rowCount || !label.rowCount) {
      await client.query("ROLLBACK");
      return handleError(
        res,
        404,
        "Ticket or label not found in this organization",
        null,
        fn,
      );
    }
    await client.query(
      `INSERT INTO ticket_label_mapping (organization_id, ticket_id, label_id)
       VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
      [req.organizationId, req.params.ticketId, req.params.labelId],
    );
    await addTicketActivity(client, {
      organizationId: req.organizationId,
      ticketId: req.params.ticketId,
      actorId: req.memberId,
      action: "LABEL_ADDED",
      newValue: { labelId: req.params.labelId },
    });
    await client.query("COMMIT");
    return handleSuccess(res, 200, "Label added to ticket", null, fn);
  } catch (error) {
    await client.query("ROLLBACK");
    return handleError(res, 500, "Unable to add label", error, fn);
  } finally {
    client.release();
  }
};

export const removeLabelFromTicket = async (req, res) => {
  const fn = "removeLabelFromTicket";
  try {
    const result = await pool.query(
      `DELETE FROM ticket_label_mapping
       WHERE ticket_id = $1 AND label_id = $2 AND organization_id = $3
       RETURNING ticket_id`,
      [req.params.ticketId, req.params.labelId, req.organizationId],
    );
    if (!result.rowCount)
      return handleError(
        res,
        404,
        "Ticket label association not found",
        null,
        fn,
      );
    return handleSuccess(res, 200, "Label removed from ticket", null, fn);
  } catch (error) {
    return handleError(res, 500, "Unable to remove label", error, fn);
  }
};

// SPRINTS
export const getSprints = async (req, res) => {
  const fn = "getSprints";
  try {
    const result = await pool.query(
      `SELECT s.*,
        COUNT(t.id)::int AS ticket_count
       FROM ticket_sprints s
       LEFT JOIN tickets t ON t.sprint_id = s.id
       WHERE s.organization_id = $1
       GROUP BY s.id
       ORDER BY s.created_at DESC`,
      [req.organizationId],
    );
    return handleSuccess(res, 200, "Sprints fetched", result.rows, fn);
  } catch (error) {
    return handleError(res, 500, "Unable to fetch sprints", error, fn);
  }
};

export const createSprint = async (req, res) => {
  const fn = "createSprint";
  try {
    const {
      name,
      goal = null,
      startDate = null,
      endDate = null,
    } = req.body || {};
    if (!name?.trim())
      return handleError(res, 400, "Sprint name is required", null, fn);
    const result = await pool.query(
      `INSERT INTO ticket_sprints
        (organization_id, name, goal, start_date, end_date, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.organizationId, name.trim(), goal, startDate, endDate, req.memberId],
    );
    return handleSuccess(res, 201, "Sprint created", result.rows[0], fn);
  } catch (error) {
    if (error.code === "23505")
      return handleError(
        res,
        409,
        "Sprint name already exists or an active sprint already exists",
        null,
        fn,
      );
    return handleError(res, 500, "Unable to create sprint", error, fn);
  }
};

export const updateSprint = async (req, res) => {
  const fn = "updateSprint";
  try {
    const mapping = {
      name: "name",
      goal: "goal",
      status: "status",
      startDate: "start_date",
      endDate: "end_date",
    };
    const updates = Object.entries(mapping)
      .filter(([key]) =>
        Object.prototype.hasOwnProperty.call(req.body || {}, key),
      )
      .map(([key, column]) => ({ column, value: req.body[key] }));
    if (!updates.length)
      return handleError(res, 400, "No sprint fields supplied", null, fn);
    if (
      updates.some(
        (x) =>
          x.column === "status" &&
          !["Planned", "Active", "Completed"].includes(x.value),
      )
    ) {
      return handleError(res, 400, "Invalid sprint status", null, fn);
    }
    const values = updates.map((x) => x.value);
    values.push(req.params.sprintId, req.organizationId);
    const sql = updates.map((x, i) => `${x.column} = $${i + 1}`).join(", ");
    const result = await pool.query(
      `UPDATE ticket_sprints SET ${sql}
       WHERE id = $${values.length - 1} AND organization_id = $${values.length}
       RETURNING *`,
      values,
    );
    if (!result.rowCount)
      return handleError(res, 404, "Sprint not found", null, fn);
    return handleSuccess(res, 200, "Sprint updated", result.rows[0], fn);
  } catch (error) {
    if (error.code === "23505")
      return handleError(
        res,
        409,
        "Only one active sprint is allowed per organization",
        null,
        fn,
      );
    return handleError(res, 500, "Unable to update sprint", error, fn);
  }
};

export const deleteSprint = async (req, res) => {
  const fn = "deleteSprint";
  try {
    const result = await pool.query(
      `DELETE FROM ticket_sprints
       WHERE id = $1 AND organization_id = $2
       RETURNING id`,
      [req.params.sprintId, req.organizationId],
    );
    if (!result.rowCount)
      return handleError(
        res,
        404,
        "Sprint not found or still has tickets assigned",
        null,
        fn,
      );
    return handleSuccess(res, 200, "Sprint deleted", result.rows[0], fn);
  } catch (error) {
    if (error.code === "23503")
      return handleError(
        res,
        409,
        "Move tickets out of this sprint before deleting it",
        null,
        fn,
      );
    return handleError(res, 500, "Unable to delete sprint", error, fn);
  }
};

export const getTicketActivity = async (req, res) => {
  const fn = "getTicketActivity";
  try {
    const ticket = await ticketExists(req.params.ticketId, req.organizationId);
    if (!ticket) return handleError(res, 404, "Ticket not found", null, fn);
    const result = await pool.query(
      `SELECT a.*, om.email AS actor_email
       FROM ticket_activity a
       JOIN organization_members om ON om.id = a.actor_id
       WHERE a.ticket_id = $1 AND a.organization_id = $2
       ORDER BY a.created_at DESC`,
      [req.params.ticketId, req.organizationId],
    );
    return handleSuccess(res, 200, "Ticket activity fetched", result.rows, fn);
  } catch (error) {
    return handleError(res, 500, "Unable to fetch ticket activity", error, fn);
  }
};

// Attachment metadata: upload the file to Cloudinary in your upload flow,
// then send the returned secure_url here.

const uploadToCloudinary = (file, organizationId, ticketId) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `worksphere/${organizationId}/tickets/${ticketId}`,
        resource_type: "raw",
        public_id: `${Date.now()}-${file.originalname.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_")}`,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );

    Readable.from(file.buffer).pipe(uploadStream);
  });
};

// ATTACHMENTS
export const addAttachment = async (req, res) => {
  const fn = "addAttachment";

  try {
    const file = req.file;

    if (!file) {
      return handleError(res, 400, "Please select a file", null, fn);
    }

    const ticket = await ticketExists(req.params.ticketId, req.organizationId);

    if (!ticket) {
      return handleError(res, 404, "Ticket not found", null, fn);
    }

    const uploadedFile = await uploadToCloudinary(
      file,
      req.organizationId,
      req.params.ticketId,
    );

    try {
      const result = await pool.query(
        `INSERT INTO ticket_attachments
          (
            organization_id,
            ticket_id,
            uploaded_by,
            file_name,
            file_url,
            file_type,
            file_size,
            cloudinary_public_id,
            resource_type
          )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [
          req.organizationId,
          req.params.ticketId,
          req.memberId,
          file.originalname,
          uploadedFile.secure_url,
          file.mimetype,
          file.size,
          uploadedFile.public_id,
          uploadedFile.resource_type,
        ],
      );

      return handleSuccess(
        res,
        201,
        "Attachment uploaded successfully",
        result.rows[0],
        fn,
      );
    } catch (dbError) {
      // Avoid leaving an orphaned file if the database insert fails.
      await cloudinary.uploader.destroy(uploadedFile.public_id, {
        resource_type: uploadedFile.resource_type,
      });

      throw dbError;
    }
  } catch (error) {
    return handleError(res, 500, "Unable to upload attachment", error, fn);
  }
};

export const getAttachments = async (req, res) => {
  const fn = "getAttachments";

  try {
    const ticket = await ticketExists(req.params.ticketId, req.organizationId);

    if (!ticket) {
      return handleError(res, 404, "Ticket not found", null, fn);
    }

    const result = await pool.query(
      `SELECT
        a.id,
        a.ticket_id,
        a.uploaded_by,
        a.file_name,
        a.file_url,
        a.file_type,
        a.file_size,
        a.created_at,
        om.email AS uploader_email,
        u.name AS uploader_name
       FROM ticket_attachments a
       JOIN organization_members om ON om.id = a.uploaded_by
       LEFT JOIN users u ON u.id = om.user_id
       WHERE a.ticket_id = $1 AND a.organization_id = $2
       ORDER BY a.created_at DESC`,
      [req.params.ticketId, req.organizationId],
    );

    return handleSuccess(res, 200, "Attachments fetched", result.rows, fn);
  } catch (error) {
    return handleError(res, 500, "Unable to fetch attachments", error, fn);
  }
};

export const deleteAttachment = async (req, res) => {
  const fn = "deleteAttachment";

  try {
    const attachmentResult = await pool.query(
      `SELECT id, cloudinary_public_id, resource_type
       FROM ticket_attachments
       WHERE id = $1
         AND ticket_id = $2
         AND organization_id = $3
         AND (uploaded_by = $4 OR $5 IN ('owner', 'admin'))`,
      [
        req.params.attachmentId,
        req.params.ticketId,
        req.organizationId,
        req.memberId,
        req.organizationMember.role,
      ],
    );

    if (!attachmentResult.rowCount) {
      return handleError(
        res,
        404,
        "Attachment not found or cannot be deleted",
        null,
        fn,
      );
    }

    const attachment = attachmentResult.rows[0];

    if (attachment.cloudinary_public_id) {
      await cloudinary.uploader.destroy(attachment.cloudinary_public_id, {
        resource_type: attachment.resource_type || "raw",
      });
    }

    const result = await pool.query(
      `DELETE FROM ticket_attachments
       WHERE id = $1
         AND ticket_id = $2
         AND organization_id = $3
       RETURNING id`,
      [req.params.attachmentId, req.params.ticketId, req.organizationId],
    );

    if (!result.rowCount) {
      return handleError(res, 404, "Attachment not found", null, fn);
    }

    return handleSuccess(
      res,
      200,
      "Attachment deleted successfully",
      result.rows[0],
      fn,
    );
  } catch (error) {
    return handleError(res, 500, "Unable to delete attachment", error, fn);
  }
};
