# Psí školka a hotel MB

Czech and English website for daycare and overnight stays in Boreč. The default preview uses fictional details and sends nothing. Open public/index.html directly or serve public/ over HTTP. The Czech landing page links to the English version at public/en/index.html; both pages share the booking service and photographs.

## GitHub Pages

Place this project at the root of a repository on branch main. Under Settings → Pages select GitHub Actions and run “Publish website”. Only public/ is published. A Pages URL can be shared with anyone who knows it unless the account has private Pages access controls. The preview includes noindex to discourage indexing.

## Live reservations

The public site runs on GitHub Pages. Live requests use a separate Cloudflare Worker and a private D1 database. Real requests remain pending until staff review. Booking details are never committed to Git. There is no automatic capacity allocation, payment or email delivery. Staff check availability against their existing bookings and contact the customer using the email in the dashboard.

1. In backend/, copy wrangler.example.toml to wrangler.toml. With the Cloudflare CLI authenticated, run `npx wrangler d1 create psi-skolka-reservations`. Set database_id from its output. Set WEB_ORIGIN to the exact HTTPS host of the frontend, without path or trailing slash.
2. Run `npx wrangler d1 execute psi-skolka-reservations --remote --file=schema.sql`. Set a long unique ASCII password with `npx wrangler secret put ADMIN_PASSWORD`. Then run `npx wrangler deploy`.
3. Put the resulting HTTPS Worker origin in public/config.js and publish again. The form now submits to the private booking database. First test with fictional data, confirming the record appears at the Worker’s /admin URL (username admin). No customer contact information is returned by the public endpoint.
4. Use the dashboard to review, confirm, decline or cancel. Contact the customer after each decision. Store the dashboard password outside the repository. Keep the preview in demo mode until the owner is ready.

## Source material

Psí školka MB service, price, contact and team pages and Arlet Star supplied the factual material. Photo credits and direct original URLs are in public/assets/sources.md.

- https://www.psiskolkamb.cz/psi-skolka
- https://www.psiskolkamb.cz/psi-hotel
- https://www.psiskolkamb.cz/cenik
- https://www.psiskolkamb.cz/kopie-cenik
- https://www.psiskolkamb.cz/o-nas
- https://www.arletstar.cz/

For databases initialized before contact phone and dog size were added, apply backend/upgrade-contact-size.sql once before deploying the updated Worker. Fresh databases use schema.sql directly.
