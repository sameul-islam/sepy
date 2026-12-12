# SEPY Server Deployment

## Architecture

SEPY server runs as two independent processes:

1. API Server
2. Cloudinary Cleanup Worker

Both processes use the same MongoDB database and server environment configuration.

The worker must run as a separate, continuously running service.
Do not start the worker inside the API server process.

## Requirements

- Node.js version compatible with the project
- MongoDB replica set (required for transactions)
- Cloudinary account
- All required server environment variables

## Environment Variables

Configure the server environment variables:

- NODE_ENV
- PORT (API service only)
- MONGODB_URI
- JWT_ACCESS_SECRET
- ADMIN_EMAIL
- ADMIN_PASSWORD
- CLIENT_URL
- ADMIN_URL
- ADMIN_REFRESH_ENCRYPTION_KEY
- CLOUDINARY_CLOUD_NAME
- CLOUDINARY_API_KEY
- CLOUDINARY_API_SECRET

Keep secrets in the hosting provider's environment settings.
Never commit production secrets to Git.

The worker currently imports the shared server environment configuration,
so it requires the same validated environment variables.

## Build

Run from the server directory:

npm ci
npm run build

## API Server

Production start command:

npm start

The API service must expose its configured PORT.

## Cloudinary Cleanup Worker

Production start command:

npm run worker:cloudinary-cleanup

Run this as a separate always-on background service.

Worker configuration:

- No public HTTP port required.
- Use the same MongoDB database as the API.
- Use the same Cloudinary credentials.
- Enable automatic restart on process failure.
- Do not use a serverless function for this process.
- Allow graceful SIGTERM and SIGINT shutdown.

Multiple worker instances can run independently because tasks
are claimed using database locks.

## Cloudinary Orphan Reconciliation

Run manually when needed:

npm run reconcile:cloudinary-orphans:prod

This command scans Cloudinary assets and queues eligible orphan assets.
It does not directly delete Cloudinary assets.

Schedule it separately using a daily job only after production
monitoring and validation.

## Deployment Checklist

- MongoDB replica set is available.
- Required environment variables are configured.
- API service builds and starts successfully.
- Worker runs as a separate background process.
- Worker automatically restarts after unexpected failure.
- Cloudinary credentials are valid.
- MongoDB cleanup task indexes exist, including the 30-day TTL index.
- API and worker use the same database.
- Production logs are monitored.