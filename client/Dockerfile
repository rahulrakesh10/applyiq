# Build Stage
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Serve Stage
FROM nginx:alpine

# Copy built static files to Nginx public html
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration if needed, otherwise default is fine
# We expose port 80
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
