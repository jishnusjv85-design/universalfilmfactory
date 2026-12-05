# Server setup (universalcinemafactory.com)

Copies of the configuration that runs on the production server, kept here so it
can be reviewed and rebuilt. Editing these files does **not** change the server;
copy them into place by hand (paths below), then reload.

| File here | On the server | After changing |
|---|---|---|
| `nginx/ucf.conf` | `/etc/nginx/sites-available/ucf` (enabled) | `sudo nginx -t && sudo systemctl reload nginx` |
| `nginx/ucf-api.conf` | `/etc/nginx/sites-available/ucf-api` (enabled) | same |
| `nginx/ucf-app.snippet.conf` | `/etc/nginx/snippets/ucf-app.conf` | same |
| `bin/ucf-deploy` | `/usr/local/bin/ucf-deploy` | — |
| `bin/ucf-deploy-ssh` | `/usr/local/bin/ucf-deploy-ssh` (forced command for the `ucfdeploy` user) | — |
| `systemd/ucf-deploy.{service,timer}` | `/etc/systemd/system/` | `sudo systemctl daemon-reload` |
| `sudoers.ucf-deploy` | `/etc/sudoers.d/ucf-deploy` (mode 0440) | check with `sudo visudo -c` |

Not in git (secrets / server-only):
- `/opt/ucf/backend/.env` — database, JWT, CORS, payment settings
- `/opt/ucf/frontend/.env.production.local` — `VITE_API_URL`
- SSH keys, TLS certificates (`certbot`, webroot renewal)

Layout: the repo is checked out at `/opt/ucf`; the backend runs with Docker Compose
(API on 127.0.0.1:4000, MongoDB not published); the built frontend is served from
`/var/www/cinema`. Deploy log: `/var/log/ucf-deploy.log`. Database backups taken
before `backend/src/apply*.js` scripts run: `/var/www/backup/db-backups/`.
