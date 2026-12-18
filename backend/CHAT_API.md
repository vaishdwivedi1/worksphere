# WorkSphere Chat API (backend)

Chat data is stored in MongoDB. PostgreSQL remains the source of truth for users, organizations and active organization membership. All HTTP routes require the existing Bearer JWT and resolve the active organization member from the token's `userId` + `organizationId` (the current login tokens do not include `memberId`).

Base path: `/worksphere/api/v1/chat`

## HTTP endpoints

- `GET /members?q=` — active organization members for starting DMs/groups.
- `GET /channels/discover` — discover public channels in the current organization.
- `POST /channels/:conversationId/join` — join a public channel.
- `GET /conversations` — conversations the current member belongs to.
- `POST /conversations` — create `DIRECT`, `GROUP`, or `CHANNEL`; body: `{ type, name?, description?, memberIds?, isPrivate? }`.
- `GET /conversations/unread` — unread count per conversation.
- `GET /conversations/:conversationId` — conversation details.
- `PATCH /conversations/:conversationId` — update group/channel name, description or channel privacy.
- `DELETE /conversations/:conversationId` — archive conversation (creator/admin only).
- `POST /conversations/:conversationId/leave` — leave group/channel.
- `PATCH /conversations/:conversationId/preferences` — `{ muted: true|false, mutedUntil? }`.
- `POST /conversations/:conversationId/members` — `{ memberIds: [] }` add members.
- `DELETE /conversations/:conversationId/members/:memberId` — remove member or self-leave.
- `GET /conversations/:conversationId/messages?limit=30&before=<messageId>` — cursor-paginated messages.
- `POST /conversations/:conversationId/messages` — `{ content, clientMessageId?, replyTo?, threadRootId?, attachments? }`.
- `PATCH /messages/:messageId` — `{ content }`, sender only.
- `DELETE /messages/:messageId` — soft-delete message, sender or organization admin.
- `POST /messages/:messageId/reactions` — `{ emoji }`, toggles current member reaction.
- `POST /messages/:messageId/pin` — pin/unpin, conversation admin only.
- `GET /conversations/:conversationId/pins` — pinned messages.
- `POST /conversations/:conversationId/read` — `{ messageId? }` update read cursor.
- `POST /conversations/:conversationId/attachments` — multipart form-data field `file` (Cloudinary required; 25 MB max).
- `GET /search?q=` — search messages across conversations the member belongs to.
- `GET /notifications?unreadOnly=true&limit=30` — chat notifications and unread count.
- `PATCH /notifications/:notificationId/read` — mark one notification read.
- `PATCH /notifications/read-all` — mark all chat notifications read.

## Socket.IO

Connect to the same server URL and pass `auth: { token: <JWT> }`.

Client → server events:
- `presence:get` — acknowledgement returns `{ success, onlineMemberIds }`.
- `conversation:join` — `{ conversationId }`, acknowledgement confirms authorization.
- `conversation:leave` — `{ conversationId }`.
- `message:send` — `{ conversationId, content, clientMessageId?, replyTo?, threadRootId? }`, acknowledgement returns saved message.
- `typing:start` / `typing:stop` — `{ conversationId }`.

Server → client events:
- `message:new`, `message:updated`, `message:deleted`, `message:reaction`, `message:pinned`.
- `conversation:read`, `conversation:member_removed`.
- `typing:update`, `presence:update`, `notification:new`.

## Setup

Run `npm install` in the backend folder to install the added `socket.io` dependency and refresh the lockfile. Set `MONGO_URI`, PostgreSQL variables, `JWT_SECRET`, and Cloudinary credentials in `.env`. Existing PostgreSQL login tokens are supported; no token migration is required.

Calls/WebRTC are intentionally not included.
