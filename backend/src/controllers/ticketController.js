// import { handleSuccess, handleError } from "../commonFunctions/commonError.js";
// import pool from "../config/postgres.js";

// const TICKET_TYPES = ["Epic", "Story", "Task", "Bug", "Subtask"];
// const STATUSES = ["Backlog", "To Do", "In Progress", "In Review", "Done"];
// const PRIORITIES = ["Low", "Medium", "High", "Urgent"];

// export const addTicketActivity = async (
//   client,
//   {
//     organizationId,
//     ticketId,
//     actorId,
//     action,
//     fieldName = null,
//     oldValue = null,
//     newValue = null,
//   },
// ) => {
//   await client.query(
//     `INSERT INTO ticket_activity
//       (organization_id, ticket_id, actor_id, action, field_name, old_value, new_value)
//      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)`,
//     [
//       organizationId,
//       ticketId,
//       actorId,
//       action,
//       fieldName,
//       oldValue === null ? null : JSON.stringify(oldValue),
//       newValue === null ? null : JSON.stringify(newValue),
//     ],
//   );
// };

// const validUuid = (value) =>
//   typeof value === "string" &&
//   /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
//     value,
//   );

// const getTicket = async (client, ticketId, organizationId, lock = false) => {
//   const result = await client.query(
//     `SELECT * FROM tickets
//      WHERE id = $1 AND organization_id = $2
//      ${lock ? "FOR UPDATE" : ""}`,
//     [ticketId, organizationId],
//   );
//   return result.rows[0];
// };

// export const resolveTicketMember = async (req, res, next) => {
//   const fn = "resolveTicketMember";

//   try {
//     const userId = req.userId || req.user?.id;
//     const organizationId = req.organizationId || req.user?.organizationId;

//     if (!userId || !organizationId) {
//       return handleError(
//         res,
//         401,
//         "User or organization information missing",
//         null,
//         fn,
//       );
//     }

//     // Fetch the active organization membership from the database.
//     const result = await pool.query(
//       `SELECT *
//        FROM organization_members
//        WHERE user_id = $1
//          AND organization_id = $2
//          AND status = 'active'
//        LIMIT 1`,
//       [userId, organizationId],
//     );

//     if (!result.rowCount) {
//       return handleError(
//         res,
//         403,
//         "You are not an active member of this organization",
//         null,
//         fn,
//       );
//     }

//     const member = result.rows[0];

//     // Make membership information available to all ticket controllers.
//     req.memberId = member.id;
//     req.organizationMember = member;

//     return next();
//   } catch (error) {
//     return handleError(
//       res,
//       500,
//       "Unable to resolve organization membership",
//       error,
//       fn,
//     );
//   }
// };

// export const createTicket = async (req, res) => {
//   const fn = "createTicket";
//   const client = await pool.connect();
//   try {
//     const {
//       title,
//       description = null,
//       type = "Task",
//       status = "Backlog",
//       priority = "Medium",
//       assigneeIds = [],
//       teamId = null,
//       parentTicketId = null,
//       sprintId = null,
//       dueDate = null,
//       storyPoints = null,
//     } = req.body || {};

//     const organizationId = req.organizationId;
//     const memberId = req.memberId;

//     if (!title?.trim())
//       return handleError(res, 400, "Ticket title is required", null, fn);
//     if (!TICKET_TYPES.includes(type))
//       return handleError(res, 400, "Invalid ticket type", null, fn);
//     if (!STATUSES.includes(status))
//       return handleError(res, 400, "Invalid ticket status", null, fn);
//     if (!PRIORITIES.includes(priority))
//       return handleError(res, 400, "Invalid ticket priority", null, fn);
//     if (
//       !Array.isArray(assigneeIds) ||
//       assigneeIds.some((id) => !validUuid(id))
//     ) {
//       return handleError(
//         res,
//         400,
//         "assigneeIds must be an array of valid member UUIDs",
//         null,
//         fn,
//       );
//     }
//     if (new Set(assigneeIds).size !== assigneeIds.length) {
//       return handleError(
//         res,
//         400,
//         "Duplicate assignees are not allowed",
//         null,
//         fn,
//       );
//     }
//     if (teamId && !validUuid(teamId))
//       return handleError(res, 400, "Invalid teamId", null, fn);
//     if (parentTicketId && !validUuid(parentTicketId))
//       return handleError(res, 400, "Invalid parentTicketId", null, fn);
//     if (sprintId && !validUuid(sprintId))
//       return handleError(res, 400, "Invalid sprintId", null, fn);

//     await client.query("BEGIN");

//     if (assigneeIds.length) {
//       const members = await client.query(
//         `SELECT id FROM organization_members
//          WHERE organization_id = $1 AND id = ANY($2::uuid[]) AND status = 'active'`,
//         [organizationId, assigneeIds],
//       );
//       if (members.rowCount !== assigneeIds.length) {
//         await client.query("ROLLBACK");
//         return handleError(
//           res,
//           400,
//           "One or more assignees are not active members of this organization",
//           null,
//           fn,
//         );
//       }
//     }

//     if (teamId) {
//       const team = await client.query(
//         `SELECT 1 FROM organization_teams
//          WHERE organization_id = $1 AND team_id = $2 LIMIT 1`,
//         [organizationId, teamId],
//       );
//       if (!team.rowCount) {
//         await client.query("ROLLBACK");
//         return handleError(
//           res,
//           400,
//           "Team does not belong to this organization",
//           null,
//           fn,
//         );
//       }
//     }

//     if (parentTicketId) {
//       const parent = await getTicket(client, parentTicketId, organizationId);
//       if (!parent) {
//         await client.query("ROLLBACK");
//         return handleError(
//           res,
//           400,
//           "Parent ticket not found in this organization",
//           null,
//           fn,
//         );
//       }
//       if (type === "Subtask" && parent.type === "Subtask") {
//         await client.query("ROLLBACK");
//         return handleError(
//           res,
//           400,
//           "A subtask cannot have another subtask as its parent",
//           null,
//           fn,
//         );
//       }
//     } else if (type === "Subtask") {
//       await client.query("ROLLBACK");
//       return handleError(
//         res,
//         400,
//         "A subtask must have a parent ticket",
//         null,
//         fn,
//       );
//     }

//     if (sprintId) {
//       const sprint = await client.query(
//         `SELECT id FROM ticket_sprints
//          WHERE id = $1 AND organization_id = $2 AND status <> 'Completed'`,
//         [sprintId, organizationId],
//       );
//       if (!sprint.rowCount) {
//         await client.query("ROLLBACK");
//         return handleError(
//           res,
//           400,
//           "Sprint not found or already completed",
//           null,
//           fn,
//         );
//       }
//     }

//     await client.query(
//       `INSERT INTO ticket_sequences (organization_id)
//        VALUES ($1) ON CONFLICT (organization_id) DO NOTHING`,
//       [organizationId],
//     );
//     const sequence = await client.query(
//       `UPDATE ticket_sequences
//        SET next_number = next_number + 1
//        WHERE organization_id = $1
//        RETURNING key_prefix, next_number - 1 AS ticket_number`,
//       [organizationId],
//     );
//     const { key_prefix: prefix, ticket_number: number } = sequence.rows[0];
//     const ticketKey = `${prefix}-${number}`;

//     const inserted = await client.query(
//       `INSERT INTO tickets
//         (organization_id, ticket_number, ticket_key, parent_ticket_id, title,
//          description, type, status, priority, reporter_id, team_id, sprint_id,
//          due_date, story_points)
//        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
//        RETURNING *`,
//       [
//         organizationId,
//         number,
//         ticketKey,
//         parentTicketId,
//         title.trim(),
//         description,
//         type,
//         status,
//         priority,
//         memberId,
//         teamId,
//         sprintId,
//         dueDate,
//         storyPoints,
//       ],
//     );
//     const ticket = inserted.rows[0];

//     for (const assigneeId of assigneeIds) {
//       await client.query(
//         `INSERT INTO ticket_assignees
//           (organization_id, ticket_id, member_id, assigned_by)
//          VALUES ($1,$2,$3,$4)`,
//         [organizationId, ticket.id, assigneeId, memberId],
//       );
//     }

//     await addTicketActivity(client, {
//       organizationId,
//       ticketId: ticket.id,
//       actorId: memberId,
//       action: "TICKET_CREATED",
//       newValue: { ticketKey, title: ticket.title, type },
//     });

//     await client.query("COMMIT");
//     return handleSuccess(
//       res,
//       201,
//       "Ticket created successfully",
//       {
//         ...ticket,
//         assigneeIds,
//       },
//       fn,
//     );
//   } catch (error) {
//     await client.query("ROLLBACK");
//     return handleError(res, 500, "Unable to create ticket", error, fn);
//   } finally {
//     client.release();
//   }
// };

// export const getTickets = async (req, res) => {
//   const fn = "getTickets";
//   try {
//     const {
//       status,
//       priority,
//       type,
//       assigneeId,
//       teamId,
//       sprintId,
//       search,
//       page = "1",
//       limit = "20",
//     } = req.query;
//     const pageNumber = Math.max(parseInt(page, 10) || 1, 1);
//     const pageSize = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
//     const values = [req.organizationId];
//     const where = ["t.organization_id = $1"];

//     const addFilter = (sql, value) => {
//       if (value !== undefined && value !== "") {
//         values.push(value);
//         where.push(sql.replace("?", `$${values.length}`));
//       }
//     };
//     addFilter("t.status = ?", status);
//     addFilter("t.priority = ?", priority);
//     addFilter("t.type = ?", type);
//     addFilter("t.team_id = ?", teamId);
//     addFilter("t.sprint_id = ?", sprintId);

//     if (assigneeId) {
//       values.push(assigneeId);
//       where.push(`EXISTS (
//         SELECT 1 FROM ticket_assignees ta
//         WHERE ta.ticket_id = t.id AND ta.member_id = $${values.length}
//       )`);
//     }
//     if (search) {
//       values.push(`%${search}%`);
//       where.push(
//         `(t.title ILIKE $${values.length} OR t.ticket_key ILIKE $${values.length} OR t.description ILIKE $${values.length})`,
//       );
//     }

//     const countResult = await pool.query(
//       `SELECT COUNT(*)::int AS total FROM tickets t WHERE ${where.join(" AND ")}`,
//       values,
//     );
//     values.push(pageSize, (pageNumber - 1) * pageSize);

//     const result = await pool.query(
//       `SELECT t.*,
//         COALESCE(
//           json_agg(DISTINCT jsonb_build_object(
//             'id', om.id, 'email', om.email, 'role', om.role
//           )) FILTER (WHERE om.id IS NOT NULL), '[]'
//         ) AS assignees
//        FROM tickets t
//        LEFT JOIN ticket_assignees ta ON ta.ticket_id = t.id
//        LEFT JOIN organization_members om ON om.id = ta.member_id
//        WHERE ${where.join(" AND ")}
//        GROUP BY t.id
//        ORDER BY t.created_at DESC
//        LIMIT $${values.length - 1} OFFSET $${values.length}`,
//       values,
//     );

//     return handleSuccess(
//       res,
//       200,
//       "Tickets fetched successfully",
//       {
//         tickets: result.rows,
//         pagination: {
//           page: pageNumber,
//           limit: pageSize,
//           total: countResult.rows[0].total,
//           totalPages: Math.ceil(countResult.rows[0].total / pageSize),
//         },
//       },
//       fn,
//     );
//   } catch (error) {
//     return handleError(res, 500, "Unable to fetch tickets", error, fn);
//   }
// };

// export const getTicketById = async (req, res) => {
//   const fn = "getTicketById";
//   try {
//     const result = await pool.query(
//       `SELECT t.*,
//         COALESCE((
//           SELECT json_agg(json_build_object(
//             'id', om.id, 'email', om.email, 'role', om.role
//           ))
//           FROM ticket_assignees ta
//           JOIN organization_members om ON om.id = ta.member_id
//           WHERE ta.ticket_id = t.id
//         ), '[]') AS assignees
//        FROM tickets t
//        WHERE t.id = $1 AND t.organization_id = $2`,
//       [req.params.ticketId, req.organizationId],
//     );
//     if (!result.rowCount)
//       return handleError(res, 404, "Ticket not found", null, fn);
//     return handleSuccess(
//       res,
//       200,
//       "Ticket fetched successfully",
//       result.rows[0],
//       fn,
//     );
//   } catch (error) {
//     return handleError(res, 500, "Unable to fetch ticket", error, fn);
//   }
// };

// export const updateTicket = async (req, res) => {
//   const fn = "updateTicket";
//   const client = await pool.connect();
//   try {
//     const allowed = [
//       "title",
//       "description",
//       "type",
//       "status",
//       "priority",
//       "team_id",
//       "parent_ticket_id",
//       "sprint_id",
//       "due_date",
//       "story_points",
//       "resolution",
//     ];
//     const body = req.body || {};
//     const mapping = {
//       title: "title",
//       description: "description",
//       type: "type",
//       status: "status",
//       priority: "priority",
//       teamId: "team_id",
//       parentTicketId: "parent_ticket_id",
//       sprintId: "sprint_id",
//       dueDate: "due_date",
//       storyPoints: "story_points",
//       resolution: "resolution",
//     };
//     const updates = [];
//     for (const [inputKey, column] of Object.entries(mapping)) {
//       if (Object.prototype.hasOwnProperty.call(body, inputKey)) {
//         if (!allowed.includes(column)) continue;
//         const value = body[inputKey];
//         if (column === "type" && !TICKET_TYPES.includes(value))
//           return handleError(res, 400, "Invalid ticket type", null, fn);
//         if (column === "status" && !STATUSES.includes(value))
//           return handleError(res, 400, "Invalid ticket status", null, fn);
//         if (column === "priority" && !PRIORITIES.includes(value))
//           return handleError(res, 400, "Invalid ticket priority", null, fn);
//         updates.push({ column, value });
//       }
//     }
//     if (!updates.length)
//       return handleError(
//         res,
//         400,
//         "No valid fields provided for update",
//         null,
//         fn,
//       );

//     await client.query("BEGIN");
//     const current = await getTicket(
//       client,
//       req.params.ticketId,
//       req.organizationId,
//       true,
//     );
//     if (!current) {
//       await client.query("ROLLBACK");
//       return handleError(res, 404, "Ticket not found", null, fn);
//     }

//     for (const item of updates) {
//       if (item.column === "team_id" && item.value) {
//         const team = await client.query(
//           `SELECT 1 FROM organization_teams WHERE organization_id = $1 AND team_id = $2`,
//           [req.organizationId, item.value],
//         );
//         if (!team.rowCount) {
//           await client.query("ROLLBACK");
//           return handleError(
//             res,
//             400,
//             "Team does not belong to this organization",
//             null,
//             fn,
//           );
//         }
//       }
//       if (item.column === "parent_ticket_id" && item.value) {
//         const parent = await getTicket(client, item.value, req.organizationId);
//         if (!parent || parent.id === current.id) {
//           await client.query("ROLLBACK");
//           return handleError(res, 400, "Invalid parent ticket", null, fn);
//         }
//       }
//       if (item.column === "sprint_id" && item.value) {
//         const sprint = await client.query(
//           `SELECT id FROM ticket_sprints WHERE id = $1 AND organization_id = $2 AND status <> 'Completed'`,
//           [item.value, req.organizationId],
//         );
//         if (!sprint.rowCount) {
//           await client.query("ROLLBACK");
//           return handleError(
//             res,
//             400,
//             "Sprint not found or completed",
//             null,
//             fn,
//           );
//         }
//       }
//     }

//     const setSql = updates
//       .map((item, i) => `${item.column} = $${i + 1}`)
//       .join(", ");
//     const vals = updates.map((item) => item.value);
//     vals.push(current.id, req.organizationId);
//     const updated = await client.query(
//       `UPDATE tickets SET ${setSql} WHERE id = $${vals.length - 1} AND organization_id = $${vals.length} RETURNING *`,
//       vals,
//     );

//     for (const item of updates) {
//       const oldValue = current[item.column];
//       const newValue = item.value;
//       if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
//         await addTicketActivity(client, {
//           organizationId: req.organizationId,
//           ticketId: current.id,
//           actorId: req.memberId,
//           action: "FIELD_UPDATED",
//           fieldName: item.column,
//           oldValue,
//           newValue,
//         });
//       }
//     }

//     await client.query("COMMIT");
//     return handleSuccess(
//       res,
//       200,
//       "Ticket updated successfully",
//       updated.rows[0],
//       fn,
//     );
//   } catch (error) {
//     await client.query("ROLLBACK");
//     return handleError(res, 500, "Unable to update ticket", error, fn);
//   } finally {
//     client.release();
//   }
// };

// export const deleteTicket = async (req, res) => {
//   const fn = "deleteTicket";
//   try {
//     const result = await pool.query(
//       `DELETE FROM tickets WHERE id = $1 AND organization_id = $2 RETURNING id, ticket_key`,
//       [req.params.ticketId, req.organizationId],
//     );
//     if (!result.rowCount)
//       return handleError(res, 404, "Ticket not found", null, fn);
//     return handleSuccess(
//       res,
//       200,
//       "Ticket deleted successfully",
//       result.rows[0],
//       fn,
//     );
//   } catch (error) {
//     return handleError(res, 500, "Unable to delete ticket", error, fn);
//   }
// };

// export const updateTicketAssignees = async (req, res) => {
//   const fn = "updateTicketAssignees";
//   const client = await pool.connect();
//   try {
//     const { assigneeIds } = req.body || {};
//     if (
//       !Array.isArray(assigneeIds) ||
//       assigneeIds.some((id) => !validUuid(id))
//     ) {
//       return handleError(
//         res,
//         400,
//         "assigneeIds must be an array of valid member UUIDs",
//         null,
//         fn,
//       );
//     }
//     if (new Set(assigneeIds).size !== assigneeIds.length) {
//       return handleError(
//         res,
//         400,
//         "Duplicate assignees are not allowed",
//         null,
//         fn,
//       );
//     }
//     await client.query("BEGIN");
//     const ticket = await getTicket(
//       client,
//       req.params.ticketId,
//       req.organizationId,
//       true,
//     );
//     if (!ticket) {
//       await client.query("ROLLBACK");
//       return handleError(res, 404, "Ticket not found", null, fn);
//     }
//     if (assigneeIds.length) {
//       const members = await client.query(
//         `SELECT id FROM organization_members
//          WHERE organization_id = $1 AND id = ANY($2::uuid[]) AND status = 'active'`,
//         [req.organizationId, assigneeIds],
//       );
//       if (members.rowCount !== assigneeIds.length) {
//         await client.query("ROLLBACK");
//         return handleError(
//           res,
//           400,
//           "One or more assignees are not active organization members",
//           null,
//           fn,
//         );
//       }
//     }
//     const oldResult = await client.query(
//       `SELECT member_id FROM ticket_assignees WHERE ticket_id = $1 ORDER BY member_id`,
//       [ticket.id],
//     );
//     const oldIds = oldResult.rows.map((r) => r.member_id);
//     await client.query(`DELETE FROM ticket_assignees WHERE ticket_id = $1`, [
//       ticket.id,
//     ]);
//     for (const id of assigneeIds) {
//       await client.query(
//         `INSERT INTO ticket_assignees (organization_id, ticket_id, member_id, assigned_by)
//          VALUES ($1,$2,$3,$4)`,
//         [req.organizationId, ticket.id, id, req.memberId],
//       );
//     }
//     await addTicketActivity(client, {
//       organizationId: req.organizationId,
//       ticketId: ticket.id,
//       actorId: req.memberId,
//       action: "ASSIGNEES_UPDATED",
//       fieldName: "assignees",
//       oldValue: oldIds,
//       newValue: assigneeIds,
//     });
//     await client.query("COMMIT");
//     return handleSuccess(
//       res,
//       200,
//       "Ticket assignees updated",
//       { ticketId: ticket.id, assigneeIds },
//       fn,
//     );
//   } catch (error) {
//     await client.query("ROLLBACK");
//     return handleError(res, 500, "Unable to update assignees", error, fn);
//   } finally {
//     client.release();
//   }
// };

import { handleSuccess, handleError } from "../commonFunctions/commonError.js";
import pool from "../config/postgres.js";

const TICKET_TYPES = ["Epic", "Story", "Task", "Bug", "Subtask"];
const STATUSES = ["Backlog", "To Do", "In Progress", "In Review", "Done"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];

export const addTicketActivity = async (
  client,
  {
    organizationId,
    ticketId,
    actorId,
    action,
    fieldName = null,
    oldValue = null,
    newValue = null,
  },
) => {
  await client.query(
    `INSERT INTO ticket_activity
      (organization_id, ticket_id, actor_id, action, field_name, old_value, new_value)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)`,
    [
      organizationId,
      ticketId,
      actorId,
      action,
      fieldName,
      oldValue === null ? null : JSON.stringify(oldValue),
      newValue === null ? null : JSON.stringify(newValue),
    ],
  );
};

const validUuid = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const getTicket = async (client, ticketId, organizationId, lock = false) => {
  const result = await client.query(
    `SELECT *
     FROM tickets
     WHERE id = $1 AND organization_id = $2
     ${lock ? "FOR UPDATE" : ""}`,
    [ticketId, organizationId],
  );

  return result.rows[0];
};

const getAssigneesForTicket = async (client, ticketId, organizationId) => {
  const result = await client.query(
    `SELECT
       om.id,
       om.email,
       om.role,
       u.name,
       u.profile_picture
     FROM ticket_assignees ta
     JOIN organization_members om
       ON om.id = ta.member_id
       AND om.organization_id = ta.organization_id
     LEFT JOIN users u
       ON u.id = om.user_id
     WHERE ta.ticket_id = $1
       AND ta.organization_id = $2
     ORDER BY om.email ASC`,
    [ticketId, organizationId],
  );

  return result.rows;
};

export const resolveTicketMember = async (req, res, next) => {
  const fn = "resolveTicketMember";

  try {
    const userId = req.userId || req.user?.id;
    const organizationId = req.organizationId || req.user?.organizationId;

    if (!userId || !organizationId) {
      return handleError(
        res,
        401,
        "User or organization information missing",
        null,
        fn,
      );
    }

    const result = await pool.query(
      `SELECT *
       FROM organization_members
       WHERE user_id = $1
         AND organization_id = $2
         AND status = 'active'
       LIMIT 1`,
      [userId, organizationId],
    );

    if (!result.rowCount) {
      return handleError(
        res,
        403,
        "You are not an active member of this organization",
        null,
        fn,
      );
    }

    const member = result.rows[0];

    req.memberId = member.id;
    req.organizationMember = member;

    return next();
  } catch (error) {
    return handleError(
      res,
      500,
      "Unable to resolve organization membership",
      error,
      fn,
    );
  }
};

export const createTicket = async (req, res) => {
  const fn = "createTicket";
  const client = await pool.connect();

  try {
    const {
      title,
      description = null,
      type = "Task",
      status = "Backlog",
      priority = "Medium",
      assigneeIds = [],
      teamId = null,
      parentTicketId = null,
      sprintId = null,
      dueDate = null,
      storyPoints = null,
    } = req.body || {};

    const organizationId = req.organizationId;
    const memberId = req.memberId;

    if (!title?.trim()) {
      return handleError(res, 400, "Ticket title is required", null, fn);
    }

    if (!TICKET_TYPES.includes(type)) {
      return handleError(res, 400, "Invalid ticket type", null, fn);
    }

    if (!STATUSES.includes(status)) {
      return handleError(res, 400, "Invalid ticket status", null, fn);
    }

    if (!PRIORITIES.includes(priority)) {
      return handleError(res, 400, "Invalid ticket priority", null, fn);
    }

    if (
      !Array.isArray(assigneeIds) ||
      assigneeIds.some((id) => !validUuid(id))
    ) {
      return handleError(
        res,
        400,
        "assigneeIds must be an array of valid member UUIDs",
        null,
        fn,
      );
    }

    if (new Set(assigneeIds).size !== assigneeIds.length) {
      return handleError(
        res,
        400,
        "Duplicate assignees are not allowed",
        null,
        fn,
      );
    }

    if (teamId && !validUuid(teamId)) {
      return handleError(res, 400, "Invalid teamId", null, fn);
    }

    if (parentTicketId && !validUuid(parentTicketId)) {
      return handleError(res, 400, "Invalid parentTicketId", null, fn);
    }

    if (sprintId && !validUuid(sprintId)) {
      return handleError(res, 400, "Invalid sprintId", null, fn);
    }

    await client.query("BEGIN");

    if (assigneeIds.length) {
      const members = await client.query(
        `SELECT id
         FROM organization_members
         WHERE organization_id = $1
           AND id = ANY($2::uuid[])
           AND status = 'active'`,
        [organizationId, assigneeIds],
      );

      if (members.rowCount !== assigneeIds.length) {
        await client.query("ROLLBACK");

        return handleError(
          res,
          400,
          "One or more assignees are not active members of this organization",
          null,
          fn,
        );
      }
    }

    if (teamId) {
      const team = await client.query(
        `SELECT 1
         FROM organization_teams
         WHERE organization_id = $1
           AND team_id = $2
         LIMIT 1`,
        [organizationId, teamId],
      );

      if (!team.rowCount) {
        await client.query("ROLLBACK");

        return handleError(
          res,
          400,
          "Team does not belong to this organization",
          null,
          fn,
        );
      }
    }

    if (parentTicketId) {
      const parent = await getTicket(client, parentTicketId, organizationId);

      if (!parent) {
        await client.query("ROLLBACK");

        return handleError(
          res,
          400,
          "Parent ticket not found in this organization",
          null,
          fn,
        );
      }

      if (type === "Subtask" && parent.type === "Subtask") {
        await client.query("ROLLBACK");

        return handleError(
          res,
          400,
          "A subtask cannot have another subtask as its parent",
          null,
          fn,
        );
      }
    } else if (type === "Subtask") {
      await client.query("ROLLBACK");

      return handleError(
        res,
        400,
        "A subtask must have a parent ticket",
        null,
        fn,
      );
    }

    if (sprintId) {
      const sprint = await client.query(
        `SELECT id
         FROM ticket_sprints
         WHERE id = $1
           AND organization_id = $2
           AND status <> 'Completed'`,
        [sprintId, organizationId],
      );

      if (!sprint.rowCount) {
        await client.query("ROLLBACK");

        return handleError(
          res,
          400,
          "Sprint not found or already completed",
          null,
          fn,
        );
      }
    }

    await client.query(
      `INSERT INTO ticket_sequences (organization_id)
       VALUES ($1)
       ON CONFLICT (organization_id) DO NOTHING`,
      [organizationId],
    );

    const sequence = await client.query(
      `UPDATE ticket_sequences
       SET next_number = next_number + 1
       WHERE organization_id = $1
       RETURNING key_prefix, next_number - 1 AS ticket_number`,
      [organizationId],
    );

    const { key_prefix: prefix, ticket_number: number } = sequence.rows[0];

    const ticketKey = `${prefix}-${number}`;

    const inserted = await client.query(
      `INSERT INTO tickets
        (organization_id, ticket_number, ticket_key, parent_ticket_id, title,
         description, type, status, priority, reporter_id, team_id, sprint_id,
         due_date, story_points)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        organizationId,
        number,
        ticketKey,
        parentTicketId,
        title.trim(),
        description,
        type,
        status,
        priority,
        memberId,
        teamId,
        sprintId,
        dueDate,
        storyPoints,
      ],
    );

    const ticket = inserted.rows[0];

    for (const assigneeId of assigneeIds) {
      await client.query(
        `INSERT INTO ticket_assignees
          (organization_id, ticket_id, member_id, assigned_by)
         VALUES ($1,$2,$3,$4)`,
        [organizationId, ticket.id, assigneeId, memberId],
      );
    }

    await addTicketActivity(client, {
      organizationId,
      ticketId: ticket.id,
      actorId: memberId,
      action: "TICKET_CREATED",
      newValue: {
        ticketKey,
        title: ticket.title,
        type,
      },
    });

    const assignees = await getAssigneesForTicket(
      client,
      ticket.id,
      organizationId,
    );

    await client.query("COMMIT");

    return handleSuccess(
      res,
      201,
      "Ticket created successfully",
      {
        ...ticket,
        assigneeIds,
        assignees,
      },
      fn,
    );
  } catch (error) {
    await client.query("ROLLBACK");

    return handleError(res, 500, "Unable to create ticket", error, fn);
  } finally {
    client.release();
  }
};

export const getTickets = async (req, res) => {
  const fn = "getTickets";

  try {
    const {
      status,
      priority,
      type,
      assigneeId,
      teamId,
      sprintId,
      search,
      page = "1",
      limit = "20",
    } = req.query;

    const pageNumber = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    const values = [req.organizationId];
    const where = ["t.organization_id = $1"];

    const addFilter = (sql, value) => {
      if (value !== undefined && value !== "") {
        values.push(value);
        where.push(sql.replace("?", `$${values.length}`));
      }
    };

    addFilter("t.status = ?", status);
    addFilter("t.priority = ?", priority);
    addFilter("t.type = ?", type);
    addFilter("t.team_id = ?", teamId);
    addFilter("t.sprint_id = ?", sprintId);

    if (assigneeId) {
      if (!validUuid(assigneeId)) {
        return handleError(res, 400, "Invalid assigneeId", null, fn);
      }

      values.push(assigneeId);

      where.push(`EXISTS (
        SELECT 1
        FROM ticket_assignees ta_filter
        WHERE ta_filter.ticket_id = t.id
          AND ta_filter.organization_id = t.organization_id
          AND ta_filter.member_id = $${values.length}
      )`);
    }

    if (search?.trim()) {
      values.push(`%${search.trim()}%`);
      const searchParam = `$${values.length}`;

      where.push(`(
        t.title ILIKE ${searchParam}
        OR t.ticket_key ILIKE ${searchParam}
        OR COALESCE(t.description, '') ILIKE ${searchParam}
        OR EXISTS (
          SELECT 1
          FROM ticket_assignees ta_search
          JOIN organization_members om_search
            ON om_search.id = ta_search.member_id
            AND om_search.organization_id = ta_search.organization_id
          LEFT JOIN users u_search
            ON u_search.id = om_search.user_id
          WHERE ta_search.ticket_id = t.id
            AND ta_search.organization_id = t.organization_id
            AND (
              COALESCE(u_search.name, '') ILIKE ${searchParam}
              OR COALESCE(om_search.email, '') ILIKE ${searchParam}
            )
        )
      )`);
    }

    const whereSql = where.join(" AND ");

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM tickets t
       WHERE ${whereSql}`,
      values,
    );

    const queryValues = [...values];

    queryValues.push(pageSize);
    const limitPosition = queryValues.length;

    queryValues.push((pageNumber - 1) * pageSize);
    const offsetPosition = queryValues.length;

    const result = await pool.query(
      `SELECT
         t.*,
         COALESCE(
           json_agg(
             DISTINCT jsonb_build_object(
               'id', om.id,
               'email', om.email,
               'role', om.role,
               'name', u.name,
               'profile_picture', u.profile_picture
             )
           ) FILTER (WHERE om.id IS NOT NULL),
           '[]'
         ) AS assignees
       FROM tickets t
       LEFT JOIN ticket_assignees ta
         ON ta.ticket_id = t.id
         AND ta.organization_id = t.organization_id
       LEFT JOIN organization_members om
         ON om.id = ta.member_id
         AND om.organization_id = ta.organization_id
       LEFT JOIN users u
         ON u.id = om.user_id
       WHERE ${whereSql}
       GROUP BY t.id
       ORDER BY t.created_at DESC
       LIMIT $${limitPosition}
       OFFSET $${offsetPosition}`,
      queryValues,
    );

    return handleSuccess(
      res,
      200,
      "Tickets fetched successfully",
      {
        tickets: result.rows,
        pagination: {
          page: pageNumber,
          limit: pageSize,
          total: countResult.rows[0].total,
          totalPages: Math.ceil(countResult.rows[0].total / pageSize),
        },
      },
      fn,
    );
  } catch (error) {
    return handleError(res, 500, "Unable to fetch tickets", error, fn);
  }
};

export const getTicketById = async (req, res) => {
  const fn = "getTicketById";

  try {
    const result = await pool.query(
      `SELECT
         t.*,
         COALESCE(
           (
             SELECT json_agg(
               json_build_object(
                 'id', om.id,
                 'email', om.email,
                 'role', om.role,
                 'name', u.name,
                 'profile_picture', u.profile_picture
               )
             )
             FROM ticket_assignees ta
             JOIN organization_members om
               ON om.id = ta.member_id
               AND om.organization_id = ta.organization_id
             LEFT JOIN users u
               ON u.id = om.user_id
             WHERE ta.ticket_id = t.id
               AND ta.organization_id = t.organization_id
           ),
           '[]'
         ) AS assignees
       FROM tickets t
       WHERE t.id = $1
         AND t.organization_id = $2`,
      [req.params.ticketId, req.organizationId],
    );

    if (!result.rowCount) {
      return handleError(res, 404, "Ticket not found", null, fn);
    }

    return handleSuccess(
      res,
      200,
      "Ticket fetched successfully",
      result.rows[0],
      fn,
    );
  } catch (error) {
    return handleError(res, 500, "Unable to fetch ticket", error, fn);
  }
};

export const updateTicket = async (req, res) => {
  const fn = "updateTicket";
  const client = await pool.connect();

  try {
    const allowed = [
      "title",
      "description",
      "type",
      "status",
      "priority",
      "team_id",
      "parent_ticket_id",
      "sprint_id",
      "due_date",
      "story_points",
      "resolution",
    ];

    const body = req.body || {};

    const mapping = {
      title: "title",
      description: "description",
      type: "type",
      status: "status",
      priority: "priority",
      teamId: "team_id",
      parentTicketId: "parent_ticket_id",
      sprintId: "sprint_id",
      dueDate: "due_date",
      storyPoints: "story_points",
      resolution: "resolution",
    };

    const updates = [];

    for (const [inputKey, column] of Object.entries(mapping)) {
      if (Object.prototype.hasOwnProperty.call(body, inputKey)) {
        if (!allowed.includes(column)) continue;

        const value = body[inputKey];

        if (column === "type" && !TICKET_TYPES.includes(value)) {
          return handleError(res, 400, "Invalid ticket type", null, fn);
        }

        if (column === "status" && !STATUSES.includes(value)) {
          return handleError(res, 400, "Invalid ticket status", null, fn);
        }

        if (column === "priority" && !PRIORITIES.includes(value)) {
          return handleError(res, 400, "Invalid ticket priority", null, fn);
        }

        updates.push({ column, value });
      }
    }

    if (!updates.length) {
      return handleError(
        res,
        400,
        "No valid fields provided for update",
        null,
        fn,
      );
    }

    await client.query("BEGIN");

    const current = await getTicket(
      client,
      req.params.ticketId,
      req.organizationId,
      true,
    );

    if (!current) {
      await client.query("ROLLBACK");

      return handleError(res, 404, "Ticket not found", null, fn);
    }

    for (const item of updates) {
      if (item.column === "team_id" && item.value) {
        const team = await client.query(
          `SELECT 1
           FROM organization_teams
           WHERE organization_id = $1
             AND team_id = $2`,
          [req.organizationId, item.value],
        );

        if (!team.rowCount) {
          await client.query("ROLLBACK");

          return handleError(
            res,
            400,
            "Team does not belong to this organization",
            null,
            fn,
          );
        }
      }

      if (item.column === "parent_ticket_id" && item.value) {
        const parent = await getTicket(client, item.value, req.organizationId);

        if (!parent || parent.id === current.id) {
          await client.query("ROLLBACK");

          return handleError(res, 400, "Invalid parent ticket", null, fn);
        }
      }

      if (item.column === "sprint_id" && item.value) {
        const sprint = await client.query(
          `SELECT id
           FROM ticket_sprints
           WHERE id = $1
             AND organization_id = $2
             AND status <> 'Completed'`,
          [item.value, req.organizationId],
        );

        if (!sprint.rowCount) {
          await client.query("ROLLBACK");

          return handleError(
            res,
            400,
            "Sprint not found or completed",
            null,
            fn,
          );
        }
      }
    }

    const setSql = updates
      .map((item, index) => `${item.column} = $${index + 1}`)
      .join(", ");

    const values = updates.map((item) => item.value);

    values.push(current.id, req.organizationId);

    const updated = await client.query(
      `UPDATE tickets
       SET ${setSql}
       WHERE id = $${values.length - 1}
         AND organization_id = $${values.length}
       RETURNING *`,
      values,
    );

    for (const item of updates) {
      const oldValue = current[item.column];
      const newValue = item.value;

      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        await addTicketActivity(client, {
          organizationId: req.organizationId,
          ticketId: current.id,
          actorId: req.memberId,
          action: "FIELD_UPDATED",
          fieldName: item.column,
          oldValue,
          newValue,
        });
      }
    }

    await client.query("COMMIT");

    return handleSuccess(
      res,
      200,
      "Ticket updated successfully",
      updated.rows[0],
      fn,
    );
  } catch (error) {
    await client.query("ROLLBACK");

    return handleError(res, 500, "Unable to update ticket", error, fn);
  } finally {
    client.release();
  }
};

export const deleteTicket = async (req, res) => {
  const fn = "deleteTicket";

  try {
    const result = await pool.query(
      `DELETE FROM tickets
       WHERE id = $1
         AND organization_id = $2
       RETURNING id, ticket_key`,
      [req.params.ticketId, req.organizationId],
    );

    if (!result.rowCount) {
      return handleError(res, 404, "Ticket not found", null, fn);
    }

    return handleSuccess(
      res,
      200,
      "Ticket deleted successfully",
      result.rows[0],
      fn,
    );
  } catch (error) {
    return handleError(res, 500, "Unable to delete ticket", error, fn);
  }
};

export const updateTicketAssignees = async (req, res) => {
  const fn = "updateTicketAssignees";
  const client = await pool.connect();

  try {
    const { assigneeIds } = req.body || {};

    if (
      !Array.isArray(assigneeIds) ||
      assigneeIds.some((id) => !validUuid(id))
    ) {
      return handleError(
        res,
        400,
        "assigneeIds must be an array of valid member UUIDs",
        null,
        fn,
      );
    }

    if (new Set(assigneeIds).size !== assigneeIds.length) {
      return handleError(
        res,
        400,
        "Duplicate assignees are not allowed",
        null,
        fn,
      );
    }

    await client.query("BEGIN");

    const ticket = await getTicket(
      client,
      req.params.ticketId,
      req.organizationId,
      true,
    );

    if (!ticket) {
      await client.query("ROLLBACK");

      return handleError(res, 404, "Ticket not found", null, fn);
    }

    if (assigneeIds.length) {
      const members = await client.query(
        `SELECT id
         FROM organization_members
         WHERE organization_id = $1
           AND id = ANY($2::uuid[])
           AND status = 'active'`,
        [req.organizationId, assigneeIds],
      );

      if (members.rowCount !== assigneeIds.length) {
        await client.query("ROLLBACK");

        return handleError(
          res,
          400,
          "One or more assignees are not active organization members",
          null,
          fn,
        );
      }
    }

    const oldResult = await client.query(
      `SELECT member_id
       FROM ticket_assignees
       WHERE ticket_id = $1
       ORDER BY member_id`,
      [ticket.id],
    );

    const oldIds = oldResult.rows.map((row) => row.member_id);

    await client.query(
      `DELETE FROM ticket_assignees
       WHERE ticket_id = $1
         AND organization_id = $2`,
      [ticket.id, req.organizationId],
    );

    for (const id of assigneeIds) {
      await client.query(
        `INSERT INTO ticket_assignees
          (organization_id, ticket_id, member_id, assigned_by)
         VALUES ($1,$2,$3,$4)`,
        [req.organizationId, ticket.id, id, req.memberId],
      );
    }

    await addTicketActivity(client, {
      organizationId: req.organizationId,
      ticketId: ticket.id,
      actorId: req.memberId,
      action: "ASSIGNEES_UPDATED",
      fieldName: "assignees",
      oldValue: oldIds,
      newValue: assigneeIds,
    });

    const assignees = await getAssigneesForTicket(
      client,
      ticket.id,
      req.organizationId,
    );

    await client.query("COMMIT");

    return handleSuccess(
      res,
      200,
      "Ticket assignees updated",
      {
        ticketId: ticket.id,
        assigneeIds,
        assignees,
      },
      fn,
    );
  } catch (error) {
    await client.query("ROLLBACK");

    return handleError(res, 500, "Unable to update assignees", error, fn);
  } finally {
    client.release();
  }
};
