# Medixo — admin

The admin portal manages user approval, vendors, catalogue, content, orders, procurement, purchases, dispatch, returns and delivery routing. Sign in with the phone and password created by the backend seed. Under Vendors create non-login contacts for purchases and procurement.

## Run locally

Start the backend following its README. From this directory run:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:3001/login. The frontend sends API requests through a same-origin HTTP proxy. The role and HttpOnly cookie name are fixed per project. For a remote backend, copy `.env.example` to `.env.local` and set `BACKEND_URL`.

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd start
```

For image uploads, set `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` to your cloud and an unsigned image-upload preset, then restart or rebuild.
