# ORO Roasters Local LAN Testing

## Start

From the project directory:

```powershell
pnpm dev
```

The Vite frontend listens on all interfaces (port 3000 by default). The API remains on port 3001 and Vite proxies `/trpc`, `/app-storage`, and `/api` to it. Keep the frontend and API on the same PC.

Find the PC LAN IPv4 address:

```powershell
Get-NetIPAddress -AddressFamily IPv4
```

Open `http://<PC-LAN-IP>:3000/` on the PC or another device connected to the same Wi-Fi/network. `localhost` is expected for the PC itself, but it is not a shareable phone address.

## QR URLs

When `VITE_PUBLIC_APP_URL` is unset, local development asks Vite for the detected local LAN origin and generates QR URLs from it. Individual QR URLs use `/t/<table-token>` and shared QR URLs use `/qr`.

If automatic interface detection chooses the wrong adapter, set an explicit LAN origin in the shell before starting Vite:

```powershell
$env:VITE_LAN_APP_URL="http://<PC-LAN-IP>:3000"
pnpm dev
```

Set `VITE_PUBLIC_APP_URL` only for an intentional public/deployed origin. Do not set a `localhost` or `127.0.0.1` value for phone testing.

After changing Vite environment/configuration, restart the development frontend. Changing `VITE_PUBLIC_APP_URL` alone requires rebuilding/restarting Vite.

## Windows Firewall

If another device cannot connect, allow only the local LAN ports for the Node/Vite application:

```powershell
New-NetFirewallRule -DisplayName "ORO Local Vite 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "ORO Local API 3001" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow -Profile Private
```

The phone normally needs only port 3000; 3001 is internal to the PC for Vite proxying and should not need a phone-facing firewall exception. Prefer Private profile and remove rules after local testing if not needed.

## Physical-phone test

1. Confirm `Test-NetConnection <PC-LAN-IP> -Port 3000` succeeds from the PC.
2. Open `http://<PC-LAN-IP>:3000/qr` on the phone.
3. Sign in to `/admin/tables` on the PC.
4. Generate or show an individual Table QR.
5. Confirm the URL displayed below/encoded is `http://<PC-LAN-IP>:3000/t/<table-token>`, not localhost/127.0.0.1.
6. Scan with the phone camera and confirm the correct table opens.
7. Browse menu, cart, checkout, and submit a test counter order.
8. Confirm the order appears in the PC admin/kitchen.

This configuration is local-network testing only; it does not publish the application to the internet.
