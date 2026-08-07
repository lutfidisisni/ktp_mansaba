FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install --production

# Copy application files (including pre-loaded uploads and assets)
COPY . .

# Expose backend port
EXPOSE 3006

# Start server
CMD ["node", "app.js"]
