# WorkSphere Sales & Marketing CRM module

This is an additive CRM module integrated into the supplied WorkSphere project.

## Included
- Organization-scoped lead management (create, list, search/filter, assign, status update, delete API).
- Deal creation and a six-stage sales pipeline.
- Follow-up activities (call, email, meeting, task, note) with complete/reopen.
- Marketing campaign creation, status management, spend/budget and manually maintained results.
- Overview dashboard and basic sales/marketing analytics.
- Existing WorkSphere authentication middleware and organization/member IDs.
- PostgreSQL migration is applied automatically at backend startup after the existing `createTables()` call.

## Run
1. Keep your existing backend and frontend environment variables. Do not commit `.env`.
2. From the project root run `npm install` if dependencies are not installed.
3. Start backend: `npm run dev`.
4. In `frontend`, run `npm install`, then `npm run dev`.
5. Sign in with a WorkSphere account. The module uses the same bearer token and API base URL as the existing app.

## API
All endpoints are under `/worksphere/api/v1/crm` and require `Authorization: Bearer <token>`.

- `GET /overview`
- `GET /members`
- `GET /leads?q=&status=&source=&assignedTo=`
- `POST /leads`
- `PATCH /leads/:id`
- `DELETE /leads/:id`
- `GET /deals`
- `POST /deals`
- `PATCH /deals/:id`
- `GET /activities`
- `POST /activities`
- `PATCH /activities/:id/toggle`
- `GET /campaigns`
- `POST /campaigns`
- `PATCH /campaigns/:id`

## Important scope notes
- Campaign records and metrics are tracked in WorkSphere, but this first integrated version does not send real email/SMS/WhatsApp campaigns. That requires connecting an email/SMS provider and implementing delivery, unsubscribe/consent and bounce tracking.
- Contacts are currently captured as lead contact details; a separate customer/contact directory, CSV import, automated lead scoring, workflow automation and detailed campaign attribution are follow-on modules.
- No database credentials or `.env` files are included in the delivery archive.
