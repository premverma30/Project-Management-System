# 1. System & Stack Blueprint
Architecture: Next.js/React 19 SPA + NextAuth Google JWT -> Express 5 REST -> MongoDB/Mongoose 9. Monorepo; client3001/server5000.

|Area|Exact|
|---|---|
|Frontend|Next16.1.6 React19.2.3 TS5|
|Routing|Next App Router|
|State|Redux Toolkit2.11.2 RTK Query react-redux9 redux-persist6|
|UI|MUI7.3.9 X-DataGrid8.27.5 Tailwind4 Emotion11 Framer12.38 Recharts3.8 Lucide0.577 date-fns4 DND1 gantt0.3.9|
|Backend|Express5.2.1 Node ESM Helmet8.1 CORS2.8.6 Morgan1.10.1|
|Validation|manual/ObjectId only; no Zod|
|DB|MongoDB Mongoose9.6.2|
|Auth/API|NextAuth4.24.11 Google OAuth backend JWT|
|Payments/AI|none|
|DevOps|PM2/Nodemon/tsx; no Docker/Compose/CI|

# 2. Exact File & Module Map
`client/src/{middleware.ts,app/**,components/**,lib/**,state/**}` + `client/{package.json,next.config.ts,tailwind.config.ts}`. Core: public landing `app/page.tsx`; login; protected home/search/settings/users/teams/timeline/project/[id]/priority/*; NextAuth route; Redux; shell; API client.

`server/src/{index.ts,config/db.ts,routes/**,controllers/**,middleware/**,models/**,types/**,seed.ts,seedData/**}`. Models5. PM2 `ecosystem.config.js`.

Legacy/dead: commented old implementation+block in `teamController.ts`; old commented StoreProvider in `redux.tsx`; seed ProjectTeam/TaskAssignment refs absent; `projectTeam.json/taskAssignment.json` ignored; axios unused; `NEXT_PUBLIC_APP_NAME` unused; large parts of `EmptyState.tsx` commented. Generated node_modules/.next/dist excluded.

# 3. Database Models, Fields & Indexes
|Collection|Exact schema|Indexes|
|---|---|---|
|User|`googleId:String required unique`; `username:String required unique`; `email:String required unique`; `profilePictureUrl:String?`; `teamId:ObjectId->Team?`; timestamps|email:1; schema uniques|
|Project|`name:String required`; `description:String?`; `startDate/endDate:Date?`; `status:Active|Completed|Archived=Active`; `ownerId:ObjectId->User required`; `teamId:ObjectId->Team?`; `members:ObjectId[]->User`; timestamps|ownerId:1 teamId:1|
|Task|`title required`; `description?`; `status:To Do|Work In Progress|Under Review|Completed=To Do`; `priority:Urgent|High|Medium|Low|Backlog=Medium`; `tags:String[]`; `startDate/dueDate/points`; `projectId,ObjectId required`; `authorUserId required`; `assignedUserId?`; embedded `comments`; timestamps|projectId:1 authorUserId:1 assignedUserId:1|
|Comment|embedded `text:String required,userId:ObjectId->User required,timestamps`; no collection|
|Team|`teamName required`; `productOwnerUserId?`; `projectManagerUserId?`; `members:ObjectId[]`; timestamps|none|
|Attachment|`fileURL required,fileName?,taskId:ObjectId->Task required,uploadedById:ObjectId->User required,timestamps`|none|

# 4. Complete API Contract Table
All mutating/reading routes use `Bearer JWT` except health/root/auth; no Zod/rawBody. Auth Google has 1000/IP/15m limit.
|METHOD /path|mw|Request|Response|
|---|---|---|---|
|GET /health|none|—|`{status:"ok",timestamp}`|
|GET /|none|—|`{message:"NexTask API is running"}`|
|POST /auth/google|rateLimit|googleId,email,username,profilePictureUrl?|`{token,user}`|
|GET /auth/me|auth|—|User,-googleId|
|GET /projects|auth|—|owned/member Project[]|
|POST /projects|auth|name*,description?,startDate?,endDate?,teamId?|Project201|
|PATCH /projects/:projectId/status|auth+owner|status enum|Project|
|GET /tasks|auth|projectId?|Task[]+attachments|
|POST /tasks|auth+project access|title*,projectId*,description,status,priority,tags,startDate,dueDate,points,assignedUserId?|populated Task201|
|PATCH /tasks/:taskId|auth+author/assignee/project|title?,description?,status?,priority?,tags?,startDate?,dueDate?,points?,assignedUserId?|Task|
|PATCH /tasks/:taskId/status|same|status|Task|
|DELETE /tasks/:taskId|same|—|`{message:"Task deleted successfully"}`|
|GET /tasks/user/:userId|auth+self|userId|authored/assigned Task[]|
|GET /search|auth|query nonempty|`{tasks,projects,users}`|
|GET /users|auth|—|User[],-googleId|
|GET /users/:userId|auth|userId|User,-googleId|
|PATCH /users/:userId|auth+self|username?,email?,teamId?|User,-googleId|
|GET /teams|auth|—|Team[]|
|GET /teams/:teamId|auth|teamId|Team|
|POST /teams|auth|teamName|Team201|
|POST /teams/:teamId/members|auth+owner/PM|userId|Team|
|DELETE /teams/:teamId/members/:userId|auth+owner/PM|params|Team|
|ALL /api/auth/*|NextAuth|Google OAuth|session/JWT/redirect|
404 `{success:false,message:"Route not found"}`; other errors `{success:false,message,stack?development}`.

# 5. Hardcoded Limits, Timers & Business Rules
Auth limiter1000/IP/15m. JWT/session7d=604800s/updateAge24h. Server port5000/client3001. Search debounce500ms, min3 chars. wake90s max/ping3s/ping timeout2s. NextAuth6 attempts, fetch timeout15s, backoff3→6→12→24→30→30s. Profile username2–50, email regex. Project UI requires name+description+dates; API only name. Items/page10 default, 10/50/100. Username suffix1000–9999, max6 uniqueness attempts. Success-close1500ms/sidebar300ms. Random enum exacts above. Tags split comma/trim/filter, no max. Author always req.user.id; assignee valid ObjectId. Search regex escaped and global.

# 6. Critical End-to-End Pipelines
Auth: Google -> NextAuth signIn -> POST /auth/google -> upsert/link/create User -> backend JWT7d -> NextAuth JWT/cookie -> Redux token/mongoId -> Bearer.

Core: page -> RTK endpoint -> Bearer -> protect -> project/task/member check -> Mongoose/populate -> JSON -> RTK invalidation.

Task: project owner/member -> Task find -> populate author/assignee/comments -> Attachment find `$in` -> merge -> response.

Payment:none. File/export/share:none; Attachment read-only model, no upload/download/export route.

Seed: seed.ts -> delete User/Team/Project/Task/Attachment -> map JSON IDs -> create/exit; destructive.

# 7. Frontend State, Routing & Security
Public `/`,`/login`,`/api/auth/*`; protected `/home,/timeline,/search,/settings,/users,/teams,/project/[id],/priority/*`.

Global Redux: sidebar false,dark true,backendToken null,mongoId null. Persist global only; transform strips credentials. RTK base=`NEXT_PUBLIC_API_URL`, Bearer from Redux. Tags Projects/Tasks/Users/Teams/AuthUser.

CORS origins configured client URL or localhost3001/3000, credentials=true. Helmet; crossOriginResourcePolicy cross-origin. NextAuth JWT cookie; no iframe/sandbox. localStorage: defaultProjectTab/settings/preferences. Next images Google lh3 + S3; unoptimized. Middleware sole guard.

# 8. Environment Variables & Validation Rules
Client: `NEXT_PUBLIC_API_URL,NEXTAUTH_SECRET,NEXTAUTH_URL,GOOGLE_CLIENT_ID,GOOGLE_CLIENT_SECRET,NEXT_PUBLIC_APP_NAME(unused)`. Server: `MONGODB_URI,JWT_SECRET,JWT_EXPIRES_IN,PORT,CLIENT_URL,NODE_ENV`. No startup schema; Mongo failure exit1; missing JWT breaks sign/verify; server port fallback3000; CORS fallback3001; JWT expiry fallback7d.

# 9. Infrastructure, Scripts & CI/CD
Client: dev=`next dev -p 3001`, build=`next build`, start=`next start`, lint=`eslint`, kill-port=`npx kill-port 3001`. Server: test placeholder fails, build=`rimraf dist && tsc`, start=`build&&node dist/index.js`, dev=`nodemon --exec tsx src/index.ts`. PM2 `project-management`→`npm run dev`, NODE_ENV development. No Dockerfile/Compose/workflows/Vercel config.

# 10. Strict Invariants & Known Quirks
Server imports `.js` from `.ts` under NodeNext ESM. Express json only; error handler last; 404 before it. trust proxy1. author=req.user.id. Project status owner-only. Task mutation author/assignee or project member; delete additionally owner. Search global across projects. Team owner/PM gates member changes. Next build ignores TS errors. Server strict/exactOptional/noUnchecked. Redux credentials never persist. SessionSync clears unauthenticated. `/` landing, `/home` app. Seed deletes DB. `.env` ignored. Comments embedded. no AI/payment/webhook/upload/export/share.
