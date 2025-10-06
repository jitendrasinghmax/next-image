# ========== BASE IMAGE ==========
FROM node:20

# Install required build tools for node-pty
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# --------- Set work directory ----------
WORKDIR /workspace

# --------- Install Next.js dependencies ----------
WORKDIR /workspace/app/next-app
COPY ./app/next-app/package*.json ./
RUN npm install

# --------- Install Server dependencies ----------
WORKDIR /workspace/server
COPY ./server/package*.json ./
RUN npm install

# --------- Copy rest of the source ----------
WORKDIR /workspace
COPY ./app ./app
COPY ./server ./server

# --------- Install concurrently ----------
RUN npm install -g concurrently

# --------- Expose ports ----------
EXPOSE 3000
EXPOSE 9000

# --------- Start both apps ----------
CMD ["concurrently", "npm --prefix app/next-app run dev", "npm --prefix server run start"]
