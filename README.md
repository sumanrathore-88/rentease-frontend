# RentEase Frontend

Responsive React web app for browsing furniture and appliances, choosing rental plans, and managing rental requests.

## Requirements

- Node.js and npm
- RentEase backend running at `http://localhost:5000`

## Setup

From this repository folder, install dependencies:

```powershell
npm install
```

Start the Vite development server:

```powershell
npm run dev
```

Open the local address printed in the terminal (normally `http://localhost:5173`). Keep the backend running in a second terminal.

## Useful commands

```powershell
npm run build
npm run preview
npm run lint
```

The current frontend calls the backend at `http://localhost:5000`. Start the backend before testing login, rentals, maintenance, or admin features.
