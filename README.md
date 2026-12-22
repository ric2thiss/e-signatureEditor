# Inkkeep

Run npm ci and npm run dev. Open the local URL printed by Vite.

## Vercel

Import the project root as a Vite project. Build with npm run build and publish dist. No API keys, database server or environment variables are needed. Only publish app files. Keep private photos and exported signatures outside the project directory.

## Storage and extraction

Images are processed locally at up to 3000 pixels on the longest edge. Use a tightly framed photo of dark ink on plain, evenly lit paper. Printed text, hard shadows and ruled lines may also be extracted. Increase sensitivity for faint strokes, decrease for specks.

Save stores the processed PNG in IndexedDB for this browser profile and origin. Localhost and the deployed URL have separate libraries. Data is not password protected. Keep downloads private and back them up before clearing site data.

## Checks

Run npm run build then node test.mjs with Microsoft Edge installed. The test uses synthetic images and a temporary browser profile. Set BROWSER_CHANNEL=chrome for Chrome.
