# Sandbox setup (same AWS EC2 server as production)

| | Production | Sandbox |
|---|---|---|
| Branch | `main` | `sandbox` |
| Folder | existing `AWS_DEPLOY_PATH` | `/home/ubuntu/lendingcart-sandbox` |
| API port | 3002 | 3102 |
| Redis | existing | port 6380 |
| Database | existing | `lendingcart_sandbox` |
| PM2 | `lendingcart-backend`, `-worker` | `lendingcart-sandbox-backend`, `-worker` |
| Web root | `/var/www/...` | `/var/www/sandbox/...` |

Server commands SSH se `ubuntu` user par chalayein. Production ke folder, `.env`, database
aur nginx config ko edit nahi karna hai.

## 1. Sandbox branch push karein (apne computer se)

```powershell
git checkout -b sandbox
git add .github/workflows/deploy-sandbox.yml backend/ecosystem.sandbox.config.cjs backend/scripts/deploy/checkSandboxEnv.js deploy/sandbox
git commit -m "Add sandbox environment"
git push -u origin sandbox
```

Pehli GitHub Action fail hogi ("Sandbox is not set up"). Yeh expected hai.

## 2. Server ki capacity check karein

```bash
free -h
df -h /
sudo ss -ltnp | grep -E ':(3102|6380)\b' || echo "ports free"
```

Disk mein kam se kam 10 GB khali ho. RAM 8 GB se kam hai aur swap nahi hai, to 4 GB swap banayein:

```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. DNS records

`loanautomation.ai` ke DNS mein yeh A records banayein, sab EC2 ke IP par:

`sandbox`, `sandbox-api`, `sandbox-admin`, `sandbox-broker`, `sandbox-lender`, `sandbox-app`

## 4. Code clone karein

`PROD` mein production folder ka path daalein (`pm2 describe lendingcart-backend` mein `exec cwd`, uska parent).

```bash
PROD=/path/to/production/repo
git clone "$(git -C $PROD remote get-url origin)" /home/ubuntu/lendingcart-sandbox
cd /home/ubuntu/lendingcart-sandbox && git checkout sandbox
```

## 5. Database banayein

Postgres isi server par hai to `sudo -u postgres psql`. RDS hai to `psql -h <rds-host> -U <master-user> -d postgres`.

```sql
CREATE USER lc_sandbox WITH PASSWORD 'strong-password-yahan';
CREATE DATABASE lendingcart_sandbox OWNER lc_sandbox;
-- RDS par owner error aaye to pehle: GRANT lc_sandbox TO CURRENT_USER;
```

Production se **sirf tables ka structure** copy karein (koi customer data nahi). `PROD_URL` mein
production `DATABASE_URL` se `?` ke baad wala hissa hata dein.

```bash
PROD_URL='postgresql://...production...'
SBX_URL='postgresql://lc_sandbox:strong-password-yahan@localhost:5432/lendingcart_sandbox'

pg_dump "$PROD_URL" --schema-only --no-owner --no-privileges | psql "$SBX_URL"
pg_dump "$PROD_URL" --data-only --no-owner -t '"_prisma_migrations"' | psql "$SBX_URL"
```

`pg_dump` production ko sirf padhta hai. Commands mein URLs ka order ulta na karein.

## 6. Alag Redis

Production Redis Docker mein chalta hai, isliye sandbox ka bhi alag container:

```bash
sudo docker run -d --name lendingcart-sandbox-redis --restart unless-stopped --memory 256m -p 127.0.0.1:6380:6379 redis:7-alpine redis-server --save "" --appendonly no
sudo docker exec lendingcart-sandbox-redis redis-cli ping   # PONG
```

## 7. Sandbox `.env`

```bash
cd /home/ubuntu/lendingcart-sandbox
cp deploy/sandbox/backend.env.example backend/.env
chmod 600 backend/.env
nano backend/.env
```

Har `CHANGE_ME` bharein. Stripe Dashboard ko **Test mode** mein karke:

- `sk_test_...` key lein.
- Test products aur prices banayein, aur `STRIPE_*_PRICE_ID` lines `.env` mein daalein.
- Webhook banayein: `https://sandbox-api.loanautomation.ai/api/webhooks/stripe`, events
  `checkout.session.completed`, `checkout.session.expired`, `invoice.payment_failed`,
  `customer.subscription.updated`, `customer.subscription.deleted`. Uska `whsec_...` daalein.

Check karein:

```bash
cd backend && npm ci && node scripts/deploy/checkSandboxEnv.js $PROD/backend/.env
```

## 8. Nginx aur SSL

```bash
sudo cp /home/ubuntu/lendingcart-sandbox/deploy/sandbox/nginx-sandbox.conf /etc/nginx/sites-available/lendingcart-sandbox
sudo ln -s /etc/nginx/sites-available/lendingcart-sandbox /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d sandbox.loanautomation.ai -d sandbox-api.loanautomation.ai -d sandbox-admin.loanautomation.ai -d sandbox-broker.loanautomation.ai -d sandbox-lender.loanautomation.ai -d sandbox-app.loanautomation.ai
```

`nginx -t` fail ho to reload na karein. Agar server ke aage AWS load balancer SSL sambhalta hai,
to certbot ki jagah ACM certificate mein yeh names jodein.

## 9. Deploy aur seed

GitHub → Actions → "Deploy LendingCart Sandbox" ki failed run → **Re-run jobs**.

Success ke baad server par ek baar:

```bash
cd /home/ubuntu/lendingcart-sandbox/backend
node -r dotenv/config prisma/seed.js
```

Login `.env` ke `SEED_*` email aur password se. Broker dashboard mein 403 (subscription) aaye,
to sandbox pricing site se Stripe test card `4242 4242 4242 4242` se plan khareedein.

## Roz ka workflow

```powershell
# feature ko sandbox par bhejein
git checkout sandbox
git merge my-feature
git push

# client approve kare to production
git checkout main
git pull
git merge my-feature
git push
```

- `sandbox` ko `main` mein tabhi merge karein jab us par ka **sab kuch** approved ho.
- `main` ke naye fixes `sandbox` mein laate rahein: `git checkout sandbox; git merge main`.
- Sandbox aur production ko ek saath push na karein; dono build ek hi server par chalte hain.
- Naya env variable add karein to sandbox `.env` mein bhi daalein.

## Sandbox band karna ho

```bash
pm2 stop lendingcart-sandbox-backend lendingcart-sandbox-worker
sudo docker stop lendingcart-sandbox-redis
```
